const mongoose = require("mongoose");

const orderItemSchema = new mongoose.Schema(
  {
    product: { type: mongoose.Schema.Types.ObjectId, ref: "product", required: true },
    variant: { type: mongoose.Schema.Types.ObjectId },
    // snapshot: يفضل ثابت حتى لو المنتج اتعدّل أو اتمسح
    name: { type: String, required: true },
   
    sku: String,
    price: { type: Number, required: true, min: 0 },
    quantity: { type: Number, required: true, min: 1 },
  },
  { _id: false }
);

const orderSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "user", required: true, index: true },
    items: { type: [orderItemSchema], required: true },
    shippingAddress: {
      fullName: { type: String, required: true },
      phone: { type: String, required: true },
      city: { type: String, required: true },
      street: { type: String, required: true },
    },
    paymentMethod: { type: String, enum: ["COD", "online"], required: true },
    paymentStatus: { type: String, enum: ["unpaid", "paid", "failed"], default: "unpaid" },
    status: {
      type: String,
      enum: ["pending", "confirmed", "shipped", "delivered", "cancelled"],
      default: "pending",
    },
    total: { type: Number, required: true, min: 0 },
    paymobOrderId: String,
    paymentTransactionId: String,
    expiresAt: Date, // للدفع الأونلاين: لو ما اتدفعش قبله الأوردر يتلغي والمخزون يرجع
  },
  { timestamps: true }
);

// بيلغي الأوردرات الأونلاين اللي وقتها خلص ومدفعتش، ويرجّع مخزونها
orderSchema.statics.expireUnpaid = async function () {
  const { restoreStock } = require("../services/stock"); // require جوه الدالة لتفادي circular import
  const expired = await this.find({
    paymentMethod: "online",
    paymentStatus: "unpaid",
    status: "pending",
    expiresAt: { $lt: new Date() },
  }).limit(100);

  let count = 0;
  for (const o of expired) {
    // atomic: لو الـ webhook سبقنا ودفع الأوردر، الـ filter ده مش هيطابق ومفيش حاجة هتتلغي
    const cancelled = await this.findOneAndUpdate(
      { _id: o._id, paymentStatus: "unpaid", status: "pending" },
      { $set: { status: "cancelled" } }
    );
    if (cancelled) {
      await restoreStock(o.items);
      count++;
    }
  }
  return count;
};
const order =  mongoose.model("order", orderSchema);
module.exports = order
