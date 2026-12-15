const express = require("express");
const controller = require("../controllers/notificationController");
const authorize = require("../middlewares/authorize");
const admin = require("../middlewares/admin");

const router = express.Router();

// ── User In-App Notification Routes ──
router.get("/", authorize, controller.getUserNotifications);
router.put("/read-all", authorize, controller.markAllAsRead);
router.put("/:id/read", authorize, controller.markAsRead);
router.delete("/:id", authorize, controller.deleteNotification);

// ── Admin In-App Notification Routes ──
router.get("/admin", authorize, admin, controller.getAdminNotifications);
router.put("/admin/read-all", authorize, admin, controller.markAllAdminAsRead);
router.put("/admin/:id/read", authorize, admin, controller.markAdminAsRead);
router.delete("/admin/:id", authorize, admin, controller.deleteAdminNotification);

// ── Admin Broadcast & Website Update Routes ──
router.post("/admin/broadcast", authorize, admin, controller.createBroadcastNotification);
router.get("/admin/broadcasts", authorize, admin, controller.getBroadcastHistory);
router.delete("/admin/broadcasts/:id", authorize, admin, controller.deleteBroadcast);

module.exports = router;
