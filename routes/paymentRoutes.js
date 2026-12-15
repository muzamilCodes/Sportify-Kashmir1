const express = require("express");
const router = express.Router();
const authorize = require("../middlewares/authorize");
const paymentController = require("../controllers/paymentController");

// ✅ Make sure these routes exist
router.get("/config", paymentController.getPaymentConfig);
router.post("/wallet/create-topup-order", authorize, paymentController.createWalletTopupOrder);
router.post("/wallet/verify-topup", authorize, paymentController.verifyWalletTopup);
router.post("/saved-method-checkout", authorize, paymentController.checkoutWithSavedMethod);
router.post("/create", authorize, paymentController.createPaymentOrder);
router.post("/verify", authorize, paymentController.verifyPaymentAndCreateOrder);
router.post("/prime/create-order", authorize, paymentController.createPrimePaymentOrder);
router.post("/prime/verify", authorize, paymentController.verifyPrimePayment);
router.post("/webhook", paymentController.handleRazorpayWebhook);

module.exports = router;
