const Joi = require("joi");
const objectId = require("../middlewares/objectId");

const imageSchema = Joi.object({
  url: Joi.string().uri({ scheme: ["http", "https"] }).required(),
  fileId: Joi.string().trim().max(200).allow(null, ""),
});

// بنقبل الصورة كـ object { url, fileId } أو كـ string URL مباشرة
const variantImageSchema = Joi.alternatives().try(
  imageSchema,
  Joi.string().uri({ scheme: ["http", "https"] }),
);

const variantSchema = Joi.object({
  sku: Joi.string().trim().uppercase().min(2).max(50).required(),
  color: Joi.string().trim().min(1).max(50).required(),
  material: Joi.string().trim().min(1).max(50).required(),
  size: Joi.string().trim().min(1).max(20).required(),
  price: Joi.number().positive().precision(2).required(),
  stock: Joi.number().integer().min(0).default(0),
  images: Joi.array().items(variantImageSchema).max(5),
  // sold: مش بيتبعت من العميل، السيرفر هو اللي بيزوّده بعد كل أوردر
});

const getAllProductsSchema = {
  query: Joi.object({
    page: Joi.number().integer().min(1).default(1),
    limit: Joi.number().integer().min(1).max(50).default(10),
    category: Joi.string().required(),
    minPrice: Joi.number().min(0),
    maxPrice: Joi.number().min(0),
    sort: Joi.string().valid(
      "price",
      "-price",
      "-createdAt",
      "ratingAverage",
      "-ratingAverage",
    ),
  }).unknown(true),
};
const getProductByIdSchema = {
  params: Joi.object({
    id: Joi.string().custom(objectId).required(),
  }),
};
const createProductSchema = {
  body: Joi.object({
    name: Joi.string().trim().min(2).max(120).required(),
    description: Joi.string().trim().min(4).max(200).required(),
    category: Joi.string().custom(objectId).required(),
    isAvailable: Joi.boolean(),
    variants: Joi.array().items(variantSchema).max(50).unique("sku"), // ممنوع sku مكرر في نفس المنتج
  }),
};

// التعديل: كل الحقول اختيارية، بس لازم حقل واحد على الأقل
const updateProductSchema = {
  params: Joi.object({
    id: Joi.string().custom(objectId).required(),
  }),
  body: Joi.object({
    name: Joi.string().trim().min(2).max(120),
    description: Joi.string().trim().min(10).max(2000),
    category: Joi.string().custom(objectId),
    isAvailable: Joi.boolean(),
    variants: Joi.array().items(variantSchema).max(50).unique("sku"),
  }).min(1),
};

const removeProductSchema = {
  params: Joi.object({
    id: Joi.string().custom(objectId).required(),
  }),
};

module.exports = {
  getAllProductsSchema,
  createProductSchema,
  updateProductSchema,
  getProductByIdSchema,
  removeProductSchema,
};
