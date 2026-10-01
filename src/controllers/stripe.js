const Cart = require("../models/cart");
const Order = require("../models/order");
const StripeService = require("../services/stripeService");
const AppError = require("../utils/AppError");

const checkoutSession = async (req, res) => {
  const orderId = req.params.orderId;
  const order = await Order.findById(orderId);
  if (!order) throw new AppError("order is not found", 404);
  if (order.isPaid) throw new AppError("this order is already paid", 400);
  const session = await StripeService.createCheckoutSession({
    orderId: orderId,
    cartItems: order.cartItems,
    userEmail: req.user.email,
  });
  res.status(200).json({
    status: "success",
    sessionUrl: session.url, // الرابط الذي سيتم توجيه العميل إليه للدفع
  });
};

const stripeWebhook = async (req, res, next) => {
  const signature = req.headers["stripe-signature"];
  let event;
  try {

    event = StripeService.constructWebhookEvent(req.body, signature);
  } catch (err) {
    return res.status(400).send(`Webhook Error: ${err.message}`);
  }
  if (event.type == "checkout.session.completed") {
    const session = event.data.object;
    const orderId = session.client_reference_id;

    const order = await Order.findByIdAndUpdate(
      orderId,
      {
        isPaid: true,
        paidAt: Date.now(),
        status: "Processing",
        paymentId: session.payment_intent,
      },
      { new: true },
    );
    if (order) {
      await Cart.findOneAndDelete({ user: order.user });
    }
  }
  res.status(200).json({ received: true });
};

module.exports = checkoutSession;
