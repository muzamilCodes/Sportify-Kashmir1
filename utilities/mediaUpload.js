const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const cloudinary = require("./cloudinary");
const upload = require("../middlewares/multer");

/**
 * Uploads an image file from disk or memory buffer to Cloudinary when configured,
 * falling back to local `/uploads/<filename>` storage.
 */
async function uploadImageToStorage(file, folder = "sportify/general") {
  if (!file) return null;

  if (process.env.CLOUD_NAME && process.env.CLOUD_API_KEY && process.env.CLOUD_API_SECRET) {
    try {
      if (file.path) {
        const uploadPromise = cloudinary.uploader.upload(file.path, {
          folder,
          resource_type: "image",
        });
        const timeoutPromise = new Promise((_, reject) =>
          setTimeout(() => reject(new Error("Cloudinary upload timeout (20s)")), 20000)
        );
        const uploadRes = await Promise.race([uploadPromise, timeoutPromise]);
        if (uploadRes && uploadRes.secure_url) {
          return uploadRes.secure_url;
        }
      } else if (file.buffer) {
        const uploadRes = await new Promise((resolve, reject) => {
          const timeout = setTimeout(
            () => reject(new Error("Cloudinary stream timeout (20s)")),
            20000
          );
          const stream = cloudinary.uploader.upload_stream(
            { folder, resource_type: "image" },
            (error, result) => {
              clearTimeout(timeout);
              if (error) return reject(error);
              resolve(result);
            }
          );
          stream.end(file.buffer);
        });
        if (uploadRes && uploadRes.secure_url) {
          return uploadRes.secure_url;
        }
      }
    } catch (err) {
      const errMsg = err?.message || err?.error?.message || String(err);
      console.warn(`⚠️ Cloudinary upload issue (${folder}), falling back to local file:`, errMsg);
    }
  }

  if (file.filename) {
    return `/uploads/${file.filename}`;
  }

  if (file.buffer) {
    const uploadDir = path.join(__dirname, "../uploads");
    if (!fs.existsSync(uploadDir)) {
      fs.mkdirSync(uploadDir, { recursive: true });
    }
    const ext = upload.getSafeImageExt ? upload.getSafeImageExt(file.originalname) : ".jpg";
    const filename = `${Date.now()}-${crypto.randomUUID()}${ext}`;
    const filePath = path.join(uploadDir, filename);
    fs.writeFileSync(filePath, file.buffer);
    return `/uploads/${filename}`;
  }

  throw new Error("Failed to process uploaded image file");
}

/**
 * Parses an array field coming from JSON body or multipart FormData.
 */
function parseArrayInput(value) {
  if (Array.isArray(value)) {
    return value.map((item) => String(item || "").trim()).filter(Boolean);
  }
  if (typeof value !== "string") return [];
  const trimmed = value.trim();
  if (!trimmed) return [];
  if (trimmed.startsWith("[")) {
    try {
      const parsed = JSON.parse(trimmed);
      if (Array.isArray(parsed)) {
        return parsed.map((item) => String(item || "").trim()).filter(Boolean);
      }
    } catch {
      // Fallback to comma separation below
    }
  }
  return trimmed
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
}

/**
 * Runs multer field upload only for multipart/form-data requests so plain JSON
 * requests continue working seamlessly.
 */
function handleOptionalImageUpload(fields = [{ name: "image", maxCount: 1 }]) {
  const middleware = upload.fields(fields);
  return (req, res, next) => {
    const contentType = String(req.headers["content-type"] || "").toLowerCase();
    if (!contentType.includes("multipart/form-data")) {
      return next();
    }
    middleware(req, res, (err) => {
      if (err) {
        return res.status(400).json({
          success: false,
          message: err.message || "Invalid image upload",
        });
      }
      return next();
    });
  };
}

module.exports = {
  uploadImageToStorage,
  parseArrayInput,
  handleOptionalImageUpload,
};
