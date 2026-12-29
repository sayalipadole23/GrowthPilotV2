const fs = require('fs');
const path = require('path');
const ClientRequirement = require('../models/ClientRequirement');
const {
  uploadFileToStorage,
  deleteFileFromStorage,
  getSignedCloudUrl,
  resolveSafeLocalPath,
} = require('../config/storage');
const { detectFileCategory, sanitizeDisplayName } = require('../utils/fileHelpers');
const { logActivity } = require('../utils/auditLogger');
const { notifyAllTeam } = require('../utils/notifications');
const { getIO } = require('../config/socket');

function parseSafeUrl(raw = '') {
  const trimmed = String(raw).trim();
  const withScheme = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const parsed = new URL(withScheme);
    if (!['http:', 'https:'].includes(parsed.protocol)) return null;
    return { href: parsed.href, domain: parsed.hostname.replace(/^www\./i, '') };
  } catch {
    return null;
  }
}

function makeUpdateEntry(user, updateType, message) {
  return {
    updateType,
    message,
    authorId: user._id,
    authorName: user.fullName,
    authorUsername: user.username,
    authorRole: user.role,
    authorAvatarUrl: user.avatarUrl || '',
    createdAt: new Date(),
  };
}

function emitRequirementChanged(action, requirementId) {
  const io = getIO();
  if (io) {
    io.emit('requirement:changed', { action, requirementId: requirementId?.toString() });
  }
}

function populateReq(query) {
  return query
    .populate('createdBy', 'fullName username avatarUrl role department')
    .populate('lastUpdatedBy', 'fullName username avatarUrl role department');
}

exports.listRequirements = async (req, res, next) => {
  try {
    const { search = '', status = 'all', priority = 'all' } = req.query;
    const filter = { isDeleted: false };

    if (status && status !== 'all') filter.status = status;
    if (priority && priority !== 'all') filter.priority = priority;
    if (search.trim()) {
      const rx = { $regex: search.trim(), $options: 'i' };
      filter.$or = [{ clientName: rx }, { projectTitle: rx }, { description: rx }, { reqCode: rx }, { deliverables: rx }];
    }

    const requirements = await populateReq(ClientRequirement.find(filter).sort({ updatedAt: -1 }).limit(200));

    const summary = {
      total: requirements.length,
      inProgress: requirements.filter((r) => r.status === 'in-progress').length,
      urgentHigh: requirements.filter((r) => ['urgent', 'high'].includes(r.priority) && r.status !== 'completed').length,
      completed: requirements.filter((r) => r.status === 'completed').length,
    };

    return res.json({ success: true, requirements, summary });
  } catch (err) {
    next(err);
  }
};

exports.getRequirement = async (req, res, next) => {
  try {
    const item = await populateReq(ClientRequirement.findOne({ _id: req.params.id, isDeleted: false }));
    if (!item) return res.status(404).json({ success: false, message: 'Client requirement not found.' });
    return res.json({ success: true, requirement: item });
  } catch (err) {
    next(err);
  }
};

exports.createRequirement = async (req, res, next) => {
  try {
    const { clientName, projectTitle, description = '', deliverables = '', priority = 'medium', status = 'new', dueDate = null } = req.body;

    const cleanDeliverables = (Array.isArray(deliverables) ? deliverables : String(deliverables).split(','))
      .map((d) => String(d).trim())
      .filter(Boolean)
      .slice(0, 20);

    const doc = await ClientRequirement.create({
      clientName: clientName.trim(),
      projectTitle: projectTitle.trim(),
      description: description.trim(),
      deliverables: cleanDeliverables,
      priority,
      status,
      dueDate: dueDate ? new Date(dueDate) : null,
      createdBy: req.user._id,
      lastUpdatedBy: req.user._id,
      updates: [
        makeUpdateEntry(req.user, 'created', `Created requirement brief for ${clientName.trim()} — "${projectTitle.trim()}".`),
      ],
    });

    await logActivity({
      req,
      user: req.user,
      category: 'file',
      action: 'REQUIREMENT_CREATED',
      description: `${req.user.fullName} added client requirement "${doc.projectTitle}" for ${doc.clientName}.`,
      targetType: 'system',
      targetId: doc._id,
      targetName: `${doc.clientName} — ${doc.projectTitle}`,
    });

    await notifyAllTeam({
      actorId: req.user._id,
      actorName: req.user.fullName,
      type: 'file_upload',
      severity: 'info',
      title: `New Client Requirement: ${doc.clientName}`,
      message: `${req.user.fullName} posted "${doc.projectTitle}" (${doc.priority.toUpperCase()}).`,
      link: '/client-requirements',
    });

    emitRequirementChanged('created', doc._id);
    const populated = await populateReq(ClientRequirement.findById(doc._id));
    return res.status(201).json({ success: true, message: 'Client requirement published to the team!', requirement: populated });
  } catch (err) {
    next(err);
  }
};

