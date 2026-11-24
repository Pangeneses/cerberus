const mongoose = require("mongoose");
const ChatModel = require("../models/chat.model");

const getChatSinceLast = async (req, res) => {
  try {
    const { StreamID, since } = req.query;
    const query = { StreamID };
    if (since) query.CreatedDate = { $gt: since };
    const messages = await ChatModel.find(query).sort({ CreatedDate: 1 });
    return res.status(200).json({ messages });
  } catch (err) {
    return res.status(500).json({ error: "Failed to fetch messages" });
  }
};

const addMessage = async (req, res) => {
  try {
    const { StreamID, UserID, Message } = req.body;
    const msg = await ChatModel.create({ StreamID, UserID, Message });
    return res.status(201).json({ message: msg });
  } catch (err) {
    console.error("Add message failed:", err);
    return res.status(500).json({ error: "Internal server error" });
  }
};

const deleteChat = async (req, res) => {
  try {
    const { StreamID } = req.params;
    await ChatModel.deleteMany({ StreamID });
    return res.status(200).json({ message: "Stream chat deleted successfully" });
  } catch (err) {
    console.error("Delete failed:", err);
    return res.status(500).json({ error: "Failed to delete stream chat" });
  }
};

module.exports = { addMessage, getChatSinceLast, deleteChat };