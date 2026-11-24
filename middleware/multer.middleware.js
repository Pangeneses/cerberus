const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const multer = require('multer');

const PUBLIC_BASE = path.join(__dirname, '../public');

/* Allowed types */
const ALLOWED_EXT = {
  image: new Set(['.jpg', '.jpeg', '.webp', '.png']),
  video: new Set(['.mp4', '.webm', '.mov', '.mkv']),
  audio: new Set(['.mp3', '.wav', '.ogg', '.flac']),
};

const ALLOWED_MIME = {
  image: new Set(['image/jpeg', 'image/png', 'image/webp']),
  video: new Set(['video/mp4', 'video/webm', 'video/quicktime','video/matroska', 'video/x-matroska']),
  audio: new Set(['audio/mpeg', 'audio/wav', 'audio/ogg', 'audio/flac', 'audio/x-flac']),
};

function validateFile(ext, mime) {
  if (ALLOWED_EXT.image.has(ext) && ALLOWED_MIME.image.has(mime)) return true;
  if (ALLOWED_EXT.video.has(ext) && ALLOWED_MIME.video.has(mime)) return true;
  if (ALLOWED_EXT.audio.has(ext) && ALLOWED_MIME.audio.has(mime)) return true;
  return false;
}

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const folder = req.params.folder || 'other';
    const dirPath = path.join(PUBLIC_BASE, folder);
    fs.mkdirSync(dirPath, { recursive: true });
    cb(null, dirPath);
  },

  filename: (req, file, cb) => {
    const id = crypto.randomUUID().replace(/-/g, '');
    const ext = path.extname(file.originalname).toLowerCase();
    cb(null, `${id}${ext}`);
  },
});

const fileFilter = (req, file, cb) => {
  const ext = path.extname(file.originalname).toLowerCase();
  const mime = file.mimetype;

  if (validateFile(ext, mime)) return cb(null, true);

  console.error(`Multer rejected: ${file.originalname} (${ext} / ${mime})`);
  cb(new Error(`Invalid file type: ${ext} / ${mime}`));
};

const upload = multer({
  storage,
  fileFilter,
  limits: { fileSize: 10 * 1024 * 1024 * 1024 },
});

const uploadMemory = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 * 1024 },
});

module.exports = { upload, uploadMemory };