const Order = require("../models/order");

const startExpireJob = () => {
  console.log("expire job started");
  setInterval(async () => {
    try {
      const n = await Order.expireUnpaid();
      console.log("expire job tick, cancelled:", n);
    } catch (e) {
      console.error("expireUnpaid failed:", e);
    }
  }, 60 * 1000);
};

module.exports = { startExpireJob };