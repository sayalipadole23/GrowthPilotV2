const fs = require('fs');
const path = require('path');
const User = require('../models/User');
const Session = require('../models/Session');
const File = require('../models/File');
const Folder = require('../models/Folder');
const OnboardingConfig = require('../models/OnboardingConfig');
const { logActivity } = require('../utils/auditLogger');
const { notifySuperadmins, createNotification } = require('../utils/notifications');
const { avatarDir } = require('../config/storage');

exports.updateProfile = async (req, res, next) => {
  try {
    const user = await User.findById(req.user._id);
    const changes = [];
    const { fullName, username, email, department, designation, notificationPreferences } = req.body;

    if (fullName && fullName.trim() !== user.fullName) {
      changes.push(`full name (${user.fullName} → ${fullName.trim()})`);
      user.fullName = fullName.trim();
    }
    if (username && username.toLowerCase().trim() !== user.username) {
      const clean = username.toLowerCase().trim();
      const taken = await User.exists({ username: clean, _id: { $ne: user._id } });
      if (taken) return res.status(409).json({ success: false, message: 'That username is already in use.' });
      changes.push(`username (${user.username} → ${clean})`);
      user.username = clean;
      await logActivity({
        req,
        user,
        category: 'account',
        action: 'USERNAME_CHANGED',
        description: `User changed username to "${clean}".`,
        targetType: 'user',
        targetId: user._id,
        targetName: clean,
      });
    }
    if (email && email.toLowerCase().trim() !== user.email) {
      const clean = email.toLowerCase().trim();
      const taken = await User.exists({ email: clean, _id: { $ne: user._id } });
      if (taken) return res.status(409).json({ success: false, message: 'That email address is already in use.' });
      changes.push(`email (${user.email} → ${clean})`);
      user.email = clean;
      await logActivity({
        req,
        user,
        category: 'account',
        action: 'EMAIL_CHANGED',
        description: `User "${user.username}" updated their email to "${clean}".`,
        targetType: 'user',
        targetId: user._id,
        targetName: user.username,
      });
    }
    if (department !== undefined) {
      user.department = department.trim();
    }
    if (designation !== undefined) {
      user.designation = designation.trim();
    }
    if (notificationPreferences && typeof notificationPreferences === 'object') {
      user.notificationPreferences = {
        fileUploads: Boolean(notificationPreferences.fileUploads ?? user.notificationPreferences.fileUploads),
        fileEdits: Boolean(notificationPreferences.fileEdits ?? user.notificationPreferences.fileEdits),
        fileDeletes: Boolean(notificationPreferences.fileDeletes ?? user.notificationPreferences.fileDeletes),
        folderShares: Boolean(notificationPreferences.folderShares ?? user.notificationPreferences.folderShares),
        securityAlerts: Boolean(notificationPreferences.securityAlerts ?? user.notificationPreferences.securityAlerts),
      };
    }

    // Explicitly ignore any attempt by a normal admin to change role
    await user.save();

    if (changes.length > 0 || department !== undefined || designation !== undefined) {
      await logActivity({
        req,
        user,
        category: 'account',
        action: 'PROFILE_UPDATED',
        description: `User "${user.username}" updated profile${changes.length ? `: ${changes.join(', ')}` : ''}.`,
        targetType: 'user',
        targetId: user._id,
        targetName: user.username,
      });
    }

    return res.json({
      success: true,
      message: 'Profile updated successfully.',
      user: user.toJSON(),
    });
  } catch (err) {
    next(err);
  }
};

exports.uploadAvatar = async (req, res, next) => {
  try {
    if (!req.file) {
      return res.status(400).json({ success: false, message: 'Please choose an image file.' });
    }
    const user = await User.findById(req.user._id).select('+avatarStorageKey');
    if (user.avatarStorageKey) {
      const oldPath = path.join(avatarDir, path.basename(user.avatarStorageKey));
      if (fs.existsSync(oldPath)) fs.promises.unlink(oldPath).catch(() => {});
    }

    user.avatarStorageKey = req.file.filename;
    user.avatarUrl = `/api/users/avatar/${req.file.filename}`;
    await user.save();

    await logActivity({
      req,
      user,
      category: 'account',
      action: 'PROFILE_UPDATED',
      description: `User "${user.username}" updated their profile picture.`,
      targetType: 'user',
      targetId: user._id,
      targetName: user.username,
    });

    return res.json({
      success: true,
      message: 'Profile picture updated!',
      avatarUrl: user.avatarUrl,
      user: user.toJSON(),
    });
  } catch (err) {
    next(err);
  }
};

