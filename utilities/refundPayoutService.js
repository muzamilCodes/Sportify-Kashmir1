const Razorpay = require("razorpay");
const { Payment } = require("../models/paymentModel");
const { User } = require("../models/userModel");
const { Refund } = require("../models/refundModel");
const Order = require("../models/orderModel");
const Return = require("../models/returnModel");
const { publishOrderUpdate } = require("./orderLiveHub");
const { sendUserRefundNotification } = require("./notificationService");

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

function summarizeGatewayRefund(rzpRefund) {
  if (!rzpRefund) return null;
  return {
    id: rzpRefund.id,
    entity: rzpRefund.entity,
    amount: rzpRefund.amount,
    currency: rzpRefund.currency,
    payment_id: rzpRefund.payment_id,
    status: rzpRefund.status,
    speed_processed: rzpRefund.speed_processed,
    created_at: rzpRefund.created_at,
  };
}

/**
 * Apply a Razorpay refund status transition atomically & consistently across
 * Refund, Order, Payment, and Return records.
 *
 * IMPORTANT: Only marks Refund Completed ("processed" / order "refunded")
 * when Razorpay explicitly confirms status === "processed".
 */
async function applyGatewayRefundStatus({
  refundDoc,
  rzpStatus,
  rzpRefund = null,
  refundId = null,
  refundAmountOverride = null,
}) {
  if (!refundDoc) return null;

  const normalized = String(rzpStatus || "").trim().toLowerCase();
  const previousStatus = refundDoc.status;
  const effectiveRefundId = refundId || rzpRefund?.id || refundDoc.gatewayRefundId || null;
  const refundAmount = Number(
    refundAmountOverride ?? (rzpRefund?.amount ? Number(rzpRefund.amount) / 100 : refundDoc.amount || 0)
  );

  if (effectiveRefundId) refundDoc.gatewayRefundId = effectiveRefundId;
  if (rzpRefund) refundDoc.gatewayResponse = summarizeGatewayRefund(rzpRefund);
  refundDoc.refundMethod = "razorpay";

  const order = refundDoc.orderId ? await Order.findById(refundDoc.orderId) : null;
  const paymentDoc =
    (refundDoc.paymentId ? await Payment.findById(refundDoc.paymentId) : null) ||
    (order?._id ? await Payment.findOne({ orderId: order._id }) : null);
  const linkedReturn = refundDoc.returnId ? await Return.findById(refundDoc.returnId) : null;

  let nextStatus = "processing";
  if (normalized === "processed") {
    nextStatus = "processed";
    refundDoc.status = "processed";
    refundDoc.processedAt = new Date();
  } else if (normalized === "failed") {
    nextStatus = "failed";
    refundDoc.status = "failed";
    refundDoc.processedAt = new Date();
  } else {
    // Razorpay accepted request ("pending" / created) — keep strictly Refund Processing
    nextStatus = "processing";
    refundDoc.status = "processing";
  }

  await refundDoc.save();

  if (paymentDoc) {
    if (effectiveRefundId) paymentDoc.refundId = effectiveRefundId;
    if (nextStatus === "processed") {
      const recordedAmount = Math.max(Number(paymentDoc.refundAmount || 0), refundAmount);
      paymentDoc.refundAmount = Math.round(recordedAmount * 100) / 100;
      paymentDoc.status =
        paymentDoc.refundAmount >= Number(paymentDoc.amount || 0) ? "refunded" : "partially_refunded";
    }
    await paymentDoc.save();
  }

  if (order) {
    if (nextStatus === "processed") {
      order.refundStatus = "refunded";
      order.refundAmount = refundAmount;
      order.paymentStatus = "refunded";
    } else if (nextStatus === "failed") {
      order.refundStatus = "failed";
    } else {
      order.refundStatus = "processing";
      order.refundAmount = refundAmount;
      // Do NOT mark order.paymentStatus = "refunded" until Razorpay confirms "processed"
    }
    await order.save();
    void publishOrderUpdate(Order, order._id);
  }

  if (linkedReturn && linkedReturn.type !== "replacement") {
    if (nextStatus === "processed") {
      linkedReturn.status = "refunded";
      linkedReturn.processedAt = new Date();
    } else if (nextStatus === "failed") {
      // Keep at received so admin can retry payout instead of falsely marking the return rejected
      if (linkedReturn.status === "refund_processing") {
        linkedReturn.status = "received";
      }
      linkedReturn.processedAt = new Date();
    } else {
      // Razorpay accepted request ("pending") — stay strictly in Refund Processing
      linkedReturn.status = "refund_processing";
    }
    await linkedReturn.save();
  }

  // Automatic Razorpay gateway confirmation -> notify BOTH Customer & Admin
  if (refundDoc.userId && previousStatus !== nextStatus && (nextStatus === "processed" || nextStatus === "failed")) {
    void sendUserRefundNotification({
      userId: refundDoc.userId,
      order,
      refund: refundDoc,
      returnDoc: linkedReturn,
      status: nextStatus,
      audience: "both",
    });
  }

  return { status: nextStatus, refund: refundDoc, order };
}

