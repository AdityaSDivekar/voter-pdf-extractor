const pdf = require("pdf-poppler");
const fs = require("fs-extra");
const path = require("path");

module.exports = async function pdfToImages(pdfPath, outputDir, fromPage, toPage) {
  pdfPath = path.resolve(pdfPath);
  outputDir = path.resolve(outputDir);

  console.log("🧩 pdfToImages called with:", { pdfPath, outputDir, fromPage, toPage });

  await fs.ensureDir(outputDir);

  console.log(`📄 Converting pages ${fromPage} → ${toPage}`);

  for (let p = fromPage; p <= toPage; p++) {
    const options = {
      format: "png",
      out_dir: outputDir,
      out_prefix: `page-${p}`,
      page: p,
      scale: 4096,
    };

    console.log("   🔧 pdf-poppler options for page:", p, options);

    try {
      await pdf.convert(pdfPath, options);
      console.log(`   ✅ Converted page ${p}`);
    } catch (err) {
      console.warn(
        `   ⚠️ Failed to convert page ${p}:`,
        err && err.message ? err.message : err
      );
    }
  }

  console.log(`✅ pdfToImages finished for pages ${fromPage} → ${toPage}`);
};
