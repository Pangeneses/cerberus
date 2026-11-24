const express = require('express');
const router = express.Router();

const documentRoutes = require('./apiRoutes/document.routes');
const chatRoutes = require('./apiRoutes/chat.routes');

router.use('/document', documentRoutes);
router.use('/chat', chatRoutes);

module.exports = router;

