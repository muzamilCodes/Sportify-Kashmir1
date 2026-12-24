const Razorpay = require("razorpay");
const crypto = require("crypto");
const mongoose = require("mongoose");
const { Payment } = require("../models/paymentModel");
const { User } = require("../models/userModel");
const { Address } = require("../models/addressModel");
const Order = require("../models/orderModel");
const Cart = require("../models/cartModel");
const Setting = require("../models/settingModel");
const { notifyOrderEvent } = require("../utilities/orderNotificationService");
const { applyGatewayRefundStatus } = require("../utilities/refundPayoutService");
const { Refund } = require("../models/refundModel");
const { createOrderWithInventory } = require("../utilities/inventoryService");
const { getPricedCart } = require("../utilities/cartPricing");
const { calculateCouponDiscount, markCouponUsed, calculateShippingCharge } = require("../utilities/couponHelper");
const { getMembershipRules, getMemberFreeDeliveryEligibility } = require("../utilities/membershipHelper");
const {
  generateTrackingMetadata,
  fetchPopulatedOrder,
  publishOrderUpdate,
} = require("../utilities/orderLiveHub");

const PLACEHOLDER_RE = /^your_/i;

function isValidRazorpayConfig() {
  const keyId = String(process.env.RAZORPAY_KEY_ID || "").trim();
  const keySecret = String(process.env.RAZORPAY_KEY_SECRET || "").trim();
  if (!keyId || !keySecret) return false;
  if (PLACEHOLDER_RE.test(keyId) || PLACEHOLDER_RE.test(keySecret)) return false;
  return keyId.startsWith("rzp_test_") || keyId.startsWith("rzp_live_");
}

function isTempSavedCheckoutEnabled() {
  const flag = String(process.env.ALLOW_TEMP_SAVED_CHECKOUT || "").trim().toLowerCase();
  if (flag === "false" || flag === "0" || flag === "off") return false;
  if (flag === "true" || flag === "1" || flag === "on") return true;
  // Active temporarily only in non-production environments when Razorpay keys are absent
  return process.env.NODE_ENV !== "production" && !isValidRazorpayConfig();
}

function getRazorpayClient() {
  if (!isValidRazorpayConfig()) return null;
  return new Razorpay({
    key_id: String(process.env.RAZORPAY_KEY_ID).trim(),
    key_secret: String(process.env.RAZORPAY_KEY_SECRET).trim(),
  });
}

function normalizePaymentMethod(rawMethod) {
  const allowed = new Set(["card", "netbanking", "upi", "wallet", "cash"]);
  const normalized = String(rawMethod || "").toLowerCase().trim();
  if (allowed.has(normalized)) return normalized;
  if (normalized === "paylater" || normalized === "emi") return "card";
  return "card";
}

function extractRazorpayErrorMessage(error, fallback) {
  return (
    error?.error?.description ||
    error?.error?.reason ||
    error?.description ||
    error?.message ||
    fallback
  );
}

function getWalletTopupAmount(rawAmount) {
  const amount = Number(rawAmount);
  if (!Number.isFinite(amount) || amount < 100 || amount > 10000) return null;
  return Math.round(amount * 100) / 100;
}

