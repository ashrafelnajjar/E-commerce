const Order = require("../models/order");

// بيشغّل Order.expireUnpaid() كل دقيقة
const startExpireJob = () => {
  setInterval(
    () => Order.expireUnpaid().catch((e) => console.error("expireUnpaid failed:", e)),
    60 * 1000
  );
};

module.exports = { startExpireJob };
