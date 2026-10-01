const Joi = require("joi");
const objectId = require("../middlewares/objectId");

const addToCartSchema = {
  body: Joi.object().keys({
    productId: Joi.string().custom(objectId).required(),
    variantId: Joi.string().custom(objectId),
    quantity: Joi.number().required,
  }),
};

const updateCartSchema = {
  params: Joi.object().keys({
    itemId: Joi.string().custom(objectId).required(),
  }),
  body: Joi.object().keys({
    quantity: Joi.number().required,
  }),
};
const removeCartSchema = {
  params: Joi.object().keys({
    itemId: Joi.string().custom(objectId).required(),
  }),
};
module.exports = { updateCartSchema, addToCartSchema, removeCartSchema };
