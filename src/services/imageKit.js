const ImageKit = require("imagekit");
const crypto = require("crypto");
const AppError = require("../utils/AppError");

const { IMAGEKIT_PUBLIC_KEY, IMAGEKIT_PRIVATE_KEY, IMAGEKIT_URL } = process.env;

if (!IMAGEKIT_PUBLIC_KEY || !IMAGEKIT_PRIVATE_KEY || !IMAGEKIT_URL) {
  throw new Error(
    "ImageKit config missing: set IMAGEKIT_PUBLIC_KEY, IMAGEKIT_PRIVATE_KEY and IMAGEKIT_URL",
  );
}

const imagekit = new ImageKit({
  publicKey: IMAGEKIT_PUBLIC_KEY,
  privateKey: IMAGEKIT_PRIVATE_KEY,
  urlEndpoint: IMAGEKIT_URL,
});

// بيرفع ملف واحد (من multer memoryStorage) ويرجّع { url, fileId }
const uploadImage = async (file, folder = "/products") => {
  const fileName = `${Date.now()}-${crypto.randomBytes(6).toString("hex")}.${file.detectedExt || "jpg"}`;
  try {
    const result = await imagekit.upload({
      file: file.buffer,
      fileName,
      folder,
      useUniqueFileName: false,
    });
    return { url: result.url, fileId: result.fileId };
  } catch (err) {
    console.error("ImageKit upload failed:", err?.message || err);
    throw new AppError("Image upload failed, please try again", 502);
  }
};

// حذف مجموعة صور من غير ما يوقف العملية لو واحدة فشلت (لتنضيف الملفات اليتيمة)
const deleteImages = async (fileIds = []) => {
  const ids = fileIds.filter(Boolean);
  if (ids.length === 0) return;

  const results = await Promise.allSettled(ids.map((id) => imagekit.deleteFile(id)));
  results.forEach((result, index) => {
    if (result.status === "rejected") {
      console.error(
        `ImageKit delete failed (${ids[index]}):`,
        result.reason?.message || result.reason,
      );
    }
  });
};

// بيرفع كذا صورة مع بعض، ولو واحدة فشلت بيمسح اللي اترفع (مفيش صور يتيمة)
const uploadImages = async (files = [], folder = "/products") => {
  if (files.length === 0) return [];

  const results = await Promise.allSettled(files.map((file) => uploadImage(file, folder)));
  const uploaded = [];
  let failure = null;

  for (const result of results) {
    if (result.status === "fulfilled") uploaded.push(result.value);
    else failure = failure || result.reason;
  }

  if (failure) {
    await deleteImages(uploaded.map((image) => image.fileId));
    if (failure instanceof AppError) throw failure;
    throw new AppError("Image upload failed, please try again", 502);
  }

  return uploaded;
};

const deleteImage = async (fileId) => {
  try {
    await imagekit.deleteFile(fileId);
  } catch (err) {
    const status = err?.$ResponseMetadata?.statusCode || err?.statusCode;
    if (status === 404) throw new AppError("Image not found", 404);
    console.error("ImageKit delete failed:", err?.message || err);
    throw new AppError("Failed to delete image", 502);
  }
};

module.exports = { uploadImage, uploadImages, deleteImage, deleteImages };
