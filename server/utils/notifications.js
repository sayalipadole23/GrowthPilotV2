const Notification = require('../models/Notification');
const User = require('../models/User');
const FolderPermission = require('../models/FolderPermission');
const Folder = require('../models/Folder');
const { getIO } = require('../config/socket');

function mapTypeToPref(type) {
  if (['file_upload', 'upload_error'].includes(type)) return 'fileUploads';
  if (['file_edit', 'file_rename', 'file_move'].includes(type)) return 'fileEdits';
  if (type === 'file_delete') return 'fileDeletes';
  if (['folder_share', 'folder_create'].includes(type)) return 'folderShares';
  if (['security_alert', 'permission_change', 'user_registered', 'password_reset_request'].includes(type)) {
    return 'securityAlerts';
  }
  return null;
}

async function createNotification({
  recipientId,
  actorId = null,
  actorName = 'GROWTHPILOT System',
  type,
  severity = 'info',
  title,
  message,
  link = '/notifications',
  folderId = null,
  fileId = null,
  force = false,
}) {
  try {
    if (!force) {
      const recipient = await User.findById(recipientId).select('notificationPreferences isActive');
      if (!recipient || !recipient.isActive) return null;
      const prefKey = mapTypeToPref(type);
      if (prefKey && recipient.notificationPreferences?.[prefKey] === false) {
        return null;
      }
    }

    const notif = await Notification.create({
      recipientId,
      actorId,
      actorName,
      type,
      severity,
      title,
      message,
      link,
      folderId,
      fileId,
    });

    const io = getIO();
    if (io) {
      io.to(`user:${recipientId.toString()}`).emit('notification:new', notif);
    }
    return notif;
  } catch (err) {
    console.error('[NOTIFY] Error creating notification:', err.message);
    return null;
  }
}

async function notifySuperadmins({ actorId = null, actorName = 'System', type, severity = 'warning', title, message, link = '/superadmin/security' }) {
  const admins = await User.find({ role: 'superadmin', isActive: true }).select('_id');
  await Promise.all(
    admins.map((a) =>
      createNotification({
        recipientId: a._id,
        actorId,
        actorName,
        type,
        severity,
        title,
        message,
        link,
        force: true,
      })
    )
  );
}

async function notifyFolderMembers({
  folderId,
  actorId,
  actorName,
  type,
  severity = 'info',
  title,
  message,
  fileId = null,
}) {
  const folder = await Folder.findById(folderId).select('ownerId ancestors');
  if (!folder) return;

  const recipientSet = new Set();
  if (folder.ownerId) recipientSet.add(folder.ownerId.toString());

  const folderChain = [folderId, ...(folder.ancestors || [])];
  const perms = await FolderPermission.find({
    folderId: { $in: folderChain },
    'permissions.view': true,
  }).select('userId');

  perms.forEach((p) => recipientSet.add(p.userId.toString()));

  // Do not notify the person who performed the action
  if (actorId) recipientSet.delete(actorId.toString());

  const link = `/folders/${folderId.toString()}`;
  await Promise.all(
    Array.from(recipientSet).map((rid) =>
      createNotification({
        recipientId: rid,
        actorId,
        actorName,
        type,
        severity,
        title,
        message,
        link,
        folderId,
        fileId,
      })
    )
  );
}

async function notifyAllTeam({
  actorId = null,
  actorName = 'GROWTHPILOT System',
  type = 'file_edit',
  severity = 'info',
  title,
  message,
  link = '/client-requirements',
}) {
  const members = await User.find({ isActive: true }).select('_id');
  const actorStr = actorId ? actorId.toString() : null;
  await Promise.all(
    members
      .filter((m) => !actorStr || m._id.toString() !== actorStr)
      .map((m) =>
        createNotification({
          recipientId: m._id,
          actorId,
          actorName,
          type,
          severity,
          title,
          message,
          link,
          force: true,
        })
      )
  );
}

module.exports = {
  createNotification,
  notifySuperadmins,
  notifyFolderMembers,
  notifyAllTeam,
};
