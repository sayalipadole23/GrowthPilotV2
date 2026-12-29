const jwt = require('jsonwebtoken');
const User = require('../models/User');
const Session = require('../models/Session');
const OnboardingConfig = require('../models/OnboardingConfig');
const env = require('../config/env');
const { createAuthSession, setAuthCookie, clearAuthCookie, signActivationToken } = require('../utils/tokens');
const { logActivity } = require('../utils/auditLogger');
const { notifySuperadmins } = require('../utils/notifications');
const { ensureUserFolders } = require('../utils/ensureUserFolders');
const { getClientIp } = require('../utils/deviceParser');

const MAX_FAILED_ATTEMPTS = 5;
const LOCK_DURATION_MS = 15 * 60 * 1000;

exports.setupSuperadmin = async (req, res, next) => {
  try {
    const existingSuperadmin = await User.exists({ role: 'superadmin' });
    if (existingSuperadmin) {
      return res.status(403).json({
        success: false,
        message: 'Initial Superadmin setup has already been completed.',
      });
    }

    const { setupSecret, fullName, username, email, password } = req.body;
    if (!env.SETUP_SECRET || setupSecret !== env.SETUP_SECRET) {
      return res.status(403).json({ success: false, message: 'Invalid setup secret.' });
    }

    const passwordHash = await User.hashPassword(password);
    const superadmin = await User.create({
      fullName,
      username: username.toLowerCase(),
      email: email.toLowerCase(),
      passwordHash,
      role: 'superadmin',
      department: 'Executive Management',
      designation: 'Agency Superadmin',
    });

    await ensureUserFolders(superadmin);

    await logActivity({
      req,
      user: superadmin,
      category: 'account',
      action: 'SUPERADMIN_INITIALIZED',
      description: `Initial Superadmin account "${superadmin.username}" created via secure setup.`,
      targetType: 'user',
      targetId: superadmin._id,
      targetName: superadmin.username,
    });

    res.status(201).json({
      success: true,
      message: 'Superadmin account initialized successfully. Please log in.',
      user: superadmin.toJSON(),
    });
  } catch (err) {
    next(err);
  }
};

