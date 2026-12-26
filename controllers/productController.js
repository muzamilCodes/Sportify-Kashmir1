const fs = require("fs");
const path = require("path");
const { Product } = require("../models/productModel");
const Review = require("../models/reviewModel");
const cloudinary = require("../utilities/cloudinary");
const { isAcceptedImageFile } = require("../middlewares/multer");
const { resHandler } = require("../utilities/resHandler");
const publicCache = require("../utilities/publicCache");

const FLASH_EXPIRY_CHECK_INTERVAL_MS = 60_000;
let lastFlashExpiryCheckAt = 0;
let cachedGlobalFlashEnd = null;

const escapeRegExp = (str) => String(str || "").replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

async function attachReviewStats(products) {
  const list = Array.isArray(products) ? products : [];
  if (list.length === 0) return list;
  try {
    const ids = list.map((p) => p._id).filter(Boolean);
    const stats = await Review.aggregate([
      { $match: { product: { $in: ids }, isApproved: true } },
      { $group: { _id: "$product", rating: { $avg: "$rating" }, reviewCount: { $sum: 1 } } },
    ]);
    const statsMap = new Map(
      stats.map((s) => [
        String(s._id),
        { rating: Number(Number(s.rating || 0).toFixed(1)), reviewCount: Number(s.reviewCount || 0) },
      ])
    );
    return list.map((p) => {
      const s = statsMap.get(String(p._id));
      return {
        ...p,
        rating: s ? s.rating : 0,
        reviewCount: s ? s.reviewCount : 0,
      };
    });
  } catch (err) {
    console.warn("attachReviewStats fallback:", err?.message);
    return list.map((p) => ({ ...p, rating: 0, reviewCount: 0 }));
  }
}

