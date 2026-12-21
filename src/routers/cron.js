const express = require("express");
const router = express.Router();
const { expireOrdersCron } = require("../controllers/cron");

router.get("/expire-orders", expireOrdersCron);

module.exports = router;
