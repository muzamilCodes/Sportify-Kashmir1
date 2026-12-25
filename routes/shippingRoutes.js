const express = require("express");
const router = express.Router();
const shippingController = require("../controllers/shippingController");
const authorize = require("../middlewares/authorize");
const optionalAuthorize = require("../middlewares/optionalAuthorize");
const admin = require("../middlewares/admin");

// Public routes for checkout & product pages
router.post("/check-pincode", shippingController.checkPincode);
router.post("/estimate", shippingController.checkPincode);

// Live order tracking (Customer & Admin)
router.get("/track/:orderId", optionalAuthorize, shippingController.trackOrderShipment);

// Shiprocket webhook for auto status sync
router.post("/webhook/shiprocket", shippingController.shiprocketWebhook);

// Admin Shiprocket management routes
router.get("/admin/status", authorize, admin, shippingController.getShiprocketStatus);
router.post("/admin/create-shipment/:orderId", authorize, admin, shippingController.createShiprocketShipment);
router.post("/admin/pickup/:orderId", authorize, admin, shippingController.requestShiprocketPickup);
router.post("/admin/label/:orderId", authorize, admin, shippingController.generateShiprocketLabel);

module.exports = router;
