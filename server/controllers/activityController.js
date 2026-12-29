const mongoose = require('mongoose');
const ActivityLog = require('../models/ActivityLog');
const Session = require('../models/Session');
const User = require('../models/User');
const File = require('../models/File');
const Folder = require('../models/Folder');
const { toCsv } = require('../utils/csvExport');
const { logActivity } = require('../utils/auditLogger');
const env = require('../config/env');

function buildLogFilter(query = {}) {
  const {
    username = '',
    category = '',
    action = '',
    status = '',
    ipAddress = '',
    userId = '',
    startDate = '',
    endDate = '',
    search = '',
  } = query;

  const filter = {};
  if (username.trim()) filter.username = { $regex: username.trim(), $options: 'i' };
  if (category && category !== 'all') filter.category = category;
  if (action.trim()) filter.action = { $regex: action.trim(), $options: 'i' };
  if (status && ['success', 'failed', 'warning'].includes(status)) filter.status = status;
  if (ipAddress.trim()) filter.ipAddress = { $regex: ipAddress.trim(), $options: 'i' };
  if (userId && mongoose.Types.ObjectId.isValid(userId)) {
    filter.userId = new mongoose.Types.ObjectId(userId);
  }
  if (startDate || endDate) {
    filter.timestamp = {};
    if (startDate) filter.timestamp.$gte = new Date(startDate);
    if (endDate) {
      const end = new Date(endDate);
      end.setHours(23, 59, 59, 999);
      filter.timestamp.$lte = end;
    }
  }
  if (search.trim()) {
    filter.$or = [
      { fullName: { $regex: search.trim(), $options: 'i' } },
      { username: { $regex: search.trim(), $options: 'i' } },
      { description: { $regex: search.trim(), $options: 'i' } },
      { targetName: { $regex: search.trim(), $options: 'i' } },
      { ipAddress: { $regex: search.trim(), $options: 'i' } },
      { activityCode: { $regex: search.trim(), $options: 'i' } },
    ];
  }
  return filter;
}

exports.getActivityLogs = async (req, res, next) => {
  try {
    const filter = buildLogFilter(req.query);
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(100, Number(req.query.limit) || 30);
    const skip = (page - 1) * limit;

    const [logs, total] = await Promise.all([
      ActivityLog.find(filter).sort({ timestamp: -1 }).skip(skip).limit(limit).lean(),
      ActivityLog.countDocuments(filter),
    ]);

    return res.json({
      success: true,
      logs,
      pagination: { total, page, limit, pages: Math.ceil(total / limit) || 1 },
    });
  } catch (err) {
    next(err);
  }
};

exports.exportActivityLogsCsv = async (req, res, next) => {
  try {
    const filter = buildLogFilter(req.query);
    const logs = await ActivityLog.find(filter).sort({ timestamp: -1 }).limit(5000).lean();

    const csv = toCsv(
      [
        { label: 'Activity ID', key: 'activityCode' },
        { label: 'Timestamp (UTC)', value: (r) => new Date(r.timestamp).toISOString() },
        { label: 'User Code', key: 'userCode' },
        { label: 'Full Name', key: 'fullName' },
        { label: 'Username', key: 'username' },
        { label: 'Email', key: 'email' },
        { label: 'Category', key: 'category' },
        { label: 'Action', key: 'action' },
        { label: 'Description', key: 'description' },
        { label: 'Target Name', key: 'targetName' },
        { label: 'Status', key: 'status' },
        { label: 'IP Address', key: 'ipAddress' },
        { label: 'Device', key: 'device' },
        { label: 'Browser', key: 'browser' },
        { label: 'OS', key: 'os' },
      ],
      logs
    );

    const filename = `growthpilot-audit-logs-${new Date().toISOString().slice(0, 10)}.csv`;
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    return res.send(csv);
  } catch (err) {
    next(err);
  }
};

