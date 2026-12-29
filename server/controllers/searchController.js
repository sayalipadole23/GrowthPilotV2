const mongoose = require('mongoose');
const File = require('../models/File');
const Folder = require('../models/Folder');
const User = require('../models/User');
const { getAccessibleFolderIds } = require('../utils/fileHelpers');

exports.globalSearch = async (req, res, next) => {
  try {
    const {
      q = '',
      type = 'all',
      dateFilter = 'all',
      startDate = '',
      endDate = '',
      sort = 'recent',
    } = req.query;

    const term = String(q).trim();
    const accessible = await getAccessibleFolderIds(req.user);

    const fileFilter = { isDeleted: false };
    const folderFilter = { isDeleted: false };

    if (accessible !== null) {
      const objIds = accessible.map((id) => new mongoose.Types.ObjectId(id));
      fileFilter.folderId = { $in: objIds };
      folderFilter._id = { $in: objIds };
    }

    // Type filter
    if (['video', 'image', 'audio', 'link', 'document', 'design', 'archive'].includes(type)) {
      fileFilter.category = type === 'document' ? { $in: ['document', 'design', 'archive', 'other'] } : type;
    }

    // Date filter
    const now = new Date();
    let dateFrom = null;
    let dateTo = null;
    if (dateFilter === 'today') {
      dateFrom = new Date(now);
      dateFrom.setHours(0, 0, 0, 0);
    } else if (dateFilter === 'week') {
      dateFrom = new Date(now.getTime() - 7 * 86400000);
    } else if (dateFilter === 'month') {
      dateFrom = new Date(now.getFullYear(), now.getMonth(), 1);
    } else if (dateFilter === 'custom') {
      if (startDate) dateFrom = new Date(startDate);
      if (endDate) {
        dateTo = new Date(endDate);
        dateTo.setHours(23, 59, 59, 999);
      }
    }

    if (dateFrom || dateTo) {
      fileFilter.createdAt = {};
      if (dateFrom) fileFilter.createdAt.$gte = dateFrom;
      if (dateTo) fileFilter.createdAt.$lte = dateTo;
    }

    // Term matching (including matching by uploader full name / username)
    if (term) {
      const matchedUsers = await User.find({
        $or: [
          { fullName: { $regex: term, $options: 'i' } },
          { username: { $regex: term, $options: 'i' } },
        ],
      }).select('_id');
      const matchedUserIds = matchedUsers.map((u) => u._id);

      fileFilter.$or = [
        { name: { $regex: term, $options: 'i' } },
        { originalName: { $regex: term, $options: 'i' } },
        { extension: { $regex: term, $options: 'i' } },
        { description: { $regex: term, $options: 'i' } },
        { tags: { $regex: term, $options: 'i' } },
        { clientName: { $regex: term, $options: 'i' } },
        ...(matchedUserIds.length ? [{ uploadedBy: { $in: matchedUserIds } }] : []),
      ];

      folderFilter.$or = [
        { name: { $regex: term, $options: 'i' } },
        { description: { $regex: term, $options: 'i' } },
        ...(matchedUserIds.length ? [{ ownerId: { $in: matchedUserIds } }] : []),
      ];
    }

    const sortSpec =
      sort === 'edited'
        ? { updatedAt: -1 }
        : sort === 'name'
        ? { name: 1 }
        : sort === 'size'
        ? { size: -1 }
        : { createdAt: -1 };

    const [files, folders] = await Promise.all([
      File.find(fileFilter)
        .populate('uploadedBy', 'fullName username avatarUrl')
        .populate('lastModifiedBy', 'fullName username')
        .populate('folderId', '_id name')
        .sort(sortSpec)
        .limit(40),
      Folder.find(folderFilter)
        .populate('ownerId', 'fullName username avatarUrl')
        .sort({ updatedAt: -1 })
        .limit(20),
    ]);

    return res.json({ success: true, query: term, files, folders });
  } catch (err) {
    next(err);
  }
};
