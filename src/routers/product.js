const express = require("express");
const router = express.Router();
const cache = require("../middlewares/cache");
const joivalidation = require("../middlewares/joi-validation");
const restrictTo = require("../middlewares/restrictTo");
const auth = require("../middlewares/auth");
const { uploadProductImages } = require("../middlewares/upload");
const {
  getAllProducts,
  getProductById,
  createproduct,
  updateproduct,
  deleteProduct,
} = require("../controllers/product");
const {
  getAllProductsSchema,
  createProductSchema,
  updateProductSchema,
  getProductByIdSchema,
  removeProductSchema,
} = require("../validators/product");

router.get(
  "/",
  auth,
  cache({ ttl: 60, prefix: "products" }),
  joivalidation(getAllProductsSchema),
  getAllProducts,
);
router.get(
  "/:id",
  auth,
  cache({ ttl: 60, prefix: "products" }),
  joivalidation(getProductByIdSchema),
  getProductById,
);
router.patch(
  "/:id",
  auth,
  restrictTo("admin"),
  uploadProductImages(),
  joivalidation(updateProductSchema),
  updateproduct,
);
router.post(
  "/",
  auth,
  restrictTo("admin"),
  uploadProductImages(),
  joivalidation(createProductSchema),
  createproduct,
);
router.delete(
  "/:id",
  auth,
  restrictTo("admin"),
  joivalidation(removeProductSchema),
  deleteProduct,
);
module.exports = router;
