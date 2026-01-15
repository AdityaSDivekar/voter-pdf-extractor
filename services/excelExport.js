const ExcelJS = require("exceljs");
const fs = require("fs-extra");
const path = require("path");

const FILE_PATH = path.join(process.cwd(), "VoterList.xlsx");

module.exports = async function exportToExcel(voters) {
  if (!voters || voters.length === 0) return;

  const workbook = new ExcelJS.Workbook();
  let worksheet;

  try {
    // 1. Check if file exists to APPEND or CREATE
    if (await fs.pathExists(FILE_PATH)) {
      await workbook.xlsx.readFile(FILE_PATH);
      worksheet = workbook.getWorksheet("Voters");
    } else {
      worksheet = workbook.addWorksheet("Voters");
      
      // 2. Define Marathi Headers matching your grid layout
      const header = [
        "अनुक्रमांक",      // Serial No
        "EPIC नं",       // EPIC Number
        "मतदाराचे पूर्ण नाव", // Full Name
        "नातेवाईकाचे नाव",  // Relative Name (Father/Mother/Husband)
        "नाते",          // Relation Type
        "घर क्रमांक",     // House No
        "वय",           // Age
        "लिंग",          // Gender
        "पृष्ठ क्र"       // Page Number
      ];

      const headerRow = worksheet.addRow(header);
      
      // Styling the header for better visibility
      headerRow.font = { bold: true, color: { argb: "FFFFFFFF" } };
      headerRow.fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: "FF4F81BD" }, 
      };
      headerRow.alignment = { vertical: "middle", horizontal: "center" };
    }

    // 3. Add Voter Data
    voters.forEach((v) => {
      worksheet.addRow([
        v.serialNo || "",
        v.epicNumber || "",
        v.voterName || "",
        v.fatherName || "",  // This now contains Mother/Husband if applicable
        v.relationship || "",
        v.address || "",
        v.age || "",
        v.gender || "",
        v.pageNo || ""
      ]);
    });

    // 4. Auto-adjust column width (Marathi text is wider than English)
    worksheet.columns.forEach(column => {
      column.width = 25;
    });

    // 5. Save the file
    await workbook.xlsx.writeFile(FILE_PATH);
    console.log(`📊 Excel updated: ${voters.length} new records added to ${FILE_PATH}`);

  } catch (err) {
    console.error("❌ Excel Export Error:", err.message);
    throw err;
  }
};