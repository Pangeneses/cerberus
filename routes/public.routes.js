const express = require('express');
const router = express.Router();

const imageRoutes = require('./publicRoutes/image.routes');
const audioRoutes = require('./publicRoutes/audio.routes');
const videoRoutes = require('./publicRoutes/video.routes');

router.use('/image', imageRoutes);
router.use('/audio', audioRoutes);
router.use('/video', videoRoutes);

module.exports = router;
