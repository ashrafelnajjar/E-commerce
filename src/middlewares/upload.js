const multer = require("multer");
const AppError = require("../utils/AppError");

const MB = 1024 * 1024;
const MAX_FILE_SIZE = 4 * MB; // أقصى حجم للصورة الواحدة
const MAX_TOTAL_SIZE = 4 * MB; // Vercel بيرفض أي request أكبر من ~4.5MB
const MAX_FILES = 5; // أقصى عدد صور في رفع منفصل
const MAX_VARIANT_IMAGES = 5; // أقصى عدد صور لكل variant
const MAX_VARIANT_FILES = 25; // أقصى عدد ملفات في request إنشاء/تعديل منتج
const VARIANT_IMAGE_FIELD = /^variant_(\d+)_images$/;

// memoryStorage: الملف بيفضل في الرام كـ Buffer (req.files[i].buffer) ومفيش حاجة بتتكتب على الدسك
const createUploader = (maxFiles) =>
  multer({
    storage: multer.memoryStorage(),
    limits: {
      fileSize: MAX_FILE_SIZE,
      files: maxFiles,
      fields: 100,
      fieldSize: 2 * MB,
    },
    fileFilter: (req, file, cb) => {
      if (["image/jpeg", "image/png", "image/webp"].includes(file.mimetype)) {
        return cb(null, true);
      }
      cb(new AppError("Only JPEG, PNG or WebP images are allowed", 400));
    },
  });

// الـ mimetype بييجي من العميل وممكن يتزوّر، فنتأكد من أول bytes في الملف نفسه
const detectType = (buf) => {
  if (buf.length < 12) return null;
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return "jpg";
  if (
    buf
      .subarray(0, 8)
      .equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))
  ) {
    return "png";
  }
  if (buf.subarray(0, 4).toString() === "RIFF" && buf.subarray(8, 12).toString() === "WEBP") {
    return "webp";
  }
  return null;
};

const mapMulterError = (err, { maxFiles, fieldName } = {}) => {
  if (err instanceof AppError) return err;
  if (!(err instanceof multer.MulterError)) {
    return new AppError(err?.message || "Invalid multipart form data", 400);
  }

  const messages = {
    LIMIT_FILE_SIZE: `Each image must be at most ${MAX_FILE_SIZE / MB}MB`,
    LIMIT_FILE_COUNT: `You can upload at most ${maxFiles} images at once`,
    LIMIT_UNEXPECTED_FILE: fieldName
      ? `Send the images in a field named "${fieldName}" (max ${maxFiles})`
      : err.message,
    LIMIT_FIELD_VALUE: "Form field is too large",
    LIMIT_FIELD_COUNT: "Too many form fields",
  };
  return new AppError(messages[err.code] || err.message, 400);
};

// بيتأكد إن كل الملفات صور حقيقية ويحدد الامتداد من الـ magic bytes
const validateImageBuffers = (files) => {
  for (const file of files) {
    const type = detectType(file.buffer);
    if (!type) return new AppError(`"${file.originalname}" is not a valid image`, 400);
    file.detectedExt = type;
  }
  return null;
};

const checkTotalSize = (files) => {
  const totalSize = files.reduce((sum, file) => sum + file.size, 0);
  if (totalSize > MAX_TOTAL_SIZE) {
    return new AppError(
      `Total images size must be at most ${MAX_TOTAL_SIZE / MB}MB per request (Vercel limit)`,
      413,
    );
  }
  return null;
};

// الاستخدام: router.post("/images", ..., uploadImages("images"), handler)
const uploadImages = (fieldName = "images") => (req, res, next) => {
  createUploader(MAX_FILES).array(fieldName, MAX_FILES)(req, res, (err) => {
    if (err) return next(mapMulterError(err, { maxFiles: MAX_FILES, fieldName }));

    if (!req.files || req.files.length === 0) {
      return next(new AppError(`No images uploaded (field name: "${fieldName}")`, 400));
    }

    const sizeError = checkTotalSize(req.files);
    if (sizeError) return next(sizeError);

    const imageError = validateImageBuffers(req.files);
    if (imageError) return next(imageError);

    next();
  });
};

// لإنشاء/تعديل منتج: بيقبل multipart form-data مع صور لكل variant
// أسماء الحقول: variant_0_images, variant_1_images, ... (متوافقة مع variants او JSON فقط)
// بيحوّل req.body.variants من JSON string لمصفوفة ويجمع ملفات كل variant في req.variantFiles (Map)
const uploadProductImages = () => (req, res, next) => {
  createUploader(MAX_VARIANT_FILES).any()(req, res, (err) => {
    if (err) return next(mapMulterError(err, { maxFiles: MAX_VARIANT_FILES }));

    if (typeof req.body?.variants === "string") {
      try {
        req.body.variants = JSON.parse(req.body.variants);
      } catch {
        return next(new AppError('"variants" must be a valid JSON array', 400));
      }
    }

    if (req.body?.variants !== undefined && !Array.isArray(req.body.variants)) {
      return next(new AppError('"variants" must be an array', 400));
    }

    const files = req.files || [];
    if (files.length === 0) return next();

    const sizeError = checkTotalSize(files);
    if (sizeError) return next(sizeError);

    const imageError = validateImageBuffers(files);
    if (imageError) return next(imageError);

    const variants = req.body?.variants;
    if (!Array.isArray(variants)) {
      return next(
        new AppError('Send "variants" as a JSON array when uploading variant images', 400),
      );
    }

    const grouped = new Map();
    for (const file of files) {
      const match = VARIANT_IMAGE_FIELD.exec(file.fieldname);
      if (!match) {
        return next(
          new AppError(
            `Invalid image field "${file.fieldname}". Use "variant_<index>_images" (e.g. variant_0_images)`,
            400,
          ),
        );
      }

      const index = Number(match[1]);
      if (index >= variants.length) {
        return next(
          new AppError(
            `Image field "${file.fieldname}" refers to variant index ${index}, but only ${variants.length} variant(s) were sent`,
            400,
          ),
        );
      }

      const existingImages = Array.isArray(variants[index]?.images)
        ? variants[index].images.length
        : 0;
      const list = grouped.get(index) || [];
      if (existingImages + list.length >= MAX_VARIANT_IMAGES) {
        return next(
          new AppError(`Variant ${index} can have at most ${MAX_VARIANT_IMAGES} images`, 400),
        );
      }

      list.push(file);
      grouped.set(index, list);
    }

    req.variantFiles = grouped;
    next();
  });
};

module.exports = { uploadImages, uploadProductImages, MAX_VARIANT_IMAGES };
