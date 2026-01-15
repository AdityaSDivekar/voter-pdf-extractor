const tesseractLib = require("tesseract.js");
const sharp = require("sharp");
const fs = require("fs"); 
const { createWorker } = tesseractLib;

let worker;

const CONFIDENCE_THRESHOLD = 35; 
const LANGUAGES = "mar+eng";    

/**
 * Enhances image quality for Marathi/English voter list text.
 */
async function preprocessImage(imageSource) {
  try {
    const pipeline = sharp(imageSource)
      .resize({ height: 3500 }) 
      .greyscale()
      .linear(1.5, -0.1) 
      .modulate({ brightness: 1.1, contrast: 1.5 }) 
      .sharpen({ sigma: 1.2 }) 
      .png({ quality: 100 });

    const buffer = await pipeline.toBuffer();

    // Debugging: View this to check if text is legible after processing
    await fs.promises.writeFile("debug_processed.png", buffer);

    return buffer;
  } catch (err) {
    console.error("⚠️ Preprocessing failed:", err.message);
    return imageSource;
  }
}

/**
 * Initializes the Tesseract worker with optimized Page Segmentation Mode.
 */
async function getWorker() {
  if (!worker) {
    worker = await createWorker(LANGUAGES, 1, {
      errorHandler: e => console.error("Tesseract Error:", e)
    });
    
    await worker.setParameters({
      tessedit_pageseg_mode: '4', // PSM 4: Assume a single column of text of variable sizes
      tessjs_create_hocr: '0',
      tessjs_create_tsv: '0',
    });
  }
  return worker;
}

/**
 * Extracts text and applies confidence filtering.
 */
async function extractText(imageSource) {
  try {
    const processedImage = await preprocessImage(imageSource);
    const w = await getWorker();
    
    const result = await w.recognize(processedImage);
    
    if (!result || !result.data) {
       return "";
    }

    const rawText = result.data.text || "";

    // Fallback: If Tesseract fails to segment words but identifies a text block
    if (!result.data.words || result.data.words.length === 0) {
      return rawText.trim();
    }

    // Filter words by confidence threshold
    const filteredWords = result.data.words
      .filter(word => word.confidence >= CONFIDENCE_THRESHOLD)
      .map(word => word.text);

    return filteredWords.join(" ").trim();
  } catch (err) {
    console.error("❌ OCR execution failed:", err.message);
    return "";
  }
}

module.exports = extractText;