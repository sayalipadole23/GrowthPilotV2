const fs = require('fs');
const path = require('path');
const cloudinary = require('cloudinary').v2;
const { S3Client, PutObjectCommand, GetObjectCommand, DeleteObjectCommand, CopyObjectCommand } = require('@aws-sdk/client-s3');
const { getSignedUrl } = require('@aws-sdk/s3-request-presigner');
const { v4: uuidv4 } = require('uuid');
const env = require('./env');

// Ensure local upload directories exist (kept outside static public serving)
try {
  if (!fs.existsSync(env.UPLOAD_DIR)) {
    fs.mkdirSync(env.UPLOAD_DIR, { recursive: true });
  }
  const avatarDirInit = path.join(env.UPLOAD_DIR, 'avatars');
  if (!fs.existsSync(avatarDirInit)) {
    fs.mkdirSync(avatarDirInit, { recursive: true });
  }
} catch (err) {
  console.warn('[STORAGE] Could not pre-create upload dir:', err.message);
}
const avatarDir = path.join(env.UPLOAD_DIR, 'avatars');

if (env.STORAGE_PROVIDER === 'cloudinary') {
  cloudinary.config({
    cloud_name: env.CLOUDINARY_CLOUD_NAME,
    api_key: env.CLOUDINARY_API_KEY,
    api_secret: env.CLOUDINARY_API_SECRET,
    secure: true,
  });
}

let s3Client = null;
if (env.STORAGE_PROVIDER === 's3') {
  s3Client = new S3Client({
    region: env.AWS_REGION,
    credentials: {
      accessKeyId: env.AWS_ACCESS_KEY_ID,
      secretAccessKey: env.AWS_SECRET_ACCESS_KEY,
    },
  });
}

function getCloudinaryResourceType(mimeType = '') {
  if (mimeType.startsWith('video/')) return 'video';
  if (mimeType.startsWith('image/')) return 'image';
  return 'raw';
}

function resolveSafeLocalPath(storageKey) {
  const normalized = path.normalize(storageKey).replace(/^(\.\.(\/|\\|$))+/, '');
  const fullPath = path.resolve(env.UPLOAD_DIR, normalized);
  if (!fullPath.startsWith(path.resolve(env.UPLOAD_DIR))) {
    throw new Error('Invalid storage path traversal attempt.');
  }
  return fullPath;
}

async function uploadFileToStorage({ tempFilePath, originalName, mimeType, folderPrefix = 'assets' }) {
  const ext = path.extname(originalName).toLowerCase();
  const safeKey = `${folderPrefix}/${uuidv4()}${ext}`;

  if (env.STORAGE_PROVIDER === 'cloudinary') {
    const resourceType = getCloudinaryResourceType(mimeType);
    const result = await cloudinary.uploader.upload(tempFilePath, {
      folder: `${env.CLOUDINARY_FOLDER}/${folderPrefix}`,
      resource_type: resourceType,
      type: 'authenticated',
      use_filename: false,
      unique_filename: true,
    });
    fs.promises.unlink(tempFilePath).catch(() => {});
    return {
      provider: 'cloudinary',
      storageKey: result.public_id,
      resourceType,
      width: result.width || null,
      height: result.height || null,
      duration: result.duration || null,
      thumbnailKey: resourceType === 'video' ? result.public_id : null,
      size: result.bytes,
    };
  }

  if (env.STORAGE_PROVIDER === 's3') {
    const fileStream = fs.createReadStream(tempFilePath);
    await s3Client.send(
      new PutObjectCommand({
        Bucket: env.AWS_S3_BUCKET,
        Key: safeKey,
        Body: fileStream,
        ContentType: mimeType,
      })
    );
    const stat = await fs.promises.stat(tempFilePath);
    fs.promises.unlink(tempFilePath).catch(() => {});
    return {
      provider: 's3',
      storageKey: safeKey,
      resourceType: getCloudinaryResourceType(mimeType),
      size: stat.size,
    };
  }

  // Authenticated local storage fallback (never exposed via express.static)
  const destPath = resolveSafeLocalPath(safeKey);
  await fs.promises.mkdir(path.dirname(destPath), { recursive: true });
  await fs.promises.rename(tempFilePath, destPath);
  const stat = await fs.promises.stat(destPath);
  return {
    provider: 'local',
    storageKey: safeKey,
    resourceType: getCloudinaryResourceType(mimeType),
    size: stat.size,
  };
}

