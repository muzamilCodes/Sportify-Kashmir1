const Razorpay = require("razorpay");
const { Payment } = require("../models/paymentModel");
const { User } = require("../models/userModel");

const PLACEHOLDER_RE = /^your_/i;

function isValidRazorpayConfig() {
  const keyId = String(process.env.RAZORPAY_KEY_ID || "").trim();
  const keySecret = String(process.env.RAZORPAY_KEY_SECRET || "").trim();
  if (!keyId || !keySecret) return false;
  if (PLACEHOLDER_RE.test(keyId) || PLACEHOLDER_RE.test(keySecret)) return false;
  return keyId.startsWith("rzp_test_") || keyId.startsWith("rzp_live_");
}

function getRazorpayClient() {
  if (!isValidRazorpayConfig()) return null;
  return new Razorpay({
    key_id: String(process.env.RAZORPAY_KEY_ID).trim(),
    key_secret: String(process.env.RAZORPAY_KEY_SECRET).trim(),
  });
}

function extractRazorpayError(err, fallback) {
  return (
    err?.error?.description ||
    err?.error?.reason ||
    err?.description ||
    err?.message ||
    fallback
  );
}

/**
 * Determine the refund payout source for an order/payment pair.
 * Returns: "razorpay" | "wallet" | "manual"
 */
function detectRefundSource(order, paymentDoc) {
  const rzpPaymentId = String(
    order?.razorpayPaymentId ||
      (paymentDoc?.paymentGateway === "razorpay" ? paymentDoc?.gatewayPaymentId : "") ||
      ""
  ).trim();
  if (rzpPaymentId.startsWith("pay_")) return "razorpay";

  const isWalletOrder =
    String(order?.transactionId || "").startsWith("WALLET_") ||
    String(paymentDoc?.gatewayPaymentId || "").startsWith("WALLET_") ||
    paymentDoc?.method === "wallet";
  if (isWalletOrder) return "wallet";

  return "manual";
}

/**
 * Execute an automatic refund payout (Razorpay API or Sportify Pay Wallet)
 * with strict idempotency / double-refund protection.
 *
 * Throws on gateway/payout failure so callers do NOT falsely mark a refund
 * as "processed" / "refunded".
 */