function walletLedgerDate() {
  return new Date().toLocaleDateString("en-IN", {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

// Startup check log (safe: never prints secrets)
if (isValidRazorpayConfig()) {
  console.log("✅ Razorpay initialized");
} else {
  console.warn("⚠️ Razorpay keys missing or placeholder — configure RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET");
}

exports.getPaymentConfig = async (_req, res) => {
  const razorpayConfigured = isValidRazorpayConfig();
  const tempSavedCheckoutEnabled = isTempSavedCheckoutEnabled();
  return res.status(200).json({
    success: true,
    data: {
      razorpayConfigured,
      tempSavedCheckoutEnabled,
      mode: tempSavedCheckoutEnabled ? "temp_saved_accounts" : "razorpay",
    },
  });
};

// Wallet balance may only be credited after Razorpay confirms a captured payment.
// The client never receives an endpoint that can directly add an arbitrary balance.
exports.createWalletTopupOrder = async (req, res) => {
  try {
    const amount = getWalletTopupAmount(req.body?.amount);
    if (!amount) {
      return res.status(400).json({
        success: false,
        message: "Enter a wallet top-up amount between ₹100 and ₹10,000.",
      });
    }

    const razorpay = getRazorpayClient();
    if (!razorpay) {
      return res.status(503).json({
        success: false,
        message: "Wallet payments are not configured yet. Please contact support.",
      });
    }

    const user = await User.findById(req.userId).select("username email mobile").lean();
    if (!user) return res.status(404).json({ success: false, message: "User account not found" });

    const amountInPaise = Math.round(amount * 100);
    const order = await razorpay.orders.create({
      amount: amountInPaise,
      currency: "INR",
      receipt: `wal_${String(req.userId).slice(-6)}_${Date.now()}`,
      payment_capture: 1,
      notes: {
        purpose: "sportify_wallet_topup",
        userId: String(req.userId),
        amount: String(amount),
      },
    });

    return res.status(200).json({
      success: true,
      data: {
        orderId: order.id,
        amount: order.amount,
        currency: order.currency,
        keyId: String(process.env.RAZORPAY_KEY_ID).trim(),
        customer: { name: user.username, email: user.email, contact: user.mobile },
      },
    });
  } catch (error) {
    console.error("Wallet top-up order error:", error?.error || error);
    return res.status(error.statusCode || 500).json({
      success: false,
      message: extractRazorpayErrorMessage(error, "Could not start wallet payment"),
    });
  }
};

exports.verifyWalletTopup = async (req, res) => {
  try {
    const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body || {};
    if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
      return res.status(400).json({ success: false, message: "Missing wallet payment verification details" });
    }

    const razorpay = getRazorpayClient();
    if (!razorpay) {
      return res.status(503).json({ success: false, message: "Wallet payments are not configured yet." });
    }

    const hmac = crypto.createHmac("sha256", String(process.env.RAZORPAY_KEY_SECRET).trim());
    hmac.update(`${razorpay_order_id}|${razorpay_payment_id}`);
    const expectedSignature = hmac.digest("hex");
    const receivedSignature = Buffer.from(String(razorpay_signature), "utf8");
    const expectedSignatureBuffer = Buffer.from(expectedSignature, "utf8");
    if (
      receivedSignature.length !== expectedSignatureBuffer.length ||
      !crypto.timingSafeEqual(receivedSignature, expectedSignatureBuffer)
    ) {
      return res.status(400).json({ success: false, message: "Invalid wallet payment signature" });
    }

    const [gatewayOrder, gatewayPayment] = await Promise.all([
      razorpay.orders.fetch(razorpay_order_id),
      razorpay.payments.fetch(razorpay_payment_id),
    ]);
    const amount = getWalletTopupAmount(Number(gatewayOrder.amount) / 100);
    if (
      !amount ||
      gatewayOrder.currency !== "INR" ||
      gatewayPayment.status !== "captured" ||
      Number(gatewayPayment.amount) !== Number(gatewayOrder.amount) ||
      String(gatewayOrder.notes?.purpose || "") !== "sportify_wallet_topup" ||
      String(gatewayOrder.notes?.userId || "") !== String(req.userId)
    ) {
      return res.status(400).json({ success: false, message: "This payment cannot be used to add wallet balance" });
    }

    const existingCredit = await User.findOne({
      _id: req.userId,
      "walletTransactions.razorpayPaymentId": razorpay_payment_id,
    }).select("walletBalance walletTransactions");
    if (existingCredit) {
      return res.status(200).json({
        success: true,
        message: "Wallet top-up was already credited",
        data: { walletBalance: existingCredit.walletBalance || 0, walletTransactions: existingCredit.walletTransactions || [] },
      });
    }

    const credit = {
      title: "Sportify Pay Wallet Top-up",
      type: "credit",
      amount,
      date: walletLedgerDate(),
      status: "Completed",
      paymentMethod: `Razorpay ${String(gatewayPayment.method || "online").toUpperCase()}`,
      razorpayOrderId: razorpay_order_id,
      razorpayPaymentId: razorpay_payment_id,
      razorpaySignature: razorpay_signature,
      createdAt: new Date(),
    };
    const user = await User.findOneAndUpdate(
      { _id: req.userId, "walletTransactions.razorpayPaymentId": { $ne: razorpay_payment_id } },
      { $inc: { walletBalance: amount }, $push: { walletTransactions: { $each: [credit], $position: 0 } } },
      { new: true }
    ).select("walletBalance walletTransactions");

    if (!user) {
      const alreadyCredited = await User.findOne({
        _id: req.userId,
        "walletTransactions.razorpayPaymentId": razorpay_payment_id,
      }).select("walletBalance walletTransactions");
      if (alreadyCredited) {
        return res.status(200).json({
          success: true,
          message: "Wallet top-up was already credited",
          data: { walletBalance: alreadyCredited.walletBalance || 0, walletTransactions: alreadyCredited.walletTransactions || [] },
        });
      }
      return res.status(404).json({ success: false, message: "User account not found" });
    }

    return res.status(200).json({
      success: true,
      message: `₹${amount.toLocaleString("en-IN")} added to Sportify Pay`,
      data: { walletBalance: user.walletBalance || 0, walletTransactions: user.walletTransactions || [] },
    });
  } catch (error) {
    console.error("Wallet top-up verification error:", error?.error || error);
    return res.status(error.statusCode || 500).json({
      success: false,
      message: extractRazorpayErrorMessage(error, "Wallet payment verification failed"),
    });
  }
};

exports.checkoutWithSavedMethod = async (req, res) => {
  let walletDebited = false;
  let debitedAmount = 0;
  let debitedTxId = null;

  try {
    const userId = req.userId;
    const {
      shippingAddressId,
      couponCode,
      instrumentType = "card",
      instrumentId,
    } = req.body;

    if (!["card", "upi", "bank", "wallet"].includes(instrumentType)) {
      return res.status(400).json({
        success: false,
        message: "Invalid payment instrument type. Choose ATM Card, UPI, Bank Account, or Wallet.",
      });
    }

    // Cards/UPI/banks entered as "saved" instruments are a local temporary
    // checkout only. The internal wallet remains available in both modes,
    // because its balance was funded through a verified Razorpay top-up.
    if (!isTempSavedCheckoutEnabled() && instrumentType !== "wallet") {
      return res.status(403).json({
        success: false,
        message: "Saved-account checkout is disabled while live Razorpay payments are active. Choose Online Payment instead.",
      });
    }

    if (!shippingAddressId || !mongoose.Types.ObjectId.isValid(shippingAddressId)) {
      return res.status(400).json({
        success: false,
        message: "Please select a valid delivery address",
      });
    }

    const [addressDoc, user] = await Promise.all([
      Address.findOne({ _id: shippingAddressId, userId }).lean(),
      User.findById(userId).select(
        "savedCards savedUpi savedBankAccounts walletBalance email mobile username"
      ),
    ]);

    if (!addressDoc) {
      return res.status(400).json({
        success: false,
        message: "Selected delivery address was not found for your account",
      });
    }

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User account not found",
      });
    }

    let paymentLabel = "";
    let orderPaymentMethod = "razorpay";
    let paymentRecordMethod = "card";
    let metadataDetails = {};

    if (instrumentType === "card") {
      const card = (user.savedCards || []).find((c) => String(c._id) === String(instrumentId));
      if (!card) {
        return res.status(400).json({
          success: false,
          message: "Selected ATM / Debit Card was not found. Please select or add a card.",
        });
      }
      paymentLabel = `${card.bankName || "ATM"} ${card.cardType || "Card"} (${card.cardNumber})`;
      orderPaymentMethod = "razorpay";
      paymentRecordMethod = "card";
      metadataDetails = {
        bankName: card.bankName,
        cardType: card.cardType,
        cardLast4: card.rawLast4 || String(card.cardNumber || "").slice(-4),
        cardHolder: card.cardHolder,
      };
    } else if (instrumentType === "upi") {
      const upi = (user.savedUpi || []).find((u) => String(u._id) === String(instrumentId));
      if (!upi) {
        return res.status(400).json({
          success: false,
          message: "Selected UPI ID was not found. Please select or add a UPI ID.",
        });
      }
      paymentLabel = `${upi.provider || "UPI"} (${upi.vpa})`;
      orderPaymentMethod = "upi";
      paymentRecordMethod = "upi";
      metadataDetails = {
        vpa: upi.vpa,
        provider: upi.provider,
        name: upi.name,
      };
    } else if (instrumentType === "bank") {
      const bank = (user.savedBankAccounts || []).find((b) => String(b._id) === String(instrumentId));
      if (!bank) {
        return res.status(400).json({
          success: false,
          message: "Selected Bank Account was not found. Please select or add a bank account.",
        });
      }
      const acctLast4 = String(bank.accountNumber || "").slice(-4);
      paymentLabel = `${bank.bankName} (A/C ••••${acctLast4})`;
      orderPaymentMethod = "razorpay";
      paymentRecordMethod = "netbanking";
      metadataDetails = {
        bankName: bank.bankName,
        ifscCode: bank.ifscCode,
        accountLast4: acctLast4,
        accountHolder: bank.accountHolder,
      };
    } else if (instrumentType === "wallet") {
      paymentLabel = "Sportify Pay Wallet";
      orderPaymentMethod = "razorpay";
      paymentRecordMethod = "wallet";
      metadataDetails = { wallet: "Sportify Pay Wallet" };
    }

    const [{ products, total: subtotal }, setting, memberUserDoc] = await Promise.all([
      getPricedCart(userId),
      Setting.findOne().select("freeShippingThreshold membershipRules").lean(),
      User.findById(userId).select("isPrime primeExpiresAt").lean().catch(() => null),
    ]);
    const { code: appliedCode, discountAmount, freeShipping } = await calculateCouponDiscount(
      couponCode,
      subtotal,
      userId
    );
    const shippingCharge = calculateShippingCharge(
      subtotal,
      addressDoc?.pincode,
      setting?.freeShippingThreshold || 999,
      freeShipping,
      getMemberFreeDeliveryEligibility(subtotal, memberUserDoc, setting)
    );
    const finalTotal = Math.max(0, Math.round((subtotal - discountAmount + shippingCharge) * 100) / 100);

    let updatedWalletBalance = null;
    if (instrumentType === "wallet" && finalTotal > 0) {
      debitedTxId = new mongoose.Types.ObjectId();
      const walletDebitTx = {
        _id: debitedTxId,
        title: "Order Payment via Sportify Pay Wallet",
        type: "debit",
        amount: finalTotal,
        date: new Date().toLocaleDateString("en-IN", {
          month: "short",
          day: "numeric",
          hour: "2-digit",
          minute: "2-digit",
        }),
        status: "Completed",
        paymentMethod: "Sportify Pay Wallet",
        createdAt: new Date(),
      };

      const debitedUser = await User.findOneAndUpdate(
        { _id: userId, walletBalance: { $gte: finalTotal } },
        {
          $inc: { walletBalance: -finalTotal },
          $push: { walletTransactions: { $each: [walletDebitTx], $position: 0 } },
        },
        { new: true }
      );

      if (!debitedUser) {
        return res.status(400).json({
          success: false,
          message: `Insufficient Sportify Wallet balance (Available: ₹${Number(user.walletBalance || 0).toLocaleString("en-IN")}). Please recharge (₹100–₹10,000) via Razorpay or choose another payment method.`,
        });
      }

      walletDebited = true;
      debitedAmount = finalTotal;
      updatedWalletBalance = Number(debitedUser.walletBalance || 0);
    }

    const isWalletPayment = instrumentType === "wallet";
    const tempTxnId = isWalletPayment
      ? `WALLET_${Date.now()}`
      : `TMP_${instrumentType.toUpperCase()}_${Date.now()}`;

    const order = await createOrderWithInventory(Order, {
      userId,
      shippingAddress: shippingAddressId,
      products,
      subtotal,
      discount: discountAmount,
      shippingCharge,
      couponCode: appliedCode,
      orderValue: finalTotal,
      totalAmount: finalTotal,
      paymentMethod: orderPaymentMethod,
      paymentStatus: "paid",
      transactionId: tempTxnId,
      ...generateTrackingMetadata(),
      orderStatus: "pending",
      statusHistory: [
        {
          status: "pending",
          changedAt: new Date(),
          changedByRole: "customer",
          changedByUser: userId,
          note: isWalletPayment
            ? `Order placed via Sportify Pay Wallet`
            : `Order placed via ${paymentLabel} (Temporary Saved Checkout)`,
        },
      ],
    });

    await Promise.all([
      Payment.create({
        orderId: order._id,
        userId,
        amount: finalTotal,
        currency: "INR",
        paymentGateway: "saved_method",
        gatewayPaymentId: tempTxnId,
        status: "paid",
        method: paymentRecordMethod,
        email: addressDoc.email || user.email || undefined,
        contact: addressDoc.mobile || user.mobile || undefined,
        metadata: {
          tempSavedCheckout: !isWalletPayment,
          instrumentType,
          instrumentId: instrumentId || null,
          label: paymentLabel,
          ...metadataDetails,
        },
      }).catch((payRecordErr) => {
        console.warn("Could not store Payment record:", payRecordErr?.message);
      }),
      User.findByIdAndUpdate(userId, { $push: { orders: order._id } }),
      Cart.findOneAndUpdate({ userId }, { $set: { products: [], cartValue: 0 } }),
      appliedCode ? markCouponUsed(appliedCode, userId) : Promise.resolve(),
    ]);

    const responseOrder = (await fetchPopulatedOrder(Order, order._id).catch(() => null)) || order;
    void publishOrderUpdate(Order, responseOrder);
    void notifyOrderEvent(order._id, { type: "created", status: "pending" }).catch((err) => {
      console.warn("Async order notification failed:", err?.message);
    });

    return res.status(200).json({
      success: true,
      message: `Order placed via ${paymentLabel}!`,
      data: responseOrder,
      ...(updatedWalletBalance !== null ? { walletBalance: updatedWalletBalance } : {}),
    });
  } catch (error) {
    if (walletDebited && debitedAmount > 0) {
      try {
        await User.findByIdAndUpdate(req.userId, {
          $inc: { walletBalance: debitedAmount },
          ...(debitedTxId ? { $pull: { walletTransactions: { _id: debitedTxId } } } : {}),
        });
      } catch (refundErr) {
        console.error("Failed to rollback wallet balance after order failure:", refundErr);
      }
    }

    console.error("❌ Saved-method checkout error:", error);
    const status =
      error.statusCode ||
      (error.name === "ValidationError" || error.name === "CastError" ? 400 : 500);
    return res.status(status).json({
      success: false,
      message: error.message || "Failed to process saved-method checkout",
      ...(error.unavailableItems ? { unavailableItems: error.unavailableItems } : {}),
    });
  }
};

