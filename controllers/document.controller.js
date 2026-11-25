const DocumentModel = require("../models/document.model");

const fs = require("fs/promises");
const path = require("path");

const PUBLIC_DIR = path.join(__dirname, "../public");

const MEDIA = {
  img:   { folder: "image", regex: /^[0-9a-f]{32}\.(webp|jpg|jpeg|png)$/i },
  audio: { folder: "audio", regex: /^[0-9a-f]{32}\.(mp3|wav|ogg|opus|flac|m4a|aac|webm)$/i },
  video: { folder: "video", regex: /^[0-9a-f]{32}\.(webm|mp4|mov|mkv)$/i },
};

const removeMediaFiles = async (doc) => {
  const removals = [];

  for (const [field, { folder, regex }] of Object.entries(MEDIA)) {
    for (const entry of Array.isArray(doc[field]) ? doc[field] : []) {
      const filename = path.basename(String(entry));
      if (!regex.test(filename)) continue;

      removals.push(
        (async () => {
          if (await DocumentModel.exists({ [field]: filename })) return;
          await fs.unlink(path.join(PUBLIC_DIR, folder, filename));
        })(),
      );
    }
  }

  const results = await Promise.allSettled(removals);
  for (const r of results) {
    if (r.status === "rejected" && r.reason?.code !== "ENOENT") {
      console.error("Media removal failed:", r.reason);
    }
  }
};

// Files the document listed before the update but no longer lists.
const droppedMedia = (before, body) => {
  const dropped = {};
  for (const field of Object.keys(MEDIA)) {
    if (!Array.isArray(body[field])) continue;
    const kept = new Set(body[field]);
    dropped[field] = (before[field] ?? []).filter((f) => !kept.has(f));
  }
  return dropped;
};

const scanDocuments = async (req, res) => {
  try {
    const documents = await DocumentModel.find({}).lean();
    res
      .status(200)
      .json({ success: true, count: documents.length, Documents: documents });
  } catch (err) {
    console.error("Error scanning documents:", err);
    res
      .status(500)
      .json({ success: false, message: "Error scanning documents" });
  }
};

const createDocument = async (req, res) => {
  const body = req.body || {};

  const userID = body.userID || "";
  if (!/^[0-9a-fA-F]{24}$/.test(userID)) {
    return res.status(400).json({ success: false, message: "Invalid userID" });
  }

  try {
    const doc = new DocumentModel({
      userID: userID,
      title: body.title ?? "",
      info: body.info ?? "",
      heading: body.heading ?? "",
      category: body.category ?? "All",
      subcategory: body.subcategory ?? "All",
      html: body.html ?? "",
      css: body.css ?? "",
      img: body.img ?? [],
      audio: body.audio ?? [],
      video: body.video ?? [],
      draft: body.draft ?? true,
      CreatedDate: new Date().toISOString(),
    });
    await doc.save();
    res.status(201).json({
      success: true,
      message: "Document created successfully",
      Document: doc,
    });
  } catch (err) {
    console.error("Error creating document:", err);
    res
      .status(500)
      .json({ success: false, message: "Error creating document" });
  }
};

const getDocument = async (req, res) => {
  try {
    const doc = await DocumentModel.findById(req.params.id).lean();
    if (!doc)
      return res
        .status(404)
        .json({ success: false, message: "Document not found" });
    res.status(200).json({ success: true, Document: doc });
  } catch (err) {
    console.error("Error retrieving document:", err);
    res
      .status(500)
      .json({ success: false, message: "Error retrieving document" });
  }
};

const fetchDocuments = async (req, res) => {
  try {
    const { heading, category, subcategory, from, to } = req.query;

    const query = { draft: false };

    if (heading) query.heading = heading;

    if (category && category !== "All") {
      query.category = category;
      if (subcategory && subcategory !== "All") query.subcategory = subcategory;
    }

    if (from || to) {
      query.CreatedDate = {};
      if (from) query.CreatedDate.$gte = from;
      if (to) query.CreatedDate.$lte = to;
    }

    const docs = await DocumentModel.find(query).sort({ CreatedDate: -1 }).lean();
    res
      .status(200)
      .json({ success: true, count: docs.length, Documents: docs });
  } catch (err) {
    console.error("Error fetching documents:", err);
    res
      .status(500)
      .json({ success: false, message: "Error fetching documents" });
  }
};

const fetchDrafts = async (req, res) => {
  try {
    const { heading, category, subcategory, from, to, userID } = req.query;

    if (userID && !/^[0-9a-fA-F]{24}$/.test(userID)) {
      return res
        .status(400)
        .json({ success: false, message: "Invalid userID" });
    }

    let query = {
      $or: [{ draft: false }, ...(userID ? [{ draft: true, userID }] : [])],
    };

    if (heading) query.heading = heading;

    if (category && category !== "All") {
      query.category = category;
      if (subcategory && subcategory !== "All") query.subcategory = subcategory;
    }

    if (from || to) {
      query.CreatedDate = {};
      if (from) query.CreatedDate.$gte = from;
      if (to) query.CreatedDate.$lte = to;
    }

    const docs = await DocumentModel.find(query).sort({ CreatedDate: -1 }).lean();
    res
      .status(200)
      .json({ success: true, count: docs.length, Documents: docs });
  } catch (err) {
    console.error("Error fetching drafts:", err);
    res.status(500).json({ success: false, message: "Error fetching drafts" });
  }
};

