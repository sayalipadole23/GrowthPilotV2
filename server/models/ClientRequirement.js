const mongoose = require('mongoose');

const attachmentSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 200 },
    originalName: { type: String, required: true, trim: true, maxlength: 255 },
    extension: { type: String, lowercase: true, default: '' },
    mimeType: { type: String, required: true },
    category: {
      type: String,
      enum: ['video', 'image', 'audio', 'link', 'document', 'design', 'archive', 'other'],
      default: 'other',
    },
    size: { type: Number, default: 0 },
    storageProvider: {
      type: String,
      enum: ['local', 'cloudinary', 's3', 'external'],
      default: 'local',
    },
    storageKey: { type: String, required: true },
    resourceType: { type: String, enum: ['image', 'video', 'raw', 'auto'], default: 'raw' },
    externalUrl: { type: String, default: '' },
    linkDomain: { type: String, default: '' },
    uploadedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    uploadedByName: { type: String, default: '' },
    uploadedAt: { type: Date, default: Date.now },
  },
  { _id: true }
);

const updateEntrySchema = new mongoose.Schema(
  {
    updateType: {
      type: String,
      enum: ['created', 'comment', 'edit', 'status_change', 'file_upload', 'link_added', 'file_deleted'],
      default: 'comment',
    },
    message: { type: String, required: true, trim: true, maxlength: 2000 },
    authorId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    authorName: { type: String, default: '' },
    authorUsername: { type: String, default: '' },
    authorRole: { type: String, default: 'admin' },
    authorAvatarUrl: { type: String, default: '' },
    createdAt: { type: Date, default: Date.now },
  },
  { _id: true }
);

const clientRequirementSchema = new mongoose.Schema(
  {
    reqCode: {
      type: String,
      unique: true,
      index: true,
    },
    clientName: {
      type: String,
      required: [true, 'Client name is required'],
      trim: true,
      maxlength: 120,
      index: true,
    },
    projectTitle: {
      type: String,
      required: [true, 'Project or campaign title is required'],
      trim: true,
      maxlength: 180,
    },
    description: {
      type: String,
      trim: true,
      maxlength: 4000,
      default: '',
    },
    deliverables: [
      {
        type: String,
        trim: true,
        maxlength: 120,
      },
    ],
    priority: {
      type: String,
      enum: ['low', 'medium', 'high', 'urgent'],
      default: 'medium',
      index: true,
    },
    status: {
      type: String,
      enum: ['new', 'in-progress', 'awaiting-client', 'completed', 'on-hold'],
      default: 'new',
      index: true,
    },
    dueDate: {
      type: Date,
      default: null,
    },
    attachments: [attachmentSchema],
    updates: [updateEntrySchema],
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    lastUpdatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    isDeleted: {
      type: Boolean,
      default: false,
      index: true,
    },
  },
  {
    timestamps: true,
  }
);

clientRequirementSchema.pre('save', function (next) {
  if (!this.reqCode) {
    this.reqCode = `REQ-${Math.floor(1000 + Math.random() * 9000)}`;
  }
  next();
});

clientRequirementSchema.index({ isDeleted: 1, updatedAt: -1 });
clientRequirementSchema.index({ clientName: 'text', projectTitle: 'text', description: 'text' });

module.exports = mongoose.model('ClientRequirement', clientRequirementSchema);