exports.createPaymentOrder = async (req, res) => {
  try {
    const { currency = "INR", couponCode, shippingAddressId } = req.body;
    if (currency !== "INR") {
      return res.status(400).json({ success: false, message: "Unsupported currency" });
    }

    const razorpay = getRazorpayClient();
    if (!razorpay) {
      return res.status(503).json({
        success: false,
        message:
          "Online payment gateway is not configured yet. Please add valid Razorpay API keys (RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET) on the server.",
      });
    }

    let selectedAddressDoc = null;
    if (shippingAddressId) {
      if (!mongoose.Types.ObjectId.isValid(shippingAddressId)) {
        return res.status(400).json({ success: false, message: "Invalid delivery address selected" });
      }
      selectedAddressDoc = await Address.findOne({ _id: shippingAddressId, userId: req.userId }).lean();
      if (!selectedAddressDoc) {
        return res.status(400).json({
          success: false,
          message: "Selected delivery address was not found for your account",
        });
      }
    }

    const [{ total: subtotal }, setting, memberUserDoc] = await Promise.all([
      getPricedCart(req.userId),
      Setting.findOne().select("freeShippingThreshold membershipRules").lean(),
      User.findById(req.userId).select("isPrime primeExpiresAt").lean().catch(() => null),
    ]);
    const { code: appliedCode, discountAmount, freeShipping } = await calculateCouponDiscount(
      couponCode,
      subtotal,
      req.userId
    );
    const shippingCharge = calculateShippingCharge(
      subtotal,
      selectedAddressDoc?.pincode,
      setting?.freeShippingThreshold || 999,
      freeShipping,
      getMemberFreeDeliveryEligibility(subtotal, memberUserDoc, setting)
    );
    const finalTotal = Math.max(0, Math.round((subtotal - discountAmount + shippingCharge) * 100) / 100);
    const amountInPaise = Math.round(finalTotal * 100);

    if (amountInPaise < 100) {
      return res.status(400).json({
        success: false,
        message: "Minimum payable amount for online payment is ₹1.00. Use Cash on Delivery for zero-balance orders.",
      });
    }

    const options = {
      amount: amountInPaise,
      currency,
      receipt: `sk_${String(req.userId).slice(-6)}_${Date.now()}`,
      payment_capture: 1,
      notes: {
        userId: String(req.userId),
        subtotal: String(subtotal),
        discount: String(discountAmount),
        ...(appliedCode ? { couponCode: appliedCode } : {}),
        ...(shippingAddressId ? { shippingAddressId: String(shippingAddressId) } : {}),
      },
    };

    const order = await razorpay.orders.create(options);

    return res.status(200).json({
      success: true,
      data: {
        orderId: order.id,
        amount: order.amount,
        currency: order.currency,
        keyId: String(process.env.RAZORPAY_KEY_ID).trim(),
        subtotal,
        discount: discountAmount,
        couponCode: appliedCode,
        finalTotal,
      },
    });
  } catch (error) {
    console.error("❌ Payment order error:", error?.error || error);
    const status = error.statusCode || (error.statusCode === 400 ? 400 : 500);
    return res.status(status).json({
      success: false,
      message:
        status === 400
          ? error.message
          : extractRazorpayErrorMessage(error, "Failed to create payment order"),
      ...(error.unavailableItems ? { unavailableItems: error.unavailableItems } : {}),
    });
  }
};

