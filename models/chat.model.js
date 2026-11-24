const mongoose = require('mongoose');

const ChatSchema = new mongoose.Schema({
  StreamID:  { type: String, required: true },
  UserID:    { type: String, required: true },
  Message:   { type: String, required: true },
  CreatedDate: { type: String, default: () => new Date().toISOString() },
});

ChatSchema.index({ StreamID: 1, CreatedDate: 1 });

module.exports = mongoose.model('ChatModel', ChatSchema);