/**
 * Execute an automatic refund payout (Razorpay API or Sportify Pay Wallet)
 * with strict idempotency / double-refund protection.
 *
 * Returns `confirmedStatus`:
 * - "processed" ONLY when Razorpay explicitly confirms status === "processed",
 *   or when a Wallet refund is atomically credited, or for manual COD transfer.
 * - "processing" when Razorpay accepts the request (status === "pending").
 */
async function executeRefundPayout({ order, refund, returnDoc = null, amount }) {
  const refundAmount =
    Math.round(
      Number(amount || refund?.amount || returnDoc?.refundAmount || order?.orderValue || 0) * 100
    ) / 100;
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

  // 1. Strict double-refund guard — for Razorpay, check live status instead of assuming processed!
  if (refund?.gatewayRefundId) {
    if (source === "razorpay" && String(refund.gatewayRefundId).startsWith("rfnd_")) {
      const razorpay = getRazorpayClient();
      if (razorpay) {
        try {
          const liveRefund = await razorpay.refunds.fetch(refund.gatewayRefundId);
          const isProcessed = String(liveRefund?.status || "").toLowerCase() === "processed";
          const isFailed = String(liveRefund?.status || "").toLowerCase() === "failed";
          if (isFailed) {
            const err = new Error(`Razorpay refund ${refund.gatewayRefundId} failed at gateway.`);
            err.statusCode = 502;
            throw err;
          }
          return {
            method: "razorpay",
            confirmedStatus: isProcessed ? "processed" : "processing",
            gatewayRefundId: refund.gatewayRefundId,
            gatewayResponse: summarizeGatewayRefund(liveRefund),
            alreadyProcessed: true,
            message: isProcessed
              ? `Razorpay refund confirmed processed (${refund.gatewayRefundId}).`
              : `Razorpay refund (${refund.gatewayRefundId}) is still "${liveRefund.status}". Keeping status as Refund Processing.`,
          };
        } catch (fetchErr) {
          if (fetchErr.statusCode === 502) throw fetchErr;
          // Fall through with existing state if fetch briefly fails
        }
      }
      return {
        method: "razorpay",
        confirmedStatus: refund.status === "processed" ? "processed" : "processing",
        gatewayRefundId: refund.gatewayRefundId,
        gatewayResponse: refund.gatewayResponse || null,
        alreadyProcessed: true,
        message:
          refund.status === "processed"
            ? `Refund already processed (${refund.gatewayRefundId}).`
            : `Razorpay refund (${refund.gatewayRefundId}) already initiated — awaiting processed confirmation.`,
      };
    }

    return {
      method: refund.refundMethod || source,
      confirmedStatus: "processed",
      gatewayRefundId: refund.gatewayRefundId,
      gatewayResponse: refund.gatewayResponse || null,
      alreadyProcessed: true,
      message: `Refund already processed (${refund.gatewayRefundId}).`,
    };
  }

  // 2. Razorpay automatic refund -> accepted ("pending") stays Refund Processing until "processed"
  if (source === "razorpay") {
    const razorpayPaymentId = String(
      order?.razorpayPaymentId || paymentDoc?.gatewayPaymentId || ""
    ).trim();

    if (paymentDoc?.refundId && String(paymentDoc.refundId).startsWith("rfnd_")) {
      const razorpay = getRazorpayClient();
      let liveStatus = "pending";
      let liveRefund = null;
      if (razorpay) {
        try {
          liveRefund = await razorpay.refunds.fetch(paymentDoc.refundId);
          liveStatus = String(liveRefund?.status || "pending").toLowerCase();
        } catch {
          liveStatus = "pending";
        }
      }
      const isProcessed = liveStatus === "processed";
      return {
        method: "razorpay",
        confirmedStatus: isProcessed ? "processed" : "processing",
        gatewayRefundId: paymentDoc.refundId,
        gatewayResponse: summarizeGatewayRefund(liveRefund),
        alreadyProcessed: true,
        message: isProcessed
          ? `Razorpay refund confirmed processed (${paymentDoc.refundId}).`
          : `Razorpay refund (${paymentDoc.refundId}) is "${liveStatus}" — keeping status as Refund Processing.`,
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
      err.statusCode =
        gwErr?.statusCode && gwErr.statusCode >= 400 && gwErr.statusCode < 600
          ? gwErr.statusCode
          : 502;
      throw err;
    }

    const rzpStatus = String(rzpRefund?.status || "pending").toLowerCase();
    const isConfirmedProcessed = rzpStatus === "processed";
    if (rzpStatus === "failed") {
      const err = new Error(`Razorpay refund ${rzpRefund.id} failed immediately at gateway.`);
      err.statusCode = 502;
      throw err;
    }

    if (paymentDoc) {
      paymentDoc.refundId = rzpRefund.id;
      if (isConfirmedProcessed) {
        const nextRefunded =
          Math.round((Number(paymentDoc.refundAmount || 0) + refundAmount) * 100) / 100;
        paymentDoc.refundAmount = nextRefunded;
        paymentDoc.status =
          nextRefunded >= Number(paymentDoc.amount || 0) ? "refunded" : "partially_refunded";
      }
      paymentDoc.refundReason = String(refund?.reason || returnDoc?.reason || "Refund initiated");
      await paymentDoc.save();
    }

    return {
      method: "razorpay",
      confirmedStatus: isConfirmedProcessed ? "processed" : "processing",
      gatewayRefundId: rzpRefund.id,
      gatewayResponse: summarizeGatewayRefund(rzpRefund),
      alreadyProcessed: false,
      message: isConfirmedProcessed
        ? `Razorpay refund completed (${rzpRefund.id}) for ₹${refundAmount.toLocaleString("en-IN")}.`
        : `Razorpay accepted refund request (${rzpRefund.id}, status: ${rzpStatus}). Status kept as Refund Processing until Razorpay confirms processed (5–7 working days).`,
    };
  }

  // 3. Sportify Pay Wallet order -> atomic instant credit back to user's wallet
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
        confirmedStatus: "processed",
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
      confirmedStatus: "processed",
      gatewayRefundId: refundRef,
      gatewayResponse: { walletCredited: true, newBalance: updatedUser.walletBalance },
      alreadyProcessed: false,
      message: `₹${refundAmount.toLocaleString("en-IN")} refunded directly to Sportify Pay Wallet (${refundRef}).`,
    };
  }

  // 4. COD / manual payment (admin manually confirms after UPI/bank transfer)
  return {
    method: "manual",
    confirmedStatus: "processed",
    gatewayRefundId: null,
    gatewayResponse: { manualTransferRequired: true },
    alreadyProcessed: false,
    message:
      "COD / manual order marked refunded. Please complete UPI/bank transfer (customer advised 5–7 working days).",
  };
}