exports.verifyPaymentAndCreateOrder = async (req, res) => {
  try {
    const {
      razorpay_order_id,
      razorpay_payment_id,
      razorpay_signature,
      shippingAddressId,
      couponCode,
    } = req.body;

    const userId = req.userId;

    if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
      return res.status(400).json({
        success: false,
        message: "Missing Razorpay payment verification details",
      });
    }

    if (!shippingAddressId || !mongoose.Types.ObjectId.isValid(shippingAddressId)) {
      return res.status(400).json({
        success: false,
        message: "Please select a valid delivery address",
      });
    }

    const addressDoc = await Address.findOne({ _id: shippingAddressId, userId }).lean();
    if (!addressDoc) {
      return res.status(400).json({
        success: false,
        message: "Selected delivery address was not found for your account",
      });
    }

    const razorpay = getRazorpayClient();
    if (!razorpay) {
      return res.status(503).json({
        success: false,
        message: "Online payment gateway is not configured on the server.",
      });
    }

    // Verify Razorpay HMAC-SHA256 signature safely
    const hmac = crypto.createHmac("sha256", String(process.env.RAZORPAY_KEY_SECRET).trim());
    hmac.update(`${razorpay_order_id}|${razorpay_payment_id}`);
    const generatedSignature = hmac.digest("hex");

    const sigBuf = Buffer.from(String(razorpay_signature), "utf8");
    const genBuf = Buffer.from(generatedSignature, "utf8");
    if (sigBuf.length !== genBuf.length || !crypto.timingSafeEqual(sigBuf, genBuf)) {
      return res.status(400).json({
        success: false,
        message: "Invalid payment signature",
      });
    }

    // Idempotency guard: avoid duplicate order creation on retried callbacks or reused paymentId
    const existingOrder = await Order.findOne({
      $or: [
        { userId, razorpayOrderId: razorpay_order_id },
        { razorpayPaymentId: razorpay_payment_id },
      ],
    });
    if (existingOrder) {
      return res.status(200).json({
        success: true,
        message: "Order already verified",
        data: existingOrder,
      });
    }

    const [{ products, total: subtotal }, setting, memberUserDoc] = await Promise.all([
      getPricedCart(userId),
      Setting.findOne().select("freeShippingThreshold membershipRules").lean(),
      User.findById(userId).select("isPrime primeExpiresAt").lean().catch(() => null),
    ]);
    const { code: appliedCode, discountAmount, freeShipping } = await calculateCouponDiscount(
      couponCode,
      subtotal,
      userId
    );
    const shippingCharge = calculateShippingCharge(
      subtotal,
      addressDoc?.pincode,
      setting?.freeShippingThreshold || 999,
      freeShipping,
      getMemberFreeDeliveryEligibility(subtotal, memberUserDoc, setting)
    );
    const finalTotal = Math.max(0, Math.round((subtotal - discountAmount + shippingCharge) * 100) / 100);
    const expectedPaise = Math.round(finalTotal * 100);

    const paymentOrder = await razorpay.orders.fetch(razorpay_order_id);
    if (paymentOrder.amount !== expectedPaise || paymentOrder.currency !== "INR") {
      return res.status(400).json({
        success: false,
        message: "Payment amount does not match the current cart",
      });
    }
    if (paymentOrder.notes?.userId && String(paymentOrder.notes.userId) !== String(userId)) {
      return res.status(403).json({
        success: false,
        message: "Payment order does not belong to this account",
      });
    }

    // Fetch exact payment instrument metadata (card network, UPI/GPay VPA, bank, wallet)
    let paymentDetails = null;
    try {
      paymentDetails = await razorpay.payments.fetch(razorpay_payment_id);
      if (paymentDetails?.order_id && paymentDetails.order_id !== razorpay_order_id) {
        return res.status(400).json({
          success: false,
          message: "Payment ID does not belong to the verified Razorpay order",
        });
      }
      if (paymentDetails?.status === "failed") {
        return res.status(400).json({
          success: false,
          message: paymentDetails.error_description || "Payment failed at gateway",
        });
      }
    } catch (fetchErr) {
      console.warn("Could not fetch Razorpay payment metadata:", fetchErr?.message);
    }

    const order = await createOrderWithInventory(Order, {
      userId,
      shippingAddress: shippingAddressId,
      products,
      subtotal,
      discount: discountAmount,
      shippingCharge,
      couponCode: appliedCode,
      orderValue: finalTotal,
      totalAmount: finalTotal,
      paymentMethod: "razorpay",
      paymentStatus: "paid",
      razorpayOrderId: razorpay_order_id,
      razorpayPaymentId: razorpay_payment_id,
      ...generateTrackingMetadata(),
      orderStatus: "pending",
      statusHistory: [
        {
          status: "pending",
          changedAt: new Date(),
          changedByRole: "system",
          note: paymentDetails?.method
            ? `Order created (Online payment via ${paymentDetails.method.toUpperCase()})`
            : "Order created (Online payment verified)",
        },
      ],
    });

    await Promise.all([
      Payment.create({
        orderId: order._id,
        userId,
        amount: finalTotal,
        currency: "INR",
        paymentGateway: "razorpay",
        gatewayPaymentId: razorpay_payment_id,
        gatewayOrderId: razorpay_order_id,
        gatewaySignature: razorpay_signature,
        status: "paid",
        method: normalizePaymentMethod(paymentDetails?.method),
        email: paymentDetails?.email || addressDoc.email || undefined,
        contact: paymentDetails?.contact || addressDoc.mobile || undefined,
        metadata: paymentDetails
          ? {
            rawMethod: paymentDetails.method,
            vpa: paymentDetails.vpa,
            bank: paymentDetails.bank,
            wallet: paymentDetails.wallet,
            cardNetwork: paymentDetails.card?.network,
            cardType: paymentDetails.card?.type,
            cardLast4: paymentDetails.card?.last4,
          }
          : undefined,
      }).catch((payRecordErr) => {
        console.warn("Could not store Payment record:", payRecordErr?.message);
      }),
      User.findByIdAndUpdate(userId, { $push: { orders: order._id } }),
      Cart.findOneAndUpdate({ userId }, { $set: { products: [], cartValue: 0 } }),
      appliedCode ? markCouponUsed(appliedCode, userId) : Promise.resolve(),
    ]);

    const responseOrder = (await fetchPopulatedOrder(Order, order._id).catch(() => null)) || order;
    void publishOrderUpdate(Order, responseOrder);
    void notifyOrderEvent(order._id, { type: "created", status: "pending" }).catch((err) => {
      console.warn("Async order notification failed:", err?.message);
    });

    return res.status(200).json({
      success: true,
      message: "Payment verified and order placed successfully",
      data: responseOrder,
    });
  } catch (error) {
    console.error("❌ Verify payment error:", error);
    const status =
      error.statusCode ||
      (error.name === "ValidationError" || error.name === "CastError" ? 400 : 500);
    return res.status(status).json({
      success: false,
      message: extractRazorpayErrorMessage(error, "Payment verification failed"),
      ...(error.unavailableItems ? { unavailableItems: error.unavailableItems } : {}),
    });
  }
};

