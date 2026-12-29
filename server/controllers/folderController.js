const Folder = require('../models/Folder');
const File = require('../models/File');
const FolderPermission = require('../models/FolderPermission');
const ActivityLog = require('../models/ActivityLog');
const User = require('../models/User');
const { resolveFolderPermissions, getAccessibleFolderIds } = require('../utils/fileHelpers');
const { logActivity } = require('../utils/auditLogger');
const { notifyFolderMembers, createNotification } = require('../utils/notifications');
const { ensureUserFolders } = require('../utils/ensureUserFolders');
const { deleteFileFromStorage } = require('../config/storage');

async function attachFolderStats(folders) {
  if (!folders.length) return [];
  const ids = folders.map((f) => f._id);
  const [subCounts, fileStats] = await Promise.all([
    Folder.aggregate([
      { $match: { parentId: { $in: ids }, isDeleted: false } },
      { $group: { _id: '$parentId', count: { $sum: 1 } } },
    ]),
    File.aggregate([
      { $match: { folderId: { $in: ids }, isDeleted: false } },
      { $group: { _id: '$folderId', count: { $sum: 1 }, totalSize: { $sum: '$size' } } },
    ]),
  ]);

  const subMap = new Map(subCounts.map((s) => [s._id.toString(), s.count]));
  const fileMap = new Map(fileStats.map((f) => [f._id.toString(), f]));

  return folders.map((folder) => {
    const obj = folder.toObject ? folder.toObject() : folder;
    const fStat = fileMap.get(obj._id.toString());
    return {
      ...obj,
      subfolderCount: subMap.get(obj._id.toString()) || 0,
      fileCount: fStat?.count || 0,
      totalSize: fStat?.totalSize || 0,
    };
  });
}

exports.getMyRootOverview = async (req, res, next) => {
  try {
    const root = await ensureUserFolders(req.user);
    const subfolders = await Folder.find({ parentId: root._id, isDeleted: false })
      .populate('ownerId', 'fullName username avatarUrl')
      .populate('lastModifiedBy', 'fullName username')
      .sort({ createdAt: 1 });

    const files = await File.find({ folderId: root._id, isDeleted: false })
      .populate('uploadedBy', 'fullName username avatarUrl')
      .populate('lastModifiedBy', 'fullName username avatarUrl')
      .sort({ createdAt: -1 });

    const enrichedFolders = await attachFolderStats(subfolders);

    return res.json({
      success: true,
      rootFolder: root,
      subfolders: enrichedFolders,
      files,
      permissions: { view: true, upload: true, edit: true, delete: true, share: true, isOwner: true },
    });
  } catch (err) {
    next(err);
  }
};

exports.getSharedFolders = async (req, res, next) => {
  try {
    const orgShared = await Folder.find({ isOrgSharedRoot: true, isDeleted: false })
      .populate('ownerId', 'fullName username avatarUrl')
      .populate('lastModifiedBy', 'fullName username');

    const orgSharedIds = orgShared.map((f) => f._id);
    const teamCreatedShared = orgSharedIds.length
      ? await Folder.find({ parentId: { $in: orgSharedIds }, isDeleted: false })
          .populate('ownerId', 'fullName username avatarUrl')
          .populate('lastModifiedBy', 'fullName username')
          .sort({ updatedAt: -1 })
      : [];

    const explicitPerms = await FolderPermission.find({
      userId: req.user._id,
      'permissions.view': true,
    })
      .populate({
        path: 'folderId',
        match: { isDeleted: false },
        populate: [
          { path: 'ownerId', select: 'fullName username avatarUrl' },
          { path: 'lastModifiedBy', select: 'fullName username' },
        ],
      })
      .populate('grantedBy', 'fullName username');

    const seen = new Set();
    const combined = [];

    for (const f of orgShared) {
      seen.add(f._id.toString());
      combined.push({
        folder: f,
        permissions: {
          view: true,
          upload: true,
          edit: req.user.role === 'superadmin',
          delete: req.user.role === 'superadmin',
          share: req.user.role === 'superadmin',
        },
        sharedBy: f.ownerId,
      });
    }

    for (const f of teamCreatedShared) {
      if (seen.has(f._id.toString())) continue;
      seen.add(f._id.toString());
      const isMine =
        f.ownerId?._id?.toString() === req.user._id.toString() ||
        f.createdBy?.toString() === req.user._id.toString();
      combined.push({
        folder: f,
        permissions: {
          view: true,
          upload: true,
          edit: isMine || req.user.role === 'superadmin',
          delete: isMine || req.user.role === 'superadmin',
          share: isMine || req.user.role === 'superadmin',
        },
        sharedBy: f.ownerId,
      });
    }

    for (const p of explicitPerms) {
      if (!p.folderId || seen.has(p.folderId._id.toString())) continue;
      seen.add(p.folderId._id.toString());
      combined.push({
        folder: p.folderId,
        permissions: p.permissions,
        sharedBy: p.grantedBy,
      });
    }

    const enrichedFolders = await attachFolderStats(combined.map((c) => c.folder));
    const statMap = new Map(enrichedFolders.map((f) => [f._id.toString(), f]));

    const result = combined.map((c) => ({
      ...statMap.get(c.folder._id.toString()),
      effectivePermissions: c.permissions,
      sharedBy: c.sharedBy,
    }));

    return res.json({ success: true, folders: result });
  } catch (err) {
    next(err);
  }
};

