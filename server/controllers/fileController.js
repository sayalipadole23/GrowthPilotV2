const fs = require('fs');
const path = require('path');
const File = require('../models/File');
const Folder = require('../models/Folder');
const User = require('../models/User');
const {
  uploadFileToStorage,
  copyFileInStorage,
  deleteFileFromStorage,
  getSignedCloudUrl,
  resolveSafeLocalPath,
} = require('../config/storage');
const { detectFileCategory, sanitizeDisplayName, resolveFolderPermissions } = require('../utils/fileHelpers');
const { logActivity } = require('../utils/auditLogger');
const { notifyFolderMembers, createNotification } = require('../utils/notifications');
const { ensureUserFolders } = require('../utils/ensureUserFolders');

exports.uploadFiles = async (req, res, next) => {
  const uploadedFiles = req.files || [];
  try {
    if (!uploadedFiles.length) {
      return res.status(400).json({ success: false, message: 'No files were uploaded.' });
    }

    let folder = null;
    if (req.body.folderId) {
      folder = await Folder.findOne({ _id: req.body.folderId, isDeleted: false });
      if (!folder) {
        uploadedFiles.forEach((f) => fs.promises.unlink(f.path).catch(() => {}));
        return res.status(404).json({ success: false, message: 'Target folder not found.' });
      }
    } else {
      folder = await ensureUserFolders(req.user);
    }

    const perms = await resolveFolderPermissions(folder, req.user);
    if (!perms.upload && !perms.isOwner && req.user.role !== 'superadmin') {
      uploadedFiles.forEach((f) => fs.promises.unlink(f.path).catch(() => {}));
      return res.status(403).json({
        success: false,
        message: 'Permission denied. You do not have upload rights in this folder.',
      });
    }

    const description = String(req.body.description || '').trim().slice(0, 1000);
    const clientName = String(req.body.clientName || '').trim().slice(0, 100);
    const tags = String(req.body.tags || '')
      .split(',')
      .map((t) => t.trim().toLowerCase())
      .filter(Boolean)
      .slice(0, 15);
    const status = ['draft', 'in-review', 'approved', 'published', 'archived'].includes(req.body.status)
      ? req.body.status
      : 'draft';

    const now = new Date();
    const createdDocs = [];
    let totalBytes = 0;

    for (const rawFile of uploadedFiles) {
      const ext = path.extname(rawFile.originalname).toLowerCase();
      const stored = await uploadFileToStorage({
        tempFilePath: rawFile.path,
        originalName: rawFile.originalname,
        mimeType: rawFile.mimetype,
        folderPrefix: `${now.getUTCFullYear()}/${String(now.getUTCMonth() + 1).padStart(2, '0')}`,
      });

      const doc = await File.create({
        name: sanitizeDisplayName(rawFile.originalname),
        originalName: rawFile.originalname,
        extension: ext,
        mimeType: rawFile.mimetype,
        category: detectFileCategory(ext, rawFile.mimetype),
        size: stored.size || rawFile.size,
        description,
        tags,
        status,
        clientName,
        storageProvider: stored.provider,
        storageKey: stored.storageKey,
        resourceType: stored.resourceType,
        thumbnailKey: stored.thumbnailKey || null,
        width: stored.width || null,
        height: stored.height || null,
        duration: stored.duration || null,
        folderId: folder._id,
        ownerId: folder.ownerId || req.user._id,
        uploadedBy: req.user._id,
        lastModifiedBy: req.user._id,
        uploadYear: now.getUTCFullYear(),
        uploadMonth: now.getUTCMonth() + 1,
      });

      totalBytes += doc.size;
      createdDocs.push(doc);

      await logActivity({
        req,
        user: req.user,
        category: 'file',
        action: 'FILE_UPLOADED',
        description: `${req.user.fullName} uploaded "${doc.name}" to "${folder.name}".`,
        targetType: 'file',
        targetId: doc._id,
        targetName: doc.name,
        folderId: folder._id,
        metadata: { size: doc.size, mimeType: doc.mimeType, category: doc.category },
      });
    }

    await Promise.all([
      User.findByIdAndUpdate(req.user._id, { $inc: { storageUsedBytes: totalBytes } }),
      Folder.findByIdAndUpdate(folder._id, { lastModifiedBy: req.user._id }),
    ]);

    const summaryNames = createdDocs.length === 1
      ? `"${createdDocs[0].name}"`
      : `${createdDocs.length} files`;

    await notifyFolderMembers({
      folderId: folder._id,
      actorId: req.user._id,
      actorName: req.user.fullName,
      type: 'file_upload',
      severity: 'info',
      title: 'New Upload in Folder',
      message: `${req.user.fullName} uploaded ${summaryNames} in "${folder.name}".`,
      fileId: createdDocs[0]?._id || null,
    });

    await createNotification({
      recipientId: req.user._id,
      actorId: req.user._id,
      actorName: 'GROWTHPILOT Uploader',
      type: 'file_upload',
      severity: 'success',
      title: 'Upload Completed',
      message: `Successfully uploaded ${summaryNames} to "${folder.name}".`,
      link: `/folders/${folder._id}`,
      folderId: folder._id,
      fileId: createdDocs[0]?._id || null,
    });

    const populated = await File.find({ _id: { $in: createdDocs.map((d) => d._id) } })
      .populate('uploadedBy', 'fullName username avatarUrl')
      .populate('lastModifiedBy', 'fullName username avatarUrl');

    return res.status(201).json({
      success: true,
      message: `${createdDocs.length} file(s) uploaded successfully.`,
      files: populated,
    });
  } catch (err) {
    uploadedFiles.forEach((f) => {
      if (f.path && fs.existsSync(f.path)) fs.promises.unlink(f.path).catch(() => {});
    });
    next(err);
  }
};