/**
 * Fetch live status of an initiated Razorpay refund and transition our records
 * to Refund Completed ONLY once Razorpay returns status === "processed".
 */
async function syncRazorpayRefundStatus(refundId) {
  const refundDoc = await Refund.findById(refundId);
  if (!refundDoc) {
    const err = new Error("Refund record not found.");
    err.statusCode = 404;
    throw err;
  }
  if (!refundDoc.gatewayRefundId || !String(refundDoc.gatewayRefundId).startsWith("rfnd_")) {
    const err = new Error("No Razorpay Refund ID (rfnd_...) linked to this refund yet.");
    err.statusCode = 400;
    throw err;
  }

  const razorpay = getRazorpayClient();
  if (!razorpay) {
    const err = new Error("Razorpay keys are not configured on the server.");
    err.statusCode = 503;
    throw err;
  }

  let rzpRefund;
  try {
    rzpRefund = await razorpay.refunds.fetch(refundDoc.gatewayRefundId);
  } catch (gwErr) {
    const err = new Error(
      `Failed to fetch Razorpay refund status: ${extractRazorpayError(gwErr, "Gateway error")}`
    );
    err.statusCode = 502;
    throw err;
  }

  const result = await applyGatewayRefundStatus({
    refundDoc,
    rzpStatus: rzpRefund?.status,
    rzpRefund,
  });

  const message =
    result.status === "processed"
      ? `Razorpay confirmed refund PROCESSED (${refundDoc.gatewayRefundId}). Marked Refund Completed!`
      : result.status === "failed"
      ? `Razorpay reported refund FAILED (${refundDoc.gatewayRefundId}).`
      : `Razorpay status is still "${rzpRefund?.status || "pending"}" — keeping as Refund Processing.`;

  return { ...result, rzpStatus: rzpRefund?.status || "pending", message };
}

module.exports = {
  executeRefundPayout,
  detectRefundSource,
  applyGatewayRefundStatus,
  syncRazorpayRefundStatus,
};