exports.updateRequirement = async (req, res, next) => {
  try {
    const doc = await ClientRequirement.findOne({ _id: req.params.id, isDeleted: false });
    if (!doc) return res.status(404).json({ success: false, message: 'Client requirement not found.' });

    const { clientName, projectTitle, description, deliverables, priority, status, dueDate } = req.body;
    const changes = [];

    if (clientName && clientName.trim() !== doc.clientName) {
      changes.push(`client "${doc.clientName}" → "${clientName.trim()}"`);
      doc.clientName = clientName.trim();
    }
    if (projectTitle && projectTitle.trim() !== doc.projectTitle) {
      changes.push(`title → "${projectTitle.trim()}"`);
      doc.projectTitle = projectTitle.trim();
    }
    if (description !== undefined && description.trim() !== doc.description) {
      changes.push('updated requirement brief');
      doc.description = description.trim();
    }
    if (deliverables !== undefined) {
      doc.deliverables = (Array.isArray(deliverables) ? deliverables : String(deliverables).split(','))
        .map((d) => String(d).trim())
        .filter(Boolean)
        .slice(0, 20);
      changes.push('updated deliverables');
    }
    if (priority && priority !== doc.priority) {
      changes.push(`priority ${doc.priority.toUpperCase()} → ${priority.toUpperCase()}`);
      doc.priority = priority;
    }
    let statusChanged = false;
    if (status && status !== doc.status) {
      changes.push(`status ${doc.status.toUpperCase()} → ${status.toUpperCase()}`);
      doc.status = status;
      statusChanged = true;
    }
    if (dueDate !== undefined) {
      doc.dueDate = dueDate ? new Date(dueDate) : null;
      changes.push('updated due date');
    }

    doc.lastUpdatedBy = req.user._id;
    doc.updates.push(
      makeUpdateEntry(
        req.user,
        statusChanged ? 'status_change' : 'edit',
        changes.length ? `Updated requirement: ${changes.join(', ')}.` : 'Saved requirement updates.'
      )
    );
    await doc.save();

    await logActivity({
      req,
      user: req.user,
      category: 'file',
      action: 'REQUIREMENT_UPDATED',
      description: `${req.user.fullName} updated client requirement "${doc.clientName} — ${doc.projectTitle}"${changes.length ? ` (${changes.join(', ')})` : ''}.`,
      targetType: 'system',
      targetId: doc._id,
      targetName: `${doc.clientName} — ${doc.projectTitle}`,
    });

    await notifyAllTeam({
      actorId: req.user._id,
      actorName: req.user.fullName,
      type: 'file_edit',
      severity: 'info',
      title: `Client Requirement Updated: ${doc.clientName}`,
      message: `${req.user.fullName} updated "${doc.projectTitle}"${changes.length ? ` (${changes.join(', ')})` : ''}.`,
      link: '/client-requirements',
    });

    emitRequirementChanged('updated', doc._id);
    const populated = await populateReq(ClientRequirement.findById(doc._id));
    return res.json({ success: true, message: 'Requirement updated for everyone!', requirement: populated });
  } catch (err) {
    next(err);
  }
};

