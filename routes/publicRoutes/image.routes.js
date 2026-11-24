const express = require('express');
const router = express.Router();
const path = require('path');

const { upload } = require('../../middleware/multer.middleware');
const imageController = require('../../controllers/image.controller');

router.post(
  '/:folder',
  upload.single('file'),
  imageController.uploadImage
);

router.delete(
  '/:folder/:filename',
  (req, res, next) => {
    req.params.filename = path.basename(req.params.filename);
    next();
  },
  imageController.deleteImage
);

module.exports = router;