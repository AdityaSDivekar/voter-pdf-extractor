const fs = require("fs");
const path = require("path");
const sharp = require("sharp");
// const { PDFDocument } = require('pdf-lib');
// ===== LOGGING SETUP =====
const logsDir = path.join(__dirname, "logs");
if (!fs.existsSync(logsDir)) fs.mkdirSync(logsDir);

const logFilePath = path.join(logsDir, `worker-${new Date().toISOString().slice(0, 10)}.log`);
const logStream = fs.createWriteStream(logFilePath, { flags: "a" });

const origLog = console.log;
const origError = console.error;

console.log = (...args) => {
  const line = `[LOG ${new Date().toISOString()}] ${args.join(" ")}\n`;
  origLog(line.trimEnd());
  logStream.write(line);
};

console.error = (...args) => {
  const line = `[ERR ${new Date().toISOString()}] ${args.join(" ")}\n`;
  origError(line.trimEnd());
  logStream.write(line);
};

// ===== IMPORTS =====
const Queue = require("bull");
const fsExtra = require("fs-extra");
const mongoose = require("mongoose");

const pdfToImages = require("./services/pdfToImage");
const extractText = require("./services/ocrService");
const parseVoters = require("./services/voterParser");
const exportToExcel = require("./services/excelExport");

// ===== MONGODB =====
mongoose.connect("mongodb://127.0.0.1:27017/voterDB")
  .then(() => console.log("🟢 MongoDB connected"))
  .catch((err) => console.error("❌ MongoDB connection error:", err.message));

// ===== BULL QUEUE =====
const pdfQueue = new Queue("pdf-processing", {
  redis: { host: "127.0.0.1", port: 6379 },
});

// ===== DYNAMIC ANALYZER =====
// async function analyzePDF(pdfPath) {
//   const data = await fsExtra.readFile(pdfPath);
//   const pdfDoc = await PDFDocument.load(data, { ignoreEncryption: true });
//   const total = pdfDoc.getPageCount();
  
//   // Usually, the first 2-3 pages are indexes, and the last 1 is a summary.
//   // We return these as suggestions, but the logic below will also "Smart Skip".
//   return {
//     actualTotal: total,
//     suggestedStart: 3,
//     suggestedEnd: total - 1
//   };
// }
// ===== CONFIGURATION =====
const START_PAGE = 12;
const TOTAL_PAGES = 40;
const BATCH_SIZE = 5;

// ===== MAIN PDF PROCESSOR =====
// async function processPDF(pdfPath) {
//   try {
//     pdfPath = path.resolve(pdfPath);
//     console.log("🚀 Starting Dynamic Run:", pdfPath);

//     // 1. Get Dynamic Page Count
//     const { actualTotal } = await analyzePDF(pdfPath);
//     console.log(`📊 PDF detected with ${actualTotal} total pages.`);

//     const baseDir = path.join("images", path.basename(pdfPath, ".pdf"));
//     await fsExtra.ensureDir(baseDir);

//     // We start from 1 and go to actualTotal, letting the "Smart Skip" handle the rest
//     const BATCH_SIZE = 5;

//     for (let i = 1; i <= actualTotal; i += BATCH_SIZE) {
//       const end = Math.min(i + BATCH_SIZE - 1, actualTotal);
//       const batchDir = path.join(baseDir, `batch_${i}_${end}`);
//       await fsExtra.ensureDir(batchDir);

//       await pdfToImages(pdfPath, batchDir, i, end);

//       const images = fsExtra.readdirSync(batchDir).filter((f) => f.endsWith(".png"));
//       let batchVoters = [];

//   for (const img of images) {
//   const imgPath = path.join(batchDir, img);
  
//   // 1. Force auto-rotate and get metadata from the corrected image
//   const imagePipeline = sharp(imgPath).rotate(); 
//   const metadata = await imagePipeline.metadata();
  
//   const W = Math.floor(metadata.width);
//   const H = Math.floor(metadata.height);

//   if (W < 100) continue;

//   // --- 🔍 SMART SKIP CHECK (With Safe Extract) ---
//   const sampleHeight = Math.floor(H * 0.15);
//   const sampleBuffer = await imagePipeline.clone()
//     .extract({ left: 0, top: 0, width: W, height: sampleHeight })
//     .toBuffer();
  
//   const sampleText = await extractText(sampleBuffer);
  
//   if (!sampleText.match(/[A-Z]{3}\d{7}|मतदार|नाव|वय|यादी/)) {
//     console.log(`⏭️ Skipping Page ${img}: No voter signatures found.`);
//     continue; 
//   }

//   // --- 📏 COLUMN MATH (Strict Integer Clamping) ---
//   const TRIM_LEFT = Math.floor(W * 0.026); 
//   const TRIM_RIGHT = Math.floor(W * 0.05); 
//   const contentWidth = W - TRIM_LEFT - TRIM_RIGHT;
//   const colWidth = Math.floor(contentWidth / 3);

//   for (let col = 0; col < 3; col++) {
//     try {
//       let left = Math.floor(TRIM_LEFT + (col * colWidth));
//       let top = 0;
//       let width = colWidth;
//       let height = H;

//       // 🛡️ Final boundary guards to stop Tesseract's Leptonica error
//       if (left + width > W) width = W - left;
//       if (top + height > H) height = H - top;
      
//       // Ensure no negative or zero dimensions
//       width = Math.max(1, width);
//       height = Math.max(1, height);

//       const columnBuffer = await imagePipeline.clone()
//         .extract({ left, top, width, height })
//         .toBuffer();

//       const text = await extractText(columnBuffer); 
//       const voters = parseVoters(text, img);
      
//       if (voters && voters.length) {
//         batchVoters.push(...voters);
//       }
      
