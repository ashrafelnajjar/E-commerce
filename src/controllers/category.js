const AppError = require("../utils/AppError");
const Category = require("../models/category");
const Product = require("../models/product");

const createCategory = async (req, res, next) => {
  const { name, slug, description } = req.body;
  const category = await Category.create({
    name,
    slug,
    description,
  });
  res.status(201).json({ status: "success", data: category });
};
const updateCategory = async (req, res, next) => {
  const { name, slug, description } = req.body;
  const category = await Category.findById(
    { _id: req.params.id },
    {
      name,
      slug,
      description,
    },
    { returnDocument : "after" , runValidators : true },
  );
  res.status(201).json({ status: "success", data: category });
};
const deleteCategory = async (req, res, next) => {
  const { id } = req.params;
  const hasProducts = await Product.exists({ category: id });
  if (hasProducts) {
    throw new AppError("This section cannot be deleted because there are products linked to it.", 400);
  }

  const category = await Category.findByIdAndDelete(id);
  if (!category) {
    throw new AppError("category not found.", 404)
  }

  res.status(200).json({
    status: "success",
    message: "The section has been successfully deleted.",
  });
};

module.exports = { createCategory , updateCategory , deleteCategory}
