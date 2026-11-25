const path = require("path");

const DocumentModel = require("../models/document.model");

// Blocks deleting a media file that a document still references.
// The file is kept and the request answers 200 { kept: true }, so the
// editor still drops it from its list; the file is removed when the
// document is saved without it (see patchDocument / updateDocument).
const guardReferencedMedia = async (req, res, next) => {
  try {
    const filename = path.basename(String(req.params.filename || ""));
    req.params.filename = filename;

    const referenced = await DocumentModel.exists({
      $or: [{ img: filename }, { audio: filename }, { video: filename }],
    });

    if (referenced) {
      return res.status(200).json({ success: true, kept: true, filename });
    }
    next();
  } catch (err) {
    console.error("Media guard failed:", err);
    res.status(500).json({ success: false, message: "Media guard failed" });
  }
};

module.exports = { guardReferencedMedia };
