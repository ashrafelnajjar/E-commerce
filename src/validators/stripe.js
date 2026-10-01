const Joi = require("joi");
const objectId = require("../middlewares/objectId");

const checkoutSessionSchema = {
  params: Joi.object().keys({
    orderId: Joi.string().custom(objectId).required()
  }),
};

module.exports =  checkoutSessionSchema ;
