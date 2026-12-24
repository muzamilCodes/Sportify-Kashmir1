const express = require("express");
const router = express.Router();
const authorize = require("../middlewares/authorize");
const admin = require("../middlewares/admin");
const controller = require("../controllers/membershipController");

// Public rules & pricing
router.get("/rules", controller.getPublicMembershipRules);

// Logged-in customer: live membership status, coupons, discounts & early access
router.get("/me", authorize, controller.getMyMembership);

// Admin: manage rules, view all members & expiry, set product member discounts, extend/revoke
router.get("/admin/overview", authorize, admin, controller.getAdminMembershipOverview);
router.put("/admin/rules", authorize, admin, controller.updateMembershipRules);
router.put("/admin/product-discount/:productId", authorize, admin, controller.updateProductMemberDiscount);
router.put("/admin/member/:userId", authorize, admin, controller.manageUserMembership);

module.exports = router;
