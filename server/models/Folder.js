const mongoose = require('mongoose');

const folderSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Folder name is required'],
      trim: true,
      minlength: 1,
      maxlength: 100,
    },
    description: {
      type: String,
      trim: true,
      maxlength: 400,
      default: '',
    },
    color: {
      type: String,
      default: '#FF6B00',
    },
    category: {
      type: String,
      enum: ['personal', 'team', 'shared', 'client', 'reels', 'videos', 'creatives', 'monthly', 'general'],
      default: 'general',
    },
    ownerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    parentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Folder',
      default: null,
      index: true,
    },
    ancestors: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Folder',
      },
    ],
    isRoot: {
      type: Boolean,
      default: false,
    },
    isShared: {
      type: Boolean,
      default: false,
      index: true,
    },
    isOrgSharedRoot: {
      type: Boolean,
      default: false,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    lastModifiedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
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

folderSchema.index({ ownerId: 1, parentId: 1, isDeleted: 1 });
folderSchema.index({ isShared: 1, isDeleted: 1 });
folderSchema.index({ name: 'text', description: 'text' });

module.exports = mongoose.model('Folder', folderSchema);