exports.addUpdateComment = async (req, res, next) => {
  try {
    const doc = await ClientRequirement.findOne({ _id: req.params.id, isDeleted: false });
    if (!doc) return res.status(404).json({ success: false, message: 'Client requirement not found.' });

    const message = String(req.body.message || '').trim();
    if (!message) return res.status(400).json({ success: false, message: 'Please enter an update message.' });

    doc.updates.push(makeUpdateEntry(req.user, 'comment', message));
    doc.lastUpdatedBy = req.user._id;
    await doc.save();

    await logActivity({
      req,
      user: req.user,
      category: 'file',
      action: 'REQUIREMENT_COMMENT_ADDED',
      description: `${req.user.fullName} posted an update on "${doc.clientName} — ${doc.projectTitle}".`,
      targetType: 'system',
      targetId: doc._id,
      targetName: `${doc.clientName} — ${doc.projectTitle}`,
    });

    await notifyAllTeam({
      actorId: req.user._id,
      actorName: req.user.fullName,
      type: 'file_edit',
      severity: 'info',
      title: `Update on ${doc.clientName}`,
      message: `${req.user.fullName}: ${message.slice(0, 140)}`,
      link: '/client-requirements',
    });

    emitRequirementChanged('comment', doc._id);
    const populated = await populateReq(ClientRequirement.findById(doc._id));
    return res.status(201).json({ success: true, message: 'Update posted to team!', requirement: populated });
  } catch (err) {
    next(err);
  }
};

exports.uploadAttachments = async (req, res, next) => {
  const uploadedFiles = req.files || [];
  try {
    const doc = await ClientRequirement.findOne({ _id: req.params.id, isDeleted: false });
    if (!doc) {
      uploadedFiles.forEach((f) => fs.promises.unlink(f.path).catch(() => {}));
      return res.status(404).json({ success: false, message: 'Client requirement not found.' });
    }
    if (!uploadedFiles.length) {
      return res.status(400).json({ success: false, message: 'No files selected.' });
    }

    const now = new Date();
    const names = [];

    for (const raw of uploadedFiles) {
      const ext = path.extname(raw.originalname).toLowerCase();
      const stored = await uploadFileToStorage({
        tempFilePath: raw.path,
        originalName: raw.originalname,
        mimeType: raw.mimetype,
        folderPrefix: `requirements/${now.getUTCFullYear()}/${String(now.getUTCMonth() + 1).padStart(2, '0')}`,
      });

      const cleanName = sanitizeDisplayName(raw.originalname);
      names.push(cleanName);
      doc.attachments.push({
        name: cleanName,
        originalName: raw.originalname,
        extension: ext,
        mimeType: raw.mimetype,
        category: detectFileCategory(ext, raw.mimetype),
        size: stored.size || raw.size,
        storageProvider: stored.provider,
        storageKey: stored.storageKey,
        resourceType: stored.resourceType,
        uploadedBy: req.user._id,
        uploadedByName: req.user.fullName,
        uploadedAt: now,
      });
    }

    doc.updates.push(
      makeUpdateEntry(req.user, 'file_upload', `Uploaded ${names.length} file(s): ${names.join(', ')}.`)
    );
    doc.lastUpdatedBy = req.user._id;
    await doc.save();

    await logActivity({
      req,
      user: req.user,
      category: 'file',
      action: 'REQUIREMENT_FILE_UPLOADED',
      description: `${req.user.fullName} uploaded ${names.join(', ')} to client requirement "${doc.clientName}".`,
      targetType: 'file',
      targetId: doc._id,
      targetName: doc.clientName,
    });

    await notifyAllTeam({
      actorId: req.user._id,
      actorName: req.user.fullName,
      type: 'file_upload',
      severity: 'info',
      title: `New File on ${doc.clientName}`,
      message: `${req.user.fullName} uploaded ${names.join(', ')} to "${doc.projectTitle}".`,
      link: '/client-requirements',
    });

    emitRequirementChanged('attachment_added', doc._id);
    const populated = await populateReq(ClientRequirement.findById(doc._id));
    return res.status(201).json({ success: true, message: `${names.length} file(s) shared with the team!`, requirement: populated });
  } catch (err) {
    uploadedFiles.forEach((f) => f.path && fs.existsSync(f.path) && fs.promises.unlink(f.path).catch(() => {}));
    next(err);
  }
};

