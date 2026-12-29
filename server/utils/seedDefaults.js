const env = require('../config/env');
const User = require('../models/User');
const Folder = require('../models/Folder');
const OnboardingConfig = require('../models/OnboardingConfig');
const { ensureUserFolders } = require('./ensureUserFolders');

async function seedDefaults({ silent = false } = {}) {
  const superPassword = env.INITIAL_SUPERADMIN_PASSWORD || 'ChangeMe@2026!';
  const tempPassword = env.TEMP_ONBOARD_PASSWORD || 'Welcome@GrowthPilot2026!';

  let superadmin = await User.findOne({ role: 'superadmin' });
  if (!superadmin) {
    superadmin = await User.create({
      fullName: env.INITIAL_SUPERADMIN_NAME,
      username: env.INITIAL_SUPERADMIN_USERNAME,
      email: env.INITIAL_SUPERADMIN_EMAIL,
      passwordHash: await User.hashPassword(superPassword),
      role: 'superadmin',
      department: 'Executive Management',
      designation: 'Founder & Superadmin',
    });
    await ensureUserFolders(superadmin);
    if (!silent) console.log(`[SEED] Created Superadmin: ${superadmin.username} (${superadmin.email})`);
  } else {
    if (!silent) console.log(`[SEED] Superadmin already exists: ${superadmin.username}`);
    await ensureUserFolders(superadmin);
  }

  let sharedRoot = await Folder.findOne({ isOrgSharedRoot: true, isDeleted: false });
  if (!sharedRoot) {
    sharedRoot = await Folder.create({
      name: 'Shared Projects',
      description: 'Agency-wide collaborative workspace accessible by all GROWTHPILOT team members.',
      color: '#FF6B00',
      category: 'shared',
      ownerId: superadmin._id,
      parentId: null,
      ancestors: [],
      isRoot: false,
      isShared: true,
      isOrgSharedRoot: true,
      createdBy: superadmin._id,
      lastModifiedBy: superadmin._id,
    });
    if (!silent) console.log('[SEED] Created organization-wide "Shared Projects" folder.');
  }

  let onboarding = await OnboardingConfig.findOne({ key: 'team_temp_credentials' });
  if (!onboarding) {
    onboarding = await OnboardingConfig.create({
      key: 'team_temp_credentials',
      tempUsername: env.TEMP_ONBOARD_USERNAME,
      tempPasswordHash: await OnboardingConfig.hashPassword(tempPassword),
      enabled: true,
      maxActivations: 500,
      updatedBy: superadmin._id,
    });
    if (!silent) console.log(`[SEED] Configured temporary onboarding username: ${onboarding.tempUsername}`);
  }

  return { superadmin, sharedRoot, onboarding };
}

module.exports = { seedDefaults };
