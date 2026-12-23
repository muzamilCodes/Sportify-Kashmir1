const express = require("express");
const router = express.Router();
const assistantController = require("../controllers/assistantController");

router.get("/status", assistantController.getAssistantStatus);
router.post("/chat", assistantController.chat);

module.exports = router;
