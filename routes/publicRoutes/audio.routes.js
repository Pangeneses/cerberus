const express = require('express');
const router = express.Router();

const { upload } = require('../../middleware/multer.middleware');
const { guardReferencedMedia } = require('../../middleware/media.guard.middleware');
const audioController = require('../../controllers/audio.controller');

router.post(
  '/:folder',
  upload.single('file'),
  audioController.uploadAudio
);

router.delete(
  '/:folder/:filename',
  guardReferencedMedia,
  audioController.deleteAudio
);

module.exports = router;