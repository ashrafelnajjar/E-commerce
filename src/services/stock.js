const Product = require("../models/product");

// الـ filter + الـ update لحجز (أو إرجاع) المخزون لعنصر واحد
const stockOps = (item, qty) => {
  if (item.variant) {
    return {
      filter: { _id: item.product, variants: { $elemMatch: { _id: item.variant, stock: { $gte: qty } } } },
      reserve: { $inc: { "variants.$.stock": -qty, "variants.$.sold": qty, stock: -qty } },
      restore: { $inc: { "variants.$[v].stock": qty, "variants.$[v].sold": -qty, stock: qty } },
      restoreOpts: { arrayFilters: [{ "v._id": item.variant }] },
    };
  }
  return {
    filter: { _id: item.product, stock: { $gte: qty } },
    reserve: { $inc: { stock: -qty } },
    restore: { $inc: { stock: qty } },
    restoreOpts: {},
  };
};

// بيرجّع المخزون للعناصر اللي اتحجزت (rollback / إلغاء)
const restoreStock = async (items) => {
  for (const it of items) {
    const ops = stockOps(it, it.quantity);
    await Product.updateOne({ _id: it.product }, ops.restore, ops.restoreOpts);
  }
};

module.exports = { stockOps, restoreStock };
