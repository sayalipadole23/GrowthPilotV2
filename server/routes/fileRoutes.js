const express = require('express');
const { z } = require('zod');
const fileController = require('../controllers/fileController');
const { authenticate } = require('../middleware/auth');
const { uploadMedia } = require('../middleware/upload');
const { validate } = require('../middleware/validate');

const router = express.Router();

const targetFolderSchema = z.object({
  targetFolderId: z.string().min(12),
});

const addLinkSchema = z.object({
  folderId: z.string().min(12).optional(),
  title: z.string().min(1, 'Link title is required').max(200),
  url: z.string().min(4, 'Please enter a valid URL').max(2048),
  description: z.string().max(1000).optional(),
  clientName: z.string().max(100).optional(),
  tags: z.string().max(500).optional(),
  status: z.enum(['draft', 'in-review', 'approved', 'published', 'archived']).optional(),
});

router.use(authenticate);

router.post('/upload', uploadMedia.array('files', 20), fileController.uploadFiles);
router.post('/link', validate(addLinkSchema), fileController.addLink);
router.get('/:id', fileController.getFileById);
router.get('/:id/stream', fileController.streamFile);
router.get('/:id/download', fileController.downloadFile);
router.put('/:id', fileController.updateFile);
router.post('/:id/move', validate(targetFolderSchema), fileController.moveFile);
router.post('/:id/copy', validate(targetFolderSchema), fileController.copyFile);
router.delete('/:id', fileController.deleteFile);

module.exports = router;
