const path = require('node:path');
const fs = require('node:fs');
const crypto = require('node:crypto');
const multer = require('multer');
const sharp = require('sharp');
const config = require('./config');

const ALLOWED_IMAGE_MIME = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/avif',
]);

const ALLOWED_PROOF_MIME = new Set([
  ...ALLOWED_IMAGE_MIME,
  'application/pdf',
]);

const ALLOWED_VIDEO_MIME = new Set([
  'video/mp4',
  'video/webm',
]);

const memoryImageUpload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 8 * 1024 * 1024, // 8 MB per image
    files: 9,
  },
  fileFilter: (_req, file, cb) => {
    if (ALLOWED_IMAGE_MIME.has(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('صيغة الصورة غير مدعومة. الصيغ المسموحة: JPG, PNG, WebP'));
    }
  },
});

const memoryProofUpload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 10 * 1024 * 1024, // 10 MB
    files: 1,
  },
  fileFilter: (_req, file, cb) => {
    if (ALLOWED_PROOF_MIME.has(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('صيغة إثبات الدفع غير مدعومة. ارفع صورة (JPG, PNG, WebP) أو ملف PDF'));
    }
  },
});

const videoUpload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, config.PUBLIC_UPLOADS_DIR),
    filename: (_req, file, cb) => {
      const ext = file.mimetype === 'video/webm' ? '.webm' : '.mp4';
      cb(null, `intro-video-${Date.now()}-${crypto.randomBytes(4).toString('hex')}${ext}`);
    },
  }),
  limits: {
    fileSize: 60 * 1024 * 1024, // 60 MB
    files: 1,
  },
  fileFilter: (_req, file, cb) => {
    if (ALLOWED_VIDEO_MIME.has(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('صيغة الفيديو غير مدعومة. الصيغ المسموحة: MP4, WebM'));
    }
  },
});

async function optimizeAndSaveImage(buffer, destDir, prefix, maxDim = 1600) {
  const filename = `${prefix}-${Date.now()}-${crypto.randomBytes(6).toString('hex')}.webp`;
  const targetPath = path.join(destDir, filename);

  // Sharp validates real image structure and strips EXIF/metadata by default
  const info = await sharp(buffer)
    .rotate()
    .resize({ width: maxDim, height: maxDim, fit: 'inside', withoutEnlargement: true })
    .webp({ quality: 84, effort: 4 })
    .toFile(targetPath);

  return {
    filename,
    targetPath,
    mimeType: 'image/webp',
    sizeBytes: info.size,
  };
}

async function saveProofFile(buffer, originalMime, destDir, prefix) {
  if (originalMime === 'application/pdf') {
    if (buffer.slice(0, 5).toString('ascii') !== '%PDF-') {
      throw new Error('ملف PDF غير صالح.');
    }
    const filename = `${prefix}-${Date.now()}-${crypto.randomBytes(6).toString('hex')}.pdf`;
    const targetPath = path.join(destDir, filename);
    fs.writeFileSync(targetPath, buffer);
    return {
      filename,
      targetPath,
      mimeType: 'application/pdf',
      sizeBytes: buffer.length,
    };
  }
  return optimizeAndSaveImage(buffer, destDir, prefix, 2000);
}

module.exports = {
  memoryImageUpload,
  memoryProofUpload,
  videoUpload,
  optimizeAndSaveImage,
  saveProofFile,
};
