const express = require("express");
const router = express.Router();
const authorize = require("../middlewares/authorize");
const optionalAuthorize = require("../middlewares/optionalAuthorize");
const admin = require("../middlewares/admin");
const couponController = require("../controllers/couponController");

// Public / Checkout Validation & Spin Wheel
router.get("/all", optionalAuthorize, couponController.getAllCoupons);
router.post("/validate", optionalAuthorize, couponController.validateCoupon);
router.get("/spin-config", couponController.getSpinConfig);
router.get("/spin-status", optionalAuthorize, couponController.getSpinStatus);
router.post("/spin-generate", optionalAuthorize, couponController.generateSpinCoupon);

// Admin Coupon Management
router.post("/add", authorize, admin, couponController.addCoupon);
router.put("/edit/:id", authorize, admin, couponController.updateCoupon);
router.put("/toggle/:id", authorize, admin, couponController.toggleCouponStatus);
router.delete("/delete/:id", authorize, admin, couponController.deleteCoupon);

module.exports = router;