exports.getSecurityOverview = async (req, res, next) => {
  try {
    const last30d = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    const last24h = new Date(Date.now() - 24 * 60 * 60 * 1000);

    const [
      successfulLogins,
      failedLogins,
      activeSessionsList,
      recentlyActiveUsers,
      unusualLogins,
      recentDeletions,
      recentPermissionChanges,
      loginTrendAgg,
    ] = await Promise.all([
      ActivityLog.countDocuments({ action: 'LOGIN_SUCCESS', timestamp: { $gte: last30d } }),
      ActivityLog.countDocuments({ action: 'LOGIN_FAILED', timestamp: { $gte: last30d } }),
      Session.find({ isActive: true, revokedAt: null, expiresAt: { $gt: new Date() } })
        .populate('userId', 'fullName username email role avatarUrl userCode')
        .sort({ lastActiveAt: -1 })
        .limit(50)
        .lean(),
      User.find({ lastLoginAt: { $gte: last24h } })
        .select('fullName username email role lastLoginAt lastLoginIp avatarUrl')
        .sort({ lastLoginAt: -1 })
        .limit(20),
      ActivityLog.find({
        $or: [
          { action: 'LOGIN_FAILED' },
          { action: 'LOGIN_BLOCKED_LOCKED' },
          { action: 'UNAUTHORIZED_FOLDER_ACCESS' },
          { action: 'LOGIN_SUCCESS', status: 'warning' },
        ],
      })
        .sort({ timestamp: -1 })
        .limit(25)
        .lean(),
      ActivityLog.find({ action: { $in: ['FILE_DELETED', 'FOLDER_DELETED'] } })
        .sort({ timestamp: -1 })
        .limit(20)
        .lean(),
      ActivityLog.find({ category: 'permission' })
        .sort({ timestamp: -1 })
        .limit(20)
        .lean(),
      ActivityLog.aggregate([
        {
          $match: {
            action: { $in: ['LOGIN_SUCCESS', 'LOGIN_FAILED'] },
            timestamp: { $gte: new Date(Date.now() - 14 * 24 * 60 * 60 * 1000) },
          },
        },
        {
          $group: {
            _id: {
              day: { $dateToString: { format: '%Y-%m-%d', date: '$timestamp' } },
              action: '$action',
            },
            count: { $sum: 1 },
          },
        },
        { $sort: { '_id.day': 1 } },
      ]),
    ]);

    const trendMap = new Map();
    for (let i = 13; i >= 0; i--) {
      const d = new Date(Date.now() - i * 86400000).toISOString().slice(0, 10);
      trendMap.set(d, { date: d.slice(5), success: 0, failed: 0 });
    }
    loginTrendAgg.forEach((row) => {
      const entry = trendMap.get(row._id.day);
      if (entry) {
        if (row._id.action === 'LOGIN_SUCCESS') entry.success = row.count;
        if (row._id.action === 'LOGIN_FAILED') entry.failed = row.count;
      }
    });

    return res.json({
      success: true,
      summary: {
        totalLoginAttempts: successfulLogins + failedLogins,
        successfulLogins,
        failedLogins,
        activeSessions: activeSessionsList.length,
        unusualEventCount: unusualLogins.length,
      },
      loginTrend: Array.from(trendMap.values()),
      activeSessions: activeSessionsList,
      recentlyActiveUsers,
      unusualLogins,
      recentDeletions,
      recentPermissionChanges,
    });
  } catch (err) {
    next(err);
  }
};

exports.forceRevokeSession = async (req, res, next) => {
  try {
    const session = await Session.findById(req.params.id).populate('userId', 'username fullName');
    if (!session) return res.status(404).json({ success: false, message: 'Session not found.' });
    session.isActive = false;
    session.revokedAt = new Date();
    await session.save();
    await logActivity({
      req,
      user: req.user,
      category: 'security',
      action: 'SESSION_REVOKED_BY_ADMIN',
      description: `Superadmin "${req.user.username}" terminated active session for "${session.userId?.username || 'user'}".`,
      targetType: 'session',
      targetId: session._id,
      status: 'warning',
    });
    return res.json({ success: true, message: `Session for ${session.userId?.username || 'user'} terminated.` });
  } catch (err) {
    next(err);
  }
};

exports.getStorageOverview = async (req, res, next) => {
  try {
    const [byCategory, byUser, largestFiles, totals] = await Promise.all([
      File.aggregate([
        { $match: { isDeleted: false } },
        { $group: { _id: '$category', count: { $sum: 1 }, size: { $sum: '$size' } } },
        { $sort: { size: -1 } },
      ]),
      File.aggregate([
        { $match: { isDeleted: false } },
        { $group: { _id: '$uploadedBy', count: { $sum: 1 }, size: { $sum: '$size' } } },
        { $lookup: { from: 'users', localField: '_id', foreignField: '_id', as: 'user' } },
        { $unwind: '$user' },
        {
          $project: {
            _id: 1,
            count: 1,
            size: 1,
            fullName: '$user.fullName',
            username: '$user.username',
            avatarUrl: '$user.avatarUrl',
          },
        },
        { $sort: { size: -1 } },
      ]),
      File.find({ isDeleted: false })
        .populate('uploadedBy', 'fullName username')
        .populate('folderId', 'name')
        .sort({ size: -1 })
        .limit(15),
      File.aggregate([
        { $match: { isDeleted: false } },
        { $group: { _id: null, totalFiles: { $sum: 1 }, totalBytes: { $sum: '$size' } } },
      ]),
    ]);

    const folderCount = await Folder.countDocuments({ isDeleted: false });

    return res.json({
      success: true,
      storageProvider: env.STORAGE_PROVIDER,
      maxFileSizeMb: env.MAX_FILE_SIZE_MB,
      totalFiles: totals[0]?.totalFiles || 0,
      totalBytes: totals[0]?.totalBytes || 0,
      totalFolders: folderCount,
      byCategory,
      byUser,
      largestFiles,
    });
  } catch (err) {
    next(err);
  }
};
