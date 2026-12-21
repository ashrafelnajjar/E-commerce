const Order = require("../models/order");

// GET /cron/expire-orders   (Vercel Cron أو أي pinger خارجي)
const expireOrdersCron = async (req, res) => {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.authorization !== `Bearer ${secret}`) {
    return res.status(401).json({ status: "fail", message: "Unauthorized" });
  }
  const cancelled = await Order.expireUnpaid();
  res.status(200).json({ status: "success", cancelled });
};

module.exports = { expireOrdersCron };
