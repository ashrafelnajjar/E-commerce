const Joi = require("joi");
const objectId = require("../middlewares/objectId");

const createOrderSchema = {
  body: Joi.object().keys({
    shippingAddress: Joi.string().required(),
    paymentMethodType: Joi.string().required(),
  }),
};
const getOrderByidSchema = {
  params: Joi.object().keys({
    orderId: Joi.string().custom(objectId).required(),
  }),
};
const removeOrderSchema = {
  params: Joi.object().keys({
    orderId: Joi.string().custom(objectId).required(),
  }),
};
module.exports = { createOrderSchema, getOrderByidSchema, removeOrderSchema };