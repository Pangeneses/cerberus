const express = require('express');
const router = express.Router();

const chatController = require('../../controllers/chat.controller');

router.get('/since',     chatController.getChatSinceLast);
router.post('/',         chatController.addMessage);
router.delete('/:id',    chatController.deleteChat);

module.exports = router;