exports.createPrimePaymentOrder = async (req, res) => {
  try {
    const { plan = "monthly" } = req.body;
    const userId = req.userId;

    const user = await User.findById(userId);
    if (!user) {
      return res.status(404).json({ success: false, message: "User not found. Please log in." });
    }

    if (!["monthly", "quarterly", "annual"].includes(plan)) {
      return res.status(400).json({
        success: false,
        message: "Free trial is not available. Choose 1 Month (₹99), 3 Months (₹299), or 1 Year (₹999).",
      });
    }

    const settingDoc = await Setting.findOne().select("membershipRules").lean().catch(() => null);
    const rules = getMembershipRules(settingDoc);

    const priceMap = {
      monthly: rules.monthlyPrice,
      quarterly: rules.quarterlyPrice,
      annual: rules.annualPrice,
    };
    const amount = priceMap[plan];
    const amountInPaise = Math.round(Number(amount) * 100);

    const razorpay = getRazorpayClient();
    if (!razorpay) {
      return res.status(503).json({
        success: false,
        message: "Online payment gateway is not configured on the server.",
      });
    }

    const order = await razorpay.orders.create({
      amount: amountInPaise,
      currency: "INR",
      receipt: `prime_${userId.toString().slice(-6)}_${Date.now()}`,
      notes: {
        userId: userId.toString(),
        plan,
        type: "prime_subscription",
      },
    });

    return res.status(200).json({
      success: true,
      data: {
        plan,
        amount,
        currency: "INR",
        orderId: order.id,
        razorpayKey: String(process.env.RAZORPAY_KEY_ID).trim(),
      },
    });
  } catch (error) {
    console.error("❌ Prime payment order error:", error);
    const status = error.statusCode || 500;
    return res.status(status).json({
      success: false,
      message: extractRazorpayErrorMessage(error, "Failed to create Prime payment order"),
    });
  }
};

