const express = require("express");
const router = express.Router();
const authorize = require("../middlewares/authorize");
const admin = require("../middlewares/admin");
const adminController = require("../controllers/adminController");
const upload = require("../middlewares/multer");

// Admin dashboard routes
router.get("/dashboard", authorize, admin, adminController.getDashboardStats);
router.get("/revenue-chart", authorize, admin, adminController.getRevenueChart);

// Admin inventory routes
router.get("/inventory", authorize, admin, adminController.getInventoryData);
router.get("/inventory/history", authorize, admin, adminController.getInventoryHistory);
router.put("/inventory/stock/:productId", authorize, admin, adminController.updateProductStock);

// Admin analytics & reports routes
router.get("/reports", authorize, admin, adminController.getReportsData);
router.get("/reports/export-csv", authorize, admin, adminController.exportSalesCSV);

// Admin store settings routes
router.get("/public/settings", adminController.getStoreSettings);
router.get("/settings", authorize, admin, adminController.getStoreSettings);
router.post("/settings", authorize, admin, upload.any(), adminController.updateStoreSettings);
router.post("/flash-sale/notify", authorize, admin, adminController.notifyFlashSaleUsers);

module.exports = router;