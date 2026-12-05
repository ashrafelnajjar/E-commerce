const express = require("express");
const router = express.Router();
const cache = require("../middlewares/cache");
const joivalidation = require("../middlewares/joi-validation");
const restrictTo = require("../middlewares/restrictTo")
const auth = require("../middlewares/auth");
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
 
  cache({ ttl: 60, prefix: "products" }),
  joivalidation(getAllProductsSchema),
  getAllProducts,
);
router.get(
  "/:id",

  cache({ ttl: 60, prefix: "products" }),
  joivalidation(getProductByIdSchema),
  getProductById,
);
router.patch(
  "/:id",

  joivalidation(updateProductSchema),
  updateproduct,
);
router.post(
  "/",

  joivalidation(createProductSchema),
  createproduct,
);
router.delete(
  "/:id",

  joivalidation(removeProductSchema),
  deleteProduct,
);
module.exports = router;
