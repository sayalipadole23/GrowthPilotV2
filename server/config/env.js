const path = require('path');
const os = require('os');
const crypto = require('crypto');
const dotenv = require('dotenv');

dotenv.config({ path: path.resolve(__dirname, '..', '.env') });

const nodeEnv = process.env.NODE_ENV || 'development';
const isProd = nodeEnv === 'production';
const isVercel = process.env.VERCEL === '1';

let jwtSecret = process.env.JWT_SECRET;
if (!jwtSecret || jwtSecret.length < 16) {
  if (isProd) {
    throw new Error('FATAL: JWT_SECRET must be set to at least 16 characters in production.');
  }
  jwtSecret = crypto.createHash('sha256').update('growthpilot-dev-only-secret-change-in-env').digest('hex');
  console.warn('[CONFIG] Using derived development JWT_SECRET. Set JWT_SECRET in server/.env for production.');
}

const requestedProvider = (process.env.STORAGE_PROVIDER || 'local').toLowerCase();
const hasCloudinary =
  Boolean(process.env.CLOUDINARY_CLOUD_NAME) &&
  Boolean(process.env.CLOUDINARY_API_KEY) &&
  Boolean(process.env.CLOUDINARY_API_SECRET);
const hasS3 =
  Boolean(process.env.AWS_ACCESS_KEY_ID) &&
  Boolean(process.env.AWS_SECRET_ACCESS_KEY) &&
  Boolean(process.env.AWS_S3_BUCKET);

let activeStorageProvider = 'local';
if (requestedProvider === 'cloudinary' && hasCloudinary) {
  activeStorageProvider = 'cloudinary';
} else if (requestedProvider === 's3' && hasS3) {
  activeStorageProvider = 's3';
} else if (requestedProvider !== 'local') {
  console.warn(
    `[STORAGE] Requested provider "${requestedProvider}" is missing credentials. Falling back to authenticated local storage.`
  );
}

const env = {
  NODE_ENV: nodeEnv,
  IS_PROD: isProd,
  PORT: Number(process.env.PORT) || 5000,
  CLIENT_URL: process.env.CLIENT_URL || 'http://localhost:5173',
  TRUST_PROXY: process.env.TRUST_PROXY !== undefined ? Number(process.env.TRUST_PROXY) || 1 : 1,
  MONGODB_URI: process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/growthpilot',
  USE_MEMORY_DB: process.env.USE_MEMORY_DB === 'true' && !isProd,
  JWT_SECRET: jwtSecret,
  JWT_EXPIRES_IN: process.env.JWT_EXPIRES_IN || '7d',
  COOKIE_NAME: process.env.COOKIE_NAME || 'gp_token',
  COOKIE_SECURE: process.env.COOKIE_SECURE === 'true' || isProd,
  COOKIE_SAME_SITE: process.env.COOKIE_SAME_SITE || 'lax',
  SETUP_SECRET: process.env.SETUP_SECRET || '',
  INITIAL_SUPERADMIN_NAME: process.env.INITIAL_SUPERADMIN_NAME || 'Super Admin',
  INITIAL_SUPERADMIN_USERNAME: (process.env.INITIAL_SUPERADMIN_USERNAME || 'superadmin').toLowerCase(),
  INITIAL_SUPERADMIN_EMAIL: (process.env.INITIAL_SUPERADMIN_EMAIL || 'superadmin@growthpilot.internal').toLowerCase(),
  INITIAL_SUPERADMIN_PASSWORD: process.env.INITIAL_SUPERADMIN_PASSWORD || '',
  TEMP_ONBOARD_USERNAME: (process.env.TEMP_ONBOARD_USERNAME || 'team.onboard').toLowerCase(),
  TEMP_ONBOARD_PASSWORD: process.env.TEMP_ONBOARD_PASSWORD || '',
  STORAGE_PROVIDER: activeStorageProvider,
  MAX_FILE_SIZE_MB: Math.max(1, Number(process.env.MAX_FILE_SIZE_MB) || 500),
  IS_VERCEL: isVercel,
  UPLOAD_DIR: isVercel
    ? path.join(os.tmpdir(), 'growthpilot-uploads')
    : path.resolve(__dirname, '..', process.env.UPLOAD_DIR || './uploads'),
  CLOUDINARY_CLOUD_NAME: process.env.CLOUDINARY_CLOUD_NAME || '',
  CLOUDINARY_API_KEY: process.env.CLOUDINARY_API_KEY || '',
  CLOUDINARY_API_SECRET: process.env.CLOUDINARY_API_SECRET || '',
  CLOUDINARY_FOLDER: process.env.CLOUDINARY_FOLDER || 'growthpilot',
  AWS_REGION: process.env.AWS_REGION || 'ap-south-1',
  AWS_ACCESS_KEY_ID: process.env.AWS_ACCESS_KEY_ID || '',
  AWS_SECRET_ACCESS_KEY: process.env.AWS_SECRET_ACCESS_KEY || '',
  AWS_S3_BUCKET: process.env.AWS_S3_BUCKET || '',
  OPENAI_API_KEY: process.env.OPENAI_API_KEY || '',
  OPENAI_MODEL: process.env.OPENAI_MODEL || 'gpt-4o-mini',
  RATE_LIMIT_WINDOW_MS: Number(process.env.RATE_LIMIT_WINDOW_MS) || 15 * 60 * 1000,
  RATE_LIMIT_MAX: Number(process.env.RATE_LIMIT_MAX) || 400,
  AUTH_RATE_LIMIT_MAX: Number(process.env.AUTH_RATE_LIMIT_MAX) || 25,
};

module.exports = env;
