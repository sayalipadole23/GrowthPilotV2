const ActivityLog = require('../models/ActivityLog');
const { parseDeviceInfo } = require('./deviceParser');
const { getIO } = require('../config/socket');

async function logActivity({
  req,
  user = null,
  fallbackIdentity = {},
  category,
  action,
  description,
  targetType = 'system',
  targetId = null,
  targetName = '',
  folderId = null,
  status = 'success',
  metadata = {},
}) {
  try {
    const info = req
      ? parseDeviceInfo(req)
      : { ipAddress: 'system', device: 'Server', browser: 'System', os: 'Server', userAgent: '' };

    const doc = await ActivityLog.create({
      userId: user?._id || user?.id || null,
      userCode: user?.userCode || fallbackIdentity.userCode || '',
      fullName: user?.fullName || fallbackIdentity.fullName || 'Unknown User',
      username: user?.username || fallbackIdentity.username || 'unknown',
      email: user?.email || fallbackIdentity.email || '',
      category,
      action,
      description,
      targetType,
      targetId,
      targetName,
      folderId,
      ipAddress: info.ipAddress,
      device: info.device,
      browser: info.browser,
      os: info.os,
      userAgent: info.userAgent,
      status,
      metadata,
      timestamp: new Date(),
    });

    const io = getIO();
    if (io) {
      io.to('role:superadmin').emit('activity:new', {
        _id: doc._id,
        activityCode: doc.activityCode,
        fullName: doc.fullName,
        username: doc.username,
        category: doc.category,
        action: doc.action,
        description: doc.description,
        targetName: doc.targetName,
        status: doc.status,
        ipAddress: doc.ipAddress,
        timestamp: doc.timestamp,
      });

      if (folderId && ['file', 'folder'].includes(category)) {
        io.to(`folder:${folderId.toString()}`).emit('folder:activity', {
          _id: doc._id,
          fullName: doc.fullName,
          username: doc.username,
          action: doc.action,
          description: doc.description,
          targetName: doc.targetName,
          targetType: doc.targetType,
          timestamp: doc.timestamp,
        });
      }
    }

    return doc;
  } catch (err) {
    console.error('[AUDIT] Failed to record activity log:', err.message);
    return null;
  }
}

module.exports = { logActivity };