async function executeRefundPayout({ order, refund, returnDoc = null, amount }) {
  const refundAmount = Math.round(Number(amount || refund?.amount || returnDoc?.refundAmount || order?.orderValue || 0) * 100) / 100;
  if (!Number.isFinite(refundAmount) || refundAmount <= 0) {
    const err = new Error("Refund amount must be greater than ₹0.");
    err.statusCode = 400;
    throw err;
  }

  const paymentDoc =
    (refund?.paymentId ? await Payment.findById(refund.paymentId) : null) ||
    (order?._id ? await Payment.findOne({ orderId: order._id }) : null);

  const source = detectRefundSource(order, paymentDoc);
  const orderNumber =
    refund?.orderNumber ||
    returnDoc?.orderNumber ||
    order?.orderId ||
    (order?._id ? String(order._id).slice(-8) : "order");

  // 1. Strict double-refund guard
  if (refund?.gatewayRefundId) {
    return {
      method: refund.refundMethod || source,
      gatewayRefundId: refund.gatewayRefundId,
      gatewayResponse: refund.gatewayResponse || null,
      alreadyProcessed: true,
      message: `Refund already processed (${refund.gatewayRefundId}).`,
    };
  }

  // 2. Razorpay automatic refund -> original UPI / Card / Bank (5–7 working days)
  if (source === "razorpay") {
    const razorpayPaymentId = String(
      order?.razorpayPaymentId || paymentDoc?.gatewayPaymentId || ""
    ).trim();

    if (paymentDoc?.refundId) {
      return {
        method: "razorpay",
        gatewayRefundId: paymentDoc.refundId,
        gatewayResponse: null,
        alreadyProcessed: true,
        message: `Razorpay refund already issued (${paymentDoc.refundId}).`,
      };
    }

    const razorpay = getRazorpayClient();
    if (!razorpay) {
      const err = new Error(
        "Razorpay keys are not configured on the server. Cannot trigger automatic Razorpay refund."
      );
      err.statusCode = 503;
      throw err;
    }

    const amountInPaise = Math.round(refundAmount * 100);
    let rzpRefund;
    try {
      rzpRefund = await razorpay.payments.refund(razorpayPaymentId, {
        amount: amountInPaise,
        speed: "normal",
        notes: {
          orderNumber: String(orderNumber),
          orderId: String(order?._id || ""),
          refundId: String(refund?._id || ""),
          reason: String(refund?.reason || returnDoc?.reason || "Order refund").slice(0, 120),
        },
      });
    } catch (gwErr) {
      const err = new Error(
        `Razorpay refund failed: ${extractRazorpayError(gwErr, "Gateway rejected refund request")}`
      );
      err.statusCode = gwErr?.statusCode && gwErr.statusCode >= 400 && gwErr.statusCode < 600 ? gwErr.statusCode : 502;
      throw err;
    }

    if (paymentDoc) {
      const nextRefunded = Math.round((Number(paymentDoc.refundAmount || 0) + refundAmount) * 100) / 100;
      paymentDoc.refundAmount = nextRefunded;
      paymentDoc.refundId = rzpRefund.id;
      paymentDoc.refundReason = String(refund?.reason || returnDoc?.reason || "Refund processed");
      paymentDoc.status = nextRefunded >= Number(paymentDoc.amount || 0) ? "refunded" : "partially_refunded";
      await paymentDoc.save();
    }

    return {
      method: "razorpay",
      gatewayRefundId: rzpRefund.id,
      gatewayResponse: {
        id: rzpRefund.id,
        entity: rzpRefund.entity,
        amount: rzpRefund.amount,
        currency: rzpRefund.currency,
        payment_id: rzpRefund.payment_id,
        status: rzpRefund.status,
        speed_processed: rzpRefund.speed_processed,
        created_at: rzpRefund.created_at,
      },
      alreadyProcessed: false,
      message: `Razorpay refund initiated (${rzpRefund.id}). Customer will receive ₹${refundAmount.toLocaleString("en-IN")} in 5–7 working days.`,
    };
  }

  // 3. Sportify Pay Wallet order -> instant idempotent credit back to user's wallet
  if (source === "wallet") {
    const userId = refund?.userId || returnDoc?.userId || order?.userId;
    if (!userId) {
      const err = new Error("User account missing for wallet refund.");
      err.statusCode = 400;
      throw err;
    }
    const refundRef = `WALREF_${String(refund?._id || returnDoc?._id || order?._id)}`;

    const existing = await User.findOne({
      _id: userId,
      "walletTransactions.refundRef": refundRef,
    }).select("walletBalance");
    if (existing) {
      return {
        method: "wallet",
        gatewayRefundId: refundRef,
        gatewayResponse: { walletCredited: true, alreadyCredited: true },
        alreadyProcessed: true,
        message: `Wallet refund already credited (${refundRef}).`,
      };
    }

    const creditTx = {
      title: `Refund — Order #${orderNumber}`,
      type: "credit",
      amount: refundAmount,
      date: new Date().toLocaleDateString("en-IN", {
        month: "short",
        day: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      }),
      status: "Completed",
      paymentMethod: "Sportify Pay Wallet Refund",
      refundRef,
      createdAt: new Date(),
    };

    const updatedUser = await User.findOneAndUpdate(
      { _id: userId, "walletTransactions.refundRef": { $ne: refundRef } },
      {
        $inc: { walletBalance: refundAmount },
        $push: { walletTransactions: { $each: [creditTx], $position: 0 } },
      },
      { new: true }
    ).select("walletBalance");

    if (!updatedUser) {
      const err = new Error("Could not credit Sportify Pay Wallet refund.");
      err.statusCode = 500;
      throw err;
    }

    return {
      method: "wallet",
      gatewayRefundId: refundRef,
      gatewayResponse: { walletCredited: true, newBalance: updatedUser.walletBalance },
      alreadyProcessed: false,
      message: `₹${refundAmount.toLocaleString("en-IN")} refunded directly to Sportify Pay Wallet (${refundRef}).`,
    };
  }

  // 4. COD / manual payment
  return {
    method: "manual",
    gatewayRefundId: null,
    gatewayResponse: { manualTransferRequired: true },
    alreadyProcessed: false,
    message: `COD / manual order marked refunded. Please complete UPI/bank transfer (customer advised 5–7 working days).`,
  };
}

module.exports = {
  executeRefundPayout,
  detectRefundSource,
};
