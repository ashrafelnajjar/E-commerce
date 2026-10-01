const AppError = require("../utils/AppError");
const product = require("../models/product");


const getAllProduct = async (req, res, next) => {
  const queryObj = { ...req.query };
  const excludedFields = ["page", "sort", "limit", "fields", "search"];
  excludedFields.forEach((field) => delete queryObj[field]);

  let queryStr = JSON.stringify(queryObj);
  queryStr = queryStr.replace(/\b( gte|gt|lte|lt)\b/g, (match) => `$${match}`);
  let filterQuery = JSON.parse(queryStr);

  if (req.query.search) {
    filterQuery.$or = [
      { title: { $regex: req.query.search, $options: "i" } },
      { description: { $regex: req.query.search, $options: "i" } },
    ];
  }
  let query = product.find(filterQuery).populate("category", "name slug");
  if (req.query.sort) {
    const sortBy = req.query.sort.split(",").join(" ");
    query = query.sort(sortBy);
  } else {
    query = query.sort("-createdAt"); 
  }
  const page  = parseInt(req. query.page, 10) || 1;
  const limit = parseInt(req.query.limit, 10) || 10;
  const skip = (page - 1) * limit;

  query = query.skip(skip).limit(limit);

  const totalProducts = await product.countDocuments(filterQuery);


  const products = await query;

  res.status(200).json({
    status: "success",
    results: products.length,
    pagination: {
      totalProducts,
      totalPages: Math.ceil(totalProducts / limit),
      currentPage: page,
      limit,
    },
    data: { products },
  });
};
const getProductById = async (req, res, next) => {
  const id = req.params.id;
  const product = await product.findById(id).populate("category", "name");
  if (!product) throw new AppError("product not found", 404);
  res.status(200).json({data : product })
};
const createproduct = async (req, res, next) => {
  const body = req.body
  const product = await product.create(body)

  res.status(200).json({data : product })
};
const updateproduct = async (req, res, next) => {
  const body = req.body
  const id = req.params.id;
  const product = await product.findByIdAndUpdate(id , body , {new :true})
  if (!product) throw new AppError("product not found", 404);
  res.status(200).json({data : product })
};
const deleteProduct = async (req, res) => {
  const product = await product.findByIdAndDelete(req.params.id);
  if (!product) throw new AppError("product not found", 404);
  res.status(204).json({ status: 'success', data: null }); 
};
module.exports = {
    getAllProduct,
    getProductById,
    createproduct,
    updateproduct,
    deleteProduct
}
