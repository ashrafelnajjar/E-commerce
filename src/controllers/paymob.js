const mongoose = require("mongoose");
const Order = require("../models/order");
const AppError = require("../utils/AppError");
const paymob = require("../services/paymob");
const sendEmail = require("../utils/sendEmail");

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
  console.log(orderId);
  console.log("#############");
  console.log(order);

  if (!order) {
    console.warn("Paymob webhook: order not found", orderId, obj.order?.id);
    return res.sendStatus(200);
  }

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

  const updated = await Order.findOneAndUpdate(
    { _id: orderId, paymentStatus: "unpaid", status: "pending" },
    {
      paymentStatus: "paid",
      status: "confirmed",
      paymentTransactionId: String(obj.id),
      $unset: { expiresAt: true },
    },
    { returnDocument: "after" },
  ).populate("user", "email name");

  if (updated) {
    const itemsHtml = updated.items
      .map(
        (item) => `
        <tr>
          <td style="padding: 8px; border-bottom: 1px solid #eee;">${item.name}</td>
          <td style="padding: 8px; border-bottom: 1px solid #eee; text-align: center;">${item.quantity}</td>
          <td style="padding: 8px; border-bottom: 1px solid #eee; text-align: right;">${item.price} EGP</td>
        </tr>
      `,
      )
      .join("");
    const html = `
  <div dir="ltr" style="font-family: Arial, sans-serif; max-width: 600px; margin: auto; border: 1px solid #eee; border-radius: 8px; overflow: hidden;">
      <div style="background-color: #111827; color: #fff; padding: 20px; text-align: center;">
        <h2 style="margin: 0;">Payment has been successfully confirmed. 🎉</h2>
      </div>

      <div style="padding: 20px; color: #333; line-height: 1.6;">
        <p>Hi <strong>${updated.shippingAddress.fullName}</strong>,</p>
        <p>Thank you! Your payment has been received and your order is now confirmed. We are getting it ready for shipment.</p>

        <div style="background-color: #f9fafb; padding: 12px 16px; border-radius: 6px; margin: 16px 0;">
          <p style="margin: 4px 0;"><strong>Order ID:</strong> ${updated._id}</p>
          <p style="margin: 4px 0;"><strong>Payment Status:</strong> Paid</p>
          <p style="margin: 4px 0;"><strong>Total Amount:</strong> ${updated.total} EGP</p>
          <p style="margin: 4px 0;"><strong>Transaction ID:</strong> ${updated.paymentTransactionId || "—"}</p>
        </div>

        <h3 style="margin-top: 20px;">Order Items:</h3>
        <table style="width: 100%; border-collapse: collapse; margin-top: 8px;">
          <thead>
            <tr style="background-color: #f3f4f6;">
              <th style="padding: 8px; text-align: left;">Item</th>
              <th style="padding: 8px; text-align: center;">Quantity</th>
              <th style="padding: 8px; text-align: right;">Price</th>
            </tr>
          </thead>
          <tbody>
            ${itemsHtml}
          </tbody>
        </table>

        <h3 style="margin-top: 20px;">Shipping Address:</h3>
        <p style="margin: 4px 0;">
          ${updated.shippingAddress.street}, ${updated.shippingAddress.city}<br/>
          Phone: ${updated.shippingAddress.phone}
        </p>

        <p style="margin: 24px 0; font-size: 13px; color: #666;">
          If you have any questions about your order, just reply to this email and we'll help as soon as possible.
        </p>
      </div>
    </div>

   `;
    try {
      await sendEmail({
        to: updated.user.email,
        subject: "payment confirmation",
        html: html,
      });
    } catch (err) {
      console.error("Confirmation email failed:", err.message);
    }
  }
  if (!updated && order.status === "cancelled") {
    console.error(
      "PAID AFTER CANCEL - refund needed:",
      String(order._id),
      obj.id,
    );
  }

  res.sendStatus(200);
};

module.exports = { startPayment, payOrder, paymobWebhook };
