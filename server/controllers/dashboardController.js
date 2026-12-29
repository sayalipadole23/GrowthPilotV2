const mongoose = require('mongoose');
const User = require('../models/User');
const File = require('../models/File');
const Folder = require('../models/Folder');
const ActivityLog = require('../models/ActivityLog');
const Notification = require('../models/Notification');
const Session = require('../models/Session');
const { getAccessibleFolderIds } = require('../utils/fileHelpers');

const MONTH_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

exports.getDashboard = async (req, res, next) => {
  try {
    const now = new Date();
    const year = now.getUTCFullYear();
    const month = now.getUTCMonth() + 1;

    if (req.user.role === 'superadmin') {
      const [
        totalUsers,
        activeUsers,
        totalFiles,
        totalFolders,
        monthlyUploads,
        activeSessions,
        storageAgg,
        categoryAgg,
        monthlyTrendAgg,
        mostActiveAgg,
        recentActivities,
        recentFiles,
      ] = await Promise.all([
        User.countDocuments({}),
        User.countDocuments({ isActive: true }),
        File.countDocuments({ isDeleted: false }),
        Folder.countDocuments({ isDeleted: false }),
        File.countDocuments({ uploadYear: year, uploadMonth: month, isDeleted: false }),
        Session.countDocuments({ isActive: true, revokedAt: null, expiresAt: { $gt: now } }),
        File.aggregate([{ $match: { isDeleted: false } }, { $group: { _id: null, bytes: { $sum: '$size' } } }]),
        File.aggregate([
          { $match: { isDeleted: false } },
          { $group: { _id: '$category', count: { $sum: 1 }, size: { $sum: '$size' } } },
        ]),
        File.aggregate([
          { $match: { uploadYear: year, isDeleted: false } },
          { $group: { _id: '$uploadMonth', uploads: { $sum: 1 }, size: { $sum: '$size' } } },
          { $sort: { _id: 1 } },
        ]),
        ActivityLog.aggregate([
          { $match: { userId: { $ne: null }, timestamp: { $gte: new Date(Date.now() - 30 * 86400000) } } },
          { $group: { _id: '$userId', actions: { $sum: 1 }, fullName: { $first: '$fullName' }, username: { $first: '$username' } } },
          { $sort: { actions: -1 } },
          { $limit: 5 },
        ]),
        ActivityLog.find({}).sort({ timestamp: -1 }).limit(12).lean(),
        File.find({ isDeleted: false })
          .populate('uploadedBy', 'fullName username avatarUrl')
          .populate('folderId', 'name')
          .sort({ createdAt: -1 })
          .limit(6),
      ]);

      const trendMap = new Map(monthlyTrendAgg.map((m) => [m._id, m]));
      const monthlyChart = MONTH_SHORT.map((name, idx) => ({
        month: name,
        uploads: trendMap.get(idx + 1)?.uploads || 0,
        sizeMb: Number(((trendMap.get(idx + 1)?.size || 0) / (1024 * 1024)).toFixed(2)),
      }));

      return res.json({
        success: true,
        role: 'superadmin',
        stats: {
          totalUsers,
          activeUsers,
          totalProjects: totalFiles,
          totalFiles,
          totalFolders,
          monthlyUploads,
          activeSessions,
          storageUsedBytes: storageAgg[0]?.bytes || 0,
        },
        categoryBreakdown: categoryAgg,
        monthlyChart,
        mostActiveUsers: mostActiveAgg,
        recentActivities,
        recentFiles,
      });
    }

    // Admin / Team Member overview (strictly scoped to own & accessible folders, NO global logs or IPs)
    const accessible = await getAccessibleFolderIds(req.user);
    const accessibleObjectIds = (accessible || []).map((id) => new mongoose.Types.ObjectId(id));

    const [
      myFoldersCount,
      myFilesCount,
      myStorageAgg,
      myMonthlyCount,
      recentUploads,
      recentlyEdited,
      recentNotifications,
      monthlyTrendAgg,
      categoryAgg,
    ] = await Promise.all([
      Folder.countDocuments({ ownerId: req.user._id, isDeleted: false }),
      File.countDocuments({ uploadedBy: req.user._id, isDeleted: false }),
      File.aggregate([
        { $match: { uploadedBy: req.user._id, isDeleted: false } },
        { $group: { _id: null, bytes: { $sum: '$size' } } },
      ]),
      File.countDocuments({
        folderId: { $in: accessibleObjectIds },
        uploadYear: year,
        uploadMonth: month,
        isDeleted: false,
      }),
      File.find({ folderId: { $in: accessibleObjectIds }, isDeleted: false })
        .populate('uploadedBy', 'fullName username avatarUrl')
        .populate('folderId', 'name')
        .sort({ createdAt: -1 })
        .limit(6),
      File.find({ folderId: { $in: accessibleObjectIds }, isDeleted: false })
        .populate('lastModifiedBy', 'fullName username avatarUrl')
        .populate('folderId', 'name')
        .sort({ updatedAt: -1 })
        .limit(5),
      Notification.find({ recipientId: req.user._id }).sort({ createdAt: -1 }).limit(6).lean(),
      File.aggregate([
        { $match: { folderId: { $in: accessibleObjectIds }, uploadYear: year, isDeleted: false } },
        { $group: { _id: '$uploadMonth', uploads: { $sum: 1 } } },
        { $sort: { _id: 1 } },
      ]),
      File.aggregate([
        { $match: { folderId: { $in: accessibleObjectIds }, isDeleted: false } },
        { $group: { _id: '$category', count: { $sum: 1 }, size: { $sum: '$size' } } },
      ]),
    ]);

    const trendMap = new Map(monthlyTrendAgg.map((m) => [m._id, m.uploads]));
    const monthlyChart = MONTH_SHORT.map((name, idx) => ({
      month: name,
      uploads: trendMap.get(idx + 1) || 0,
    }));

    return res.json({
      success: true,
      role: 'admin',
      stats: {
        myTotalProjects: myFilesCount,
        myTotalFolders: myFoldersCount,
        monthlyUploads: myMonthlyCount,
        storageUsedBytes: myStorageAgg[0]?.bytes || 0,
      },
      monthlyChart,
      categoryBreakdown: categoryAgg,
      recentUploads,
      recentlyEdited,
      recentNotifications,
    });
  } catch (err) {
    next(err);
  }
};