async function copyFileInStorage({ provider, storageKey, resourceType, originalName }) {
  const ext = path.extname(originalName).toLowerCase();
  const newKey = `assets/${uuidv4()}${ext}`;

  if (provider === 'local') {
    const src = resolveSafeLocalPath(storageKey);
    const dest = resolveSafeLocalPath(newKey);
    await fs.promises.mkdir(path.dirname(dest), { recursive: true });
    await fs.promises.copyFile(src, dest);
    return { provider: 'local', storageKey: newKey, resourceType };
  }

  if (provider === 's3' && s3Client) {
    await s3Client.send(
      new CopyObjectCommand({
        Bucket: env.AWS_S3_BUCKET,
        CopySource: `${env.AWS_S3_BUCKET}/${storageKey}`,
        Key: newKey,
      })
    );
    return { provider: 's3', storageKey: newKey, resourceType };
  }

  if (provider === 'cloudinary') {
    const signedUrl = cloudinary.url(storageKey, {
      resource_type: resourceType || 'auto',
      type: 'authenticated',
      sign_url: true,
    });
    const result = await cloudinary.uploader.upload(signedUrl, {
      folder: `${env.CLOUDINARY_FOLDER}/assets`,
      resource_type: resourceType || 'auto',
      type: 'authenticated',
    });
    return { provider: 'cloudinary', storageKey: result.public_id, resourceType };
  }

  throw new Error('Unsupported storage provider for copy operation.');
}

async function deleteFileFromStorage({ provider, storageKey, resourceType }) {
  if (!storageKey) return;
  try {
    if (provider === 'cloudinary') {
      await cloudinary.uploader.destroy(storageKey, {
        resource_type: resourceType || 'image',
        type: 'authenticated',
      });
    } else if (provider === 's3' && s3Client) {
      await s3Client.send(
        new DeleteObjectCommand({
          Bucket: env.AWS_S3_BUCKET,
          Key: storageKey,
        })
      );
    } else if (provider === 'local') {
      const fullPath = resolveSafeLocalPath(storageKey);
      if (fs.existsSync(fullPath)) {
        await fs.promises.unlink(fullPath);
      }
    }
  } catch (err) {
    console.warn(`[STORAGE] Cleanup warning for ${provider}:${storageKey}:`, err.message);
  }
}

async function getSignedCloudUrl({ provider, storageKey, resourceType, download = false, originalName = 'file' }) {
  if (provider === 's3' && s3Client) {
    const cmd = new GetObjectCommand({
      Bucket: env.AWS_S3_BUCKET,
      Key: storageKey,
      ...(download
        ? { ResponseContentDisposition: `attachment; filename="${encodeURIComponent(originalName)}"` }
        : {}),
    });
    return getSignedUrl(s3Client, cmd, { expiresIn: 300 });
  }

  if (provider === 'cloudinary') {
    return cloudinary.url(storageKey, {
      resource_type: resourceType || 'image',
      type: 'authenticated',
      sign_url: true,
      expires_at: Math.floor(Date.now() / 1000) + 300,
      flags: download ? 'attachment' : undefined,
    });
  }

  return null;
}

module.exports = {
  uploadFileToStorage,
  copyFileInStorage,
  deleteFileFromStorage,
  getSignedCloudUrl,
  resolveSafeLocalPath,
  avatarDir,
};
