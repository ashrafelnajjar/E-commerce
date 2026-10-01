const mongoose = require("mongoose");

const variantSchema = new mongoose.Schema({
  sku: { type: String, required: true },
  color: String,
  material: String,
  size: String,
  price: { type: Number, required: true },
  stock: { type: Number, default: 0, min: 0 },
  images: [String],
  sold : { type: Number, default: 0, min: 0 },
});

const productSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  variants: [variantSchema],
  price: { type: Number, required: true },
  description: { type: String, required: true },
  imagfeature: { type: String, required: true },
  category: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "category",
    required: true,
  },
  stock : { type: Number, default: 0, min: 0 },
  ratingAverage: {
    type: Number,
    default: 4.5,
    min: 1,
    max: 5,
  },
  isAvailable: {
    type: Boolean,
    default: true,
  },
});
const product = mongoose.model ("product" , productSchema)

module.exports = product
