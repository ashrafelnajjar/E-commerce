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

router.post("/",auth ,restrictTo("admin"),joivalidation(createCategorySchema) , createCategory)
router.patch("/:id",auth ,restrictTo("admin"),joivalidation(updateCategorySchema) , updateCategory)
router.delete("/:id",auth ,restrictTo("admin"),joivalidation(deleteCategorySchema) , deleteCategory)

module.exports= router