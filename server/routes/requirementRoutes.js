const express = require('express');
const { z } = require('zod');
const requirementController = require('../controllers/requirementController');
const { authenticate } = require('../middleware/auth');
const { uploadMedia } = require('../middleware/upload');
const { validate } = require('../middleware/validate');

const router = express.Router();

const createSchema = z.object({
  clientName: z.string().min(1, 'Client name is required').max(120),
  projectTitle: z.string().min(1, 'Project title is required').max(180),
  description: z.string().max(4000).optional(),
  deliverables: z.union([z.string().max(1000), z.array(z.string().max(120))]).optional(),
  priority: z.enum(['low', 'medium', 'high', 'urgent']).optional(),
  status: z.enum(['new', 'in-progress', 'awaiting-client', 'completed', 'on-hold']).optional(),
  dueDate: z.string().nullable().optional(),
});

const commentSchema = z.object({
  message: z.string().min(1, 'Update message is required').max(2000),
});

const linkSchema = z.object({
  title: z.string().min(1, 'Link title is required').max(200),
  url: z.string().min(4, 'Valid URL is required').max(2048),
});

router.use(authenticate);

router.get('/', requirementController.listRequirements);
router.post('/', validate(createSchema), requirementController.createRequirement);
router.get('/:id', requirementController.getRequirement);
router.put('/:id', requirementController.updateRequirement);
router.delete('/:id', requirementController.deleteRequirement);
router.post('/:id/updates', validate(commentSchema), requirementController.addUpdateComment);
router.post('/:id/attachments', uploadMedia.array('files', 20), requirementController.uploadAttachments);
router.post('/:id/links', validate(linkSchema), requirementController.addLinkAttachment);
router.get('/:id/attachments/:attId/stream', requirementController.streamAttachment);
router.get('/:id/attachments/:attId/download', requirementController.downloadAttachment);
router.delete('/:id/attachments/:attId', requirementController.deleteAttachment);

module.exports = router;