exports.getAllFolders = async (req, res, next) => {
  try {
    const scope = req.query.scope || 'accessible';
    let filter = { isDeleted: false };

    if (req.user.role === 'superadmin' && scope === 'all') {
      if (req.query.parentId === 'null') filter.parentId = null;
      else if (req.query.parentId) filter.parentId = req.query.parentId;
    } else if (scope === 'mine') {
      filter.ownerId = req.user._id;
    } else {
      const accessible = await getAccessibleFolderIds(req.user);
      if (accessible !== null) filter._id = { $in: accessible };
    }

    const folders = await Folder.find(filter)
      .populate('ownerId', 'fullName username avatarUrl')
      .populate('lastModifiedBy', 'fullName username')
      .sort({ isOrgSharedRoot: -1, isRoot: -1, name: 1 })
      .limit(300);

    const enriched = await attachFolderStats(folders);
    return res.json({ success: true, folders: enriched });
  } catch (err) {
    next(err);
  }
};

exports.getFolderDetails = async (req, res, next) => {
  try {
    const folder = await Folder.findOne({ _id: req.params.id, isDeleted: false })
      .populate('ownerId', 'fullName username avatarUrl department')
      .populate('createdBy', 'fullName username')
      .populate('lastModifiedBy', 'fullName username');

    if (!folder) {
      return res.status(404).json({ success: false, message: 'Folder not found.' });
    }

    const perms = await resolveFolderPermissions(folder, req.user);
    if (!perms.view) {
      await logActivity({
        req,
        user: req.user,
        category: 'security',
        action: 'UNAUTHORIZED_FOLDER_ACCESS',
        description: `User "${req.user.username}" attempted to access restricted folder "${folder.name}".`,
        targetType: 'folder',
        targetId: folder._id,
        targetName: folder.name,
        status: 'warning',
      });
      return res.status(403).json({
        success: false,
        message: 'Permission denied. You do not have access to this private folder.',
      });
    }

    const { sortBy = 'createdAt', order = 'desc', fileType = '', search = '' } = req.query;
    const sortDir = order === 'asc' ? 1 : -1;
    const allowedSort = { name: 'name', createdAt: 'createdAt', size: 'size', category: 'category', updatedAt: 'updatedAt' };
    const sortField = allowedSort[sortBy] || 'createdAt';

    const fileFilter = { folderId: folder._id, isDeleted: false };
    if (fileType && ['video', 'image', 'audio', 'link', 'document', 'design', 'archive', 'other'].includes(fileType)) {
      fileFilter.category = fileType;
    }
    if (search.trim()) {
      fileFilter.$or = [
        { name: { $regex: search.trim(), $options: 'i' } },
        { tags: { $regex: search.trim(), $options: 'i' } },
        { description: { $regex: search.trim(), $options: 'i' } },
      ];
    }

    const subFilter = { parentId: folder._id, isDeleted: false };
    if (search.trim()) {
      subFilter.name = { $regex: search.trim(), $options: 'i' };
    }

    const [subfolders, files, breadcrumbs, recentActivity, sharedCount] = await Promise.all([
      Folder.find(subFilter)
        .populate('ownerId', 'fullName username avatarUrl')
        .populate('lastModifiedBy', 'fullName username')
        .sort({ [sortField === 'size' ? 'name' : sortField]: sortDir }),
      File.find(fileFilter)
        .populate('uploadedBy', 'fullName username avatarUrl')
        .populate('lastModifiedBy', 'fullName username avatarUrl')
        .sort({ [sortField]: sortDir }),
      folder.ancestors?.length
        ? Folder.find({ _id: { $in: folder.ancestors }, isDeleted: false }).select('_id name')
        : Promise.resolve([]),
      // Folder-scoped activity feed (strictly omits IP/device/browser for non-superadmins!)
      ActivityLog.find({ folderId: folder._id, category: { $in: ['file', 'folder'] } })
        .select('activityCode fullName username action description targetName targetType timestamp status')
        .sort({ timestamp: -1 })
        .limit(40),
      FolderPermission.countDocuments({ folderId: folder._id }),
    ]);

    // Sort breadcrumbs in ancestor order
    const orderedCrumbs = (folder.ancestors || [])
      .map((aid) => breadcrumbs.find((b) => b._id.toString() === aid.toString()))
      .filter(Boolean);

    const enrichedSubs = await attachFolderStats(subfolders);

    return res.json({
      success: true,
      folder: { ...folder.toObject(), sharedWithCount: sharedCount },
      breadcrumbs: orderedCrumbs,
      subfolders: enrichedSubs,
      files,
      recentActivity,
      permissions: perms,
    });
  } catch (err) {
    next(err);
  }
};

