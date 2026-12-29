const mongoose = require('mongoose');

const fileSchema = new mongoose.Schema(
  {
    fileCode: {
      type: String,
      unique: true,
      index: true,
    },
    name: {
      type: String,
      required: [true, 'File name is required'],
      trim: true,
      maxlength: 200,
    },
    originalName: {
      type: String,
      required: true,
      trim: true,
      maxlength: 255,
    },
    extension: {
      type: String,
      lowercase: true,
      trim: true,
      default: '',
    },
    mimeType: {
      type: String,
      required: true,
    },
    category: {
      type: String,
      enum: ['video', 'image', 'audio', 'link', 'document', 'design', 'archive', 'other'],
      default: 'other',
      index: true,
    },
    size: {
      type: Number,
      required: true,
      min: 0,
    },
    description: {
      type: String,
      trim: true,
      maxlength: 1000,
      default: '',
    },
    tags: [
      {
        type: String,
        trim: true,
        lowercase: true,
        maxlength: 40,
      },
    ],
    status: {
      type: String,
      enum: ['draft', 'in-review', 'approved', 'published', 'archived'],
      default: 'draft',
    },
    clientName: {
      type: String,
      trim: true,
      maxlength: 100,
      default: '',
    },
    storageProvider: {
      type: String,
      enum: ['local', 'cloudinary', 's3', 'external'],
      default: 'local',
    },
    storageKey: {
      type: String,
      required: true,
    },
    externalUrl: {
      type: String,
      trim: true,
      maxlength: 2048,
      default: '',
    },
    linkDomain: {
      type: String,
      trim: true,
      maxlength: 200,
      default: '',
    },
    resourceType: {
      type: String,
      enum: ['image', 'video', 'raw', 'auto'],
      default: 'raw',
    },
    thumbnailKey: {
      type: String,
      default: null,
    },
    width: { type: Number, default: null },
    height: { type: Number, default: null },
    duration: { type: Number, default: null },
    folderId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Folder',
      required: true,
      index: true,
    },
    ownerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    uploadedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    lastModifiedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    uploadYear: {
      type: Number,
      required: true,
      index: true,
    },
    uploadMonth: {
      type: Number,
      required: true,
      min: 1,
      max: 12,
      index: true,
    },
    isDeleted: {
      type: Boolean,
      default: false,
      index: true,
    },
    downloadCount: {
      type: Number,
      default: 0,
    },
  },
  {
    timestamps: true,
  }
);

fileSchema.pre('save', function (next) {
  if (!this.fileCode) {
    const rand = Math.floor(100000 + Math.random() * 900000);
    this.fileCode = `GP-F-${rand}`;
  }
  const created = this.createdAt || new Date();
  if (!this.uploadYear) this.uploadYear = created.getUTCFullYear();
  if (!this.uploadMonth) this.uploadMonth = created.getUTCMonth() + 1;
  next();
});

fileSchema.index({ uploadYear: 1, uploadMonth: 1, isDeleted: 1 });
fileSchema.index({ folderId: 1, isDeleted: 1, createdAt: -1 });
fileSchema.index({ ownerId: 1, isDeleted: 1, createdAt: -1 });
fileSchema.index({ name: 'text', originalName: 'text', description: 'text', tags: 'text', clientName: 'text' });

module.exports = mongoose.model('File', fileSchema);
