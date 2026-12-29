const express = require('express');
const { z } = require('zod');
const folderController = require('../controllers/folderController');
const { authenticate } = require('../middleware/auth');
const { validate } = require('../middleware/validate');

const router = express.Router();

const createFolderSchema = z.object({
  name: z.string().min(1, 'Folder name is required').max(100),
  description: z.string().max(400).optional(),
  color: z.string().max(20).optional(),
  category: z.enum(['personal', 'team', 'shared', 'client', 'reels', 'videos', 'creatives', 'monthly', 'general']).optional(),
  parentId: z.string().nullable().optional(),
  location: z.enum(['current', 'personal', 'shared']).optional(),
});

const shareSchema = z.object({
  userId: z.string().min(12),
  permissions: z.object({
    view: z.boolean().optional(),
    upload: z.boolean().optional(),
    edit: z.boolean().optional(),
    delete: z.boolean().optional(),
    share: z.boolean().optional(),
  }),
});

router.use(authenticate);

router.get('/my-root', folderController.getMyRootOverview);
router.get('/shared', folderController.getSharedFolders);
router.get('/', folderController.getAllFolders);
router.post('/', validate(createFolderSchema), folderController.createFolder);
router.get('/:id', folderController.getFolderDetails);
router.put('/:id', folderController.updateFolder);
router.delete('/:id', folderController.deleteFolder);
router.get('/:id/permissions', folderController.getFolderPermissions);
router.post('/:id/permissions', validate(shareSchema), folderController.upsertFolderPermission);
router.delete('/:id/permissions/:userId', folderController.revokeFolderPermission);

module.exports = router;
