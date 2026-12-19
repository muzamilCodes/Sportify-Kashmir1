const express = require("express");
const authorize = require("../middlewares/authorize");
const admin = require("../middlewares/admin");
const upload = require("../middlewares/multer");
const controller = require("../controllers/reviewController");

const router = express.Router();

// Website / Store Reviews (must stay above /:productId)
router.get("/website", controller.listWebsiteReviews);
router.get("/website/my", authorize, controller.getMyWebsiteReview);
router.post("/website", authorize, controller.upsertWebsiteReview);
router.delete("/website/my", authorize, controller.deleteMyWebsiteReview);
router.get("/website/admin/all", authorize, admin, controller.adminListWebsiteReviews);
router.put("/website/admin/:id/approval", authorize, admin, controller.adminToggleWebsiteReviewApproval);
router.delete("/website/admin/:id", authorize, admin, controller.adminDeleteWebsiteReview);

// Admin Governance (Product Reviews)
router.get("/admin/all", authorize, admin, controller.adminListReviews);
router.put("/admin/:id/approval", authorize, admin, controller.adminToggleApproval);
router.put("/admin/:id/approve", authorize, admin, controller.adminToggleApproval);
router.delete("/admin/:id", authorize, admin, controller.adminDeleteReview);

// Public Product Reviews
router.get("/public/recent", controller.listRecentApproved);
router.get("/:productId", controller.list);

// Customer Authenticated Product Reviews
router.post("/upload-photo", authorize, upload.array("images", 3), controller.uploadReviewPhoto);
router.get("/:productId/eligibility", authorize, controller.eligibility);
router.post("/:productId", authorize, controller.create);
router.delete("/my/:id", authorize, controller.deleteMyReview);

module.exports = router;
