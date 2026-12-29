const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const userSchema = new mongoose.Schema(
  {
    userCode: {
      type: String,
      unique: true,
      index: true,
    },
    fullName: {
      type: String,
      required: [true, 'Full name is required'],
      trim: true,
      minlength: 2,
      maxlength: 100,
    },
    username: {
      type: String,
      required: [true, 'Username is required'],
      unique: true,
      lowercase: true,
      trim: true,
      minlength: 3,
      maxlength: 40,
      match: [/^[a-z0-9._-]+$/, 'Username can only contain letters, numbers, dots, underscores, and hyphens'],
    },
    email: {
      type: String,
      required: [true, 'Email is required'],
      unique: true,
      lowercase: true,
      trim: true,
      match: [/^[^\s@]+@[^\s@]+\.[^\s@]+$/, 'Please provide a valid email address'],
    },
    passwordHash: {
      type: String,
      required: true,
      select: false,
    },
    role: {
      type: String,
      enum: ['superadmin', 'admin'],
      default: 'admin',
      index: true,
    },
    avatarUrl: {
      type: String,
      default: '',
    },
    avatarStorageKey: {
      type: String,
      default: '',
      select: false,
    },
    department: {
      type: String,
      trim: true,
      default: 'Digital Marketing',
      maxlength: 80,
    },
    designation: {
      type: String,
      trim: true,
      default: 'Team Member',
      maxlength: 80,
    },
    isActive: {
      type: Boolean,
      default: true,
      index: true,
    },
    mustChangePassword: {
      type: Boolean,
      default: false,
    },
    activatedAt: {
      type: Date,
      default: Date.now,
    },
    lastLoginAt: {
      type: Date,
      default: null,
    },
    lastLoginIp: {
      type: String,
      default: '',
    },
    failedLoginAttempts: {
      type: Number,
      default: 0,
    },
    lockUntil: {
      type: Date,
      default: null,
    },
    storageUsedBytes: {
      type: Number,
      default: 0,
    },
    notificationPreferences: {
      fileUploads: { type: Boolean, default: true },
      fileEdits: { type: Boolean, default: true },
      fileDeletes: { type: Boolean, default: true },
      folderShares: { type: Boolean, default: true },
      securityAlerts: { type: Boolean, default: true },
    },
    resetRequestedAt: {
      type: Date,
      default: null,
    },
    rootFolderId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Folder',
      default: null,
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret) {
        delete ret.passwordHash;
        delete ret.avatarStorageKey;
        delete ret.__v;
        return ret;
      },
    },
  }
);

userSchema.pre('save', async function (next) {
  if (!this.userCode) {
    const suffix = Math.floor(100000 + Math.random() * 900000);
    const prefix = this.role === 'superadmin' ? 'GP-SA' : 'GP-TM';
    this.userCode = `${prefix}-${suffix}`;
  }
  next();
});

userSchema.methods.comparePassword = async function (candidatePassword) {
  return bcrypt.compare(candidatePassword, this.passwordHash);
};

userSchema.statics.hashPassword = async function (plainPassword) {
  const salt = await bcrypt.genSalt(12);
  return bcrypt.hash(plainPassword, salt);
};

userSchema.index({ fullName: 'text', username: 'text', email: 'text', department: 'text' });

module.exports = mongoose.model('User', userSchema);