function parseSafeExternalUrl(raw = '') {
  const trimmed = String(raw).trim();
  const withScheme = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  let parsed;
  try {
    parsed = new URL(withScheme);
  } catch {
    return null;
  }
  if (!['http:', 'https:'].includes(parsed.protocol)) {
    return null;
  }
  return {
    href: parsed.href,
    domain: parsed.hostname.replace(/^www\./i, ''),
  };
}

exports.addLink = async (req, res, next) => {
  try {
    const { folderId, title, url, description = '', clientName = '', tags = '', status = 'draft' } = req.body;
    const parsedUrl = parseSafeExternalUrl(url);
    if (!parsedUrl) {
      return res.status(400).json({
        success: false,
        message: 'Please provide a valid http:// or https:// URL.',
      });
    }

    let folder = null;
    if (folderId) {
      folder = await Folder.findOne({ _id: folderId, isDeleted: false });
      if (!folder) return res.status(404).json({ success: false, message: 'Target folder not found.' });
    } else {
      folder = await ensureUserFolders(req.user);
    }

    const perms = await resolveFolderPermissions(folder, req.user);
    if (!perms.upload && !perms.isOwner && req.user.role !== 'superadmin') {
      return res.status(403).json({
        success: false,
        message: 'Permission denied. You do not have upload rights in this folder.',
      });
    }

    const cleanTags = String(tags || '')
      .split(',')
      .map((t) => t.trim().toLowerCase())
      .filter(Boolean)
      .slice(0, 15);

    const now = new Date();
    const doc = await File.create({
      name: sanitizeDisplayName(title),
      originalName: parsedUrl.href,
      extension: '.link',
      mimeType: 'text/x-uri',
      category: 'link',
      size: 0,
      description: String(description || '').trim().slice(0, 1000),
      tags: cleanTags,
      status: ['draft', 'in-review', 'approved', 'published', 'archived'].includes(status) ? status : 'draft',
      clientName: String(clientName || '').trim().slice(0, 100),
      storageProvider: 'external',
      storageKey: `external:${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      externalUrl: parsedUrl.href,
      linkDomain: parsedUrl.domain,
      resourceType: 'raw',
      folderId: folder._id,
      ownerId: folder.ownerId || req.user._id,
      uploadedBy: req.user._id,
      lastModifiedBy: req.user._id,
      uploadYear: now.getUTCFullYear(),
      uploadMonth: now.getUTCMonth() + 1,
    });

    await Folder.findByIdAndUpdate(folder._id, { lastModifiedBy: req.user._id });

    await logActivity({
      req,
      user: req.user,
      category: 'file',
      action: 'LINK_ADDED',
      description: `${req.user.fullName} added link "${doc.name}" (${parsedUrl.domain}) in "${folder.name}".`,
      targetType: 'file',
      targetId: doc._id,
      targetName: doc.name,
      folderId: folder._id,
      metadata: { url: parsedUrl.href, domain: parsedUrl.domain },
    });

    await notifyFolderMembers({
      folderId: folder._id,
      actorId: req.user._id,
      actorName: req.user.fullName,
      type: 'file_upload',
      severity: 'info',
      title: 'New Link Added in Folder',
      message: `${req.user.fullName} added link "${doc.name}" in "${folder.name}".`,
      fileId: doc._id,
    });

    const populated = await File.findById(doc._id)
      .populate('uploadedBy', 'fullName username avatarUrl')
      .populate('lastModifiedBy', 'fullName username avatarUrl');

    return res.status(201).json({
      success: true,
      message: `Link "${doc.name}" saved to "${folder.name}".`,
      file: populated,
    });
  } catch (err) {
    next(err);
  }
};

exports.getFileById = async (req, res, next) => {
  try {
    const file = await File.findOne({ _id: req.params.id, isDeleted: false })
      .populate('uploadedBy', 'fullName username avatarUrl department')
      .populate('lastModifiedBy', 'fullName username avatarUrl')
      .populate('folderId', '_id name ownerId ancestors isOrgSharedRoot isDeleted');

    if (!file || !file.folderId) return res.status(404).json({ success: false, message: 'File not found.' });

    const perms = await resolveFolderPermissions(file.folderId, req.user);
    if (!perms.view) {
      return res.status(403).json({ success: false, message: 'Permission denied. You cannot access this file.' });
    }

    return res.json({ success: true, file, permissions: perms });
  } catch (err) {
    next(err);
  }
};

exports.streamFile = async (req, res, next) => {
  try {
    const file = await File.findOne({ _id: req.params.id, isDeleted: false });
    if (!file) return res.status(404).json({ success: false, message: 'File not found.' });

    const perms = await resolveFolderPermissions(file.folderId, req.user);
    if (!perms.view) {
      return res.status(403).json({ success: false, message: 'Permission denied.' });
    }

    // Log preview on initial non-range or bytes=0 request
    const range = req.headers.range;
    if (!range || range.startsWith('bytes=0-')) {
      logActivity({
        req,
        user: req.user,
        category: 'file',
        action: 'FILE_PREVIEWED',
        description: `${req.user.fullName} previewed "${file.name}".`,
        targetType: 'file',
        targetId: file._id,
        targetName: file.name,
        folderId: file.folderId,
      }).catch(() => {});
    }

    if (file.storageProvider === 'external' && file.externalUrl) {
      const safe = parseSafeExternalUrl(file.externalUrl);
      if (safe) return res.redirect(safe.href);
      return res.status(400).json({ success: false, message: 'Invalid external link.' });
    }

    if (file.storageProvider !== 'local') {
      const signed = await getSignedCloudUrl({
        provider: file.storageProvider,
        storageKey: file.storageKey,
        resourceType: file.resourceType,
        download: false,
        originalName: file.name,
      });
      if (signed) return res.redirect(signed);
    }

    const filePath = resolveSafeLocalPath(file.storageKey);
    if (!fs.existsSync(filePath)) {
      return res.status(404).json({ success: false, message: 'Stored media file could not be found on disk.' });
    }

    const stat = fs.statSync(filePath);
    const totalSize = stat.size;

    res.setHeader('Content-Type', file.mimeType || 'application/octet-stream');
    res.setHeader('Accept-Ranges', 'bytes');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'private, max-age=300');

    if (range) {
      const parts = range.replace(/bytes=/, '').split('-');
      const start = parseInt(parts[0], 10);
      const end = parts[1] ? parseInt(parts[1], 10) : totalSize - 1;
      if (start >= totalSize || end >= totalSize || start > end) {
        res.status(416).setHeader('Content-Range', `bytes */${totalSize}`);
        return res.end();
      }
      const chunkSize = end - start + 1;
      res.writeHead(206, {
        'Content-Range': `bytes ${start}-${end}/${totalSize}`,
        'Content-Length': chunkSize,
      });
      return fs.createReadStream(filePath, { start, end }).pipe(res);
    }

    res.setHeader('Content-Length', totalSize);
    return fs.createReadStream(filePath).pipe(res);
  } catch (err) {
    next(err);
  }
};

exports.downloadFile = async (req, res, next) => {
  try {
    const file = await File.findOne({ _id: req.params.id, isDeleted: false });
    if (!file) return res.status(404).json({ success: false, message: 'File not found.' });

    const perms = await resolveFolderPermissions(file.folderId, req.user);
    if (!perms.view) {
      return res.status(403).json({ success: false, message: 'Permission denied.' });
    }

    await File.findByIdAndUpdate(file._id, { $inc: { downloadCount: 1 } });

    await logActivity({
      req,
      user: req.user,
      category: 'file',
      action: 'FILE_DOWNLOADED',
      description: `${req.user.fullName} downloaded "${file.name}".`,
      targetType: 'file',
      targetId: file._id,
      targetName: file.name,
      folderId: file.folderId,
    });

    if (file.storageProvider === 'external' && file.externalUrl) {
      const safe = parseSafeExternalUrl(file.externalUrl);
      if (safe) return res.redirect(safe.href);
      return res.status(400).json({ success: false, message: 'Invalid external link.' });
    }

    if (file.storageProvider !== 'local') {
      const signed = await getSignedCloudUrl({
        provider: file.storageProvider,
        storageKey: file.storageKey,
        resourceType: file.resourceType,
        download: true,
        originalName: file.name,
      });
      if (signed) return res.redirect(signed);
    }

    const filePath = resolveSafeLocalPath(file.storageKey);
    if (!fs.existsSync(filePath)) {
      return res.status(404).json({ success: false, message: 'Stored file missing on server.' });
    }

    return res.download(filePath, sanitizeDisplayName(file.name));
  } catch (err) {
    next(err);
  }
};

exports.updateFile = async (req, res, next) => {
  try {
    const file = await File.findOne({ _id: req.params.id, isDeleted: false });
    if (!file) return res.status(404).json({ success: false, message: 'File not found.' });

    const perms = await resolveFolderPermissions(file.folderId, req.user);
    const isUploader = file.uploadedBy.toString() === req.user._id.toString();
    if (!perms.edit && !perms.isOwner && !isUploader && req.user.role !== 'superadmin') {
      return res.status(403).json({ success: false, message: 'Permission denied. You cannot edit this file.' });
    }

    const oldName = file.name;
    const { name, description, tags, status, clientName, externalUrl } = req.body;

    if (name !== undefined && name.trim()) file.name = sanitizeDisplayName(name);
    if (file.storageProvider === 'external' && externalUrl !== undefined && String(externalUrl).trim()) {
      const parsed = parseSafeExternalUrl(externalUrl);
      if (!parsed) {
        return res.status(400).json({ success: false, message: 'Please provide a valid http:// or https:// URL.' });
      }
      file.externalUrl = parsed.href;
      file.originalName = parsed.href;
      file.linkDomain = parsed.domain;
    }
    if (description !== undefined) file.description = String(description).trim().slice(0, 1000);
    if (clientName !== undefined) file.clientName = String(clientName).trim().slice(0, 100);
    if (status && ['draft', 'in-review', 'approved', 'published', 'archived'].includes(status)) {
      file.status = status;
    }
    if (tags !== undefined) {
      file.tags = (Array.isArray(tags) ? tags : String(tags).split(','))
        .map((t) => String(t).trim().toLowerCase())
        .filter(Boolean)
        .slice(0, 15);
    }

    file.lastModifiedBy = req.user._id;
    await file.save();
    await Folder.findByIdAndUpdate(file.folderId, { lastModifiedBy: req.user._id });

    const isRename = name !== undefined && sanitizeDisplayName(name) !== oldName;
    await logActivity({
      req,
      user: req.user,
      category: 'file',
      action: isRename ? 'FILE_RENAMED' : 'FILE_EDITED',
      description: isRename
        ? `${req.user.fullName} renamed "${oldName}" to "${file.name}".`
        : `${req.user.fullName} edited "${file.name}".`,
      targetType: 'file',
      targetId: file._id,
      targetName: file.name,
      folderId: file.folderId,
      metadata: { oldName, newName: file.name },
    });

    await notifyFolderMembers({
      folderId: file.folderId,
      actorId: req.user._id,
      actorName: req.user.fullName,
      type: isRename ? 'file_rename' : 'file_edit',
      severity: 'info',
      title: isRename ? 'File Renamed' : 'Project File Edited',
      message: isRename
        ? `${req.user.fullName} renamed "${oldName}" to "${file.name}".`
        : `${req.user.fullName} updated details for "${file.name}".`,
      fileId: file._id,
    });

    const populated = await File.findById(file._id)
      .populate('uploadedBy', 'fullName username avatarUrl')
      .populate('lastModifiedBy', 'fullName username avatarUrl');

    return res.json({ success: true, message: isRename ? 'File renamed.' : 'File updated.', file: populated });
  } catch (err) {
    next(err);
  }
};

exports.moveFile = async (req, res, next) => {
  try {
    const { targetFolderId } = req.body;
    const file = await File.findOne({ _id: req.params.id, isDeleted: false });
    if (!file) return res.status(404).json({ success: false, message: 'File not found.' });

    const sourceFolderId = file.folderId;
    if (sourceFolderId.toString() === targetFolderId) {
      return res.status(400).json({ success: false, message: 'File is already in that folder.' });
    }

    const [srcPerms, destFolder] = await Promise.all([
      resolveFolderPermissions(sourceFolderId, req.user),
      Folder.findOne({ _id: targetFolderId, isDeleted: false }),
    ]);

    if (!destFolder) return res.status(404).json({ success: false, message: 'Destination folder not found.' });
    const destPerms = await resolveFolderPermissions(destFolder, req.user);

    const isUploader = file.uploadedBy.toString() === req.user._id.toString();
    if (!srcPerms.edit && !srcPerms.delete && !srcPerms.isOwner && !isUploader && req.user.role !== 'superadmin') {
      return res.status(403).json({ success: false, message: 'You cannot move files out of the source folder.' });
    }
    if (!destPerms.upload && !destPerms.isOwner && req.user.role !== 'superadmin') {
      return res.status(403).json({ success: false, message: 'You do not have upload permission in the destination folder.' });
    }

    file.folderId = destFolder._id;
    file.ownerId = destFolder.ownerId;
    file.lastModifiedBy = req.user._id;
    await file.save();

    await logActivity({
      req,
      user: req.user,
      category: 'folder',
      action: 'FILE_MOVED',
      description: `${req.user.fullName} moved "${file.name}" into "${destFolder.name}".`,
      targetType: 'file',
      targetId: file._id,
      targetName: file.name,
      folderId: destFolder._id,
      metadata: { fromFolderId: sourceFolderId, toFolderId: destFolder._id },
    });

    await notifyFolderMembers({
      folderId: destFolder._id,
      actorId: req.user._id,
      actorName: req.user.fullName,
      type: 'file_move',
      severity: 'info',
      title: 'File Moved Into Folder',
      message: `${req.user.fullName} moved "${file.name}" into "${destFolder.name}".`,
      fileId: file._id,
    });

    return res.json({ success: true, message: `Moved "${file.name}" to "${destFolder.name}".`, file });
  } catch (err) {
    next(err);
  }
};

exports.copyFile = async (req, res, next) => {
  try {
    const { targetFolderId } = req.body;
    const file = await File.findOne({ _id: req.params.id, isDeleted: false });
    if (!file) return res.status(404).json({ success: false, message: 'File not found.' });

    const destFolder = await Folder.findOne({ _id: targetFolderId || file.folderId, isDeleted: false });
    if (!destFolder) return res.status(404).json({ success: false, message: 'Destination folder not found.' });

    const [srcPerms, destPerms] = await Promise.all([
      resolveFolderPermissions(file.folderId, req.user),
      resolveFolderPermissions(destFolder, req.user),
    ]);
    if (!srcPerms.view) return res.status(403).json({ success: false, message: 'Cannot read source file.' });
    if (!destPerms.upload && !destPerms.isOwner && req.user.role !== 'superadmin') {
      return res.status(403).json({ success: false, message: 'You do not have upload permission in the destination folder.' });
    }

    const copiedStorage =
      file.storageProvider === 'external'
        ? {
            provider: 'external',
            storageKey: `external:${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
            resourceType: 'raw',
          }
        : await copyFileInStorage({
            provider: file.storageProvider,
            storageKey: file.storageKey,
            resourceType: file.resourceType,
            originalName: file.originalName,
          });

    const now = new Date();
    const ext = file.storageProvider === 'external' ? '' : path.extname(file.name);
    const base = ext ? file.name.slice(0, -ext.length) : file.name;
    const copyName = `${base} (Copy)${ext}`;

    const newFile = await File.create({
      name: copyName,
      originalName: file.originalName,
      extension: file.extension,
      mimeType: file.mimeType,
      category: file.category,
      size: file.size,
      description: file.description,
      tags: file.tags,
      status: file.status,
      clientName: file.clientName,
      storageProvider: copiedStorage.provider,
      storageKey: copiedStorage.storageKey,
      externalUrl: file.externalUrl || '',
      linkDomain: file.linkDomain || '',
      resourceType: copiedStorage.resourceType,
      folderId: destFolder._id,
      ownerId: destFolder.ownerId,
      uploadedBy: req.user._id,
      lastModifiedBy: req.user._id,
      uploadYear: now.getUTCFullYear(),
      uploadMonth: now.getUTCMonth() + 1,
    });

    await User.findByIdAndUpdate(req.user._id, { $inc: { storageUsedBytes: newFile.size } });

    await logActivity({
      req,
      user: req.user,
      category: 'file',
      action: 'FILE_COPIED',
      description: `${req.user.fullName} copied "${file.name}" to "${destFolder.name}".`,
      targetType: 'file',
      targetId: newFile._id,
      targetName: newFile.name,
      folderId: destFolder._id,
    });

    return res.status(201).json({ success: true, message: `Copied to "${destFolder.name}".`, file: newFile });
  } catch (err) {
    next(err);
  }
};

exports.deleteFile = async (req, res, next) => {
  try {
    const file = await File.findOne({ _id: req.params.id, isDeleted: false });
    if (!file) return res.status(404).json({ success: false, message: 'File not found.' });

    const perms = await resolveFolderPermissions(file.folderId, req.user);
    const isUploader = file.uploadedBy.toString() === req.user._id.toString();
    if (!perms.delete && !perms.isOwner && !isUploader && req.user.role !== 'superadmin') {
      return res.status(403).json({ success: false, message: 'Permission denied. You cannot delete this file.' });
    }

    if (file.storageProvider !== 'external') {
      await deleteFileFromStorage({
        provider: file.storageProvider,
        storageKey: file.storageKey,
        resourceType: file.resourceType,
      });
    }

    file.isDeleted = true;
    await file.save();

    await User.findByIdAndUpdate(file.uploadedBy, { $inc: { storageUsedBytes: -file.size } });

    await logActivity({
      req,
      user: req.user,
      category: 'file',
      action: 'FILE_DELETED',
      description: `${req.user.fullName} deleted "${file.name}".`,
      targetType: 'file',
      targetId: file._id,
      targetName: file.name,
      folderId: file.folderId,
      status: 'warning',
    });

    await notifyFolderMembers({
      folderId: file.folderId,
      actorId: req.user._id,
      actorName: req.user.fullName,
      type: 'file_delete',
      severity: 'warning',
      title: 'File Deleted',
      message: `${req.user.fullName} deleted "${file.name}".`,
    });

    return res.json({ success: true, message: `"${file.name}" deleted.` });
  } catch (err) {
    next(err);
  }
};
