const { Category } = require("../models/categoryModel");
const { resHandler } = require("../utilities/resHandler");
const { uploadImageToStorage, parseArrayInput } = require("../utilities/mediaUpload");
const publicCache = require("../utilities/publicCache");

const escapeRegExp = (str) => String(str || "").replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

exports.addCategory = async (req, res) => {
  try {
    const { name, description, subcategories, image } = req.body;
    const cleanName = String(name || "").trim();

    if (!cleanName) {
      return resHandler(res, 400, "Category name is required");
    }

    const existingCategory = await Category.findOne({ name: { $regex: new RegExp(`^${escapeRegExp(cleanName)}$`, 'i') } });
    if (existingCategory) {
      return resHandler(res, 400, "Category already exists");
    }

    const uploadedFile = req.files?.image?.[0] || req.file || null;
    let resolvedImage = typeof image === "string" ? image.trim() : "";
    if (uploadedFile) {
      resolvedImage = await uploadImageToStorage(uploadedFile, "sportify/categories");
    }

    const category = await Category.create({
      name: cleanName,
      description: typeof description === "string" ? description.trim() : "",
      image: resolvedImage,
      subcategories: parseArrayInput(subcategories),
    });
    publicCache.delPrefix("categories:");
    publicCache.delPrefix("products:");
    return resHandler(res, 201, "Category created successfully", category);
  } catch (error) {
    console.error(error);
    return resHandler(res, 500, error?.message || "Server Error!");
  }
};

exports.editCategory = async (req, res) => {
  try {
    const { name, description, subcategories, image } = req.body;
    const { categoryId } = req.params;
    const cleanName = String(name || "").trim();

    if (!cleanName) {
      return resHandler(res, 400, "Category name is required");
    }

    const category = await Category.findById(categoryId);
    if (!category) {
      return resHandler(res, 404, "Category not found");
    }

    // Check if name is taken by another category
    const existingCategory = await Category.findOne({
      name: { $regex: new RegExp(`^${escapeRegExp(cleanName)}$`, 'i') },
      _id: { $ne: categoryId }
    });
    if (existingCategory) {
      return resHandler(res, 400, "Category name already exists");
    }

    category.name = cleanName;
    if (description !== undefined) {
      category.description = String(description || "").trim();
    }

    const uploadedFile = req.files?.image?.[0] || req.file || null;
    if (uploadedFile) {
      category.image = await uploadImageToStorage(uploadedFile, "sportify/categories");
    } else if (image !== undefined) {
      category.image = String(image || "").trim();
    }

    if (subcategories !== undefined) {
      category.subcategories = parseArrayInput(subcategories);
    }

    await category.save();
    publicCache.delPrefix("categories:");
    publicCache.delPrefix("products:");

    return resHandler(res, 200, "Category updated successfully", category);
  } catch (error) {
    console.error(error);
    return resHandler(res, 500, error?.message || "Server Error!");
  }
};

exports.deleteCategory = async (req, res) => {
  try {
    const { categoryId } = req.params;

    const category = await Category.findById(categoryId);
    if (!category) {
      return resHandler(res, 404, "Category not found");
    }

    await Category.findByIdAndDelete(categoryId);
    publicCache.delPrefix("categories:");
    publicCache.delPrefix("products:");
    return resHandler(res, 200, "Category deleted successfully");
  } catch (error) {
    console.error(error);
    return resHandler(res, 500, "Server Error!");
  }
};

exports.getAllCategories = async (req, res) => {
  try {
    const categories = await publicCache.getOrSet("categories:all", 120_000, () =>
      Category.find().sort({ name: 1 }).lean()
    );

    res.set("Cache-Control", "public, max-age=120, stale-while-revalidate=600");
    if (categories.length > 0) {
      resHandler(res, 200, "Categories found", categories);
    } else {
      resHandler(res, 200, "No categories found", []);
    }
  } catch (error) {
    console.error(error);
    resHandler(res, 500, "Server Error!");
  }
};

exports.getCategoryById = async (req, res) => {
  try {
    const { categoryId } = req.params;

    const category = await Category.findById(categoryId).lean();
    if (category) {
      res.set("Cache-Control", "public, max-age=120, stale-while-revalidate=600");
      return resHandler(res, 200, "Category found", category);
    } else {
      return resHandler(res, 404, "Category not found");
    }
  } catch (error) {
    console.error(error);
    return resHandler(res, 500, "Server Error!");
  }
};