exports.login = async (req, res, next) => {
  try {
    const { identifier, password, rememberMe = false } = req.body;
    const normalized = String(identifier).trim().toLowerCase();

    // 1. Check if user entered the temporary organization onboarding credentials
    const onboarding = await OnboardingConfig.findOne({ key: 'team_temp_credentials', enabled: true });
    if (onboarding && normalized === onboarding.tempUsername) {
      const tempMatch = await onboarding.compareTempPassword(password);
      if (tempMatch) {
        if (onboarding.activationCount >= onboarding.maxActivations) {
          return res.status(403).json({
            success: false,
            message: 'Temporary onboarding credentials have reached their activation limit. Contact Superadmin.',
          });
        }
        const activationToken = signActivationToken(onboarding.tempUsername);
        await logActivity({
          req,
          fallbackIdentity: { fullName: 'New Team Member (Onboarding)', username: onboarding.tempUsername },
          category: 'auth',
          action: 'TEMP_ONBOARD_LOGIN',
          description: `Temporary onboarding credentials used — redirected to individual account activation.`,
          status: 'success',
        });

        return res.json({
          success: true,
          requiresActivation: true,
          activationToken,
          message: 'Welcome to GROWTHPILOT! Please create your individual account to continue.',
        });
      }
    }

    // 2. Normal individual account lookup
    const user = await User.findOne({
      $or: [{ email: normalized }, { username: normalized }],
    }).select('+passwordHash');

    if (!user) {
      await logActivity({
        req,
        fallbackIdentity: { fullName: 'Unknown', username: normalized, email: normalized.includes('@') ? normalized : '' },
        category: 'auth',
        action: 'LOGIN_FAILED',
        description: `Failed login attempt for unknown identifier "${normalized}".`,
        status: 'failed',
      });
      return res.status(401).json({ success: false, message: 'Invalid username/email or password.' });
    }

    if (!user.isActive) {
      await logActivity({
        req,
        user,
        category: 'auth',
        action: 'LOGIN_BLOCKED_INACTIVE',
        description: `Login blocked for deactivated account "${user.username}".`,
        status: 'warning',
      });
      return res.status(403).json({ success: false, message: 'Your account has been deactivated. Contact your Superadmin.' });
    }

    if (user.lockUntil && user.lockUntil > new Date()) {
      const minsLeft = Math.ceil((user.lockUntil.getTime() - Date.now()) / 60000);
      await logActivity({
        req,
        user,
        category: 'security',
        action: 'LOGIN_BLOCKED_LOCKED',
        description: `Login blocked because "${user.username}" is temporarily locked.`,
        status: 'warning',
      });
      return res.status(423).json({
        success: false,
        message: `Account temporarily locked due to repeated failed attempts. Try again in ${minsLeft} minute(s).`,
      });
    }

    const isMatch = await user.comparePassword(password);
    if (!isMatch) {
      user.failedLoginAttempts = (user.failedLoginAttempts || 0) + 1;
      let lockedNow = false;
      if (user.failedLoginAttempts >= MAX_FAILED_ATTEMPTS) {
        user.lockUntil = new Date(Date.now() + LOCK_DURATION_MS);
        lockedNow = true;
      }
      await user.save();

      await logActivity({
        req,
        user,
        category: 'auth',
        action: 'LOGIN_FAILED',
        description: `Failed login attempt (${user.failedLoginAttempts}/${MAX_FAILED_ATTEMPTS}) for "${user.username}".${lockedNow ? ' Account temporarily locked.' : ''}`,
        status: 'failed',
      });

      if (user.failedLoginAttempts >= 3) {
        await notifySuperadmins({
          actorId: user._id,
          actorName: user.fullName,
          type: 'security_alert',
          severity: lockedNow ? 'danger' : 'warning',
          title: lockedNow ? 'Account Temporarily Locked' : 'Multiple Failed Login Attempts',
          message: `${user.failedLoginAttempts} failed login attempts detected for "${user.username}" from IP ${getClientIp(req)}.`,
          link: '/superadmin/security',
        });
      }

      return res.status(401).json({
        success: false,
        message: lockedNow
          ? 'Too many failed attempts. Your account has been locked for 15 minutes.'
          : 'Invalid username/email or password.',
      });
    }

    // Successful login
    const previousIp = user.lastLoginIp;
    const currentIp = getClientIp(req);
    user.failedLoginAttempts = 0;
    user.lockUntil = null;
    user.lastLoginAt = new Date();
    user.lastLoginIp = currentIp;
    await user.save();

    await ensureUserFolders(user);

    const { token, expiresAt } = await createAuthSession({ user, req, rememberMe });
    setAuthCookie(res, token, expiresAt);

    const isNewIp = Boolean(previousIp && previousIp !== currentIp);

    await logActivity({
      req,
      user,
      category: 'auth',
      action: 'LOGIN_SUCCESS',
      description: `User "${user.username}" signed in successfully.${isNewIp ? ` (New IP detected: ${currentIp})` : ''}`,
      status: isNewIp ? 'warning' : 'success',
      metadata: { rememberMe, isNewIp },
    });

    if (isNewIp) {
      await notifySuperadmins({
        actorId: user._id,
        actorName: user.fullName,
        type: 'security_alert',
        severity: 'warning',
        title: 'Unusual Login Location/IP',
        message: `"${user.fullName}" (@${user.username}) logged in from a new IP address (${currentIp}, previous: ${previousIp}).`,
        link: '/superadmin/security',
      });
    }

    return res.json({
      success: true,
      message: `Welcome back, ${user.fullName}!`,
      token,
      user: user.toJSON(),
    });
  } catch (err) {
    next(err);
  }
};

