const mongoose = require("mongoose");

const variantImageSchema = new mongoose.Schema(
  {
    url: { type: String, required: true },
    fileId: { type: String, default: null },
  },
  { _id: false },
);

const variantSchema = new mongoose.Schema({
  sku: { type: String, required: true },
  color:{ type: String ,required : true},
  material:{type : String, required : true},
  size:  {type : String, required : true},
  price: { type: Number, required: true },
  stock: { type: Number, default: 0, min: 0 },
  sold : { type: Number, default: 0, min: 0 },
  images: { type: [variantImageSchema], default: [] },
});

const productSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  variants: [variantSchema] ,
  description: { type: String, required: true },
  // imagfeature: { type: String, required: true },
  category: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "category",
    required: true,
  },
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
