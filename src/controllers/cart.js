const AppError = require("../utils/AppError");
const Cart = require("../models/cart");
const Product = require("../models/product");

//add
const addCart = async (req, res) => {
  const { productId, variantId, quantity } = req.body;
  const product = await Product.findById(productId);
  if (!product) throw new AppError("product not found", 404);

  let stock = product.stock;
  let productprice = product.price;
  let variant = null;
  if (variantId) {
    variant = product.variants.id(variantId);
    if (!variant) throw new AppError("specific type of product not found", 404);
    productprice = variant.price;
    stock = variant.stock;
  }
  if (stock < quantity)
    throw new AppError(`"there are only ${stock} piece of this product"`);

  let cart = await Cart.findOne({ user: req.user._id });
  if (!cart) {
    cart = await Cart.create({
      user: req.user._id,
      cartItems: {
        product: productId,
        variant: variantId,
        quantity,
        price: productprice,
      },
      totalPrice: quantity * productprice,
    });
  } else {
    const cartindex = cart.cartItems.findIndex(
      (item) =>
        item.product.toString() === productId &&
        (variantId ? item.variantId.toString() === variantId : true),
    );
    if (cartindex >= 0) {
      cart.cartItems[cartindex].quantity += quantity;
    } else {
      cart.cartItems.push({
        product: productId,
        variant: variantId,
        quantity,
        price: productprice,
      });
    }
    ((cart.totalPrice = cart.cartItems.reduce(
      (acc, item) => acc + item.Price * item.quantity,
    )),
      0);
    await cart.save();
  }
  stock -= quantity;
  await product.save();

  res.status(200).json({
    status: "success",
    message: "تمت إضافة المنتج للسلة بنجاح",
    data: { cart },
  });
};

const getCart = async (req, res) => {
  const cart = await Cart.findOne({ user: req.user._id }).populate({
    path: "cartItems.product",
    select: "title imagfeature description",
  });
  if (!cart) throw new AppError("cart is empty", 404);
  res.status(200).json({
    message: "success",
    data: { cart },
  });
};
const updateCart = async (req, res, next) => {
  const itemId = req.params.itemId;
  const { quantity } = req.body;

  if (!quantity || quantity <= 0) {
    throw new AppError("Please provide a valid quantity greater than 0", 400);
  }
  const cart = await Cart.findOne({ user: req.user._id });
  if (!cart) throw new AppError("Cart not found", 404);
  const itemIndex = cart.cartItems.findIndex(
    (item) => item._id.toString() === itemId,
  );
  if (itemIndex === -1) {
    throw new AppError("Item not found in cart", 404);
  }
  const cartItem = cart.cartItems[itemIndex];
  const oldQuantity = cartItem.quantity;
  const quantityDifference = quantity - oldQuantity;
  if (quantityDifference === 0) {
    return res.status(200).json({ status: "success", data: { cart } });
  }
  const product = await Product.findById(cartItem.product);
  if (!product) throw new AppError("Product not found", 404);
  let targetStockHolder = product;
  if (cartItem.variantId) {
    targetStockHolder = product.variants.id(cartItem.variantId);
    if (!targetStockHolder) {
      throw new AppError("Product variant not found", 404);
    }
  }

  if (quantityDifference > 0 && targetStockHolder.stock < quantityDifference) {
    throw new AppError(
      `Not enough stock available. Only ${targetStockHolder.stock} pieces left`,
      400,
    );
  }

  targetStockHolder.stock -= quantityDifference;
  await product.save();

  cartItem.quantity = quantity;

  cart.totalPrice = cart.cartItems.reduce(
    (acc, item) => acc + item.price * item.quantity,
    0,
  );

  await cart.save();
  return res.status(200).json({ status: "success", data: { cart } });
};
const removeCart = async (req, res, next) => {
  const itemId = req.params.itemId;
  const cart = await Cart.findOne({ user: req.user._id });
  if (!cart) throw new AppError("cart not found", 404);
  const itemIndex = cart.cartItems.findIndex(
    (item) => item._id.toString() === itemId,
  );

  if (itemIndex === -1) {
    throw new AppError("item not found in cart", 404);
  }

  const cartItem = cart.cartItems[itemIndex];

  const product = await Product.findById(cartItem.product);
  if (product) {
    if (cartItem.variantId) {
      const variant = product.variants.id(cartItem.variantId);
      if (variant) {
        variant.stock += cartItem.quantity;
      }
    } else {
      product.stock += cartItem.quantity;
    }
    await product.save();
  }
  cart.cartItems.splice(itemIndex, 1);
  cart.totalPrice = cart.cartItems.reduce(
    (acc, item) => acc + item.Price * item.quantity,
    0,
  );
  await cart.save();

  res.status(200).json({
    status: "success",
    message: "تم حذف المنتج وإرجاع الكمية للمخزون بنجاح",
    data: { cart },
  });
};

module.exports = { getCart, addCart, updateCart, removeCart };
