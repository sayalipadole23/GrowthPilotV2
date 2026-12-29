const express = require('express');
const { z } = require('zod');
const userController = require('../controllers/userController');
const { authenticate } = require('../middleware/auth');
const { requireSuperadmin } = require('../middleware/roles');
const { uploadAvatar } = require('../middleware/upload');
const { validate } = require('../middleware/validate');

const router = express.Router();

const roleSchema = z.object({ role: z.enum(['superadmin', 'admin']) });
const resetSchema = z.object({ newPassword: z.string().min(8).max(128) });

// Avatar image endpoint (publicly reachable via UUID filename for <img> tags after login, or auth-checked)
router.get('/avatar/:filename', authenticate, userController.serveAvatar);

router.use(authenticate);

router.put('/profile', userController.updateProfile);
router.post('/avatar', uploadAvatar.single('avatar'), userController.uploadAvatar);
router.get('/directory', userController.getTeamDirectory);

// Superadmin-only user & onboarding management
router.get('/', requireSuperadmin, userController.listAllUsers);
router.patch('/:id/role', requireSuperadmin, validate(roleSchema), userController.updateUserRole);
router.patch('/:id/toggle-status', requireSuperadmin, userController.toggleUserStatus);
router.post('/:id/reset-password', requireSuperadmin, validate(resetSchema), userController.adminResetPassword);
router.get('/onboarding/config', requireSuperadmin, userController.getOnboardingConfig);
router.put('/onboarding/config', requireSuperadmin, userController.updateOnboardingConfig);

module.exports = router;
