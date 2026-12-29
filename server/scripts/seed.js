/**
 * GROWTHPILOT Initial Database Setup Script
 * Usage: npm run seed
 */
const mongoose = require('mongoose');
const connectDB = require('../config/db');
const { seedDefaults } = require('../utils/seedDefaults');

async function seed() {
  await connectDB();
  await seedDefaults();
  console.log('[SEED] Complete! Remember to change default credentials in production.');
  await mongoose.disconnect();
}

seed().catch((err) => {
  console.error('[SEED] Failed:', err);
  process.exit(1);
});
