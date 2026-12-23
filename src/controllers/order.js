const Cart = require("../models/cart");
const Product = require("../models/product");
const Order = require("../models/order");
const AppError = require("../utils/AppError");
const { startPayment } = require("./paymob");
const { stockOps, restoreStock } = require("../services/stock");

const createOrder = async (req, res) => {
  const { shippingAddress, paymentMethod } = req.body;

  const cart = await Cart.findOne({ user: req.user._id });
  if (!cart || cart.cartItems.length === 0)
    throw new AppError("Your cart is empty", 400);

  const products = await Product.find({
    _id: { $in: cart.cartItems.map((i) => i.product) },
  });
  const byId = new Map(products.map((p) => [String(p._id), p]));

  const items = [];
  const problems = [];
  for (const ci of cart.cartItems) {
    const p = byId.get(String(ci.product));
    if (!p || !p.isAvailable) {
      problems.push("a product in your cart is no longer available");
      continue;
    }
    let price;
    let stock;
    let sku;
    if (p.variants.length > 0) {
      const v = ci.variant && p.variants.id(ci.variant);
      if (!v) {
        problems.push(`"${p.name}": this option is no longer available`);
        continue;
      }
      price = v.price;
      stock = v.stock;
      sku = v.sku;
    }
    if (stock < ci.quantity) {
      problems.push(
        `"${p.name}": only ${stock} piece(s) left, you requested ${ci.quantity}`,
      );
      continue;
    }
    items.push({
      product: p._id,
      variant: ci.variant,
      name: p.name,
      slug: p.slug,
      sku,
      price,
      quantity: ci.quantity,
    });
  }
  if (problems.length) throw new AppError(problems.join(" | "), 409);

  const reserved = [];
  try {
    for (const it of items) {
      const ops = stockOps(it, it.quantity);
      const ok = await Product.findOneAndUpdate(ops.filter, ops.reserve);
      if (!ok)
        throw new AppError(`Sorry, "${it.name}" just went out of stock`, 409);
      reserved.push(it);
    }

    const total = items.reduce((s, i) => s + i.price * i.quantity, 0);
    const order = await Order.create({
      user: req.user._id,
      items,
      shippingAddress,
      paymentMethod,
      total,
      expiresAt:
        paymentMethod === "online"
          ? new Date(Date.now() + 11 * 60 * 1000)
          : undefined,
    });

    await Cart.deleteOne({ _id: cart._id });

    let paymentUrl = null;
    if (paymentMethod === "online") {
      try {
        paymentUrl = await startPayment(order, req.user);
      } catch (e) {
        console.error("startPayment failed:", e.message);
      }
    }

    res.status(201).json({
      status: "success",
      message:
        paymentMethod === "online"
          ? "Order created. Complete the payment within 30 minutes."
          : "Order placed successfully",
      data: { order, paymentUrl },
    });
  } catch (err) {
    await restoreStock(reserved);
    throw err;
  }
};
// my orders
const getMyOrders = async (req, res) => {
  const page = Number(req.query.page) || 1;
  const limit = Number(req.query.limit) || 10;
  const filter = { user: req.user._id };
  if (req.query.status) filter.status = req.query.status;

  const [orders, total] = await Promise.all([
    Order.find(filter)
      .sort("-createdAt")
      .skip((page - 1) * limit)
      .limit(limit),
    Order.countDocuments(filter),
  ]);

  res.status(200).json({
    status: "success",
    results: orders.length,
    total,
    page,
    pages: Math.ceil(total / limit),
    data: { orders },
  });
};

//admin or order person
const getOrder = async (req, res) => {
  const filter = { _id: req.params.id };
  if (req.user.role !== "admin") filter.user = req.user._id;

  const order = await Order.findOne(filter);
  if (!order) throw new AppError("Order not found", 404);

  res.status(200).json({ status: "success", data: { order } });
};

const cancelOrder = async (req, res) => {
  const order = await Order.findOneAndUpdate(
    {
      _id: req.params.id,
      user: req.user._id,
      status: "pending",
      paymentStatus: "unpaid",
    },
    { $set: { status: "cancelled" }, $unset: { expiresAt: 1 } },
    { returnDocument: "after" },
  );

  if (!order) {
    const exists = await Order.findOne({
      _id: req.params.id,
      user: req.user._id,
    }).select("status paymentStatus");
    if (!exists) throw new AppError("Order not found", 404);
    if (exists.paymentStatus === "paid") {
      throw new AppError(
        "This order is already paid, please contact support for a refund",
        409,
      );
    }
    throw new AppError(
      `Order can't be cancelled (status: ${exists.status})`,
      409,
    );
  }

  await restoreStock(order.items);
  res
    .status(200)
    .json({ status: "success", message: "Order cancelled", data: { order } });
};

module.exports = { createOrder, getMyOrders, getOrder, cancelOrder };
