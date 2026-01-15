const mongoose = require("mongoose");

const voterSchema = new mongoose.Schema({
  serialNo: Number,
  voterName: { type: String, required: true },
  fatherName: String,
  relationship: String,
  address: String,
  age: Number,
  gender: String,
  epicNumber: { type: String, required: true, unique: true },
  pageNo: Number
}, { timestamps: true });

module.exports = mongoose.model("Voter", voterSchema);
