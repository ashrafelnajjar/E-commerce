const AppError = require("../utils/AppError");
const Cart = require("../models/cart");
const Product = require("../models/product");

const addCart = async (req, res) => {
  const { productId, variantId, quantity } = req.body;
  const product = await Product.findOne(
    { _id: productId, isAvailable: true, "variants._id": variantId },
    {
      name: 1,
      description: 1,
      category: 1,
      ratingAverage: 1,
      isAvailable: 1,
      "variants.$": 1,
    },
  ).populate("category", "name slug");

  if (!product || !product.isAvailable)
    throw new AppError("product not found", 404);

  const variant = product.variants.find(
    (v) => v._id.toString() === variantId.toString(),
  );
  if (!variant) {
    return next(new AppError("product not found", 404));
  }

  if (quantity < 1)
    throw new AppError("quantity must be greater or equal than 1", 409);
  const productprice = variant.price;
  const stock = variant.stock;
  // console.log(stock);
  // console.log(productprice);
  if (stock < quantity || stock === 0)
    throw new AppError(`there are only ${stock} piece of this product`, 404);
  let cart = await Cart.findOne({ user: req.user._id });
  if (!cart) {
    cart = await Cart.create({
      user: req.user._id,
      cartItems: {
        product: product,
        variant: variant,
        quantity,
        Price: productprice,
      },
      totalPrice: quantity * productprice,
    });
  } else {
    const cartindex = cart.cartItems.findIndex(
      (item) =>
        item.product?.toString() === productId.toString() &&
        item.variant?.toString() === variantId.toString(),
    );
    if (cartindex >= 0) {
      if (stock < cart.cartItems[cartindex].quantity + quantity) {
        throw new AppError(`only ${variant.stock} piece(s) available`, 409);
      } else {
        cart.cartItems[cartindex].quantity += quantity;
      }
    } else {
      cart.cartItems.push({
        product: product,
        variant: variant,
        quantity,
        Price: productprice,
      });
    }
    cart.totalPrice = cart.cartItems.reduce(
      (acc, item) => acc + Number(item.Price) * Number(item.quantity),
      0,
    );
  }
  const productObj = typeof product.toObject === "function" ? product.toObject() : product;
  const normalizedProduct = {
    ...productObj,
    variants: (productObj.variants || []).map((variant) => ({
      ...variant,
      images: variant.images || [],
    })),
  };

  await cart.save();
  res.status(200).json({
    status: "success",
    message: "The product has been successfully added to the cart.",
    data: {
      product: normalizedProduct,
    },
  });
};

const getCart = async (req, res, next) => {
  try {
    const userId = req.user?._id;
    const cart = await Cart.findOne({ user: userId }).populate({
      path: "cartItems.product",
      select: "name description category ratingAverage isAvailable variants",
    });

    if (!cart) {
      return res.status(200).json({
        status: "success",
        data: {
          cart: {
            user: userId,
            cartItems: [],
            totalPrice: 0,
            itemsCount: 0,
          },
        },
      });
    }

    const cartObj = cart.toObject();

    const formattedItems = cartObj.cartItems.map((item) => {
      const productDoc = item.product;
      const matchedVariant = productDoc?.variants?.find(
        (v) => v._id?.toString() === item.variant?.toString(),
      );

      const variantImages = matchedVariant?.images || [];

      let cleanProduct = null;
      if (productDoc) {
        const { variants, ...restProduct } = productDoc;
        // images هنا = صور الـ variant المختار عشان تبان مباشرة في الـ cart
        cleanProduct = { ...restProduct, images: variantImages };
      }

      const quantity = Number(item.quantity) || 0;
      const unitPrice = Number(item.Price ?? matchedVariant?.price) || 0;

      return {
        _id: item._id,
        product: cleanProduct,
        variant: matchedVariant ? { ...matchedVariant, images: variantImages } : null,
        quantity,
        Price: unitPrice,
        itemTotal: quantity * unitPrice,
      };
    });

    const totalPrice = formattedItems.reduce(
      (sum, item) => sum + item.itemTotal,
      0,
    );

    const itemsCount = formattedItems.reduce(
      (sum, item) => sum + item.quantity,
      0,
    );

    return res.status(200).json({
      status: "success",
      data: {
        cart: {
          _id: cartObj._id,
          user: cartObj.user,
          cartItems: formattedItems,
          totalPrice,
          itemsCount,
          updatedAt: cartObj.updatedAt,
        },
      },
    });
  } catch (err) {
    next(err);
  }
};
const updateCart = async (req, res, next) => {
  try {
    const userId = req.user?._id;
    const { quantity } = req.body;
    const { itemId } = req.params;
    const newQty = Number(quantity);

    if (Number.isNaN(newQty)) {
      return next(new AppError("the number must be integer", 400));
    }

    const cart = await Cart.findOne({ user: userId });
    if (!cart) {
      throw new AppError("cart not found", 404);
    }

    const itemIndex = cart.cartItems.findIndex((item) => {
      if (itemId) {
        return item._id?.toString() === itemId.toString();
      }

    });

    if (itemIndex === -1) {
      return next(new AppError("item not found", 404));
    }

    //quantity <= 0  delete it 
    if (newQty <= 0) {
      cart.cartItems.splice(itemIndex, 1);
    } else {
      const targetItem = cart.cartItems[itemIndex];

      //check el product mogood wla laa
      const product = await Product.findById(targetItem.product).select(
        "price isAvailable variants",
      );

      if (!product || !product.isAvailable) {
        return next(new AppError("product not available now.", 404));
      }

      const matchedVariant = product.variants?.find(
        (v) => v._id?.toString() === targetItem.variant?.toString(),
      );
      const availableStock = matchedVariant
        ? Number(matchedVariant.stock)
        : Number(product.stock);

      if (Number.isNaN(availableStock) || newQty > availableStock) {
        return next(
          new AppError(
            `available quantity :${Math.max(0, availableStock || 0)} pieces`,
            409,
          ),
        );
      }
      ///

      const unitPrice = Number(matchedVariant?.price) || 0;
      targetItem.quantity = newQty;
      targetItem.Price = unitPrice;
    }

    cart.totalPrice = cart.cartItems.reduce((sum, item) => {
      const p = Number(item.Price) || 0;
      const q = Number(item.quantity) || 0;
      return sum + p * q;
    }, 0);

    await cart.save();

    return res.status(200).json({
      status: "success",
      message: newQty <= 0 ?"The item has been removed from the cart." : "The cart has been updated successfully.",
      data: { cart },
    });
  } catch (err) {
    next(err);
  }
};
const removeCart = async (req, res, next) => {
  try {
    const {itemId} = req.params;
    const cart = await Cart.findOne({ user: req.user._id });
    if (!cart) throw new AppError("cart not found", 404);
    const itemIndex = cart.cartItems.findIndex(
      (item) => item._id.toString() === itemId.toString(),
    );

    if (itemIndex === -1) {
      throw new AppError("item not found in cart", 404);
    }

    cart.cartItems.splice(itemIndex, 1);

    cart.totalPrice = cart.cartItems.reduce(
      (acc, item) => acc + item.Price * item.quantity,
      0,
    );
    await cart.save();

    res.status(200).json({
      status: "success",
      message: "deleted successfully",
      data: { cart },
    });
  } catch (err) {
    next(err);
  }
};

module.exports = { getCart, addCart, updateCart, removeCart };
