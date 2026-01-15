const express = require("express");
const mongoose = require("mongoose");
const multer = require("multer");
const fs = require("fs-extra");
const path = require("path");
const Queue = require("bull");

const app = express();
app.use(express.json());

// Simple request logger
app.use((req, res, next) => {
  console.log(`➡️  [${new Date().toISOString()}] ${req.method} ${req.url}`);
  next();
});

// ===== REDIS QUEUE =====
console.log("🧩 Initializing Bull queue: pdf-processing");
const pdfQueue = new Queue("pdf-processing", {
  redis: {
    port: 6379,
    host: "127.0.0.1",
    // Optional extra debug if you want:
    // maxRetriesPerRequest: null,
    // enableReadyCheck: false,
  },
});

// Queue event logs
pdfQueue.on("ready", () => {
  console.log("✅ Bull queue is ready (connected to Redis)");
});

pdfQueue.on("error", (err) => {
  console.error("❌ Bull queue error:", err && err.message ? err.message : err);
});

pdfQueue.on("failed", (job, err) => {
  console.error(`❌ Job ${job.id} failed:`, err && err.message ? err.message : err);
});

pdfQueue.on("completed", (job) => {
  console.log(`🎯 Job ${job.id} completed for file:`, job.data && job.data.pdfPath);
});

// ===== MULTER =====
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    console.log("📁 Multer destination for file:", file.originalname);
    fs.ensureDirSync("uploads");
    cb(null, "uploads");
  },
  filename: (req, file, cb) => {
    const filename = Date.now() + "-" + file.originalname;
    console.log("📝 Multer generated filename:", filename);
    cb(null, filename);
  },
});

const upload = multer({
  storage,
  fileFilter: (req, file, cb) => {
    console.log("🔍 Checking mimetype:", file.mimetype, "for file:", file.originalname);
    if (file.mimetype === "application/pdf") {
      console.log("✅ File accepted as PDF");
      cb(null, true);
    } else {
      console.warn("🚫 File rejected, not a PDF:", file.mimetype);
      cb(new Error("Only PDF files allowed"));
    }
  },
});

// ===== MONGODB =====
console.log("🧩 Connecting to MongoDB...");
mongoose
  .connect("mongodb://127.0.0.1:27017/voterDB")
  .then(() => console.log("🟢 MongoDB Connected"))
  .catch((err) => console.error("❌ MongoDB connection error:", err.message || err));

// ===== UPLOAD ROUTE =====
app.post("/upload", upload.single("pdf"), async (req, res) => {
  console.log("📥 /upload hit");

  try {
    if (!req.file) {
      console.warn("⚠️ No file received in request");
      return res.status(400).json({ error: "No PDF uploaded" });
    }

    console.log("📄 Uploaded file info:", {
      originalname: req.file.originalname,
      filename: req.file.filename,
      mimetype: req.file.mimetype,
      size: req.file.size,
      path: req.file.path,
    });

    const pdfPath = path.join("uploads", req.file.filename);
    console.log("📌 Resolved PDF path:", pdfPath);

    console.log("📨 Adding job to queue with data:", { pdfPath });

    // Push job to Redis queue
    const job = await pdfQueue.add(
      { pdfPath },
      {
        attempts: 3,
        backoff: 10000,
        removeOnComplete: true,
      }
    );

    console.log("📤 Job added to queue:", {
      jobId: job.id,
      file: req.file.filename,
    });

    // Respond immediately
    res.json({
      message: "PDF uploaded successfully",
      status: "Processing started in background",
      file: req.file.filename,
      jobId: job.id,
    });
  } catch (err) {
    console.error("❌ ERROR in /upload handler:", err && err.stack ? err.stack : err);
    res.status(500).json({ error: err.message });
  }
});

// ===== SERVER =====
const PORT = 3000;
app.listen(PORT, () => {
  console.log(`🚀 Server running on port ${PORT}`);
});
