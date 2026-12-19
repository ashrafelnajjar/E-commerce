const mongoose = require("mongoose");
const Order = require("../models/order");
const AppError = require("../utils/AppError");
const paymob = require("../services/paymob");

// بيبدأ الدفع لأوردر أونلاين ويرجّع لينك الدفع
const startPayment = async (order, user) => {
  const { clientSecret, intentionOrderId } = await paymob.createIntention(
    order,
    user,
  );
  await Order.updateOne(
    { _id: order._id },
    { paymobOrderId: String(intentionOrderId) },
  );
  return paymob.checkoutUrl(clientSecret);
};

// POST /orders/:id/pay   (لإعادة المحاولة لو الدفع فشل أو اللينك ضاع)
const payOrder = async (req, res) => {
  const order = await Order.findOne({ _id: req.params.id, user: req.user._id });
  if (!order) throw new AppError("Order not found", 404);

  if (order.paymentMethod !== "online")
    throw new AppError("This order is not an online-payment order", 400);
  if (order.paymentStatus === "paid")
    throw new AppError("This order is already paid", 409);
  if (
    order.status !== "pending" ||
    (order.expiresAt && order.expiresAt < new Date())
  ) {
    throw new AppError("This order has expired, please place a new one", 410);
  }

  const paymentUrl = await startPayment(order, req.user);
  res.status(200).json({ status: "success", data: { paymentUrl } });
};

// POST /paymob/webhook?hmac=...   (Paymob هو اللي بيندهه)
const paymobWebhook = async (req, res) => {
  const obj = req.body?.obj;
  if (!obj || !paymob.verifyHmac(obj, req.query.hmac)) {
    throw new AppError("Invalid signature", 401);
  }

  // نلاقي الأوردر: special_reference أولًا، وبعدين رقم الـ order بتاع Paymob
  const ref = String(obj.order?.merchant_order_id || "");
  const match = ref.match(/^[0-9a-fA-F]{24}/);
  if (!match) {
    return res.sendStatus(200);
  }
  const orderId = match[0];

  const order =
    (mongoose.isValidObjectId(orderId) && (await Order.findById(orderId))) ||
    (obj.order?.id &&
      (await Order.findOne({ paymobOrderId: String(obj.order.id) })));
   console.log(orderId)   
   console.log("#############")   
   console.log(order)   

  if (!order) {
    console.warn("Paymob webhook: order not found", orderId, obj.order?.id);
    return res.sendStatus(200); // 200 عشان Paymob ما يعيدش الإرسال على أوردر مش موجود
  }

  const paid = obj.success === true && obj.pending === false;
  if (!paid) {
    // فشل أو لسه pending: الأوردر يفضل unpaid لحد ما يدفع أو يخلص وقته
    return res.sendStatus(200);
  }

  // المبلغ لازم يساوي إجمالي الأوردر بالظبط
  if (
    Number(obj.amount_cents) !== Math.round(order.total * 100) ||
    obj.currency !== "EGP"
  ) {
    console.error(
      "Paymob webhook: amount mismatch",
      String(order._id),
      obj.amount_cents,
      order.total,
    );
    return res.sendStatus(200);
  }

  // atomic + idempotent: بينجح مرة واحدة بس حتى لو الـ webhook اتبعت أكتر من مرة
  const updated = await Order.findOneAndUpdate(
    { _id: orderId, paymentStatus: "unpaid", status: "pending" },
    {
      $set: {
        paymentStatus: "paid",
        status: "confirmed",
        paymentTransactionId: String(obj.id),
      },
      $unset: { expiresAt: true },
    },
    { returnDocument: "after" },
  );
  if (!updated && order.status === "cancelled") {
    // اتدفع بعد ما الأوردر اتلغى (وقته خلص): محتاج refund يدوي
    console.error(
      "PAID AFTER CANCEL - refund needed:",
      String(order._id),
      obj.id,
    );
  }

  res.sendStatus(200);
};

module.exports = { startPayment, payOrder, paymobWebhook };
