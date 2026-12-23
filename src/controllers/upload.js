const { uploadImages, deleteImage } = require("../services/imageKit");

// POST /api/v1/upload/images   (form-data: images = ملف أو أكتر)
const uploadProductImages = async (req, res) => {
  const images = await uploadImages(req.files, "/products");
  res.status(201).json({
    status: "success",
    results: images.length,
    data: { images }, // [{ url, fileId }]  -> تحطهم في variants[].images وقت إنشاء المنتج
  });
};

// DELETE /api/v1/upload/images/:fileId
const removeImage = async (req, res) => {
  await deleteImage(req.params.fileId);
  res.status(204).send();
};

module.exports = { uploadProductImages, removeImage };
