const jwt = require('jsonwebtoken');
const env = require('../config/env');
const User = require('../models/User');
const Session = require('../models/Session');

async function authenticate(req, res, next) {
  try {
    let token = req.cookies?.[env.COOKIE_NAME];
    if (!token && req.headers.authorization?.startsWith('Bearer ')) {
      token = req.headers.authorization.slice(7);
    }

    if (!token) {
      return res.status(401).json({ success: false, message: 'Authentication required. Please log in.' });
    }

    let decoded;
    try {
      decoded = jwt.verify(token, env.JWT_SECRET);
    } catch {
      return res.status(401).json({ success: false, message: 'Invalid or expired session token. Please log in again.' });
    }

    if (decoded.purpose === 'first_time_activation') {
      return res.status(403).json({
        success: false,
        message: 'Please complete your first-time account activation first.',
      });
    }

    const session = await Session.findOne({
      jti: decoded.jti,
      userId: decoded.userId,
      isActive: true,
      revokedAt: null,
    });

    if (!session || session.expiresAt < new Date()) {
      return res.status(401).json({ success: false, message: 'Your session has expired or was revoked. Please log in again.' });
    }

    const user = await User.findById(decoded.userId).select('-passwordHash');
    if (!user || !user.isActive) {
      return res.status(403).json({ success: false, message: 'Your account is deactivated. Contact your Superadmin.' });
    }

    // Throttle session lastActiveAt updates to once per 2 minutes
    if (Date.now() - new Date(session.lastActiveAt).getTime() > 2 * 60 * 1000) {
      Session.findByIdAndUpdate(session._id, { lastActiveAt: new Date() }).catch(() => {});
    }

    req.user = user;
    req.session = session;
    req.tokenJti = decoded.jti;
    next();
  } catch (err) {
    next(err);
  }
}

module.exports = { authenticate };
