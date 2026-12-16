export const getApiUrl = (): string => {
  return (process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000").replace(/\/$/, "");
};

const PLACEHOLDER_IMAGE = "/placeholder.svg";

/**
 * Robustly extracts raw image string from various possible property structures.
 */
export function extractRawImage(input: any, depth = 0): string {
  if (!input || depth > 5) return "";

  // If input is an array, inspect elements
  if (Array.isArray(input)) {
    for (const item of input) {
      const extracted = extractRawImage(item, depth + 1);
      if (extracted) return extracted;
    }
    return "";
  }

  // If input is already a string
  if (typeof input === "string") {
    const trimmed = input.trim();
    if (!trimmed) return "";
    // If it's a 24-character hexadecimal MongoDB ObjectId, it's an ID, not an image filename/URL
    if (/^[0-9a-fA-F]{24}$/.test(trimmed)) {
      return "";
    }
    return trimmed;
  }

  if (typeof input === "object") {
    // 1. Direct productImgUrls array or string (exact API response structure: productId.productImgUrls[0])
    if (input.productImgUrls) {
      const extracted = extractRawImage(input.productImgUrls, depth + 1);
      if (extracted) return extracted;
    }

    // 2. Direct images array or string
    if (input.images) {
      const extracted = extractRawImage(input.images, depth + 1);
      if (extracted) return extracted;
    }

    // 3. Nested productId property (CartItem / OrderItem)
    if (input.productId) {
      const extracted = extractRawImage(input.productId, depth + 1);
      if (extracted) return extracted;
    }

    // 4. Nested product property
    if (input.product) {
      const extracted = extractRawImage(input.product, depth + 1);
      if (extracted) return extracted;
    }

    // 5. Nested item property
    if (input.item) {
      const extracted = extractRawImage(input.item, depth + 1);
      if (extracted) return extracted;
    }

    // 6. Singular image and brand/category fields
    const candidates = [
      input.productImgUrl,
      input.productImage,
      input.image,
      input.logo,
      input.categoryImg,
      input.img,
      input.url,
      input.secure_url,
      input.src,
      input.photo,
      input.banner,
      input.cover,
      input.avatar,
      input.thumbnail,
      input.thumbnailUrl,
    ];

    for (const candidate of candidates) {
      if (candidate) {
        const extracted = extractRawImage(candidate, depth + 1);
        if (extracted) return extracted;
      }
    }
  }

  return "";
}

/**
 * Universal resolver to format any image string/object into a valid browser-loadable URL.
 */
export const resolveProductImage = (product: any, customApiUrl?: string): string => {
  if (!product) return PLACEHOLDER_IMAGE;

  let raw = extractRawImage(product);
  if (!raw) return PLACEHOLDER_IMAGE;

  // Older records may contain Windows-style paths. Normalize them.
  raw = raw.replace(/\\/g, "/");

  // Protocol-relative URLs (e.g. //images.unsplash.com/...)
  if (raw.startsWith("//")) {
    raw = `https:${raw}`;
  }

  // Cloudinary Image Optimization (auto WebP/AVIF format, optimized eco compression, max width 500px for instant mobile/desktop loading)
  if (raw.includes("res.cloudinary.com") && raw.includes("/image/upload/")) {
    if (!raw.includes("f_auto")) {
      raw = raw.replace("/image/upload/", "/image/upload/f_auto,q_auto:eco,c_limit,w_500/");
    }
  }

  // Unsplash Image Optimization
  if (raw.includes("images.unsplash.com") && !raw.includes("auto=format")) {
    const separator = raw.includes("?") ? "&" : "?";
    raw = `${raw}${separator}auto=format&fit=crop&q=70&w=500`;
  }

  // Absolute HTTP / HTTPS or Data URI / Blob
  if (
    raw.startsWith("http://") ||
    raw.startsWith("https://") ||
    raw.startsWith("data:") ||
    raw.startsWith("blob:")
  ) {
    return raw;
  }

  const apiUrl = (customApiUrl || getApiUrl()).replace(/\/$/, "");

  // Starts with /uploads/
  if (raw.startsWith("/uploads/")) {
    return `${apiUrl}${raw}`;
  }
  if (raw.startsWith("uploads/")) {
    return `${apiUrl}/${raw}`;
  }

  // Next.js local static assets (e.g. /placeholder.svg, /hero-sports.png)
  if (raw.startsWith("/")) {
    return raw;
  }

  // Image files (with extension)
  const isImageFile = /\.(jpg|jpeg|png|webp|avif|gif|svg)(\?.*)?$/i.test(raw);
  if (isImageFile) {
    return `${apiUrl}/uploads/${raw}`;
  }

  return PLACEHOLDER_IMAGE;
};

/**
 * Resolves a user/admin profile picture into a clean HTTPS/local/blob URL.
 */
export const resolveProfileImage = (profilePic?: string | null, customApiUrl?: string): string | null => {
  if (!profilePic) return null;
  let clean = String(profilePic).trim().replace(/\\/g, "/");
  if (!clean) return null;
  if (clean.startsWith("//")) clean = `https:${clean}`;
  if (clean.startsWith("http://res.cloudinary.com") || clean.startsWith("http://sportify-kashmir1.onrender.com")) {
    clean = clean.replace(/^http:\/\//, "https://");
  }
  if (clean.startsWith("http://") || clean.startsWith("https://") || clean.startsWith("data:") || clean.startsWith("blob:")) {
    return clean;
  }
  const apiUrl = (customApiUrl || getApiUrl()).replace(/\/$/, "");
  if (clean.startsWith("/uploads/")) return `${apiUrl}${clean}`;
  if (clean.startsWith("uploads/")) return `${apiUrl}/${clean}`;
  return `${apiUrl}/uploads/${clean.replace(/^\/+/, "")}`;
};

/**
 * Wraps remote HTTPS URLs through Next.js same-origin image proxy so browser
 * tracking-prevention filters do not block third-party storage (e.g. Cloudinary).
 */
export const toSameOriginProfileSrc = (resolvedUrl: string | null): string | null => {
  if (!resolvedUrl) return null;
  if (resolvedUrl.startsWith("https://")) {
    return `/_next/image?url=${encodeURIComponent(resolvedUrl)}&w=256&q=75`;
  }
  return resolvedUrl;
};

const VALID_UPLOAD_IMAGE_EXT_RE = /\.(jpe?g|png|webp|jfif|gif|avif|heic|heif|bmp|tiff?|pjp|pjpeg)$/i;

/**
 * Validates raster image files selected in admin product/profile forms,
 * including browser-reported empty/octet-stream MIME types for .jfif/.heic/.webp.
 */
export const isValidUploadImageFile = (file?: File | null, maxBytes = 8 * 1024 * 1024): boolean => {
  if (!file || file.size > maxBytes) return false;
  const mime = String(file.type || "").toLowerCase().trim();
  if (mime === "image/svg+xml" || /\.svg$/i.test(file.name)) return false;
  if (mime.startsWith("image/")) return true;
  if (!mime || mime === "application/octet-stream") {
    return VALID_UPLOAD_IMAGE_EXT_RE.test(file.name);
  }
  return false;
};