exports.verifyPrimePayment = async (req, res) => {
  try {
    const {
      plan = "annual",
      razorpay_payment_id,
      razorpay_order_id,
      razorpay_signature,
      upiRefId,
    } = req.body;

    const userId = req.userId;
    const user = await User.findById(userId);
    if (!user) {
      return res.status(404).json({ success: false, message: "User not found" });
    }

    if (!["monthly", "quarterly", "annual"].includes(plan)) {
      return res.status(400).json({
        success: false,
        message: "Invalid membership plan. Choose 1 Month, 3 Months, or 1 Year.",
      });
    }

    if (!isValidRazorpayConfig()) {
      return res.status(503).json({
        success: false,
        message: "Online payment gateway is not configured on the server.",
      });
    }

    if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
      return res.status(400).json({
        success: false,
        message: "Missing Razorpay payment signature or verification details",
      });
    }

    const hmac = crypto.createHmac("sha256", String(process.env.RAZORPAY_KEY_SECRET).trim());
    hmac.update(`${razorpay_order_id}|${razorpay_payment_id}`);
    const generatedSignature = hmac.digest("hex");
    const sigBuf = Buffer.from(String(razorpay_signature), "utf8");
    const genBuf = Buffer.from(generatedSignature, "utf8");
    if (sigBuf.length !== genBuf.length || !crypto.timingSafeEqual(sigBuf, genBuf)) {
      return res.status(400).json({ success: false, message: "Invalid payment signature" });
    }

    const razorpay = getRazorpayClient();
    const settingDoc = await Setting.findOne().select("membershipRules").lean().catch(() => null);
    const rules = getMembershipRules(settingDoc);
    const expectedPaise = Math.round(
      Number(
        plan === "annual"
          ? rules.annualPrice
          : plan === "quarterly"
          ? rules.quarterlyPrice
          : rules.monthlyPrice
      ) * 100
    );
    const [rzpOrder, rzpPayment] = await Promise.all([
      razorpay.orders.fetch(razorpay_order_id),
      razorpay.payments.fetch(razorpay_payment_id).catch(() => null),
    ]);

    if (rzpOrder.amount !== expectedPaise || rzpOrder.currency !== "INR") {
      return res.status(400).json({ success: false, message: "Prime payment amount mismatch" });
    }
    if (rzpOrder.notes?.userId && String(rzpOrder.notes.userId) !== String(userId)) {
      return res.status(403).json({ success: false, message: "Prime order does not belong to this user" });
    }
    if (rzpPayment && (rzpPayment.status === "failed" || (rzpPayment.order_id && rzpPayment.order_id !== razorpay_order_id))) {
      return res.status(400).json({ success: false, message: "Invalid or failed Prime payment at gateway" });
    }

    const today = new Date();
    const expiry = new Date();
    if (plan === "annual") {
      expiry.setFullYear(today.getFullYear() + 1);
    } else if (plan === "quarterly") {
      expiry.setMonth(today.getMonth() + 3);
    } else {
      expiry.setMonth(today.getMonth() + 1);
    }

    const planName =
      plan === "annual"
        ? "1 Year Membership"
        : plan === "quarterly"
        ? "3 Months Membership"
        : "1 Month Membership";

    const memberId = user.primeMemberId || "SK-" + Math.floor(100000 + Math.random() * 900000);
    const paymentId = razorpay_payment_id || upiRefId || `PAY_${Date.now()}`;

    user.isPrime = true;
    user.primePlan = plan;
    user.primeMemberId = memberId;
    user.primeStartedAt = today;
    user.primeExpiresAt = expiry;
    user.primePaymentId = paymentId;
    await user.save();

    return res.status(200).json({
      success: true,
      message: `Sportify ${planName} activated!`,
      data: {
        isActive: true,
        plan,
        planName,
        memberId,
        memberName: user.username,
        startDate: today.toLocaleDateString("en-IN", { month: "short", day: "numeric", year: "numeric" }),
        validUntil: expiry.toLocaleDateString("en-IN", { month: "short", day: "numeric", year: "numeric" }),
        paymentId,
      },
    });
  } catch (error) {
    console.error("❌ Verify Prime payment error:", error);
    const status = error.statusCode || 500;
    return res.status(status).json({
      success: false,
      message: extractRazorpayErrorMessage(error, "Failed to verify Prime payment"),
    });
  }
};

