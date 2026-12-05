const express = require("express");
const router = express.Router();

const {
  createCategorySchema,
  updateCategorySchema,
  deleteCategorySchema
} = require("../validators/category")
const { createCategory , updateCategory , deleteCategory} = require("../controllers/category")
const joivalidation = require("../middlewares/joi-validation");
const auth = require("../middlewares/auth");
const restrictTo = require("../middlewares/restrictTo")

router.post("/",joivalidation(createCategorySchema) , createCategory)
router.patch("/:id",joivalidation(updateCategorySchema) , updateCategory)
router.delete("/:id",joivalidation(deleteCategorySchema) , deleteCategory)

module.exports= router