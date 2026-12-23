const AppError = require("../utils/AppError");
const Product = require("../models/product");
const clearCache = require("../utils/clearCache");
const Category = require("../models/category");
const mongoose = require("mongoose");
const { uploadImages, deleteImages } = require("../services/imageKit");

const normalizeImages = (images = []) =>
  images.map((image) =>
    typeof image === "string"
      ? { url: image, fileId: null }
      : { url: image.url, fileId: image.fileId || null },
  );

const getFileIds = (variants = []) =>
  variants
    .flatMap((variant) => (variant.images || []).map((image) => image.fileId))
    .filter(Boolean);

const withVariantImages = (product) => {
  const obj =
    typeof product?.toObject === "function" ? product.toObject() : product;
  return {
    ...obj,
    variants: (obj.variants || []).map((variant) => ({
      ...variant,
      images: variant.images || [],
    })),
  };
};

const uploadVariantFiles = async (variantFiles) => {
  const imagesByVariant = new Map();
  if (!variantFiles || variantFiles.size === 0) {
    return { imagesByVariant, uploaded: [] };
  }

  const files = [];
  const owners = [];
  for (const [index, list] of variantFiles) {
    for (const file of list) {
      files.push(file);
      owners.push(index);
    }
  }

  const uploaded = await uploadImages(files, "/products");
  uploaded.forEach((image, i) => {
    const index = owners[i];
    if (!imagesByVariant.has(index)) imagesByVariant.set(index, []);
    imagesByVariant.get(index).push(image);
  });

  return { imagesByVariant, uploaded };
};

const MAX_VARIANT_IMAGES = 5;

const attachVariantImages = (
  variants = [],
  imagesByVariant,
  existingImagesBySku,
) =>
  variants.map((variant, index) => {
    const baseImages =
      variant.images === undefined
        ? existingImagesBySku?.get(variant.sku) || []
        : normalizeImages(variant.images);
    const images = [...baseImages, ...(imagesByVariant.get(index) || [])];

    if (images.length > MAX_VARIANT_IMAGES) {
      throw new AppError(
        `Variant ${index} can have at most ${MAX_VARIANT_IMAGES} images`,
        400,
      );
    }
    return { ...variant, images };
  });

const getAllProducts = async (req, res) => {
  const { page, limit, category, minPrice, maxPrice, sort, search } = req.query;

  const pageNum = Number(page) || 1;
  const limitNum = Number(limit) || 10;

  const priceCond = {};
  if (minPrice !== undefined) priceCond.$gte = Number(minPrice);
  if (maxPrice !== undefined) priceCond.$lte = Number(maxPrice);
  const hasPrice = Object.keys(priceCond).length > 0;

  const match = { isAvailable: true };
  if (category) {
    const cat = await Category.findOne({ slug: category }).select("_id");

    if (!cat) {
      return res.status(200).json({
        status: "success",
        results: 0,
        total: 0,
        page: 1,
        pages: 0,
        data: { products: [] },
      });
    }
    match.category = cat._id;
  }
  if (search) {
    const safe = search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    match.name = { $regex: safe, $options: "i" };
  }
  if (hasPrice) match.variants = { $elemMatch: { price: priceCond } }; // فيه variant واحد على الأقل في النطاق

  const sortMap = {
    price: { minVariantPrice: 1 },
    "-price": { minVariantPrice: -1 },
    ratingAverage: { ratingAverage: 1 },
    "-ratingAverage": { ratingAverage: -1 },
    "-createdAt": { createdAt: -1 },
  };
  const sortStage = sortMap[sort] || { createdAt: -1 };

  const pipeline = [
    { $match: match },
    {
      $addFields: {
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

  const products = (
    await Product.populate(result.products, {
      path: "category",
      select: "name slug",
    })
  ).map(withVariantImages);

  res.status(200).json({
    status: "success",
    results: products.length,
    total,
    page: pageNum,
    pages: Math.ceil(total / limitNum),
    data: { products },
  });
};

const getProductById = async (req, res) => {
  const id = req.params.id;
  const product = await Product.findOne(id).populate("category", "name slug");
  if (!product) throw new AppError("product not found", 404);
  res.status(200).json({ data: withVariantImages(product) });
};
const createproduct = async (req, res) => {
  const { variants = [], ...body } = req.body;
  const category = await Category.findById(body.category);
  if (!category) throw new AppError("category not found", 404);

  const { imagesByVariant, uploaded } = await uploadVariantFiles(
    req.variantFiles,
  );

  let product;
  try {
    const productData = {
      ...body,
      variants: attachVariantImages(variants, imagesByVariant),
    };
    product = await Product.create(productData);
  } catch (err) {
    await deleteImages(uploaded.map((image) => image.fileId));
    throw err;
  }

  await clearCache("products");
  res.status(200).json({ data: product });
};
const updateproduct = async (req, res) => {
  const { variants, ...body } = req.body;
  const id = req.params.id;

  const existing = await Product.findById(id);
  if (!existing) throw new AppError("product not found", 404);

  if (body.category !== undefined) {
    const category = await Category.findById(body.category);
    if (!category) throw new AppError("category not found", 404);
  }

  const { imagesByVariant, uploaded } = await uploadVariantFiles(
    req.variantFiles,
  );
  const updateData = { ...body };
  const existingImagesBySku = new Map(
    existing.variants.map((variant) => [
      variant.sku,
      normalizeImages(variant.images),
    ]),
  );

  let product;
  try {
    if (variants !== undefined) {
      updateData.variants = attachVariantImages(
        variants,
        imagesByVariant,
        existingImagesBySku,
      );
    }
    product = await Product.findByIdAndUpdate(id, updateData, {
      returnDocument: "after",
      runValidators: true,
    });
  } catch (err) {
    await deleteImages(uploaded.map((image) => image.fileId));
    throw err;
  }

  if (!product) {
    await deleteImages(uploaded.map((image) => image.fileId));
    throw new AppError("product not found", 404);
  }

  if (updateData.variants !== undefined) {
    const newFileIds = new Set(getFileIds(product.variants));
    const removedFileIds = getFileIds(existing.variants).filter(
      (fileId) => !newFileIds.has(fileId),
    );
    await deleteImages(removedFileIds);
  }

  await clearCache("products");
  res.status(200).json({ data: product });
};
const deleteProduct = async (req, res) => {
  const product = await Product.findByIdAndDelete(req.params.id);
  if (!product) {
    throw new AppError("product not found", 404);
  }

  await deleteImages(getFileIds(product.variants));
  await clearCache("products");
  res.status(204).json({ message: "deleted successfully ", data: null });
};
module.exports = {
  getAllProducts,
  getProductById,
  createproduct,
  updateproduct,
  deleteProduct,
};
