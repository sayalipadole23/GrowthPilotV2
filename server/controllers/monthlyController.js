const mongoose = require('mongoose');
const File = require('../models/File');
const { getAccessibleFolderIds } = require('../utils/fileHelpers');

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

exports.getYearOverview = async (req, res, next) => {
  try {
    const year = Number(req.query.year) || new Date().getUTCFullYear();
    const filterUserId = req.query.userId;
    const match = { uploadYear: year, isDeleted: false };

    const accessible = await getAccessibleFolderIds(req.user);
    if (accessible !== null) {
      match.folderId = { $in: accessible.map((id) => new mongoose.Types.ObjectId(id)) };
    }

    if (req.user.role === 'superadmin' && filterUserId && mongoose.Types.ObjectId.isValid(filterUserId)) {
      match.uploadedBy = new mongoose.Types.ObjectId(filterUserId);
    }

    const monthlyAgg = await File.aggregate([
      { $match: match },
      {
        $group: {
          _id: '$uploadMonth',
          total: { $sum: 1 },
          totalSize: { $sum: '$size' },
          videos: { $sum: { $cond: [{ $eq: ['$category', 'video'] }, 1, 0] } },
          images: { $sum: { $cond: [{ $eq: ['$category', 'image'] }, 1, 0] } },
          documents: {
            $sum: {
              $cond: [{ $in: ['$category', ['document', 'design', 'archive', 'other']] }, 1, 0],
            },
          },
          uploaders: { $addToSet: '$uploadedBy' },
        },
      },
      { $sort: { _id: 1 } },
    ]);

    const aggMap = new Map(monthlyAgg.map((m) => [m._id, m]));

    // Populate recent uploads per month (top 3)
    const months = await Promise.all(
      MONTH_NAMES.map(async (name, idx) => {
        const monthNum = idx + 1;
        const stat = aggMap.get(monthNum);
        const memberCount = stat?.uploaders?.length || 0;
        return {
          month: monthNum,
          name,
          year,
          total: stat?.total || 0,
          totalSize: stat?.totalSize || 0,
          videos: stat?.videos || 0,
          images: stat?.images || 0,
          documents: stat?.documents || 0,
          uploaderCount: memberCount,
        };
      })
    );

    const totals = months.reduce(
      (acc, m) => ({
        total: acc.total + m.total,
        videos: acc.videos + m.videos,
        images: acc.images + m.images,
        documents: acc.documents + m.documents,
        totalSize: acc.totalSize + m.totalSize,
      }),
      { total: 0, videos: 0, images: 0, documents: 0, totalSize: 0 }
    );

    return res.json({ success: true, year, totals, months });
  } catch (err) {
    next(err);
  }
};

exports.getMonthDetails = async (req, res, next) => {
  try {
    const year = Number(req.params.year);
    const month = Number(req.params.month);
    if (!year || month < 1 || month > 12) {
      return res.status(400).json({ success: false, message: 'Invalid year or month.' });
    }

    const { category = '', search = '', userId = '', page = 1, limit = 40 } = req.query;
    const filter = { uploadYear: year, uploadMonth: month, isDeleted: false };

    const accessible = await getAccessibleFolderIds(req.user);
    if (accessible !== null) {
      filter.folderId = { $in: accessible.map((id) => new mongoose.Types.ObjectId(id)) };
    }

    if (category && category !== 'all') {
      if (category === 'document') {
        filter.category = { $in: ['document', 'design', 'archive', 'other'] };
      } else {
        filter.category = category;
      }
    }

    if (req.user.role === 'superadmin' && userId && mongoose.Types.ObjectId.isValid(userId)) {
      filter.uploadedBy = new mongoose.Types.ObjectId(userId);
    }

    if (search.trim()) {
      filter.$or = [
        { name: { $regex: search.trim(), $options: 'i' } },
        { tags: { $regex: search.trim(), $options: 'i' } },
        { clientName: { $regex: search.trim(), $options: 'i' } },
      ];
    }

    const skip = (Math.max(1, Number(page)) - 1) * Math.min(100, Number(limit));
    const pageLimit = Math.min(100, Number(limit));

    const [files, total, memberAgg] = await Promise.all([
      File.find(filter)
        .populate('uploadedBy', 'fullName username avatarUrl department')
        .populate('lastModifiedBy', 'fullName username')
        .populate('folderId', '_id name')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(pageLimit),
      File.countDocuments(filter),
      File.aggregate([
        { $match: { uploadYear: year, uploadMonth: month, isDeleted: false, ...(accessible !== null ? { folderId: filter.folderId } : {}) } },
        {
          $group: {
            _id: '$uploadedBy',
            count: { $sum: 1 },
            totalSize: { $sum: '$size' },
          },
        },
        {
          $lookup: {
            from: 'users',
            localField: '_id',
            foreignField: '_id',
            as: 'user',
          },
        },
        { $unwind: '$user' },
        {
          $project: {
            _id: 1,
            count: 1,
            totalSize: 1,
            fullName: '$user.fullName',
            username: '$user.username',
            avatarUrl: '$user.avatarUrl',
          },
        },
        { $sort: { count: -1 } },
      ]),
    ]);

    return res.json({
      success: true,
      year,
      month,
      monthName: MONTH_NAMES[month - 1],
      files,
      uploadingMembers: memberAgg,
      pagination: {
        total,
        page: Number(page),
        limit: pageLimit,
        pages: Math.ceil(total / pageLimit) || 1,
      },
    });
  } catch (err) {
    next(err);
  }
};
