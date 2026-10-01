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
  },
  image: string,
});
const category = mongoose.model("category", categorySchema);
module.exports = category;
