const Stripe = require("stripe");
const stripe = Stripe(process.env.STRIPE_SECRET_KEY);

class StripeService {
  /**
   * إنشاء جلسة دفع (Checkout Session)
   */
  static async createCheckoutSession({ orderId, cartItems, userEmail }) {
    // تحويل المنتجات بالشكل الذي يتطلبه Stripe
    const lineItems = cartItems.map((item) => ({
      price_data: {
        currency: "usd", // أو العملة الخاصة بك
        product_data: {
          name: item.product.title,
          images: item.product.featuredImage
            ? [item.product.featuredImage]
            : [],
        },
        unit_amount: Math.round(item.product.price * 100), // السعر بالقروش/السنات
      },
      quantity: item.quantity,
    }));

    // إنشاء الجلسة
    const session = await stripe.checkout.sessions.create({
      payment_method_types: ["card"],
      mode: "payment",
      customer_email: userEmail,
      client_reference_id: orderId.toString(),
      line_items: lineItems,
      success_url: `${process.env.CLIENT_URL}/checkout-success?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${process.env.CLIENT_URL}/cart`,
      metadata: {
        orderId: orderId.toString(),
      },
    });

    return session;
  }

  static constructWebhookEvent(payload, signature) {
    return stripe.webhooks.constructEvent(
      payload,
      signature,
      process.env.STRIPE_WEBHOOK_SECRET,
    );
  }
}

module.exports = StripeService;
