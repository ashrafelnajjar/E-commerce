const crypto = require("crypto");
const AppError = require("../utils/AppError");

const BASE_URL = "https://accept.paymob.com";

const PAYMENT_WINDOW_MS = 10 * 60 * 1000; 
const PAYMENT_WINDOW_SECONDS = PAYMENT_WINDOW_MS / 1000;

// بيعمل intention (طلب دفع) ويرجّع client_secret
const createIntention = async (order, user) => {
  const [firstName, ...rest] = order.shippingAddress.fullName
  .trim()
  .split(/\s+/);
  
  const body = {
    amount: Math.round(order.total * 100), // بالقرش
    currency: "EGP",
    expiration: PAYMENT_WINDOW_SECONDS,
    payment_methods: [Number(process.env.PAYMOB_INTEGRATION_ID)],
    items: order.items.map((i) => ({
      name: String(i.name).slice(0, 50),
      amount: Math.round(i.price * 100),
      description: String(i.sku || i.name).slice(0, 50),
      quantity: i.quantity,
    })),
    billing_data: {
      first_name: firstName,
      last_name: rest.join(" ") || "NA",
      email: user.email,
      phone_number: order.shippingAddress.phone,
      city: order.shippingAddress.city,
      street: order.shippingAddress.street,
      apartment: "NA",
      floor: "NA",
      building: "NA",
      shipping_method: "NA",
      postal_code: "NA",
      country: "EG",
      state: "NA",
    },
    special_reference: String(order._id), // بيرجع لنا في الـ webhook (merchant_order_id)
    notification_url: `${process.env.APP_URL}/api/v1/payments/webhook`,
    redirection_url :`${process.env.APP_URL}/payment-result`
  };
 

  const res = await fetch(`${BASE_URL}/v1/intention/`, {
    method: "POST",
    headers: {
      Authorization: `Token ${process.env.PAYMOB_SECRET_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));

  if (!res.ok || !data.client_secret) {
    console.error("Paymob intention failed:", res.status, JSON.stringify(data));
    throw new AppError("Could not start the payment, please try again", 502);
  }
  return {
    clientSecret: data.client_secret,
    intentionOrderId: data.intention_order_id,
  };
};

const checkoutUrl = (clientSecret) =>
  `https://eg.checkout.paymob.com/?publicKey=${encodeURIComponent(
    process.env.PAYMOB_PUBLIC_KEY,
  )}&clientSecret=${encodeURIComponent(clientSecret)}`;

// ترتيب الحقول ثابت حسب توثيق Paymob (Transaction Processed callback)
const HMAC_FIELDS = [
  "amount_cents",
  "created_at",
  "currency",
  "error_occured",
  "has_parent_transaction",
  "id",
  "integration_id",
  "is_3d_secure",
  "is_auth",
  "is_capture",
  "is_refunded",
  "is_standalone_payment",
  "is_voided",
  "order.id",
  "owner",
  "pending",
  "source_data.pan",
  "source_data.sub_type",
  "source_data.type",
  "success",
];

const pick = (obj, path) =>
  path.split(".").reduce((o, k) => (o == null ? undefined : o[k]), obj);

const buildHmacString = (obj) =>
  HMAC_FIELDS.map((f) => {
    const v = pick(obj, f);
    return v === undefined || v === null ? "" : String(v);
  }).join("");

// obj = req.body.obj ، received = req.query.hmac
const verifyHmac = (obj, received) => {
  if (!received || typeof received !== "string") return false;
  const expected = crypto
    .createHmac("sha512", process.env.PAYMOB_HMAC_SECRET)
    .update(buildHmacString(obj))
    .digest("hex");
  const a = Buffer.from(expected);
  const b = Buffer.from(received);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
};

module.exports = { createIntention, checkoutUrl, verifyHmac, buildHmacString };