const updateDocument = async (req, res) => {
  try {
    const before = await DocumentModel.findById(req.params.id).lean();
    if (!before)
      return res
        .status(404)
        .json({ success: false, message: "Document not found" });

    const updated = await DocumentModel.findByIdAndUpdate(
      req.params.id,
      { ...req.body },
      { new: true },
    ).lean();

    await removeMediaFiles(droppedMedia(before, req.body || {}));

    res.status(200).json({
      success: true,
      message: "Document updated successfully",
      Document: updated,
    });
  } catch (err) {
    console.error("Error updating document:", err);
    res
      .status(500)
      .json({ success: false, message: "Error updating document" });
  }
};

const patchDocument = async (req, res) => {
  try {
    const before = await DocumentModel.findById(req.params.id).lean();
    if (!before)
      return res
        .status(404)
        .json({ success: false, message: "Document not found" });

    const updated = await DocumentModel.findByIdAndUpdate(
      req.params.id,
      { $set: req.body },
      { new: true },
    ).lean();

    await removeMediaFiles(droppedMedia(before, req.body || {}));

    res.status(200).json({
      success: true,
      message: "Document patched successfully",
      Document: updated,
    });
  } catch (err) {
    console.error("Error patching document:", err);
    res
      .status(500)
      .json({ success: false, message: "Error patching document" });
  }
};

const streamById = async (req, res) => {
  const { streamId } = req.params;

  if (!streamId) {
    return res.status(400).json({ error: "Stream ID required" });
  }

  try {
    const stream = await DocumentModel.findOne({ html: streamId }).lean();
    if (!stream) return res.status(404).json({ error: "Stream not found" });
    res
      .status(200)
      .json({ Stream: { ...stream, StreamID: stream._id.toString() } });
  } catch (err) {
    console.error("Fetch stream failed:", err);
    res.status(500).json({ error: "Failed to fetch stream" });
  }
};

const streamEnd = async (req, res) => {
  try {
    const { streamId } = req.body;

    if (!streamId) {
      return res.status(400).json({ error: "Stream ID required." });
    }

    const stream = await DocumentModel.findOne({ html: streamId });
    if (!stream) return res.status(404).json({ error: "Stream not found." });

    if (stream.video.length > 0) {
      return res.status(400).json({ error: "Stream already ended." });
    }

    stream.draft = false;
    stream.CreatedDate = new Date().toISOString();
    await stream.save();

    res.status(200).json({
      message: "Stream ended",
      StreamID: stream._id.toString(),
      CreatedDate: stream.CreatedDate,
    });
  } catch (err) {
    console.error("End stream failed:", err);
    res.status(500).json({ error: "Failed to end stream" });
  }
};

const streamArchive = async (req, res) => {
  try {
    const { streamId, filename } = req.body;

    if (!streamId || !filename) {
      return res
        .status(400)
        .json({ error: "Stream ID and filename required." });
    }

    if (!/^[0-9a-f]{32}\.(mp4|webm)$/i.test(filename)) {
      return res.status(400).json({ error: "Invalid filename format." });
    }

    const stream = await DocumentModel.findOne({ html: streamId });
    if (!stream) return res.status(404).json({ error: "Stream not found." });

    stream.video = [filename];
    await stream.save();

    res.status(200).json({
      message: "Stream archive saved",
      StreamID: stream._id.toString(),
      StreamFilename: filename,
    });
  } catch (err) {
    console.error("Save archive failed:", err);
    res.status(500).json({ error: "Failed to save archive" });
  }
};

const deleteDocument = async (req, res) => {
  try {
    const deleted = await DocumentModel.findByIdAndDelete(req.params.id).lean();
    if (!deleted)
      return res
        .status(404)
        .json({ success: false, message: "Document not found" });

    await removeMediaFiles(deleted);

    res.status(200).json({
      success: true,
      message: "Document deleted successfully",
      Document: deleted,
    });
  } catch (err) {
    console.error("Error deleting document:", err);
    res
      .status(500)
      .json({ success: false, message: "Error deleting document" });
  }
};

const discardMedia = async (req, res) => {
  try {
    const { img = [], audio = [], video = [] } = req.body || {};
    await removeMediaFiles({ img, audio, video });
    res.status(204).end();
  } catch (err) {
    console.error("Error discarding media:", err);
    res.status(500).end();
  }
};

module.exports = {
  scanDocuments,
  createDocument,
  getDocument,
  fetchDocuments,
  fetchDrafts,
  updateDocument,
  patchDocument,
  streamById,
  streamEnd,
  streamArchive,
  deleteDocument,
  discardMedia,
};