exports.serveAvatar = async (req, res) => {
  const safeName = path.basename(req.params.filename || '');
  const fullPath = path.join(avatarDir, safeName);
  if (!safeName || !fs.existsSync(fullPath)) {
    return res.status(404).end();
  }
  return res.sendFile(fullPath);
};

// Safe team directory for sharing folders & mentioning teammates (no emails/IPs exposed to admins)
exports.getTeamDirectory = async (req, res, next) => {
  try {
    const search = (req.query.search || '').trim();
    const filter = { isActive: true };
    if (search) {
      filter.$or = [
        { fullName: { $regex: search, $options: 'i' } },
        { username: { $regex: search, $options: 'i' } },
        { department: { $regex: search, $options: 'i' } },
      ];
    }
    const members = await User.find(filter)
      .select('_id userCode fullName username avatarUrl department designation role')
      .sort({ fullName: 1 })
      .limit(100);

    return res.json({ success: true, members });
  } catch (err) {
    next(err);
  }
};

// ==================== SUPERADMIN ONLY ====================

exports.listAllUsers = async (req, res, next) => {
  try {
    const { search = '', role = '', status = '', page = 1, limit = 25 } = req.query;
    const filter = {};
    if (role && ['superadmin', 'admin'].includes(role)) filter.role = role;
    if (status === 'active') filter.isActive = true;
    if (status === 'inactive') filter.isActive = false;
    if (search.trim()) {
      filter.$or = [
        { fullName: { $regex: search.trim(), $options: 'i' } },
        { username: { $regex: search.trim(), $options: 'i' } },
        { email: { $regex: search.trim(), $options: 'i' } },
        { userCode: { $regex: search.trim(), $options: 'i' } },
      ];
    }

    const skip = (Math.max(1, Number(page)) - 1) * Math.min(100, Number(limit));
    const pageLimit = Math.min(100, Number(limit));

    const [users, total] = await Promise.all([
      User.find(filter).sort({ createdAt: -1 }).skip(skip).limit(pageLimit),
      User.countDocuments(filter),
    ]);

    const userIds = users.map((u) => u._id);
    const [fileCounts, folderCounts, activeSessions] = await Promise.all([
      File.aggregate([
        { $match: { uploadedBy: { $in: userIds }, isDeleted: false } },
        { $group: { _id: '$uploadedBy', count: { $sum: 1 }, size: { $sum: '$size' } } },
      ]),
      Folder.aggregate([
        { $match: { ownerId: { $in: userIds }, isDeleted: false } },
        { $group: { _id: '$ownerId', count: { $sum: 1 } } },
      ]),
      Session.aggregate([
        { $match: { userId: { $in: userIds }, isActive: true, revokedAt: null } },
        { $group: { _id: '$userId', count: { $sum: 1 } } },
      ]),
    ]);

    const fileMap = new Map(fileCounts.map((f) => [f._id.toString(), f]));
    const folderMap = new Map(folderCounts.map((f) => [f._id.toString(), f.count]));
    const sessionMap = new Map(activeSessions.map((s) => [s._id.toString(), s.count]));

    const enriched = users.map((u) => {
      const id = u._id.toString();
      const fc = fileMap.get(id);
      return {
        ...u.toJSON(),
        fileCount: fc?.count || 0,
        computedStorageBytes: fc?.size || 0,
        folderCount: folderMap.get(id) || 0,
        activeSessionCount: sessionMap.get(id) || 0,
      };
    });

    return res.json({
      success: true,
      users: enriched,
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

exports.updateUserRole = async (req, res, next) => {
  try {
    const { role } = req.body;
    const target = await User.findById(req.params.id);
    if (!target) return res.status(404).json({ success: false, message: 'User not found.' });

    if (target._id.toString() === req.user._id.toString() && role !== 'superadmin') {
      return res.status(400).json({ success: false, message: 'You cannot demote your own Superadmin account.' });
    }

    const oldRole = target.role;
    target.role = role;
    await target.save();

    await logActivity({
      req,
      user: req.user,
      category: 'permission',
      action: 'ROLE_CHANGED',
      description: `Superadmin "${req.user.username}" changed role of "${target.username}" from ${oldRole} to ${role}.`,
      targetType: 'user',
      targetId: target._id,
      targetName: target.username,
      status: 'warning',
      metadata: { oldRole, newRole: role },
    });

    await createNotification({
      recipientId: target._id,
      actorId: req.user._id,
      actorName: req.user.fullName,
      type: 'permission_change',
      severity: 'warning',
      title: 'Account Role Updated',
      message: `Your account role was updated from ${oldRole.toUpperCase()} to ${role.toUpperCase()} by ${req.user.fullName}.`,
      link: '/profile',
      force: true,
    });

    await notifySuperadmins({
      actorId: req.user._id,
      actorName: req.user.fullName,
      type: 'permission_change',
      severity: 'warning',
      title: 'User Role Changed',
      message: `${req.user.fullName} changed ${target.fullName} (@${target.username}) from ${oldRole} to ${role}.`,
      link: '/superadmin/users',
    });

    return res.json({
      success: true,
      message: `${target.fullName}'s role updated to ${role}.`,
      user: target.toJSON(),
    });
  } catch (err) {
    next(err);
  }
};

exports.toggleUserStatus = async (req, res, next) => {
  try {
    const target = await User.findById(req.params.id);
    if (!target) return res.status(404).json({ success: false, message: 'User not found.' });
    if (target._id.toString() === req.user._id.toString()) {
      return res.status(400).json({ success: false, message: 'You cannot deactivate your own account.' });
    }

    target.isActive = !target.isActive;
    await target.save();

    if (!target.isActive) {
      await Session.updateMany(
        { userId: target._id, isActive: true },
        { $set: { isActive: false, revokedAt: new Date() } }
      );
    }

    await logActivity({
      req,
      user: req.user,
      category: 'account',
      action: target.isActive ? 'USER_ACTIVATED' : 'USER_DEACTIVATED',
      description: `Superadmin "${req.user.username}" ${target.isActive ? 'activated' : 'deactivated'} user "${target.username}".`,
      targetType: 'user',
      targetId: target._id,
      targetName: target.username,
      status: 'warning',
    });

    return res.json({
      success: true,
      message: `${target.fullName} has been ${target.isActive ? 'activated' : 'deactivated'}.`,
      user: target.toJSON(),
    });
  } catch (err) {
    next(err);
  }
};

exports.adminResetPassword = async (req, res, next) => {
  try {
    const { newPassword } = req.body;
    const target = await User.findById(req.params.id).select('+passwordHash');
    if (!target) return res.status(404).json({ success: false, message: 'User not found.' });

    target.passwordHash = await User.hashPassword(newPassword);
    target.failedLoginAttempts = 0;
    target.lockUntil = null;
    target.resetRequestedAt = null;
    await target.save();

    await Session.updateMany(
      { userId: target._id, isActive: true },
      { $set: { isActive: false, revokedAt: new Date() } }
    );

    await logActivity({
      req,
      user: req.user,
      category: 'security',
      action: 'ADMIN_PASSWORD_RESET',
      description: `Superadmin "${req.user.username}" reset password for "${target.username}".`,
      targetType: 'user',
      targetId: target._id,
      targetName: target.username,
      status: 'warning',
    });

    return res.json({
      success: true,
      message: `Password reset for ${target.fullName}. All their active sessions were revoked.`,
    });
  } catch (err) {
    next(err);
  }
};

exports.getOnboardingConfig = async (_req, res, next) => {
  try {
    const config = await OnboardingConfig.findOne({ key: 'team_temp_credentials' }).select('-tempPasswordHash');
    return res.json({ success: true, config });
  } catch (err) {
    next(err);
  }
};

exports.updateOnboardingConfig = async (req, res, next) => {
  try {
    const { tempUsername, tempPassword, enabled, maxActivations } = req.body;
    let config = await OnboardingConfig.findOne({ key: 'team_temp_credentials' });

    if (!config) {
      if (!tempPassword) {
        return res.status(400).json({ success: false, message: 'A temporary password is required.' });
      }
      config = await OnboardingConfig.create({
        key: 'team_temp_credentials',
        tempUsername: (tempUsername || 'team.onboard').toLowerCase().trim(),
        tempPasswordHash: await OnboardingConfig.hashPassword(tempPassword),
        enabled: enabled !== undefined ? Boolean(enabled) : true,
        maxActivations: Number(maxActivations) || 500,
        updatedBy: req.user._id,
      });
    } else {
      if (tempUsername) config.tempUsername = tempUsername.toLowerCase().trim();
      if (tempPassword) config.tempPasswordHash = await OnboardingConfig.hashPassword(tempPassword);
      if (enabled !== undefined) config.enabled = Boolean(enabled);
      if (maxActivations !== undefined) config.maxActivations = Number(maxActivations);
      config.updatedBy = req.user._id;
      await config.save();
    }

    await logActivity({
      req,
      user: req.user,
      category: 'security',
      action: 'ONBOARDING_CONFIG_UPDATED',
      description: `Superadmin "${req.user.username}" updated temporary team onboarding credentials.`,
      status: 'warning',
    });

    const safe = config.toObject();
    delete safe.tempPasswordHash;
    return res.json({ success: true, message: 'Onboarding credentials updated.', config: safe });
  } catch (err) {
    next(err);
  }
};
