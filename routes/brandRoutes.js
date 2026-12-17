const express = require("express");
const router = express.Router();
const authorize = require("../middlewares/authorize");
const admin = require("../middlewares/admin");
const brandController = require("../controllers/brandController");
const { handleOptionalImageUpload } = require("../utilities/mediaUpload");

const brandUpload = handleOptionalImageUpload([
  { name: "image", maxCount: 1 },
  { name: "logo", maxCount: 1 },
]);

// Public routes
router.get("/all", brandController.getAllBrands);
router.get("/:brandId", brandController.getBrandById);

// Admin only routes
router.post("/add", authorize, admin, brandUpload, brandController.addBrand);
router.put("/edit/:brandId", authorize, admin, brandUpload, brandController.editBrand);
router.delete("/delete/:brandId", authorize, admin, brandController.deleteBrand);

module.exports = router;