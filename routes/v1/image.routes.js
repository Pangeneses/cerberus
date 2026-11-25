const express = require('express');
const router = express.Router();

const { upload } = require('../../middleware/multer.middleware');
const { guardReferencedMedia } = require('../../middleware/media.guard.middleware');
const imageController = require('../../controllers/image.controller');

router.post(
  '/:folder',
  upload.single('file'),
  imageController.uploadImage
);

router.delete(
  '/:folder/:filename',
  guardReferencedMedia,
  imageController.deleteImage
);

module.exports = router;
