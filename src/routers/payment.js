const express = require("express");
const router = express.Router();
const joivalidation = require("../middlewares/joi-validation");
const auth = require("../middlewares/auth");
const checkoutSessionSchema = require("../validators/stripe");
const checkoutSession = require("../controllers/stripe");

router.post(
  "/checkout-session/:orderId",
  auth,
  joivalidation(checkoutSessionSchema),
  checkoutSession,
);
 module.exports = router