exports.createFolder = async (req, res, next) => {
  try {
    const {
      name,
      description = '',
      color = '#FF6B00',
      category = 'general',
      parentId = null,
      location = null,
    } = req.body;
    let resolvedParent = null;
    let ancestors = [];
    let ownerId = req.user._id;
    let isShared = false;

    const effectiveLocation = location || (parentId ? 'current' : 'personal');

    if (effectiveLocation === 'shared') {
      let orgSharedRoot = await Folder.findOne({ isOrgSharedRoot: true, isDeleted: false });
      if (!orgSharedRoot) {
        orgSharedRoot = await Folder.create({
          name: 'Shared Projects',
          description: 'Agency-wide collaborative workspace accessible by all GROWTHPILOT team members.',
          color: '#FF6B00',
          category: 'shared',
          ownerId: req.user._id,
          parentId: null,
          ancestors: [],
          isRoot: false,
          isShared: true,
          isOrgSharedRoot: true,
          createdBy: req.user._id,
          lastModifiedBy: req.user._id,
        });
      }
      resolvedParent = orgSharedRoot;
      ancestors = [orgSharedRoot._id];
      ownerId = req.user._id;
      isShared = true;
    } else if (effectiveLocation === 'current' && parentId) {
      resolvedParent = await Folder.findOne({ _id: parentId, isDeleted: false });
      if (!resolvedParent) {
        return res.status(404).json({ success: false, message: 'Parent folder not found.' });
      }
      const perms = await resolveFolderPermissions(resolvedParent, req.user);
      if (!perms.upload && !perms.edit && !perms.isOwner && req.user.role !== 'superadmin') {
        return res.status(403).json({
          success: false,
          message: 'You do not have permission to create subfolders here.',
        });
      }
      ancestors = [...(resolvedParent.ancestors || []), resolvedParent._id];
      ownerId = resolvedParent.isOrgSharedRoot ? req.user._id : resolvedParent.ownerId;
      isShared = resolvedParent.isShared || resolvedParent.isOrgSharedRoot;
    } else {
      // Top-level personal folder defaults inside the user's root folder
      const userRoot = await ensureUserFolders(req.user);
      resolvedParent = userRoot;
      ancestors = [userRoot._id];
      ownerId = req.user._id;
      isShared = false;
    }

    const folder = await Folder.create({
      name: name.trim(),
      description: description.trim(),
      color,
      category,
      ownerId,
      parentId: resolvedParent ? resolvedParent._id : null,
      ancestors,
      isShared,
      createdBy: req.user._id,
      lastModifiedBy: req.user._id,
    });

    await logActivity({
      req,
      user: req.user,
      category: 'folder',
      action: 'FOLDER_CREATED',
      description: `${req.user.fullName} created folder "${folder.name}"${resolvedParent ? ` inside "${resolvedParent.name}"` : ''}.`,
      targetType: 'folder',
      targetId: folder._id,
      targetName: folder.name,
      folderId: resolvedParent ? resolvedParent._id : folder._id,
    });

    if (resolvedParent) {
      await notifyFolderMembers({
        folderId: resolvedParent._id,
        actorId: req.user._id,
        actorName: req.user.fullName,
        type: 'folder_create',
        severity: 'info',
        title: 'New Folder Created',
        message: `${req.user.fullName} created "${folder.name}" inside "${resolvedParent.name}".`,
      });
    }

    return res.status(201).json({
      success: true,
      message: `Folder "${folder.name}" created.`,
      folder,
    });
  } catch (err) {
    next(err);
  }
};

