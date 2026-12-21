const Order = require("../models/order");

// على Vercel مفيش setInterval، فنلغي الأوردرات اللي وقتها خلص "عند أول طلب"
// بيتحط قبل أي route بيتعامل مع الأوردرات (وقبل createOrder عشان المخزون المحجوز يرجع)
const expireStale = async (req, res, next) => {
  try {
    await Order.expireUnpaid();
  } catch (e) {
    console.error("expireUnpaid failed:", e); // ما نوقفش الطلب بسبب الـ cleanup
  }
  next();
};

module.exports = expireStale;
