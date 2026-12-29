const Session = require('../models/Session');
const { logActivity } = require('../utils/auditLogger');

exports.listMySessions = async (req, res, next) => {
  try {
    const sessions = await Session.find({
      userId: req.user._id,
      isActive: true,
      revokedAt: null,
      expiresAt: { $gt: new Date() },
    })
      .sort({ lastActiveAt: -1 })
      .lean();

    const mapped = sessions.map((s) => ({
      _id: s._id,
      device: s.device,
      browser: s.browser,
      os: s.os,
      ipAddress: s.ipAddress,
      lastActiveAt: s.lastActiveAt,
      createdAt: s.createdAt,
      expiresAt: s.expiresAt,
      isCurrent: s.jti === req.tokenJti,
    }));

    return res.json({ success: true, sessions: mapped });
  } catch (err) {
    next(err);
  }
};

exports.revokeSession = async (req, res, next) => {
  try {
    const session = await Session.findOne({ _id: req.params.id, userId: req.user._id, isActive: true });
    if (!session) return res.status(404).json({ success: false, message: 'Session not found.' });

    session.isActive = false;
    session.revokedAt = new Date();
    await session.save();

    await logActivity({
      req,
      user: req.user,
      category: 'security',
      action: 'SESSION_REVOKED',
      description: `User "${req.user.username}" revoked session on ${session.browser} / ${session.os}.`,
      targetType: 'session',
      targetId: session._id,
    });

    return res.json({ success: true, message: 'Session logged out successfully.' });
  } catch (err) {
    next(err);
  }
};

exports.revokeAllSessions = async (req, res, next) => {
  try {
    const includeCurrent = req.body?.includeCurrent === true;
    const filter = { userId: req.user._id, isActive: true };
    if (!includeCurrent) {
      filter.jti = { $ne: req.tokenJti };
    }

    const result = await Session.updateMany(filter, {
      $set: { isActive: false, revokedAt: new Date() },
    });

    await logActivity({
      req,
      user: req.user,
      category: 'security',
      action: 'ALL_SESSIONS_REVOKED',
      description: `User "${req.user.username}" logged out from ${result.modifiedCount} device session(s).`,
      status: 'warning',
    });

    return res.json({
      success: true,
      message: `Signed out from ${result.modifiedCount} session(s).`,
      revokedCount: result.modifiedCount,
    });
  } catch (err) {
    next(err);
  }
};
