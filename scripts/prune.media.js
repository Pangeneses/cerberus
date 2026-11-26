// Nightly prune: deletes media files that no document references and that
// are older than MAX_AGE_HOURS. The age rule protects uploads that are in an
// editor right now but not saved yet (by this user or anyone else).
//
// cron: 15 4 * * * cd /www/<server> && /usr/bin/node scripts/prune.media.js >> /www/logs/<server>/prune.log 2>&1

const path = require("path");
const fs = require("fs/promises");

require("dotenv").config({ path: path.join(__dirname, "../.env") });

const mongoose = require("mongoose");
const DocumentModel = require("../models/document.model");

const MAX_AGE_HOURS = Number(process.env.PRUNE_AGE_HOURS ?? 24);
const PUBLIC_DIR = path.join(__dirname, "../public");

const MEDIA = {
  img:   { folder: "image", regex: /^[0-9a-f]{32}\.(webp|jpg|jpeg|png)$/i },
  audio: { folder: "audio", regex: /^[0-9a-f]{32}\.(mp3|wav|ogg|opus|flac|m4a|aac|webm)$/i },
  video: { folder: "video", regex: /^[0-9a-f]{32}\.(webm|mp4|mov|mkv)$/i },
};

const run = async () => {
  const uri = process.env.HORDDB_URI || process.env.CRYSTALDB_URI;
  if (!uri) throw new Error("No database URI in .env");
  await mongoose.connect(uri);

  const cutoff = Date.now() - MAX_AGE_HOURS * 60 * 60 * 1000;
  let removed = 0;
  let kept = 0;

  for (const [field, { folder, regex }] of Object.entries(MEDIA)) {
    const dir = path.join(PUBLIC_DIR, folder);
    let entries = [];
    try {
      entries = await fs.readdir(dir);
    } catch (err) {
      if (err.code === "ENOENT") continue;
      throw err;
    }

    for (const filename of entries) {
      if (!regex.test(filename)) continue;

      const full = path.join(dir, filename);
      const stat = await fs.stat(full);
      if (!stat.isFile() || stat.mtimeMs > cutoff) continue;

      if (await DocumentModel.exists({ [field]: filename })) {
        kept += 1;
        continue;
      }

      await fs.unlink(full);
      removed += 1;
      console.log(`removed ${folder}/${filename}`);
    }
  }

  console.log(`${new Date().toISOString()} prune done: ${removed} removed, ${kept} referenced`);
};

run()
  .catch((err) => {
    console.error("Prune failed:", err);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());