exports.updateFolder = async (req, res, next) => {
  try {
    const folder = await Folder.findOne({ _id: req.params.id, isDeleted: false });
    if (!folder) return res.status(404).json({ success: false, message: 'Folder not found.' });

    const perms = await resolveFolderPermissions(folder, req.user);
    if (!perms.edit && !perms.isOwner && req.user.role !== 'superadmin') {
      return res.status(403).json({ success: false, message: 'You do not have permission to edit or rename this folder.' });
    }

    const oldName = folder.name;
    const { name, description, color, category } = req.body;
    if (name && name.trim()) folder.name = name.trim();
    if (description !== undefined) folder.description = description.trim();
    if (color) folder.color = color;
    if (category) folder.category = category;
    folder.lastModifiedBy = req.user._id;
    await folder.save();

    const isRename = name && name.trim() !== oldName;
    await logActivity({
      req,
      user: req.user,
      category: 'folder',
      action: isRename ? 'FOLDER_RENAMED' : 'FOLDER_UPDATED',
      description: isRename
        ? `${req.user.fullName} renamed folder "${oldName}" to "${folder.name}".`
        : `${req.user.fullName} updated folder "${folder.name}".`,
      targetType: 'folder',
      targetId: folder._id,
      targetName: folder.name,
      folderId: folder.parentId || folder._id,
    });

    return res.json({ success: true, message: 'Folder updated.', folder });
  } catch (err) {
    next(err);
  }
};

exports.deleteFolder = async (req, res, next) => {
  try {
    const folder = await Folder.findOne({ _id: req.params.id, isDeleted: false });
    if (!folder) return res.status(404).json({ success: false, message: 'Folder not found.' });
    if (folder.isRoot || folder.isOrgSharedRoot) {
      return res.status(400).json({ success: false, message: 'Root workspace folders cannot be deleted.' });
    }

    const perms = await resolveFolderPermissions(folder, req.user);
    if (!perms.delete && !perms.isOwner && req.user.role !== 'superadmin') {
      return res.status(403).json({ success: false, message: 'You do not have permission to delete this folder.' });
    }

    // Collect this folder and all descendants
    const descendants = await Folder.find({ ancestors: folder._id, isDeleted: false }).select('_id');
    const folderIds = [folder._id, ...descendants.map((d) => d._id)];

    const files = await File.find({ folderId: { $in: folderIds }, isDeleted: false });
    // Delete actual storage blobs and adjust owner storage counters
    const storageByUser = new Map();
    for (const file of files) {
      await deleteFileFromStorage({
        provider: file.storageProvider,
        storageKey: file.storageKey,
        resourceType: file.resourceType,
      });
      const uid = file.uploadedBy.toString();
      storageByUser.set(uid, (storageByUser.get(uid) || 0) + file.size);
    }

    for (const [uid, bytes] of storageByUser.entries()) {
      await User.findByIdAndUpdate(uid, { $inc: { storageUsedBytes: -bytes } });
    }

    await Promise.all([
      File.updateMany({ folderId: { $in: folderIds } }, { $set: { isDeleted: true } }),
      Folder.updateMany({ _id: { $in: folderIds } }, { $set: { isDeleted: true } }),
      FolderPermission.deleteMany({ folderId: { $in: folderIds } }),
    ]);

    await logActivity({
      req,
      user: req.user,
      category: 'folder',
      action: 'FOLDER_DELETED',
      description: `${req.user.fullName} deleted folder "${folder.name}" (${files.length} file(s), ${descendants.length} subfolder(s)).`,
      targetType: 'folder',
      targetId: folder._id,
      targetName: folder.name,
      folderId: folder.parentId,
      status: 'warning',
    });

    if (folder.parentId) {
      await notifyFolderMembers({
        folderId: folder.parentId,
        actorId: req.user._id,
        actorName: req.user.fullName,
        type: 'file_delete',
        severity: 'warning',
        title: 'Folder Deleted',
        message: `${req.user.fullName} deleted folder "${folder.name}".`,
      });
    }

    return res.json({ success: true, message: `Folder "${folder.name}" deleted.` });
  } catch (err) {
    next(err);
  }
};

