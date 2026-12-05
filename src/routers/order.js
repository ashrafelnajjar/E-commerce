const express = require("express");
const router = express.Router();

const auth = require("../middlewares/auth");
const joivalidation = require("../middlewares/joi-validation");
const { createOrderSchema, orderIdParamSchema, listOrdersSchema } = require("../validators/order");
const { createOrder, getMyOrders, getOrder, cancelOrder } = require("../controllers/order");
const { payOrder } = require("../controllers/paymob");
const restrictTo = require("../middlewares/restrictTo")

router.post("/",auth, joivalidation(createOrderSchema), createOrder);
router.get("/",auth, joivalidation(listOrdersSchema), getMyOrders);
router.get("/:id", auth,joivalidation(orderIdParamSchema), getOrder);
router.post("/:id/pay",auth, joivalidation(orderIdParamSchema), payOrder);
router.delete("/:id", auth, joivalidation(orderIdParamSchema,), cancelOrder);


module.exports = router;
