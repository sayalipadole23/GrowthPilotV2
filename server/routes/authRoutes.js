const express = require('express');
const { z } = require('zod');
const authController = require('../controllers/authController');
const { authenticate } = require('../middleware/auth');
const { authLimiter } = require('../middleware/rateLimit');
const { validate } = require('../middleware/validate');

const router = express.Router();

const setupSchema = z.object({
  setupSecret: z.string().min(8),
  fullName: z.string().min(2).max(100),
  username: z.string().min(3).max(40).regex(/^[a-zA-Z0-9._-]+$/),
  email: z.string().email(),
  password: z.string().min(8).max(128),
});

const loginSchema = z.object({
  identifier: z.string().min(2).max(120),
  password: z.string().min(1).max(128),
  rememberMe: z.boolean().optional(),
});

const activateSchema = z.object({
  activationToken: z.string().min(10),
  fullName: z.string().min(2).max(100),
  username: z.string().min(3).max(40).regex(/^[a-zA-Z0-9._-]+$/, 'Username may only use letters, numbers, dots, underscores, or hyphens'),
  email: z.string().email(),
  password: z.string().min(8, 'Password must be at least 8 characters').max(128),
  department: z.string().max(80).optional(),
  designation: z.string().max(80).optional(),
});

const signupSchema = z.object({
  fullName: z.string().min(2).max(100),
  username: z.string().min(3).max(40).regex(/^[a-zA-Z0-9._-]+$/, 'Username may only use letters, numbers, dots, underscores, or hyphens'),
  email: z.string().email(),
  password: z.string().min(8, 'Password must be at least 8 characters').max(128),
  department: z.string().max(80).optional(),
  designation: z.string().max(80).optional(),
});

const forgotSchema = z.object({
  identifier: z.string().min(2).max(120),
});

const changePasswordSchema = z.object({
  currentPassword: z.string().min(1),
  newPassword: z.string().min(8, 'New password must be at least 8 characters').max(128),
});

router.post('/setup-superadmin', authLimiter, validate(setupSchema), authController.setupSuperadmin);
router.post('/login', authLimiter, validate(loginSchema), authController.login);
router.post('/activate', authLimiter, validate(activateSchema), authController.activateAccount);
router.post('/signup', authLimiter, validate(signupSchema), authController.signup);
router.post('/forgot-password', authLimiter, validate(forgotSchema), authController.forgotPassword);
router.post('/logout', authenticate, authController.logout);
router.get('/me', authenticate, authController.getMe);
router.post('/change-password', authenticate, validate(changePasswordSchema), authController.changePassword);

module.exports = router;
