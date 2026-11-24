const express = require('express');
const router = express.Router();
const path = require('path');

const { upload } = require('../../middleware/multer.middleware');
const audioController = require('../../controllers/audio.controller');

router.post(
  '/:folder',
  upload.single('file'),
  audioController.uploadAudio
);

router.delete(
  '/:folder/:filename',
  (req, res, next) => {
    req.params.filename = path.basename(req.params.filename);
    next();
  },
  audioController.deleteAudio
);

module.exports = router;