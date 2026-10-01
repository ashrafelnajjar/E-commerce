const Joi = require("joi");
const objectId = require("../middlewares/objectId");

const getAllProductsSchema = {
  query: Joi.object()
    .keys({
      page: Joi.number().integer().min(1).default(1),
      limit: Joi.number().integer().min(1).max(100).default(10),

      sort: Joi.string().trim(),
      fields: Joi.string().trim(),
      search: Joi.string().trim().allow(""),
    })
    .unknown(true),
};
const getProductByIdSchema = {
  params: Joi.object().keys({
    id: Joi.string().custom(objectId).required(),
  }),
};
const updateproductSchema = {
  params: Joi.object().keys({
    id: Joi.string().custom(objectId).required(),
  }),
  body: Joi.object()
    .keys({
      name: Joi.string().trim().min(3).max(150).optional(),
      description: Joi.string().trim().min(10).optional(),
      price: Joi.number().positive().optional(),
      quantity: Joi.number().integer().min(0).optional(),
      category: Joi.string().custom(objectId).optional(),
      featuredImage: Joi.string().uri().optional(),
    })
    .min(1),
};
const craeteProductSchema = {
  body: Joi.object()
    .keys({
      name: Joi.string().trim().min(3).max(150).optional(),
      description: Joi.string().trim().min(10).optional(),
      price: Joi.number().positive().optional(),
      quantity: Joi.number().integer().min(0).optional(),
      category: Joi.string().custom(objectId).optional(),
      featuredImage: Joi.string().uri().optional(),
    })
    .min(1),
};
const removeProductSchema = {
  params: Joi.object().keys({
    id: Joi.string().custom(objectId).required(),
  }),
};

module.exports = {
  getAllProductsSchema,
  craeteProductSchema,
  updateproductSchema,
  getProductByIdSchema,
  removeProductSchema,
};