const uploadProductImage = async (file) => {
  if (!file) return null;

  // 1. Attempt Cloudinary upload if credentials are provided
  if (process.env.CLOUD_NAME && process.env.CLOUD_API_KEY && process.env.CLOUD_API_SECRET) {
    try {
      if (file.path) {
        const uploadPromise = cloudinary.uploader.upload(file.path, {
          folder: "sportify/products",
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
            { folder: "sportify/products", resource_type: "image" },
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
      console.warn("⚠️ Cloudinary upload issue, falling back to local file storage:", errMsg);
    }
  }

  // 2. Fallback to local static upload storage (/uploads/filename)
  if (file.filename) {
    return `/uploads/${file.filename}`;
  }

  if (file.buffer) {
    try {
      const uploadDir = path.join(__dirname, "../uploads");
      if (!fs.existsSync(uploadDir)) {
        fs.mkdirSync(uploadDir, { recursive: true });
      }
      const ext = path.extname(file.originalname || ".jpg") || ".jpg";
      const filename = `${Date.now()}-${Math.round(Math.random() * 1e9)}${ext}`;
      const filePath = path.join(uploadDir, filename);
      fs.writeFileSync(filePath, file.buffer);
      return `/uploads/${filename}`;
    } catch (fsErr) {
      console.error("Local disk storage error:", fsErr);
    }
  }

  throw new Error("Failed to process uploaded image file");
};

const BAT_SPEC_KEYS = ["weightRange", "willowGrade", "grains", "handleType", "batSize", "pressing", "ballType"];

function extractBatSpecs(body) {
  if (!body) return undefined;
  let parsed = {};
  if (body.batSpecs) {
    if (typeof body.batSpecs === "string") {
      try {
        parsed = JSON.parse(body.batSpecs) || {};
      } catch {
        parsed = {};
      }
    } else if (typeof body.batSpecs === "object") {
      parsed = body.batSpecs;
    }
  }
  const result = {};
  let hasAny = false;
  for (const key of BAT_SPEC_KEYS) {
    const val = parsed[key] !== undefined ? parsed[key] : body[key];
    if (val !== undefined) {
      result[key] = String(val || "").trim();
      hasAny = true;
    }
  }
  return hasAny ? result : undefined;
}

function parseSaleEndsAt(raw) {
  if (raw === undefined) return undefined;
  if (raw === null || raw === "" || raw === "null") return null;
  const d = new Date(raw);
  return Number.isNaN(d.getTime()) ? undefined : d;
}

async function expireFinishedFlashSales(force = false) {
  const nowMs = Date.now();
  if (!force && nowMs - lastFlashExpiryCheckAt < FLASH_EXPIRY_CHECK_INTERVAL_MS) {
    if (cachedGlobalFlashEnd && cachedGlobalFlashEnd.getTime() <= nowMs) {
      force = true;
    } else {
      return { now: new Date(nowMs), globalEndsAt: cachedGlobalFlashEnd };
    }
  }

  const Setting = require("../models/settingModel");
  const now = new Date();
  const setting = await Setting.findOne();

  // If the single global Flash Deal schedule has expired, turn off ALL active Flash Deals cleanly
  if (setting?.flashSaleEndsAt && new Date(setting.flashSaleEndsAt) <= now) {
    setting.flashSaleEndsAt = null;
    setting.flashSaleDurationHours = null;
    await setting.save();
    await Product.updateMany(
      { onSale: true },
      { $set: { onSale: false, saleEndsAt: null } }
    );
    cachedGlobalFlashEnd = null;
    lastFlashExpiryCheckAt = now.getTime();
    publicCache.delPrefix("products:");
    publicCache.delPrefix("settings:");
    return { now, globalEndsAt: null };
  }

  const expiredRes = await Product.updateMany(
    { onSale: true, saleEndsAt: { $ne: null, $lte: now } },
    { $set: { onSale: false, saleEndsAt: null } }
  );
  if (expiredRes?.modifiedCount > 0) {
    publicCache.delPrefix("products:");
  }

  const globalEndsAt =
    setting?.flashSaleEndsAt && new Date(setting.flashSaleEndsAt) > now
      ? new Date(setting.flashSaleEndsAt)
      : null;

  cachedGlobalFlashEnd = globalEndsAt;
  lastFlashExpiryCheckAt = now.getTime();
  return { now, globalEndsAt };
}

exports.addProduct = async (req, res) => {
  try {
    const { name, description, price, discount, colors, sizes, tags, category, subcategory, brand, stock, onSale, saleEndsAt } = req.body;

    let colorsARR = colors ? (Array.isArray(colors) ? colors : colors.split(",").map(s => s.trim().toLowerCase()).filter(Boolean)) : [];
    let sizesARR = sizes ? (Array.isArray(sizes) ? sizes : sizes.split(",").map(s => s.trim().toUpperCase()).filter(Boolean)) : [];
    let tagsARR = tags ? (Array.isArray(tags) ? tags : tags.split(",").map(s => s.trim()).filter(Boolean)) : [];

    if (!name || price === undefined || price === "" || !category) {
      return resHandler(res, 400, "All required fields must be provided");
    }

    const { Category } = require("../models/categoryModel");
    let categoryDoc;
    const isValidObjectId = (id) => typeof id === "string" && /^[0-9a-fA-F]{24}$/.test(id);
    
    if (isValidObjectId(category)) {
      categoryDoc = await Category.findById(category);
    } else {
      categoryDoc = await Category.findOne({ name: { $regex: new RegExp(`^${escapeRegExp(category)}$`, 'i') } });
    }
    
    if (!categoryDoc) {
      return resHandler(res, 400, "Invalid category");
    }

    let brandId = null;
    if (brand && brand !== "null" && brand !== "none" && brand !== "") {
      const { Brand } = require("../models/brandModel");
      let brandDoc;
      if (isValidObjectId(brand)) {
        brandDoc = await Brand.findById(brand);
      } else {
        brandDoc = await Brand.findOne({ name: { $regex: new RegExp(`^${escapeRegExp(brand)}$`, 'i') } });
      }
      if (brandDoc) {
        brandId = brandDoc._id;
      }
    }

    let files = [];
    if (Array.isArray(req.files)) {
      files = req.files;
    } else if (req.files && typeof req.files === "object") {
      files = Object.values(req.files).flat();
    } else if (req.file) {
      files = [req.file];
    }

    files = files.filter((file) => isAcceptedImageFile(file));

    const imageUrls = [];

    // Accept raw URLs passed directly via body
    if (req.body.productImgUrls) {
      const rawUrls = Array.isArray(req.body.productImgUrls)
        ? req.body.productImgUrls
        : req.body.productImgUrls.split(",").map((s) => s.trim()).filter(Boolean);
      imageUrls.push(...rawUrls);
    } else if (req.body.imageUrls) {
      const rawUrls = Array.isArray(req.body.imageUrls)
        ? req.body.imageUrls
        : req.body.imageUrls.split(",").map((s) => s.trim()).filter(Boolean);
      imageUrls.push(...rawUrls);
    }

    for (const file of files) {
      const url = await uploadProductImage(file);
      if (url) imageUrls.push(url);
    }

    if (imageUrls.length === 0) {
      return resHandler(res, 400, "At least 1 product image is required (3 recommended)");
    }

    const Setting = require("../models/settingModel");
    const isMarkedOnSale = req.body.onSale !== undefined ? (req.body.onSale === "true" || req.body.onSale === true) : false;
    let resolvedSaleEnd = parseSaleEndsAt(saleEndsAt) ?? null;
    if (isMarkedOnSale && !resolvedSaleEnd) {
      const setting = await Setting.findOne().select("flashSaleEndsAt").lean();
      if (setting?.flashSaleEndsAt && new Date(setting.flashSaleEndsAt) > new Date()) {
        resolvedSaleEnd = new Date(setting.flashSaleEndsAt);
      }
    }

    let product = await Product.create({
      name: name.trim(),
      description: description ? description.trim() : "",
      price: Number(price),
      discount: discount !== undefined && discount !== "" ? Math.max(0, Math.min(100, Number(discount) || 0)) : 0,
      memberDiscountPercent:
        req.body.memberDiscountPercent !== undefined && req.body.memberDiscountPercent !== ""
          ? Math.max(0, Math.min(90, Number(req.body.memberDiscountPercent) || 0))
          : 0,
      colors: colorsARR,
      sizes: sizesARR,
      tags: tagsARR,
      productImgUrls: imageUrls,
      category: categoryDoc._id,
      subcategory: subcategory ? String(subcategory).trim() : "",
      brand: brandId,
      isAvailable: req.body.isAvailable !== undefined ? (req.body.isAvailable === "true" || req.body.isAvailable === true) : true,
      isArchived: req.body.isArchived !== undefined ? (req.body.isArchived === "true" || req.body.isArchived === true) : false,
      stock: stock !== undefined && stock !== "" ? Math.max(0, Number(stock) || 0) : 0,
      onSale: isMarkedOnSale,
      saleEndsAt: isMarkedOnSale ? resolvedSaleEnd : null,
      ...((req.body.returnPolicy ?? req.body.isReturnable) !== undefined &&
      (req.body.returnPolicy ?? req.body.isReturnable) !== ""
        ? { returnPolicy: req.body.returnPolicy ?? req.body.isReturnable }
        : {}),
      ...(extractBatSpecs(req.body) ? { batSpecs: extractBatSpecs(req.body) } : {}),
    });

    if (isMarkedOnSale && product.isAvailable !== false && !product.isArchived && product.stock > 0) {
      const settingDoc = await Setting.findOne();
      const lastNotifMs = settingDoc?.flashSaleLastNotifiedAt
        ? new Date(settingDoc.flashSaleLastNotifiedAt).getTime()
        : 0;
      if (Date.now() - lastNotifMs > 5 * 60 * 1000) {
        const { sendFlashSaleAnnouncement } = require("../utilities/notificationService");
        const activeCount = await Product.countDocuments({
          onSale: true,
          isArchived: false,
          isAvailable: { $ne: false },
          stock: { $gt: 0 },
        });
        void sendFlashSaleAnnouncement({
          endsAt: resolvedSaleEnd,
          activeCount: Math.max(1, activeCount),
          featuredProduct: product,
          sendEmailBlast: true,
        });
        if (settingDoc) {
          settingDoc.flashSaleLastNotifiedAt = new Date();
          await settingDoc.save().catch(() => {});
        }
      }
    }

    publicCache.delPrefix("products:");
    return resHandler(res, 201, "Product created successfully", product);
  } catch (error) {
    console.error("Error in addProduct:", error);
    const msg = error?.message || error?.error?.message || "Server Error";
    return resHandler(res, 500, `Product creation failed: ${msg}`);
  }
};

exports.editProduct = async (req, res) => {
  try {
    const { name, description, price, discount, colors, sizes, tags, category, subcategory, brand, stock, onSale, saleEndsAt, existingImages, productImgUrls, imageUrls, galleryManifest } = req.body;
    const { productId } = req.params;

    let product = await Product.findById(productId);
    if (!product) {
      return resHandler(res, 404, "Product not found!");
    }
    const wasOnSale = product.onSale === true;

    const isValidObjectId = (id) => typeof id === "string" && /^[0-9a-fA-F]{24}$/.test(id);

    // 1. Category
    if (category) {
      const { Category } = require("../models/categoryModel");
      let categoryDoc;
      if (isValidObjectId(category)) {
        categoryDoc = await Category.findById(category);
      } else {
        categoryDoc = await Category.findOne({ name: { $regex: new RegExp(`^${escapeRegExp(category)}$`, 'i') } });
      }
      if (categoryDoc) {
        product.category = categoryDoc._id;
      }
    }

    // 2. Subcategory
    if (subcategory !== undefined) {
      product.subcategory = String(subcategory).trim();
    }

    // 3. Brand
    if (brand !== undefined) {
      if (!brand || brand === "null" || brand === "none" || brand === "") {
        product.brand = null;
      } else {
        const { Brand } = require("../models/brandModel");
        let brandDoc;
        if (isValidObjectId(brand)) {
          brandDoc = await Brand.findById(brand);
        } else {
          brandDoc = await Brand.findOne({ name: { $regex: new RegExp(`^${escapeRegExp(brand)}$`, 'i') } });
        }
        if (brandDoc) {
          product.brand = brandDoc._id;
        } else {
          product.brand = null;
        }
      }
    }

    // 4. Upload all incoming image files
    let files = [];
    if (Array.isArray(req.files)) {
      files = req.files;
    } else if (req.files && typeof req.files === "object") {
      files = Object.values(req.files).flat();
    } else if (req.file) {
      files = [req.file];
    }

    files = files.filter((file) => isAcceptedImageFile(file));

    const uploadedUrls = [];
    for (const file of files) {
      const url = await uploadProductImage(file);
      if (url) uploadedUrls.push(url);
    }

    // 5. Build finalImages preserving exact slot order (Cover image at slot 0)
    let finalImages = [];
    if (galleryManifest) {
      try {
        const manifest = typeof galleryManifest === "string" ? JSON.parse(galleryManifest) : galleryManifest;
        if (Array.isArray(manifest) && manifest.length > 0) {
          let uploadIdx = 0;
          for (const item of manifest) {
            if (item && item.type === "existing" && item.url) {
              finalImages.push(String(item.url).trim());
            } else if (item && item.type === "new") {
              if (uploadedUrls[uploadIdx]) {
                finalImages.push(uploadedUrls[uploadIdx]);
                uploadIdx++;
              }
            }
          }
          // Any remaining uploaded files appended
          while (uploadIdx < uploadedUrls.length) {
            finalImages.push(uploadedUrls[uploadIdx]);
            uploadIdx++;
          }
        }
      } catch (manifestErr) {
        console.warn("⚠️ Failed to parse galleryManifest, falling back to existingImages:", manifestErr.message);
      }
    }

    if (finalImages.length === 0) {
      const rawExisting = existingImages !== undefined ? existingImages : (productImgUrls !== undefined ? productImgUrls : imageUrls);
      if (rawExisting !== undefined) {
        if (Array.isArray(rawExisting)) {
          finalImages = rawExisting.map(s => String(s).trim()).filter(Boolean);
        } else if (typeof rawExisting === "string" && rawExisting.trim()) {
          finalImages = rawExisting.split(",").map(s => s.trim()).filter(Boolean);
        }
      } else if (uploadedUrls.length === 0) {
        finalImages = [...(product.productImgUrls || [])];
      }
      finalImages.push(...uploadedUrls);
    }

    if (finalImages.length > 0) {
      product.productImgUrls = finalImages;
    }

    // 6. Basic text & numeric fields
    if (name !== undefined && name.trim()) {
      product.name = name.trim();
    }
    if (description !== undefined) {
      product.description = typeof description === "string" ? description.trim() : "";
    }
    if (price !== undefined && price !== "") {
      product.price = Number(price);
    }
    if (discount !== undefined && discount !== "") {
      product.discount = Math.max(0, Math.min(100, Number(discount) || 0));
    }
    if (stock !== undefined && stock !== "") {
      const previousStock = Number(product.stock || 0);
      const nextStock = Math.max(0, Number(stock) || 0);
      product.stock = nextStock;
      if (previousStock <= 0 && nextStock > 0) {
        const StockNotification = require("../models/stockNotificationModel");
        void StockNotification.updateMany(
          { productId: product._id, notifiedAt: null },
          { $set: { notifiedAt: new Date() } }
        ).catch(() => {});
      }
    }

    // 7. Arrays: colors, sizes, tags
    if (colors !== undefined) {
      if (Array.isArray(colors)) {
        product.colors = colors.map(s => String(s).trim().toLowerCase()).filter(Boolean);
      } else if (typeof colors === "string") {
        product.colors = colors.split(",").map(s => s.trim().toLowerCase()).filter(Boolean);
      }
    }

    if (sizes !== undefined) {
      if (Array.isArray(sizes)) {
        product.sizes = sizes.map(s => String(s).trim().toUpperCase()).filter(Boolean);
      } else if (typeof sizes === "string") {
        product.sizes = sizes.split(",").map(s => s.trim().toUpperCase()).filter(Boolean);
      }
    }

    if (tags !== undefined) {
      if (Array.isArray(tags)) {
        product.tags = tags.map(s => String(s).trim()).filter(Boolean);
      } else if (typeof tags === "string") {
        product.tags = tags.split(",").map(s => s.trim()).filter(Boolean);
      }
    }

    // 8. Booleans & Flash Deal expiry (inherits active global schedule when enabled without custom override)
    if (onSale !== undefined) {
      product.onSale = onSale === "true" || onSale === true;
    }
    if (product.onSale === false) {
      product.saleEndsAt = null;
    } else if (saleEndsAt !== undefined) {
      const parsedEnd = parseSaleEndsAt(saleEndsAt);
      if (parsedEnd !== undefined) {
        product.saleEndsAt = parsedEnd;
      }
    } else if (!product.saleEndsAt) {
      const Setting = require("../models/settingModel");
      const setting = await Setting.findOne().select("flashSaleEndsAt").lean();
      if (setting?.flashSaleEndsAt && new Date(setting.flashSaleEndsAt) > new Date()) {
        product.saleEndsAt = new Date(setting.flashSaleEndsAt);
      }
    }
    if (req.body.memberDiscountPercent !== undefined && req.body.memberDiscountPercent !== "") {
      product.memberDiscountPercent = Math.max(
        0,
        Math.min(90, Number(req.body.memberDiscountPercent) || 0)
      );
    }
    if (req.body.isAvailable !== undefined) {
      product.isAvailable = req.body.isAvailable === "true" || req.body.isAvailable === true;
    }
    if (req.body.isArchived !== undefined) {
      product.isArchived = req.body.isArchived === "true" || req.body.isArchived === true;
    }
    const rawReturnPolicy =
      req.body.returnPolicy !== undefined ? req.body.returnPolicy : req.body.isReturnable;
    if (rawReturnPolicy !== undefined && rawReturnPolicy !== "") {
      product.returnPolicy = rawReturnPolicy;
    }

    const updatedSpecs = extractBatSpecs(req.body);
    if (updatedSpecs) {
      product.batSpecs = {
        ...(product.batSpecs ? product.batSpecs.toObject?.() || product.batSpecs : {}),
        ...updatedSpecs,
      };
    }

    await product.save();

    if (!wasOnSale && product.onSale === true && product.isAvailable !== false && !product.isArchived && product.stock > 0) {
      const Setting = require("../models/settingModel");
      const settingDoc = await Setting.findOne();
      const lastNotifMs = settingDoc?.flashSaleLastNotifiedAt
        ? new Date(settingDoc.flashSaleLastNotifiedAt).getTime()
        : 0;
      if (Date.now() - lastNotifMs > 5 * 60 * 1000) {
        const { sendFlashSaleAnnouncement } = require("../utilities/notificationService");
        const activeCount = await Product.countDocuments({
          onSale: true,
          isArchived: false,
          isAvailable: { $ne: false },
          stock: { $gt: 0 },
        });
        void sendFlashSaleAnnouncement({
          endsAt: product.saleEndsAt || settingDoc?.flashSaleEndsAt || null,
          activeCount: Math.max(1, activeCount),
          featuredProduct: product,
          sendEmailBlast: true,
        });
        if (settingDoc) {
          settingDoc.flashSaleLastNotifiedAt = new Date();
          await settingDoc.save().catch(() => {});
        }
      }
    }

    publicCache.delPrefix("products:");
    return resHandler(res, 200, "Product updated successfully!", product);
  } catch (error) {
    console.error("Error in editProduct:", error);
    const msg = error?.message || error?.error?.message || "Server Error";
    return resHandler(res, 500, `Product update failed: ${msg}`);
  }
};

exports.archive_UnArchiveProduct = async (req, res) => {
  try {
    const { productId } = req.params;

    let product = await Product.findById(productId);

    if (product.isArchived === false) {
      product.isArchived = true;
      await product.save();
      publicCache.delPrefix("products:");

      return resHandler(res, 200, "Product Archived!", product);
    } else if (product.isArchived === true) {
      product.isArchived = false;
      await product.save();
      publicCache.delPrefix("products:");

      return resHandler(res, 200, "Product Unarchived!", product);
    }
  } catch (error) {
    console.error(error);
    return resHandler(res, 500, "Server Error!");
  }
};

exports.isAvailOrNot = async (req, res) => {  
  try {
    const { productId } = req.params;

    let product = await Product.findById(productId);

    if (product.isAvailable === false) {
      product.isAvailable = true;
      await product.save();
      publicCache.delPrefix("products:");

      return resHandler(res, 200, "Product is Available!", product);
    } else if (product.isAvailable === true) {
      product.isAvailable = false;
      await product.save();
      publicCache.delPrefix("products:");

      return resHandler(res, 200, "Product is Unavailable!", product);
    }
  } catch (error) {
    console.error(error);
    return resHandler(res, 500, "Server Error!");
  }
};

exports.getAllProducts = async (req, res) => {
  try {
    const cacheKey = `products:all:${req.originalUrl || req.url}`;
    const payload = await publicCache.getOrSet(cacheKey, 60_000, async () => {
      const { globalEndsAt } = await expireFinishedFlashSales();
      const hasPagination = req.query.page !== undefined || req.query.limit !== undefined;
      const page = Math.max(Number.parseInt(req.query.page, 10) || 1, 1);
      const limit = Math.min(Math.max(Number.parseInt(req.query.limit, 10) || 24, 1), 100);
      const skip = (page - 1) * limit;
      const search = String(req.query.search || "").trim();
      const query = {};
      if (search) query.$text = { $search: search };
      if (req.query.category) query.category = req.query.category;
      if (req.query.brand) query.brand = req.query.brand;
      if (req.query.available === "true") query.isAvailable = true;
      if (req.query.inStock === "true") query.stock = { $gt: 0 };
      if (req.query.available === "true" || req.query.inStock === "true") query.isArchived = false;

      let productsQuery = Product.find(query).populate("category", "name").populate("brand", "name").sort({ createdAt: -1 });
      if (hasPagination) productsQuery = productsQuery.skip(skip).limit(limit);
      const shouldCount = hasPagination && req.query.includeTotal !== "false";
      const [rawProducts, countedTotal] = await Promise.all([
        productsQuery.lean(),
        shouldCount ? Product.countDocuments(query) : Promise.resolve(null),
      ]);
      const syncedProducts = rawProducts.map((p) => ({
        ...p,
        saleEndsAt: p.onSale ? (globalEndsAt || p.saleEndsAt || null) : null,
      }));
      const products = await attachReviewStats(syncedProducts);
      const total = shouldCount ? countedTotal : products.length;

      return {
        hasProducts: products.length > 0,
        data: hasPagination
          ? { items: products, page, limit, total, pages: Math.ceil(total / limit) }
          : products,
      };
    });

    res.set("Cache-Control", "public, max-age=30, stale-while-revalidate=120");
    if (payload.hasProducts) {
      resHandler(res, 200, "Products Found", payload.data);
    } else {
      resHandler(res, 200, "No products found", []);
    }
  } catch (error) {
    console.error(error);
    resHandler(res, 500, "Server Error!");
  }
};

exports.getProductById = async (req, res) => {
  try {
    const { productId } = req.params;
    const product = await publicCache.getOrSet(`products:id:${productId}`, 60_000, async () => {
      const rawProduct = await Product.findById(productId)
        .populate("category", "name")
        .populate("brand", "name")
        .lean();
      if (!rawProduct) return null;
      const [withStats] = await attachReviewStats([rawProduct]);
      return withStats;
    });

    res.set("Cache-Control", "public, max-age=60, stale-while-revalidate=300");
    if (product) {
      return resHandler(res, 200, "Product Found!", product);
    } else {
      return resHandler(res, 404, "Product not Found!");
    }
  } catch (error) {
    console.error(error);
    return resHandler(res, 500, "Server Error!");
  }
};

exports.getProductsByCategory = async (req, res) => {
  try {
    const { category } = req.params;
    const cleanCategory = decodeURIComponent(String(category || "")).trim();
    if (!cleanCategory || cleanCategory.length > 80) {
      return resHandler(res, 400, "Invalid category name");
    }
    const enrichedProducts = await publicCache.getOrSet(
      `products:cat:${cleanCategory.toLowerCase()}`,
      60_000,
      async () => {
        const { Category } = require("../models/categoryModel");
        const aliasMap = {
          fitness: "gym & fitness",
          "gym-fitness": "gym & fitness",
          apparel: "sports wear",
          "sports-wear": "sports wear",
        };
        const lookupName = aliasMap[cleanCategory.toLowerCase()] || cleanCategory;
        const escapedLookup = escapeRegExp(lookupName);
        const regexPattern = `^${escapedLookup.replace(/\\-|_/g, "[-_\\s&/]{0,4}")}$`;
        let categoryDoc = await Category.findOne({
          name: { $regex: new RegExp(regexPattern, "i") },
        });

        if (!categoryDoc) {
          categoryDoc = await Category.findOne({
            name: { $regex: new RegExp(escapedLookup.replace(/\\-|_/g, "[\\s\\-_&/]{0,6}"), "i") },
          });
        }

        let products = [];
        if (categoryDoc) {
          products = await Product.find({
            category: categoryDoc._id,
            isAvailable: true,
            isArchived: false,
          })
            .populate("category", "name")
            .populate("brand", "name")
            .sort({ createdAt: -1 })
            .lean();
        }

        return attachReviewStats(products);
      }
    );

    res.set("Cache-Control", "public, max-age=60, stale-while-revalidate=300");
    if (enrichedProducts.length > 0) {
      resHandler(res, 200, "Products Found", enrichedProducts);
    } else {
      resHandler(res, 200, "No products found in this category", []);
    }
  } catch (error) {
    console.error(error);
    resHandler(res, 500, "Server Error!");
  }
};

exports.getSaleProducts = async (req, res) => {
  try {
    const Setting = require("../models/settingModel");
    const { User } = require("../models/userModel");
    const { getSaleAccessState } = require("../utilities/membershipHelper");

    const [settingDoc, callerUser] = await Promise.all([
      Setting.findOne().select("flashSaleStartsAt flashSaleEndsAt membershipRules").lean().catch(() => null),
      req.userId ? User.findById(req.userId).select("isPrime primeExpiresAt").lean().catch(() => null) : Promise.resolve(null),
    ]);
    const earlyAccess = getSaleAccessState(settingDoc, callerUser);

    const salePayload = await publicCache.getOrSet("products:sale", 30_000, async () => {
      const { now, globalEndsAt } = await expireFinishedFlashSales();
      const rawSaleProducts = await Product.find({
        onSale: true,
        isAvailable: true,
        isArchived: false,
        stock: { $gt: 0 },
        $or: [
          { saleEndsAt: null },
          { saleEndsAt: { $exists: false } },
          { saleEndsAt: { $gt: now } },
        ],
      })
        .populate("category", "name")
        .populate("brand", "name")
        .sort({ discount: -1, createdAt: -1 })
        .lean();

      const productsWithEnd = rawSaleProducts.map((p) => ({
        ...p,
        saleEndsAt: globalEndsAt || p.saleEndsAt || null,
      }));

      const products = await attachReviewStats(productsWithEnd);
      return {
        success: true,
        message: products.length > 0 ? "Sale Products Found" : "No sale products found",
        data: products,
        flashSaleEndsAt: globalEndsAt,
      };
    });

    // Enforce Early Access rule: during early-access window, only active members see & buy sale items
    if (earlyAccess.isUpcomingForPublic && !earlyAccess.canAccessSaleNow) {
      return res.status(200).json({
        success: true,
        message: "Sale opens soon for everyone — active members get early access!",
        data: [],
        earlyAccessLocked: true,
        upcomingProductCount: Array.isArray(salePayload.data) ? salePayload.data.length : 0,
        flashSaleEndsAt: salePayload.flashSaleEndsAt,
        earlyAccess,
      });
    }

    res.set("Cache-Control", req.userId ? "private, no-store" : "public, max-age=30, stale-while-revalidate=120");
    return res.status(200).json({
      ...salePayload,
      earlyAccess,
      earlyAccessLocked: false,
    });
  } catch (error) {
    console.error(error);
    resHandler(res, 500, "Server Error!");
  }
};

exports.deleteProduct = async (req, res) => {
  try {
    const { productId } = req.params;

    if (!productId) {
      return resHandler(res, 400, "Product ID is required");
    }

    const product = await Product.findById(productId);
    if (!product) {
      return resHandler(res, 404, "Product not found or already deleted");
    }

    await Product.findByIdAndDelete(productId);

    // Clean up references from user carts so invalid product IDs are not retained
    try {
      const { Cart } = require("../models/cartModel");
      if (Cart) {
        await Cart.updateMany(
          {},
          { $pull: { products: { productId: productId } } }
        );
      }
    } catch (cartErr) {
      console.warn("Notice: Could not clean cart refs on product delete:", cartErr.message);
    }

    publicCache.delPrefix("products:");
    return resHandler(res, 200, "Product deleted successfully");
  } catch (error) {
    console.error("Delete product error:", error);
    return resHandler(res, 500, error.message || "Server Error!");
  }
};

exports.debugProducts = async (req, res) => {
  try {
    const products = await Product.find().populate('category', 'name');
    const formatted = products.map(p => ({
      name: p.name,
      categoryId: p.category?._id,
      categoryName: p.category?.name,
      rawCategory: p.category
    }));
    res.json({
      total: products.length,
      products: formatted,
      message: "Check if category names are correct"
    });
  } catch (error) {
    res.json({ error: error.message });
  }
};
