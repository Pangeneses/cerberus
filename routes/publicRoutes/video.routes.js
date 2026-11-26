const express = require('express');
const router = express.Router();
const path = require('path');

const { upload } = require('../../middleware/multer.middleware');

const { guardReferencedMedia } = require('../../middleware/media.guard.middleware');

const fs = require('fs');
const crypto = require('crypto');

const ROOT_DIR = path.join(__dirname, '../..');
const PUBLIC_DIR = path.join(ROOT_DIR, 'public');
const PARTIAL_DIR = path.join(ROOT_DIR, 'partial');
const CHUNK_LIMIT = '60mb';
const VIDEO_EXTENSIONS = ['webm', 'mp4', 'mov', 'mkv'];

const videoController = require('../../controllers/video.controller');

router.post(
  '/:folder',
  upload.single('file'),
  videoController.uploadVideo
);

router.post(
  '/:folder/chunk',
  express.raw({ type: 'application/octet-stream', limit: CHUNK_LIMIT }),
  async (req, res) => {
    try {
      const folder = path.basename(req.params.folder);
      const uploadId = String(req.query.uploadId);
      const ext = String(req.query.ext).toLowerCase();
      const index = Number(req.query.index);
      const total = Number(req.query.total);
      const chunkSize = Number(req.query.chunkSize);

      const valid =
        /^[0-9a-f]{32}$/.test(uploadId) &&
        VIDEO_EXTENSIONS.includes(ext) &&
        Number.isInteger(index) && Number.isInteger(total) &&
        index >= 0 && index < total &&
        Number.isInteger(chunkSize) && chunkSize > 0 &&
        Buffer.isBuffer(req.body) && req.body.length > 0;

      if (!valid) {
        return res.status(400).json({ message: 'Invalid chunk' });
      }

      await fs.promises.mkdir(PARTIAL_DIR, { recursive: true });
      const partialPath = path.join(PARTIAL_DIR, `${uploadId}.${ext}`);

      const handle = await fs.promises.open(partialPath, fs.existsSync(partialPath) ? 'r+' : 'w');
      try {
        await handle.write(req.body, 0, req.body.length, index * chunkSize);
      } finally {
        await handle.close();
      }

      if (index < total - 1) {
        return res.json({ received: index });
      }

      const filename = `${crypto.randomUUID().replace(/-/g, '')}.${ext}`;
      const targetDir = path.join(PUBLIC_DIR, folder);
      await fs.promises.mkdir(targetDir, { recursive: true });
      await fs.promises.rename(partialPath, path.join(targetDir, filename));

      return res.json({ filename });
    } catch (err) {
      console.error('chunk upload failed', err);
      return res.status(500).json({ message: 'Chunk upload failed' });
    }
  }
);

router.delete(
  '/:folder/:filename',
  guardReferencedMedia,
  videoController.deleteVideo
);

module.exports = router;