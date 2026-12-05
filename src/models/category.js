const mongoose = require("mongoose");

const categorySchema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
    unique: true,
    trim: true,
  },
  slug: {
    type: String,
    lowercase: true,
    required : true,
    unique : true
  },
  description: {
    type: String,
    required: true,
  },
});
const category = mongoose.model("category", categorySchema);
module.exports = category;
