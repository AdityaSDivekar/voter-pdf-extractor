function clean(text) {
  if (!text) return "";
  return text
    .replace(/[|:_।—\-]/g, "")
    .replace(/Photo\s*Available|Available|Photo|ES$/gi, "")
    .trim();
}

module.exports = function parseVoters(text, pageNo) {
  // Pattern to find the start of a voter box: "SerialNo EPICID"
  const boxHeaderRegex = /(\d{1,3})\s+([A-Z]{3}\d{7})/g;
  
  let matches = [];
  let match;
  while ((match = boxHeaderRegex.exec(text)) !== null) {
    matches.push({ index: match.index, serial: match[1], epic: match[2] });
  }

  const results = [];
  for (let i = 0; i < matches.length; i++) {
    const current = matches[i];
    const next = matches[i + 1];
    const block = text.substring(current.index, next ? next.index : text.length);

    // Regex for Voter Name
const nameMatch = block.match(/पूर्ण\s*[:\s]+(.*?)(?=\s*वडीलांचे|\s*वडिलांचे|\s*पतीचे|\s*आईचे|\s*नातेवाईकाचे|\s*घर|$|\n)/);
    // Relation Logic (Father / Husband / Mother)
    let relName = "";
    let relType = "Other";
    const fMatch = block.match(/(?:वडिलांचे|वडीलांचे)\s*नाव\s*[:\s]+(.*?)(?=\s*घर|\s*क्रमांक|$|\n)/);
    const hMatch = block.match(/पतीचे\s*नाव\s*[:\s]+(.*?)(?=\s*घर|\s*क्रमांक|$|\n)/);
    const mMatch = block.match(/आईचे\s*नाव\s*[:\s]+(.*?)(?=\s*घर|\s*क्रमांक|$|\n)/);
    
    if (hMatch) { [relName, relType] = [hMatch[1], "Husband"]; }
    else if (fMatch) { [relName, relType] = [fMatch[1], "Father"]; }
    else if (mMatch) { [relName, relType] = [mMatch[1], "Mother"]; }

    // Address, Age, Gender
    const houseMatch = block.match(/क्रमांक\s*[:\s]+(.*?)(?=\s*वय|$|\n)/);
    const ageMatch = block.match(/वय\s*[:\s]*(\d+)/);
    
    let gender = "पुरुष";
    if (block.includes("स्त्री") || block.includes("खस्त्री") || block.includes("खत्री")) {
      gender = "स्त्री";
    }

    results.push({
      serialNo: current.serial,
      voterName: clean(nameMatch ? nameMatch[1] : ""),
      fatherName: clean(relName),
      relationship: relType,
      address: clean(houseMatch ? houseMatch[1] : ""),
      age: ageMatch ? ageMatch[1] : "",
      gender: gender,
      epicNumber: current.epic,
      pageNo: pageNo
    });
  }
  return results;
};