exports.handleRazorpayWebhook = async (req, res) => {
  try {
    const signature = req.headers["x-razorpay-signature"];
    const secret = String(process.env.RAZORPAY_WEBHOOK_SECRET || process.env.RAZORPAY_KEY_SECRET || "").trim();
    if (!secret || !signature) {
      return res.status(400).json({ success: false, message: "Missing webhook signature or secret" });
    }
    const payloadStr = typeof req.body === "string" ? req.body : JSON.stringify(req.body || {});
    const expected = crypto.createHmac("sha256", secret).update(payloadStr).digest("hex");
    const sigBuf = Buffer.from(String(signature), "utf8");
    const expBuf = Buffer.from(expected, "utf8");
    if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
      return res.status(400).json({ success: false, message: "Invalid webhook signature" });
    }

    const event = req.body?.event;
    const paymentEntity = req.body?.payload?.payment?.entity;
    const refundEntity = req.body?.payload?.refund?.entity;

    if (paymentEntity?.order_id && event === "payment.captured") {
      await Order.updateOne(
        { razorpayOrderId: paymentEntity.order_id, paymentStatus: { $ne: "paid" } },
        { $set: { paymentStatus: "paid", razorpayPaymentId: paymentEntity.id } }
      );
    } else if (paymentEntity?.order_id && event === "payment.failed") {
      await Order.updateOne(
        { razorpayOrderId: paymentEntity.order_id, paymentStatus: "pending" },
        { $set: { paymentStatus: "failed" } }
      );
    } else if (
      refundEntity?.id &&
      (event === "refund.created" || event === "refund.processed" || event === "refund.failed")
    ) {
      let refundDoc = await Refund.findOne({ gatewayRefundId: refundEntity.id });
      if (!refundDoc && refundEntity.notes?.refundId && mongoose.Types.ObjectId.isValid(refundEntity.notes.refundId)) {
        refundDoc = await Refund.findById(refundEntity.notes.refundId);
      }
      if (!refundDoc && refundEntity.payment_id) {
        const matchedOrder = await Order.findOne({ razorpayPaymentId: refundEntity.payment_id }).select("_id").lean();
        if (matchedOrder) {
          refundDoc = await Refund.findOne({ orderId: matchedOrder._id }).sort({ createdAt: -1 });
        }
      }
      if (refundDoc) {
        const mappedStatus =
          event === "refund.processed"
            ? "processed"
            : event === "refund.failed"
            ? "failed"
            : refundEntity.status || "pending";
        await applyGatewayRefundStatus({
          refundDoc,
          rzpStatus: mappedStatus,
          rzpRefund: refundEntity,
          refundId: refundEntity.id,
        });
      }
    }

    return res.status(200).json({ success: true });
  } catch (error) {
    console.error("❌ Razorpay webhook error:", error);
    return res.status(500).json({ success: false, message: "Webhook processing failed" });
  }
};
