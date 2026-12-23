const Joi = require("joi");

const fileIdParamSchema = {
  params: Joi.object({
    fileId: Joi.string()
      .trim()
      .pattern(/^[A-Za-z0-9_-]+$/)
      .min(5)
      .max(100)
      .required(),
  }),
};

module.exports = { fileIdParamSchema };