exports.activateAccount = async (req, res, next) => {
  try {
    const { activationToken, fullName, username, email, password, department, designation } = req.body;
    let decoded;
    try {
      decoded = jwt.verify(activationToken, env.JWT_SECRET);
    } catch {
      return res.status(401).json({
        success: false,
        message: 'Activation session expired. Please re-enter the temporary team credentials.',
      });
    }

    if (decoded.purpose !== 'first_time_activation') {
      return res.status(403).json({ success: false, message: 'Invalid activation token.' });
    }

    const cleanUsername = username.toLowerCase().trim();
    const cleanEmail = email.toLowerCase().trim();

    const onboarding = await OnboardingConfig.findOne({ key: 'team_temp_credentials' });
    if (onboarding && cleanUsername === onboarding.tempUsername) {
      return res.status(400).json({
        success: false,
        message: 'Please choose your own personal username, not the temporary onboarding username.',
      });
    }

    const existing = await User.findOne({ $or: [{ username: cleanUsername }, { email: cleanEmail }] });
    if (existing) {
      return res.status(409).json({
        success: false,
        message: existing.username === cleanUsername
          ? 'That username is already taken. Please pick another.'
          : 'An account with that email already exists.',
      });
    }

    const passwordHash = await User.hashPassword(password);
    // Role is ALWAYS forced to 'admin' for team activation
    const user = await User.create({
      fullName: fullName.trim(),
      username: cleanUsername,
      email: cleanEmail,
      passwordHash,
      role: 'admin',
      department: department?.trim() || 'Digital Marketing',
      designation: designation?.trim() || 'Team Member',
      activatedAt: new Date(),
      lastLoginAt: new Date(),
      lastLoginIp: getClientIp(req),
    });

    if (onboarding) {
      onboarding.activationCount += 1;
      await onboarding.save();
    }

    await ensureUserFolders(user);

    const { token, expiresAt } = await createAuthSession({ user, req, rememberMe: false });
    setAuthCookie(res, token, expiresAt);

    await logActivity({
      req,
      user,
      category: 'account',
      action: 'ACCOUNT_ACTIVATED',
      description: `Individual team account "${user.username}" (${user.userCode}) activated from temporary onboarding credentials.`,
      targetType: 'user',
      targetId: user._id,
      targetName: user.username,
    });

    await notifySuperadmins({
      actorId: user._id,
      actorName: user.fullName,
      type: 'user_registered',
      severity: 'info',
      title: 'New Team Member Activated',
      message: `${user.fullName} (@${user.username}) completed first-time account activation and joined GROWTHPILOT.`,
      link: '/superadmin/users',
    });

    return res.status(201).json({
      success: true,
      message: 'Your individual GROWTHPILOT account is now active!',
      token,
      user: user.toJSON(),
    });
  } catch (err) {
    next(err);
  }
};

exports.signup = async (req, res, next) => {
  try {
    const { fullName, username, email, password, department, designation } = req.body;
    const cleanUsername = username.toLowerCase().trim();
    const cleanEmail = email.toLowerCase().trim();

    const onboarding = await OnboardingConfig.findOne({ key: 'team_temp_credentials' });
    if (onboarding && cleanUsername === onboarding.tempUsername) {
      return res.status(400).json({
        success: false,
        message: 'That username is reserved for onboarding. Please choose your own username.',
      });
    }

    const exists = await User.findOne({ $or: [{ username: cleanUsername }, { email: cleanEmail }] });
    if (exists) {
      return res.status(409).json({
        success: false,
        message: exists.username === cleanUsername
          ? 'Username is already registered. Please choose another.'
          : 'Email address is already registered.',
      });
    }

    const passwordHash = await User.hashPassword(password);
    // Superadmin can NEVER be created via public signup
    const user = await User.create({
      fullName: fullName.trim(),
      username: cleanUsername,
      email: cleanEmail,
      passwordHash,
      role: 'admin',
      department: department?.trim() || 'Digital Marketing',
      designation: designation?.trim() || 'Team Member',
      lastLoginAt: new Date(),
      lastLoginIp: getClientIp(req),
    });

    await ensureUserFolders(user);

    const { token, expiresAt } = await createAuthSession({ user, req, rememberMe: false });
    setAuthCookie(res, token, expiresAt);

    await logActivity({
      req,
      user,
      category: 'account',
      action: 'ACCOUNT_CREATED',
      description: `New Admin account "${user.username}" (${user.userCode}) registered via Signup.`,
      targetType: 'user',
      targetId: user._id,
      targetName: user.username,
    });

    await notifySuperadmins({
      actorId: user._id,
      actorName: user.fullName,
      type: 'user_registered',
      severity: 'info',
      title: 'New User Registered',
      message: `${user.fullName} (@${user.username}) created an account on GROWTHPILOT.`,
      link: '/superadmin/users',
    });

    return res.status(201).json({
      success: true,
      message: 'Account created! Your personal workspace folders are ready.',
      token,
      user: user.toJSON(),
    });
  } catch (err) {
    next(err);
  }
};

