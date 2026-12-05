const express = require("express");
const router = express.Router();
const {
  getCart,
  addCart,
  updateCart,
  removeCart,
} = require("../controllers/cart");
const joivalidation = require("../middlewares/joi-validation");
const {
  updateCartSchema,
  addToCartSchema,
  removeCartSchema,
} = require("../validators/cart");
const auth = require("../middlewares/auth");

router.get("/",auth,  getCart);
router.patch("/:itemId",auth, joivalidation(updateCartSchema), updateCart);
router.delete("/:itemId", auth,joivalidation(removeCartSchema), removeCart);
router.post("/", auth,joivalidation(addToCartSchema), addCart);

module.exports = router