exports.getFolderPermissions = async (req, res, next) => {
  try {
    const folder = await Folder.findOne({ _id: req.params.id, isDeleted: false });
    if (!folder) return res.status(404).json({ success: false, message: 'Folder not found.' });

    const perms = await resolveFolderPermissions(folder, req.user);
    if (!perms.share && !perms.isOwner && req.user.role !== 'superadmin') {
      return res.status(403).json({ success: false, message: 'You do not have permission to manage sharing for this folder.' });
    }

    const list = await FolderPermission.find({ folderId: folder._id })
      .populate('userId', '_id fullName username email avatarUrl department designation')
      .populate('grantedBy', '_id fullName username');

    return res.json({ success: true, permissions: list });
  } catch (err) {
    next(err);
  }
};

exports.upsertFolderPermission = async (req, res, next) => {
  try {
    const { userId, permissions } = req.body;
    const folder = await Folder.findOne({ _id: req.params.id, isDeleted: false });
    if (!folder) return res.status(404).json({ success: false, message: 'Folder not found.' });

    const actorPerms = await resolveFolderPermissions(folder, req.user);
    if (!actorPerms.share && !actorPerms.isOwner && req.user.role !== 'superadmin') {
      return res.status(403).json({ success: false, message: 'You do not have permission to share this folder.' });
    }

    const targetUser = await User.findById(userId).select('_id fullName username isActive');
    if (!targetUser || !targetUser.isActive) {
      return res.status(404).json({ success: false, message: 'Target user not found or inactive.' });
    }

    const cleanPerms = {
      view: true,
      upload: Boolean(permissions?.upload),
      edit: Boolean(permissions?.edit),
      delete: Boolean(permissions?.delete),
      share: Boolean(permissions?.share),
    };

    const doc = await FolderPermission.findOneAndUpdate(
      { folderId: folder._id, userId: targetUser._id },
      {
        $set: {
          permissions: cleanPerms,
          grantedBy: req.user._id,
        },
      },
      { new: true, upsert: true }
    ).populate('userId', '_id fullName username avatarUrl department designation');

    if (!folder.isShared) {
      folder.isShared = true;
      await folder.save();
    }

    await logActivity({
      req,
      user: req.user,
      category: 'permission',
      action: 'FOLDER_SHARED',
      description: `${req.user.fullName} granted access on "${folder.name}" to ${targetUser.fullName} (@${targetUser.username}).`,
      targetType: 'folder',
      targetId: folder._id,
      targetName: folder.name,
      folderId: folder._id,
      metadata: { targetUserId: targetUser._id, permissions: cleanPerms },
    });

    await createNotification({
      recipientId: targetUser._id,
      actorId: req.user._id,
      actorName: req.user.fullName,
      type: 'folder_share',
      severity: 'success',
      title: 'Folder Shared With You',
      message: `${req.user.fullName} shared "${folder.name}" with you.`,
      link: `/folders/${folder._id}`,
      folderId: folder._id,
    });

    return res.json({ success: true, message: `Access granted to ${targetUser.fullName}.`, permission: doc });
  } catch (err) {
    next(err);
  }
};

exports.revokeFolderPermission = async (req, res, next) => {
  try {
    const folder = await Folder.findOne({ _id: req.params.id, isDeleted: false });
    if (!folder) return res.status(404).json({ success: false, message: 'Folder not found.' });

    const actorPerms = await resolveFolderPermissions(folder, req.user);
    if (!actorPerms.share && !actorPerms.isOwner && req.user.role !== 'superadmin') {
      return res.status(403).json({ success: false, message: 'You do not have permission to revoke access here.' });
    }

    const removed = await FolderPermission.findOneAndDelete({
      folderId: folder._id,
      userId: req.params.userId,
    }).populate('userId', 'fullName username');

    if (!removed) return res.status(404).json({ success: false, message: 'Permission entry not found.' });

    const remaining = await FolderPermission.countDocuments({ folderId: folder._id });
    if (remaining === 0 && !folder.isOrgSharedRoot) {
      folder.isShared = false;
      await folder.save();
    }

    await logActivity({
      req,
      user: req.user,
      category: 'permission',
      action: 'FOLDER_ACCESS_REVOKED',
      description: `${req.user.fullName} revoked "${removed.userId?.username || req.params.userId}" access from "${folder.name}".`,
      targetType: 'folder',
      targetId: folder._id,
      targetName: folder.name,
      folderId: folder._id,
      status: 'warning',
    });

    return res.json({ success: true, message: 'Folder access revoked.' });
  } catch (err) {
    next(err);
  }
};
