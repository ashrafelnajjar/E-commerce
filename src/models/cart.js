const mongoose = require("mongoose");

const cartSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "user", required: true },
    cartItems: [
      {
        product: {
          type: mongoose.Schema.Types.ObjectId,
          ref: "product",
          trim: true,
        },
        variantId: mongoose.Schema.Types.ObjectId,
        quantity: {
          type: Number,
          default: 1,
          min: 1,
        },
        Price: {type: Number},
      },
    ],
    totalPrice: {
      type: Number,
      default: 0,
    },
  },
  { timestamps: true },
);
const cart = mongoose.model("Cart", cartSchema);
module.exports = cart;
