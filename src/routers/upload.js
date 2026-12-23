const express = require("express");
const router = express.Router();

const auth = require("../middlewares/auth");
const restrictTo = require("../middlewares/restrictTo");
const joivalidation = require("../middlewares/joi-validation");
const { uploadImages } = require("../middlewares/upload");
const { uploadProductImages, removeImage } = require("../controllers/upload");
const { fileIdParamSchema } = require("../validators/upload");

router.post(
  "/images",
  auth,
  restrictTo("admin"),
  uploadImages("images"),
  uploadProductImages,
);

router.delete(
  "/images/:fileId",
  auth,
  restrictTo("admin"),
  joivalidation(fileIdParamSchema),
  removeImage,
);

module.exports = router;
