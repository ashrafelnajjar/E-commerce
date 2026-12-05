const Joi = require("joi");
const objectId = require("../middlewares/objectId");

const createOrderSchema = {
  body: Joi.object({
    shippingAddress: Joi.object({
      fullName: Joi.string().trim().min(2).max(80).required(),
      phone: Joi.string()
        .trim()
        .pattern(/^[0-9+]{8,15}$/)
        .required(),
      city: Joi.string().trim().min(2).max(60).required(),
      street: Joi.string().trim().min(3).max(200).required(),
    }).required(),
    paymentMethod: Joi.string().valid("COD", "online").required(),
  }),
};
const orderIdParamSchema = {
  params: Joi.object({
    id: Joi.string().custom(objectId).hex().length(24).required(),
  }),
};

const listOrdersSchema = {
  query: Joi.object({
    page: Joi.number().integer().min(1).default(1),
    limit: Joi.number().integer().min(1).max(50).default(10),
    status: Joi.string().valid(
      "pending",
      "confirmed",
      "shipped",
      "delivered",
      "cancelled",
    ),
  }),
};

module.exports = { createOrderSchema, orderIdParamSchema, listOrdersSchema };
