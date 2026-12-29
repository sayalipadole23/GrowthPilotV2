const mongoose = require('mongoose');

const activityLogSchema = new mongoose.Schema(
  {
    activityCode: {
      type: String,
      unique: true,
      index: true,
    },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
      index: true,
    },
    userCode: { type: String, default: '' },
    fullName: { type: String, default: 'System / Guest' },
    username: { type: String, default: 'unknown' },
    email: { type: String, default: '' },
    category: {
      type: String,
      enum: ['auth', 'file', 'folder', 'account', 'security', 'permission'],
      required: true,
      index: true,
    },
    action: {
      type: String,
      required: true,
      index: true,
    },
    description: {
      type: String,
      required: true,
    },
    targetType: {
      type: String,
      enum: ['file', 'folder', 'user', 'session', 'system', 'permission'],
      default: 'system',
    },
    targetId: {
      type: mongoose.Schema.Types.ObjectId,
      default: null,
      index: true,
    },
    targetName: {
      type: String,
      default: '',
    },
    folderId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Folder',
      default: null,
      index: true,
    },
    ipAddress: {
      type: String,
      default: 'unknown',
      index: true,
    },
    device: { type: String, default: 'Unknown Device' },
    browser: { type: String, default: 'Unknown Browser' },
    os: { type: String, default: 'Unknown OS' },
    userAgent: { type: String, default: '' },
    status: {
      type: String,
      enum: ['success', 'failed', 'warning'],
      default: 'success',
      index: true,
    },
    metadata: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
    // Stored strictly in UTC
    timestamp: {
      type: Date,
      default: () => new Date(),
      index: true,
    },
  },
  {
    timestamps: false,
    versionKey: false,
  }
);

activityLogSchema.pre('save', function (next) {
  if (!this.isNew) {
    return next(new Error('Audit logs are immutable and cannot be modified.'));
  }
  if (!this.activityCode) {
    this.activityCode = `LOG-${Date.now().toString(36).toUpperCase()}-${Math.floor(100 + Math.random() * 900)}`;
  }
  next();
});

// Prevent updates/deletions of audit records at the schema layer
['updateOne', 'updateMany', 'findOneAndUpdate', 'deleteOne', 'deleteMany', 'findOneAndDelete'].forEach((hook) => {
  activityLogSchema.pre(hook, function (next) {
    next(new Error('Audit logs are strictly append-only and cannot be modified or deleted.'));
  });
});

activityLogSchema.index({ folderId: 1, timestamp: -1 });
activityLogSchema.index({ category: 1, timestamp: -1 });
activityLogSchema.index({ username: 1, timestamp: -1 });

module.exports = mongoose.model('ActivityLog', activityLogSchema);
