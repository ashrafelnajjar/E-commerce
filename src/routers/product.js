const express = require("express");
const router = express.Router();
const joivalidation = require("../middlewares/joi-validation");
const auth = require("../middlewares/auth");
const {
  getAllProduct,
  getProductById,
  createproduct,
  updateproduct,
  deleteProduct,
} = require("../controllers/product");
const {
  getAllProductsSchema,
  craeteProductSchema,
  updateproductSchema,
  getProductByIdSchema,
  removeProductSchema,
} = require("../validators/product");

router.get("/", auth, joivalidation(getAllProductsSchema), getAllProduct);
router.get("/:id", auth, joivalidation(getProductByIdSchema), getProductById);
router.patch("/:id", auth, joivalidation(updateproductSchema), updateproduct);
router.post("/", auth, joivalidation(craeteProductSchema), createproduct);
router.delete("/:id", auth, joivalidation(removeProductSchema), deleteProduct);
module.exports = router;
