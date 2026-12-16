const multer = require("multer");
const path = require("path");
const fs = require("fs");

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
      const uniqueSuffix = Date.now() + "-" + Math.round(Math.random() * 1e9);
      cb(null, uniqueSuffix + path.extname(file.originalname));
    },
  });
} catch (err) {
  console.warn("⚠️ Local disk uploads directory not writable (serverless/Vercel environment). Switching to memory storage.");
  storage = multer.memoryStorage();
}

const ALLOWED_IMAGE_EXTENSIONS = new Set([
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

module.exports = upload;
