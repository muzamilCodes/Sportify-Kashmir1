const { Brand } = require("../models/brandModel");
const { resHandler } = require("../utilities/resHandler");
const { uploadImageToStorage } = require("../utilities/mediaUpload");
const publicCache = require("../utilities/publicCache");

const escapeRegExp = (str) => String(str || "").replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

exports.addBrand = async (req, res) => {
  try {
    const { name, description, image, logo } = req.body;
    const cleanName = String(name || "").trim();

    if (!cleanName) {
      return resHandler(res, 400, "Brand name is required");
    }

    const existingBrand = await Brand.findOne({ name: { $regex: new RegExp(`^${escapeRegExp(cleanName)}$`, 'i') } });
    if (existingBrand) {
      return resHandler(res, 400, "Brand already exists");
    }

    const uploadedFile = req.files?.image?.[0] || req.files?.logo?.[0] || req.file || null;
    let resolvedImage = String(image || logo || "").trim();
    if (uploadedFile) {
      resolvedImage = await uploadImageToStorage(uploadedFile, "sportify/brands");
    }

    const brand = await Brand.create({
      name: cleanName,
      description: typeof description === "string" ? description.trim() : "",
      image: resolvedImage,
      logo: resolvedImage,
    });
    publicCache.delPrefix("brands:");
    publicCache.delPrefix("products:");
    return resHandler(res, 201, "Brand created successfully", brand);
  } catch (error) {
    console.error(error);
    return resHandler(res, 500, error?.message || "Server Error!");
  }
};

exports.editBrand = async (req, res) => {
  try {
    const { name, description, image, logo } = req.body;
    const { brandId } = req.params;
    const cleanName = String(name || "").trim();

    if (!cleanName) {
      return resHandler(res, 400, "Brand name is required");
    }

    const brand = await Brand.findById(brandId);
    if (!brand) {
      return resHandler(res, 404, "Brand not found");
    }

    // Check if name is taken by another brand
    const existingBrand = await Brand.findOne({
      name: { $regex: new RegExp(`^${escapeRegExp(cleanName)}$`, 'i') },
      _id: { $ne: brandId }
    });
    if (existingBrand) {
      return resHandler(res, 400, "Brand name already exists");
    }

    brand.name = cleanName;
    if (description !== undefined) {
      brand.description = String(description || "").trim();
    }

    const uploadedFile = req.files?.image?.[0] || req.files?.logo?.[0] || req.file || null;
    if (uploadedFile) {
      const uploadedUrl = await uploadImageToStorage(uploadedFile, "sportify/brands");
      brand.image = uploadedUrl;
      brand.logo = uploadedUrl;
    } else if (image !== undefined) {
      const nextImg = String(image || "").trim();
      brand.image = nextImg;
      brand.logo = nextImg;
    } else if (logo !== undefined) {
      const nextLogo = String(logo || "").trim();
      brand.logo = nextLogo;
      brand.image = nextLogo;
    }
    await brand.save();
    publicCache.delPrefix("brands:");
    publicCache.delPrefix("products:");

    return resHandler(res, 200, "Brand updated successfully", brand);
  } catch (error) {
    console.error(error);
    return resHandler(res, 500, error?.message || "Server Error!");
  }
};

exports.deleteBrand = async (req, res) => {
  try {
    const { brandId } = req.params;

    const brand = await Brand.findById(brandId);
    if (!brand) {
      return resHandler(res, 404, "Brand not found");
    }

    await Brand.findByIdAndDelete(brandId);
    publicCache.delPrefix("brands:");
    publicCache.delPrefix("products:");
    return resHandler(res, 200, "Brand deleted successfully");
  } catch (error) {
    console.error(error);
    return resHandler(res, 500, "Server Error!");
  }
};

exports.getAllBrands = async (req, res) => {
  try {
    const brands = await publicCache.getOrSet("brands:all", 120_000, () =>
      Brand.find().sort({ name: 1 }).lean()
    );

    res.set("Cache-Control", "public, max-age=120, stale-while-revalidate=600");
    if (brands.length > 0) {
      resHandler(res, 200, "Brands found", brands);
    } else {
      resHandler(res, 200, "No brands found", []);
    }
  } catch (error) {
    console.error(error);
    resHandler(res, 500, "Server Error!");
  }
};

exports.getBrandById = async (req, res) => {
  try {
    const { brandId } = req.params;

    const brand = await Brand.findById(brandId).lean();
    if (brand) {
      res.set("Cache-Control", "public, max-age=120, stale-while-revalidate=600");
      return resHandler(res, 200, "Brand found", brand);
    } else {
      return resHandler(res, 404, "Brand not found");
    }
  } catch (error) {
    console.error(error);
    return resHandler(res, 500, "Server Error!");
  }
};