//       // ... rest of your logging logic ...
//     } catch (innerErr) {
//       console.error(`❌ Column ${col + 1} fail on ${img}:`, innerErr.message);
//     }
//   }
// }

//       if (batchVoters.length) {
//         try {
//           await exportToExcel(batchVoters);
//           console.log(`✅ Excel updated for batch ${i}-${end} (${batchVoters.length} voters)`);
//         } catch (err) {
//           console.error("❌ Excel Export Error:", err.message);
//           // Optional: Save JSON backup if Excel is locked
//           await fsExtra.writeJson(path.join(batchDir, "backup.json"), batchVoters);
//         }
//       }
//     }
//     console.log("🎉 PDF PROCESSING COMPLETED SUCCESSFULLY");
//   } catch (err) {
//     console.error("❌ Fatal error in processPDF:", err.message);
//     throw err;
//   }
// }


// ===== MAIN PDF PROCESSOR =====
async function processPDF(pdfPath) {
  try {
    pdfPath = path.resolve(pdfPath);
    console.log(`🚀 Starting Production Run: ${pdfPath}`);
    console.log(`📊 Processing Pages: ${START_PAGE} to ${TOTAL_PAGES} (Batch Size: ${BATCH_SIZE})`);

    const baseDir = path.join("images", path.basename(pdfPath, ".pdf"));
    await fsExtra.ensureDir(baseDir);

    for (let i = START_PAGE; i <= TOTAL_PAGES; i += BATCH_SIZE) {
      const end = Math.min(i + BATCH_SIZE - 1, TOTAL_PAGES);
      const batchDir = path.join(baseDir, `batch_${i}_${end}`);
      await fsExtra.ensureDir(batchDir);

      // 1. Convert PDF to Images
      await pdfToImages(pdfPath, batchDir, i, end);

      const images = fsExtra.readdirSync(batchDir).filter((f) => f.endsWith(".png"));
      let batchVoters = [];

     for (const img of images) {
    const imgPath = path.join(batchDir, img);
    
    // 1. "Flatten" the image: Rotate it and convert to a fresh buffer
    // This ensures W and H are exactly what Tesseract will see
    const rotatedImageBuffer = await sharp(imgPath).rotate().toBuffer();
    const imagePipeline = sharp(rotatedImageBuffer);
    const metadata = await imagePipeline.metadata();
    
    const W = Math.floor(metadata.width);
    const H = Math.floor(metadata.height);

    if (W < 100) continue;

    // --- 🔍 SMART SKIP CHECK ---
    // const sampleHeight = Math.floor(H * 0.15);
    // const sampleBuffer = await imagePipeline.clone()
    //     .extract({ left: 0, top: 0, width: W, height: sampleHeight })
    //     .toBuffer();
    
    // const sampleText = await extractText(sampleBuffer);
    // if (!sampleText.match(/[A-Z]{3}\d{7}|मतदार|नाव|वय|यादी/)) {
    //     console.log(`⏭️ Skipping Page ${img}: No voter signatures found.`);
    //     continue; 
    // }

    // --- 📏 COLUMN MATH (With Safety Gap) ---
    const TRIM_LEFT = Math.floor(W * 0.026); 
    const TRIM_RIGHT = Math.floor(W * 0.05); 
    const contentWidth = W - TRIM_LEFT - TRIM_RIGHT;
    const colWidth = Math.floor(contentWidth / 3);
    
    const SAFETY_GAP = 2; // Shrink the box by 2px to avoid edge collisions

    for (let col = 0; col < 3; col++) {
        try {
            let left = Math.floor(TRIM_LEFT + (col * colWidth)) + SAFETY_GAP;
            let top = SAFETY_GAP;
            let width = colWidth - (SAFETY_GAP * 2);
            let height = H - (SAFETY_GAP * 2);

            // Final Boundary Check
            if (left + width > W) width = W - left - SAFETY_GAP;
            if (top + height > H) height = H - top - SAFETY_GAP;

            // Log exact coordinates for debugging if it fails again
            // console.log(`Attempting Extract: L:${left} T:${top} W:${width} H:${height} (Img: ${W}x${H})`);

            const columnBuffer = await imagePipeline.clone()
                .extract({ 
                    left: Math.max(0, left), 
                    top: Math.max(0, top), 
                    width: Math.max(1, width), 
                    height: Math.max(1, height) 
                })
                .toBuffer();

            const text = await extractText(columnBuffer); 
            const voters = parseVoters(text, img);
            
            if (voters && voters.length) {
                batchVoters.push(...voters);
            }
            // ... (Your log writing logic) ...

        } catch (innerErr) {
            console.error(`❌ Column ${col + 1} fail on ${img}:`, innerErr.message);
        }
    }
}

      // 3. Export current batch to Excel
      console.log(`🔢 Batch ${i}-${end} total extracted: ${batchVoters.length}`);

      if (batchVoters.length) {
        try {
          await exportToExcel(batchVoters);
          console.log(`✅ Excel updated for batch ${i}-${end}`);
        } catch (err) {
          console.error("❌ Excel Export Error:", err.message);
          // Auto-backup to JSON if Excel is locked
          const backupPath = path.join(batchDir, `backup_${i}_${end}.json`);
          await fsExtra.writeJson(backupPath, batchVoters);
          console.log(`💡 Data backed up to: ${backupPath}`);
        }
      }
    }
    console.log("🎉 PDF PROCESSING COMPLETED SUCCESSFULLY");
  } catch (err) {
    console.error("❌ Fatal error in processPDF:", err.message);
    throw err;
  }
}
// ===== QUEUE CONSUMER =====
pdfQueue.process(async (job) => {
  console.log("👷 Worker picked job:", job.id);
  await processPDF(job.data.pdfPath);
});

console.log("👷 Worker running and waiting for jobs...");