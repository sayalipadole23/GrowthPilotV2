const fs = require('fs');
const path = require('path');
const multer = require('multer');
const { v4: uuidv4 } = require('uuid');
const env = require('../config/env');
const { isAllowedExtension } = require('../utils/fileHelpers');

const tempDir = path.join(env.UPLOAD_DIR, '_tmp');
try {
  if (!fs.existsSync(tempDir)) {
    fs.mkdirSync(tempDir, { recursive: true });
  }
} catch {
  // Created lazily inside destination callback if needed
}

const fileStorage = multer.diskStorage({
  destination(_req, _file, cb) {
    try {
      if (!fs.existsSync(tempDir)) fs.mkdirSync(tempDir, { recursive: true });
      cb(null, tempDir);
    } catch (err) {
      cb(err);
    }
  },
  filename(_req, file, cb) {
    const ext = path.extname(file.originalname).toLowerCase();
    cb(null, `tmp-${uuidv4()}${ext}`);
  },
});

const uploadMedia = multer({
  storage: fileStorage,
  limits: {
    fileSize: env.MAX_FILE_SIZE_MB * 1024 * 1024,
    files: 20,
  },
  fileFilter(_req, file, cb) {
    if (!isAllowedExtension(file.originalname)) {
      return cb(
        new Error(
          `File type not allowed for "${file.originalname}". Supported: Videos (MP4, MOV, AVI, WEBM), Audio (MP3, WAV, M4A, OGG, FLAC), Images (JPG, PNG, GIF, WEBP, SVG, HEIC), Documents (PDF, DOCX, XLSX, PPTX, TXT, CSV, SRT), Design (PSD, AI, FIG, AEP), Archives (ZIP, RAR, 7Z).`
        )
      );
    }
    cb(null, true);
  },
});

const avatarAllowed = new Set(['.jpg', '.jpeg', '.png', '.webp', '.gif']);

const avatarStorage = multer.diskStorage({
  destination(_req, _file, cb) {
    const dir = path.join(env.UPLOAD_DIR, 'avatars');
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    cb(null, dir);
  },
  filename(_req, file, cb) {
    const ext = path.extname(file.originalname).toLowerCase();
    cb(null, `avatar-${uuidv4()}${ext}`);
  },
});

const uploadAvatar = multer({
  storage: avatarStorage,
  limits: {
    fileSize: 5 * 1024 * 1024,
    files: 1,
  },
  fileFilter(_req, file, cb) {
    const ext = path.extname(file.originalname).toLowerCase();
    if (!avatarAllowed.has(ext) || !file.mimetype.startsWith('image/')) {
      return cb(new Error('Profile pictures must be JPG, PNG, WEBP, or GIF images under 5 MB.'));
    }
    cb(null, true);
  },
});

module.exports = { uploadMedia, uploadAvatar };
