const Joi = require("joi");
const objectId = require("../middlewares/objectId")
const createCategorySchema = {
  body: Joi.object({
    name: Joi.string().required().trim().min(2).max(50),
    slug: Joi.string().min(2).max(50).required(),
    description: Joi.string().max(300).required(),
    isActive: Joi.boolean().optional(),
  }),
};

const updateCategorySchema = {
  params: Joi.object().keys({
    id: Joi.string().custom(objectId).required(),
  }),
  body: Joi.object({
    name: Joi.string().trim().min(2).max(50).optional(),
    slug: Joi.string().min(2).max(50).optional(),
    description: Joi.string().max(300).optional(),
    isActive: Joi.boolean().optional(),
  }),
};
const deleteCategorySchema = {
  params: Joi.object().keys({
    id: Joi.string().custom(objectId).required(),
  }),
};

module.exports = {
  createCategorySchema,
  updateCategorySchema,
  deleteCategorySchema
};
