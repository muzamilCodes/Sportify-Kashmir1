const multer = require("multer");
const path = require("path");
const fs = require("fs");
const crypto = require("crypto");

const SAFE_EXTENSIONS = new Set([
  ".jpeg",
  ".jpg",
  ".png",
  ".webp",
  ".jfif",
  ".gif",
  ".avif",
  ".heic",
  ".heif",
  ".bmp",
  ".tiff",
  ".tif",
  ".pjp",
  ".pjpeg",
]);

function getSafeImageExt(originalname) {
  const ext = path.extname(String(originalname || "")).toLowerCase();
  return SAFE_EXTENSIONS.has(ext) ? ext : ".jpg";
}

let storage;
try {
  const uploadDir = path.join(__dirname, "../uploads");
  if (!fs.existsSync(uploadDir)) {
    fs.mkdirSync(uploadDir, { recursive: true });
  }
  fs.accessSync(uploadDir, fs.constants.W_OK);

  storage = multer.diskStorage({
    destination: function (req, file, cb) {
      cb(null, uploadDir);
    },
    filename: function (req, file, cb) {
      const uniqueName = `${Date.now()}-${crypto.randomUUID()}`;
      cb(null, uniqueName + getSafeImageExt(file.originalname));
    },
  });
} catch (err) {
  console.warn("⚠️ Local disk uploads directory not writable (serverless/Vercel environment). Switching to memory storage.");
  storage = multer.memoryStorage();
}

const ALLOWED_IMAGE_EXTENSIONS = SAFE_EXTENSIONS;

const isAcceptedImageFile = (file) => {
  if (!file) return false;
  const ext = path.extname(String(file.originalname || "")).toLowerCase();
  const mime = String(file.mimetype || "").toLowerCase().trim();

  // Disallow SVG uploads on static /uploads routes
  if (mime === "image/svg+xml" || ext === ".svg") return false;

  if (mime.startsWith("image/") && (!ext || ALLOWED_IMAGE_EXTENSIONS.has(ext))) {
    return true;
  }

  // Handle empty or octet-stream mime reported by Windows/mobile pickers for .jfif/.heic/.webp
  if ((!mime || mime === "application/octet-stream") && ALLOWED_IMAGE_EXTENSIONS.has(ext)) {
    return true;
  }

  return false;
};

const fileFilter = (req, file, cb) => {
  if (isAcceptedImageFile(file)) {
    return cb(null, true);
  }
  console.warn("[multer] Rejected non-image upload:", {
    originalname: file?.originalname,
    mimetype: file?.mimetype,
  });
  cb(new Error("Only image files are allowed"));
};

const upload = multer({
  storage: storage,
  limits: {
    fileSize: 8 * 1024 * 1024, // 8MB per image
  },
  fileFilter: fileFilter,
});

upload.isAcceptedImageFile = isAcceptedImageFile;
upload.getSafeImageExt = getSafeImageExt;

module.exports = upload;
