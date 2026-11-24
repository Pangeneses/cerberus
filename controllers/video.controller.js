const fs = require("fs/promises");
const path = require("path");

const VIDEO_REGEX = /^[0-9a-f]{32}\.(webm|mp4|mov|mkv)$/i;
const PUBLIC_DIR = path.join(__dirname, "../public");

/* =========================================================
   UPLOAD VIDEO
   ========================================================= */
const uploadVideo = async (req, res) => {
  if (!req.file) {
    return res.status(400).json({ success: false, message: "File not uploaded" });
  }

  return res.status(201).json({
    success: true,
    message: "Video uploaded successfully",
    filename: req.file.filename,
  });
};

/* =========================================================
   DELETE VIDEO
   ========================================================= */
const deleteVideo = async (req, res) => {
  const folder   = path.basename(req.params.folder || "");
  const filename = path.basename(req.params.filename || "");

  if (!VIDEO_REGEX.test(filename)) {
    return res.status(400).json({ success: false, message: "Invalid filename" });
  }

  const filePath = path.join(PUBLIC_DIR, folder, filename);

  try {
    await fs.unlink(filePath);
    return res.json({ success: true, message: "Video deleted successfully" });
  } catch (err) {
    if (err.code === "ENOENT") {
      return res.status(404).json({ success: false, message: "File not found" });
    }
    console.error("Error deleting file:", err);
    return res.status(500).json({ success: false, message: "Failed to delete file" });
  }
};

module.exports = { uploadVideo, deleteVideo };