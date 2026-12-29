const jwt = require('jsonwebtoken');
const { v4: uuidv4 } = require('uuid');
const env = require('../config/env');
const Session = require('../models/Session');
const { parseDeviceInfo } = require('./deviceParser');

function getExpiryDate(expiresIn = env.JWT_EXPIRES_IN) {
  const match = String(expiresIn).match(/^(\d+)([dhms])$/);
  const now = Date.now();
  if (!match) return new Date(now + 7 * 24 * 60 * 60 * 1000);
  const val = Number(match[1]);
  const unit = match[2];
  const mult = { s: 1000, m: 60000, h: 3600000, d: 86400000 }[unit];
  return new Date(now + val * mult);
}

async function createAuthSession({ user, req, rememberMe = false }) {
  const jti = uuidv4();
  const expiresIn = rememberMe ? '30d' : env.JWT_EXPIRES_IN;
  const expiresAt = getExpiryDate(expiresIn);
  const deviceInfo = parseDeviceInfo(req);

  const session = await Session.create({
    userId: user._id,
    jti,
    ipAddress: deviceInfo.ipAddress,
    device: deviceInfo.device,
    browser: deviceInfo.browser,
    os: deviceInfo.os,
    userAgent: deviceInfo.userAgent,
    isActive: true,
    lastActiveAt: new Date(),
    expiresAt,
  });

  const token = jwt.sign(
    {
      userId: user._id.toString(),
      jti,
    },
    env.JWT_SECRET,
    { expiresIn }
  );

  return { token, session, expiresAt };
}

function setAuthCookie(res, token, expiresAt) {
  res.cookie(env.COOKIE_NAME, token, {
    httpOnly: true,
    secure: env.COOKIE_SECURE,
    sameSite: env.COOKIE_SAME_SITE,
    expires: expiresAt,
    path: '/',
  });
}

function clearAuthCookie(res) {
  res.clearCookie(env.COOKIE_NAME, {
    httpOnly: true,
    secure: env.COOKIE_SECURE,
    sameSite: env.COOKIE_SAME_SITE,
    path: '/',
  });
}

function signActivationToken(tempUsername) {
  return jwt.sign(
    {
      purpose: 'first_time_activation',
      tempUsername,
    },
    env.JWT_SECRET,
    { expiresIn: '20m' }
  );
}

module.exports = {
  createAuthSession,
  setAuthCookie,
  clearAuthCookie,
  signActivationToken,
};
