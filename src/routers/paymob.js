const express = require("express");
const router = express.Router();
const { paymobWebhook } = require("../controllers/paymob");

router.post("/webhook", paymobWebhook);

module.exports = router;
