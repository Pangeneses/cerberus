const mongoose = require("mongoose");

async function initConnections() {
  const start = Date.now();
  try {
    await mongoose.connect(process.env.CRYSTALDB_URI);
    console.log(`✅ All databases connected in ${Date.now() - start}ms`);
  } catch (err) {
    console.error("❌ MongoDB connection error:", err);
    process.exit(1);
  }
}

module.exports = { initConnections };