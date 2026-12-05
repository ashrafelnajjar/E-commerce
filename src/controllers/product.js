const AppError = require("../utils/AppError");
const Product = require("../models/product");
const clearCache = require("../utils/clearCache");
const Category = require("../models/category");
const mongoose = require("mongoose");



const getAllProducts = async (req, res) => {
  const { page, limit, category, minPrice, maxPrice, sort, search } = req.query;

  const pageNum = Number(page) || 1;
  const limitNum = Number(limit) || 10;

  // شرط السعر (على الـ variants)
  const priceCond = {};
  if (minPrice !== undefined) priceCond.$gte = Number(minPrice);
  if (maxPrice !== undefined) priceCond.$lte = Number(maxPrice);
  const hasPrice = Object.keys(priceCond).length > 0;

  // 1) الفلتر الأساسي
  const match = { isAvailable: true };
  if (category) {
   const cat = await Category.findOne({ slug: category }).select("_id")

    if (!cat) {
      // فئة مش موجودة: نرجّع قايمة فاضية بدل خطأ
      return res.status(200).json({
        status: "success",
        results: 0,
        total: 0,
        page: 1,
        pages: 0,
        data: { products: [] },
      });
    }
    match.category = cat._id; // ObjectId جاهز، مفيش داعي لـ new ObjectId
  } // الـ aggregate مش بيحوّل الـ id لوحده
  if (search) {
    const safe = search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    match.name = { $regex: safe, $options: "i" };
  }
  if (hasPrice) match.variants = { $elemMatch: { price: priceCond } }; // فيه variant واحد على الأقل في النطاق

  // 2) الترتيب
  const sortMap = {
    price: { minVariantPrice: 1 },
    "-price": { minVariantPrice: -1 },
    ratingAverage: { ratingAverage: 1 },
    "-ratingAverage": { ratingAverage: -1 },
    "-createdAt": { createdAt: -1 },
  };
  const sortStage = sortMap[sort] || { createdAt: -1 };

  // 3) الـ pipeline
  const pipeline = [
    { $match: match },
    {
      $addFields: {
        // يرجّع بس الـ variants اللي في النطاق (لو مفيش فلتر سعر، يرجّعهم كلهم)
        variants: hasPrice
          ? {
              $filter: {
                input: "$variants",
                as: "v",
                cond: {
                  $and: [
                    ...(priceCond.$gte !== undefined
                      ? [{ $gte: ["$$v.price", priceCond.$gte] }]
                      : []),
                    ...(priceCond.$lte !== undefined
                      ? [{ $lte: ["$$v.price", priceCond.$lte] }]
                      : []),
                  ],
                },
              },
            }
          : "$variants",
      },
    },
    { $addFields: { minVariantPrice: { $min: "$variants.price" } } },
    { $sort: sortStage },
    {
      $facet: {
        products: [{ $skip: (pageNum - 1) * limitNum }, { $limit: limitNum }],
        total: [{ $count: "count" }],
      },
    },
  ];

  const [result] = await Product.aggregate(pipeline);
  const total = result.total[0]?.count || 0;

  // الـ populate بعد الـ aggregate
  const products = await Product.populate(result.products, {
    path: "category",
    select: "name slug",
  });

  res.status(200).json({
    status: "success",
    results: products.length,
    total,
    page: pageNum,
    pages: Math.ceil(total / limitNum),
    data: { products },
  });
};

const getProductById = async (req, res, next) => {
  const id = req.params.id;
  const product = await Product.findOne(id).populate("category", "name slug");
  if (!product) throw new AppError("product not found", 404);
  res.status(200).json({ data: product });
};
const createproduct = async (req, res, next) => {
  const body = req.body;
  const category = await Category.findById(body.category);
  if (!category) throw new AppError("category not found", 404);
  const product = await Product.create(body);
  await clearCache("products");
  res.status(200).json({ data: product });
};
const updateproduct = async (req, res, next) => {
  const body = req.body;
  const id = req.params.id;
  const category = await Category.findById( body.category)
  if (!category) throw new AppError("category not found", 404);
  const product = await Product.findByIdAndUpdate(id, body,{ returnDocument: 'after', runValidators: true },);
  if (!product) throw new AppError("product not found", 404);
  await clearCache("products");
  res.status(200).json({ data: product });
};
const deleteProduct = async (req, res) => {
  const product = await Product.findByIdAndDelete(req.params.id);
  if (!product) {
    throw new AppError("product not found", 404);
  } else {
    await clearCache("products");
  }
  res.status(204).json({ message: "deleted successfully ", data: null });
};
module.exports = {
  getAllProducts,
  getProductById,
  createproduct,
  updateproduct,
  deleteProduct,
};
