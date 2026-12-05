const express = require("express");
const router = express.Router();
const { paymobWebhook } = require("../controllers/paymob");

// من غير auth: Paymob هو اللي بيندهه، والحماية بالـ HMAC
router.post("/webhook", paymobWebhook);

module.exports = router;
