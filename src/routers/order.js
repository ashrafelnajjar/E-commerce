const express = require("express");
const router = express.Router();
const {
  getOrderByid,
  getMyOrders,
  createOrder,
  cancelOrder,
} = require("../controllers/order");
const { createOrderSchema, getOrderByidSchema, removeOrderSchema } =require("../validators/order")
const joivalidation = require("../middlewares/joi-validation");
const auth = require("../middlewares/auth");

router.get("/:id" , auth , joivalidation(getOrderByidSchema) , getOrderByid)
router.get("/" , auth , getMyOrders)
router.post("/" , auth ,joivalidation(createOrderSchema) , createOrder)
router.delete("/:id" , auth ,joivalidation(removeOrderSchema) , cancelOrder)


module.exports = router