exports.logout = async (req, res, next) => {
  try {
    if (req.session) {
      req.session.isActive = false;
      req.session.revokedAt = new Date();
      await req.session.save();
    }

    await logActivity({
      req,
      user: req.user,
      category: 'auth',
      action: 'LOGOUT',
      description: `User "${req.user.username}" logged out.`,
    });

    clearAuthCookie(res);
    return res.json({ success: true, message: 'Logged out successfully.' });
  } catch (err) {
    next(err);
  }
};

exports.getMe = async (req, res) => {
  return res.json({
    success: true,
    user: req.user.toJSON(),
    sessionId: req.session?._id,
  });
};

exports.forgotPassword = async (req, res, next) => {
  try {
    const { identifier } = req.body;
    const normalized = String(identifier).trim().toLowerCase();
    const user = await User.findOne({ $or: [{ email: normalized }, { username: normalized }] });

    // Always return a neutral message to prevent username enumeration
    if (user) {
      user.resetRequestedAt = new Date();
      await user.save();

      await logActivity({
        req,
        user,
        category: 'auth',
        action: 'PASSWORD_RESET_REQUESTED',
        description: `Password reset requested for "${user.username}".`,
        status: 'warning',
      });

      await notifySuperadmins({
        actorId: user._id,
        actorName: user.fullName,
        type: 'password_reset_request',
        severity: 'warning',
        title: 'Password Reset Requested',
        message: `${user.fullName} (@${user.username}) requested a password reset. Open All Users to set a temporary password.`,
        link: '/superadmin/users',
      });
    }

    return res.json({
      success: true,
      message: 'If that account exists, a password reset request has been sent to your Superadmin for secure verification.',
    });
  } catch (err) {
    next(err);
  }
};

exports.changePassword = async (req, res, next) => {
  try {
    const { currentPassword, newPassword } = req.body;
    const user = await User.findById(req.user._id).select('+passwordHash');

    const match = await user.comparePassword(currentPassword);
    if (!match) {
      await logActivity({
        req,
        user,
        category: 'security',
        action: 'PASSWORD_CHANGE_FAILED',
        description: `Incorrect current password provided during password change by "${user.username}".`,
        status: 'failed',
      });
      return res.status(400).json({ success: false, message: 'Current password is incorrect.' });
    }

    user.passwordHash = await User.hashPassword(newPassword);
    user.mustChangePassword = false;
    await user.save();

    // Revoke all other active sessions for security
    await Session.updateMany(
      { userId: user._id, jti: { $ne: req.tokenJti }, isActive: true },
      { $set: { isActive: false, revokedAt: new Date() } }
    );

    await logActivity({
      req,
      user,
      category: 'auth',
      action: 'PASSWORD_CHANGED',
      description: `User "${user.username}" changed their password and revoked other active sessions.`,
      targetType: 'user',
      targetId: user._id,
      targetName: user.username,
    });

    return res.json({ success: true, message: 'Password updated successfully. Other devices were signed out.' });
  } catch (err) {
    next(err);
  }
};