exports.addLinkAttachment = async (req, res, next) => {
  try {
    const doc = await ClientRequirement.findOne({ _id: req.params.id, isDeleted: false });
    if (!doc) return res.status(404).json({ success: false, message: 'Client requirement not found.' });

    const parsed = parseSafeUrl(req.body.url);
    if (!parsed) {
      return res.status(400).json({ success: false, message: 'Please provide a valid http:// or https:// URL.' });
    }

    const title = sanitizeDisplayName(req.body.title);
    doc.attachments.push({
      name: title,
      originalName: parsed.href,
      extension: '.link',
      mimeType: 'text/x-uri',
      category: 'link',
      size: 0,
      storageProvider: 'external',
      storageKey: `external:${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      externalUrl: parsed.href,
      linkDomain: parsed.domain,
      resourceType: 'raw',
      uploadedBy: req.user._id,
      uploadedByName: req.user.fullName,
      uploadedAt: new Date(),
    });

    doc.updates.push(makeUpdateEntry(req.user, 'link_added', `Added link "${title}" (${parsed.domain}).`));
    doc.lastUpdatedBy = req.user._id;
    await doc.save();

    await notifyAllTeam({
      actorId: req.user._id,
      actorName: req.user.fullName,
      type: 'file_upload',
      severity: 'info',
      title: `New Link on ${doc.clientName}`,
      message: `${req.user.fullName} added link "${title}" to "${doc.projectTitle}".`,
      link: '/client-requirements',
    });

    emitRequirementChanged('link_added', doc._id);
    const populated = await populateReq(ClientRequirement.findById(doc._id));
    return res.status(201).json({ success: true, message: 'Link added & visible to everyone!', requirement: populated });
  } catch (err) {
    next(err);
  }
};

exports.streamAttachment = async (req, res, next) => {
  try {
    const doc = await ClientRequirement.findOne({ _id: req.params.id, isDeleted: false });
    if (!doc) return res.status(404).json({ success: false, message: 'Requirement not found.' });
    const att = doc.attachments.id(req.params.attId);
    if (!att) return res.status(404).json({ success: false, message: 'Attachment not found.' });

    if (att.storageProvider === 'external' && att.externalUrl) {
      const safe = parseSafeUrl(att.externalUrl);
      if (safe) return res.redirect(safe.href);
      return res.status(400).json({ success: false, message: 'Invalid external URL.' });
    }

    if (att.storageProvider !== 'local') {
      const signed = await getSignedCloudUrl({
        provider: att.storageProvider,
        storageKey: att.storageKey,
        resourceType: att.resourceType,
        download: false,
        originalName: att.name,
      });
      if (signed) return res.redirect(signed);
    }

    const filePath = resolveSafeLocalPath(att.storageKey);
    if (!fs.existsSync(filePath)) return res.status(404).json({ success: false, message: 'File missing on server.' });

    const stat = fs.statSync(filePath);
    res.setHeader('Content-Type', att.mimeType || 'application/octet-stream');
    res.setHeader('Accept-Ranges', 'bytes');
    res.setHeader('X-Content-Type-Options', 'nosniff');

    const range = req.headers.range;
    if (range) {
      const parts = range.replace(/bytes=/, '').split('-');
      const start = parseInt(parts[0], 10);
      const end = parts[1] ? parseInt(parts[1], 10) : stat.size - 1;
      if (start >= stat.size || end >= stat.size || start > end) {
        res.status(416).setHeader('Content-Range', `bytes */${stat.size}`);
        return res.end();
      }
      res.writeHead(206, {
        'Content-Range': `bytes ${start}-${end}/${stat.size}`,
        'Content-Length': end - start + 1,
      });
      return fs.createReadStream(filePath, { start, end }).pipe(res);
    }

    res.setHeader('Content-Length', stat.size);
    return fs.createReadStream(filePath).pipe(res);
  } catch (err) {
    next(err);
  }
};

exports.downloadAttachment = async (req, res, next) => {
  try {
    const doc = await ClientRequirement.findOne({ _id: req.params.id, isDeleted: false });
    if (!doc) return res.status(404).json({ success: false, message: 'Requirement not found.' });
    const att = doc.attachments.id(req.params.attId);
    if (!att) return res.status(404).json({ success: false, message: 'Attachment not found.' });

    if (att.storageProvider === 'external' && att.externalUrl) {
      const safe = parseSafeUrl(att.externalUrl);
      if (safe) return res.redirect(safe.href);
      return res.status(400).json({ success: false, message: 'Invalid external URL.' });
    }

    const filePath = resolveSafeLocalPath(att.storageKey);
    if (!fs.existsSync(filePath)) return res.status(404).json({ success: false, message: 'File missing on server.' });
    return res.download(filePath, sanitizeDisplayName(att.name));
  } catch (err) {
    next(err);
  }
};

exports.deleteAttachment = async (req, res, next) => {
  try {
    const doc = await ClientRequirement.findOne({ _id: req.params.id, isDeleted: false });
    if (!doc) return res.status(404).json({ success: false, message: 'Requirement not found.' });
    const att = doc.attachments.id(req.params.attId);
    if (!att) return res.status(404).json({ success: false, message: 'Attachment not found.' });

    if (att.storageProvider !== 'external') {
      await deleteFileFromStorage({
        provider: att.storageProvider,
        storageKey: att.storageKey,
        resourceType: att.resourceType,
      });
    }

    const removedName = att.name;
    att.deleteOne();
    doc.updates.push(makeUpdateEntry(req.user, 'file_deleted', `Deleted attachment "${removedName}".`));
    doc.lastUpdatedBy = req.user._id;
    await doc.save();

    await logActivity({
      req,
      user: req.user,
      category: 'file',
      action: 'REQUIREMENT_ATTACHMENT_DELETED',
      description: `${req.user.fullName} deleted attachment "${removedName}" from client requirement "${doc.clientName} — ${doc.projectTitle}".`,
      targetType: 'file',
      targetId: doc._id,
      targetName: removedName,
      status: 'warning',
    });

    emitRequirementChanged('attachment_deleted', doc._id);
    const populated = await populateReq(ClientRequirement.findById(doc._id));
    return res.json({ success: true, message: `"${removedName}" deleted.`, requirement: populated });
  } catch (err) {
    next(err);
  }
};

exports.deleteRequirement = async (req, res, next) => {
  try {
    const doc = await ClientRequirement.findOne({ _id: req.params.id, isDeleted: false });
    if (!doc) return res.status(404).json({ success: false, message: 'Client requirement not found.' });

    for (const att of doc.attachments) {
      if (att.storageProvider !== 'external') {
        await deleteFileFromStorage({
          provider: att.storageProvider,
          storageKey: att.storageKey,
          resourceType: att.resourceType,
        });
      }
    }

    doc.isDeleted = true;
    await doc.save();

    await logActivity({
      req,
      user: req.user,
      category: 'file',
      action: 'REQUIREMENT_DELETED',
      description: `${req.user.fullName} deleted client requirement "${doc.clientName} — ${doc.projectTitle}".`,
      targetType: 'system',
      targetId: doc._id,
      targetName: `${doc.clientName} — ${doc.projectTitle}`,
      status: 'warning',
    });

    emitRequirementChanged('deleted', doc._id);
    return res.json({ success: true, message: 'Client requirement deleted.' });
  } catch (err) {
    next(err);
  }
};
