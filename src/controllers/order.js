 const Order = require("../models/order");
const Cart = require("../models/cart");
const Product = require("../models/product");
const AppError = require("../utils/AppError");


const createOrder = async (req, res) => {
  const { shippingAddress, paymentMethodType} = req.body;

  const cart = await Cart.findOne({ user: req.user._id });

  if (!cart || cart.cartItems.length === 0)
    throw new AppError("cart is empty", 400);

  const totalOrderprice = cart.totalPrice;
  const order = await Order.create({
    user: req.user._id,
    cartItems: cart.cartItems,
    shippingAddress,
    totalOrderprice,
    paymentMethodType,
  });
  if (order) {
    const bulkOps = cart.cartItems.map((item) => ({
      updateOne: {
        filter: { _id: item.product },
        update: { $inc: { quantity: -item.quantity, sold: +item.quantity } },
      },
    }));
    await Product.bulkWrite(bulkOps, {});
    await Cart.findOneAndDelete({ user: req.user._id });
  }
  res.status(201).json({
    status: "success",
    data: order,
  });
};

const getMyOrders = async (req, res) => {
  const orders = await Order.find({ user: req.user._id })
    .populate("cartItems.product", " title imageCover price")
    .sort("-createAt");

  res.status(200).json({
    status: "success",
    results: orders.length,
    data: orders,
  });
};

const getOrderByid = async (req, res) => {
  const order = await Order.findById(req.params.id)
    .populate("user", "name email")
    .populate("cartItems.product", "title imageCover price");

  if (!order) throw new AppError("order not found", 404);

  if (
    order.user._id.toString() !== req.user._id.toString() &&
    req.user.role !== "admin"
  )
    throw new AppError("you are not authorized to accessthis order", 400);

  res.status(200).json({
    status: "success",
    data: order,
  });
};

const cancelOrder = async (req, res) => {
  const order = await Order.findById(req.params.id);
  if (!order) throw new AppError("order not found", 404);

  if (order.user._id !== req.user._id && req.user.role !== "admin")
    throw new AppError("you are not authorized to accessthis order", 400);

  order.status = "cancelled";
  await order.save();
  await Promise.all(
    order.cartItems.map((i) =>
      Product.updateOne({ _id: i.product }, { $inc: { stock: i.quantity } }),
    ),
  );
  res.json({ success: true, data: order });
};

module.exports = { getOrderByid, getMyOrders, createOrder, cancelOrder };
