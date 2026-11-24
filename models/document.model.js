const mongoose = require("mongoose");
const { Schema } = mongoose;

const DocumentSchema = new Schema({
  userID: {
    type: String,
    required: true,
    validate: {
      validator: (v) => /^[0-9a-fA-F]{24}$/.test(v),
      message: "userID must be a 24-character hex string",
    },
  },

  title: { type: String, default: "" },
  info: { type: String, default: "" },
  heading: { type: String, default: "" },
  category: { type: String, default: "All" },
  subcategory: { type: String, default: "All" },

  html: { type: String, default: "" },
  css: { type: String, default: "" },

  img: [{ type: String }],
  audio: [{ type: String }],
  video: [{ type: String }],

  draft: { type: Boolean, default: true },

  CreatedDate: { type: String, default: () => new Date().toISOString() },
});

DocumentSchema.index({ img: 1 });
DocumentSchema.index({ audio: 1 });
DocumentSchema.index({ video: 1 });

module.exports = mongoose.model("DocumentModel", DocumentSchema);
