const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const onboardingConfigSchema = new mongoose.Schema(
  {
    key: {
      type: String,
      unique: true,
      default: 'team_temp_credentials',
    },
    tempUsername: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
    },
    tempPasswordHash: {
      type: String,
      required: true,
    },
    enabled: {
      type: Boolean,
      default: true,
    },
    maxActivations: {
      type: Number,
      default: 500,
    },
    activationCount: {
      type: Number,
      default: 0,
    },
    updatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

onboardingConfigSchema.methods.compareTempPassword = async function (plain) {
  return bcrypt.compare(plain, this.tempPasswordHash);
};

onboardingConfigSchema.statics.hashPassword = async function (plain) {
  const salt = await bcrypt.genSalt(12);
  return bcrypt.hash(plain, salt);
};

module.exports = mongoose.model('OnboardingConfig', onboardingConfigSchema);
