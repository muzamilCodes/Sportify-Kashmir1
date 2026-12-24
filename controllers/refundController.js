const { Refund } = require("../models/refundModel");
const { Payment } = require("../models/paymentModel");
const Return = require("../models/returnModel");
const Order = require("../models/orderModel");
const { resHandler } = require("../utilities/resHandler");
const { createNotification, sendUserRefundNotification } = require("../utilities/notificationService");
const { getReturnPolicyEligibility } = require("../utilities/returnPolicy");
const { publishOrderUpdate } = require("../utilities/orderLiveHub");
const { executeRefundPayout, syncRazorpayRefundStatus } = require("../utilities/refundPayoutService");

exports.getAllRefunds = async (req, res) => {
  try {
    const refunds = await Refund.find()
      .populate(
        "orderId",
        "orderId orderValue orderStatus paymentMethod paymentStatus razorpayPaymentId transactionId deliveredAt statusHistory createdAt updatedAt refundStatus"
      )
      .populate("paymentId", "amount currency status method")
      .populate("userId", "username email mobile")
      .populate("approvedBy", "username email")
      .populate("returnId", "type status productName quantity")
      .sort({ createdAt: -1 })
      .lean();

    const enriched = refunds.map((refund) => ({
      ...refund,
      returnPolicy: refund.orderId ? getReturnPolicyEligibility(refund.orderId) : null,
    }));

    return resHandler(
      res,
      200,
      enriched.length > 0 ? `${enriched.length} refunds found!` : "No refunds found!",
      enriched
    );
  } catch (error) {
    console.error(error);
    return resHandler(res, 500, "Server Error!");
  }
};

exports.getMyRefunds = async (req, res) => {
  try {
    const refunds = await Refund.find({ userId: req.userId })
      .populate(
        "orderId",
        "orderId orderValue orderStatus paymentMethod paymentStatus deliveredAt statusHistory createdAt updatedAt refundStatus"
      )
      .sort({ createdAt: -1 })
      .lean();

    const enriched = refunds.map((refund) => ({
      ...refund,
      returnPolicy: refund.orderId ? getReturnPolicyEligibility(refund.orderId) : null,
    }));

    return resHandler(res, 200, "User refunds fetched", enriched);
  } catch (error) {
    console.error(error);
    return resHandler(res, 500, "Server Error!");
  }
};

exports.requestRefund = async (req, res) => {
  try {
    const userId = req.userId;
    const { orderId, reason, notes } = req.body || {};

    if (!orderId || !String(reason || "").trim()) {
      return res.status(400).json({
        success: false,
        message: "Order ID and refund reason are required",
      });
    }

    const order = await Order.findOne({ _id: orderId, userId }).populate("products.productId");
    if (!order) {
      return res.status(404).json({ success: false, message: "Order not found or unauthorized" });
    }

    const policy = getReturnPolicyEligibility(order);
    if (!policy.isDelivered) {
      return res.status(400).json({
        success: false,
        message: "Refunds are only available after an order is delivered.",
      });
    }

    if (!policy.isWithinReturnWindow) {
      return res.status(400).json({
        success: false,
        message: "Your 7-day return & refund window has expired for this order.",
      });
    }

    if (!order.deliveredAt && policy.deliveredAt) {
      order.deliveredAt = policy.deliveredAt;
    }

    const hasReturnableItem =
      !Array.isArray(order.products) ||
      order.products.length === 0 ||
      order.products.some((item) => item?.productId?.returnPolicy !== "not_returnable");

    if (!hasReturnableItem) {
      return res.status(400).json({
        success: false,
        message: "Items in this order are marked under Not Return Policy and are not eligible for refund.",
      });
    }

    const approvedReplacement = await Return.findOne({
      orderId: order._id,
      userId,
      type: "replacement",
      status: { $in: ["approved", "received", "replacement_shipped", "replaced"] },
    }).lean();
    if (approvedReplacement) {
      return res.status(400).json({
        success: false,
        message:
          "A replacement has already been approved for this order. Refunds are not issued after a replacement is approved.",
      });
    }

    const existing = await Refund.findOne({
      orderId: order._id,
      userId,
      status: { $in: ["requested", "processing", "processed"] },
    }).lean();
    if (existing) {
      return res.status(409).json({
        success: false,
        message: `A refund request (${existing.status}) already exists for this order.`,
      });
    }

    const paymentDoc = await Payment.findOne({ orderId: order._id }).select("_id").lean().catch(() => null);
    const amount = Number(order.orderValue || order.totalAmount || 0);
    const orderNumber = order.orderId || order._id.toString().slice(-8);

    const refund = await Refund.create({
      orderId: order._id,
      orderNumber,
      ...(paymentDoc?._id ? { paymentId: paymentDoc._id } : {}),
      userId,
      refundType: "return_refund",
      amount,
      currency: "INR",
      status: "requested",
      reason: String(reason).trim(),
      notes: notes ? String(notes).trim() : "",
    });

    order.refundStatus = "requested";
    order.refundAmount = amount;
    await order.save();
    void publishOrderUpdate(Order, order._id);

    await createNotification({
      recipientType: "admin",
      title: `💳 New Refund Request (#${orderNumber})`,
      message: `Refund of ₹${amount} requested within 7-day return window. Reason: ${refund.reason}`,
      type: "alert",
      link: "/admin/refunds",
      data: { refundId: refund._id, orderId: order._id },
    }).catch(() => {});

    void sendUserRefundNotification({
      userId,
      order,
      refund,
      status: "requested",
    });

    return res.status(201).json({
      success: true,
      message: "Refund request submitted! We have emailed your confirmation — eligible refunds are credited in 5–7 working days.",
      data: refund,
    });
  } catch (error) {
    console.error("requestRefund error:", error);
    return resHandler(res, 500, "Server Error!");
  }
};

exports.getRefundById = async (req, res) => {
  try {
    const { refundId } = req.params;
    const refund = await Refund.findById(refundId)
      .populate(
        "orderId",
        "orderId orderValue orderStatus paymentMethod paymentStatus deliveredAt statusHistory createdAt updatedAt refundStatus"
      )
      .populate("paymentId", "amount currency status method")
      .populate("userId", "username email mobile")
      .populate("approvedBy", "username email")
      .populate("returnId", "type status productName quantity");

    if (!refund) {
      return resHandler(res, 404, "Refund not found!");
    }

    return resHandler(res, 200, "Refund found!", refund);
  } catch (error) {
    console.error(error);
    return resHandler(res, 500, "Server Error!");
  }
};

exports.updateRefundStatus = async (req, res) => {
  try {
    const { refundId } = req.params;
    const { status, notes } = req.body;
    const allowedStatuses = ["requested", "processing", "processed", "failed", "cancelled"];

    if (!allowedStatuses.includes(status)) {
      return resHandler(res, 400, "Invalid refund status provided!");
    }

    const refund = await Refund.findById(refundId);
    if (!refund) {
      return resHandler(res, 404, "Refund not found!");
    }

    const order = refund.orderId ? await Order.findById(refund.orderId) : null;
    const linkedReturn = refund.returnId ? await Return.findById(refund.returnId) : null;

    if (linkedReturn?.type === "replacement") {
      return resHandler(
        res,
        400,
        "Replacements do not issue refunds. Manage it under Returns & Replacements."
      );
    }

    if (
      linkedReturn &&
      status === "processed" &&
      linkedReturn.status !== "received" &&
      linkedReturn.status !== "refund_processing"
    ) {
      return resHandler(
        res,
        400,
        "Please mark 'Product Received' in Returns & Replacements before processing this return refund."
      );
    }

    let payoutResult = null;
    let effectiveStatus = status;
    if (status === "processed") {
      try {
        payoutResult = await executeRefundPayout({
          order,
          refund,
          returnDoc: linkedReturn,
          amount: refund.amount,
        });
        refund.refundMethod = payoutResult.method;
        if (payoutResult.gatewayRefundId) {
          refund.gatewayRefundId = payoutResult.gatewayRefundId;
        }
        if (payoutResult.gatewayResponse) {
          refund.gatewayResponse = payoutResult.gatewayResponse;
        }
        // Only mark Refund Completed ("processed") when Razorpay confirms status === "processed"
        if (payoutResult.confirmedStatus === "processing") {
          effectiveStatus = "processing";
        }
      } catch (payoutErr) {
        console.error("Refund payout failed:", payoutErr.message);
        refund.status = "failed";
        refund.notes = notes ? `${notes} | ${payoutErr.message}` : payoutErr.message;
        await refund.save();
        if (order) {
          order.refundStatus = "failed";
          await order.save();
          void publishOrderUpdate(Order, order._id);
        }
        return res.status(payoutErr.statusCode || 502).json({
          success: false,
          message: payoutErr.message || "Automatic refund payout failed.",
          data: refund,
        });
      }
    }

    refund.status = effectiveStatus;
    if (typeof notes === "string") {
      refund.notes = notes;
    }

    if (["processed", "cancelled", "failed"].includes(effectiveStatus)) {
      refund.processedAt = new Date();
    }

    if (["processed", "processing", "cancelled"].includes(effectiveStatus)) {
      refund.approvedBy = req.userId;
      refund.approvedAt = refund.approvedAt || new Date();
    }

    await refund.save();

    if (order) {
      if (effectiveStatus === "requested") order.refundStatus = "requested";
      else if (effectiveStatus === "processing") {
        order.refundStatus = "processing";
        order.refundAmount = Number(refund.amount || order.orderValue || 0);
      } else if (effectiveStatus === "processed") {
        order.refundStatus = "refunded";
        order.refundAmount = Number(refund.amount || order.orderValue || 0);
        order.paymentStatus = "refunded";
      } else if (effectiveStatus === "failed") order.refundStatus = "failed";
      else if (effectiveStatus === "cancelled") order.refundStatus = "none";
      await order.save();
      void publishOrderUpdate(Order, order._id);
    }

    if (linkedReturn) {
      if (effectiveStatus === "processing") {
        linkedReturn.status = "refund_processing";
      } else if (effectiveStatus === "processed") {
        linkedReturn.status = "refunded";
      } else if (effectiveStatus === "failed") {
        if (linkedReturn.status === "refund_processing") linkedReturn.status = "received";
      } else if (effectiveStatus === "cancelled") {
        linkedReturn.status = "rejected";
      }
      linkedReturn.processedAt = new Date();
      await linkedReturn.save();
    }

    if (refund.userId) {
      void sendUserRefundNotification({
        userId: refund.userId,
        order,
        refund,
        returnDoc: linkedReturn,
        status: effectiveStatus,
        note: notes,
      });
    }

    const populatedRefund = await Refund.findById(refundId)
      .populate(
        "orderId",
        "orderId orderValue orderStatus paymentMethod paymentStatus razorpayPaymentId transactionId deliveredAt statusHistory createdAt updatedAt refundStatus"
      )
      .populate("paymentId", "amount currency status method")
      .populate("userId", "username email mobile")
      .populate("approvedBy", "username email")
      .populate("returnId", "type status productName quantity")
      .lean();

    const responseData = {
      ...populatedRefund,
      returnPolicy: populatedRefund?.orderId
        ? getReturnPolicyEligibility(populatedRefund.orderId)
        : null,
    };

    return resHandler(
      res,
      200,
      payoutResult?.message || "Refund status updated successfully!",
      responseData
    );
  } catch (error) {
    console.error(error);
    return resHandler(res, 500, "Server Error!");
  }
};

exports.syncRefundStatus = async (req, res) => {
  try {
    const { refundId } = req.params;
    const result = await syncRazorpayRefundStatus(refundId);
    const populatedRefund = await Refund.findById(refundId)
      .populate(
        "orderId",
        "orderId orderValue orderStatus paymentMethod paymentStatus razorpayPaymentId transactionId deliveredAt statusHistory createdAt updatedAt refundStatus"
      )
      .populate("paymentId", "amount currency status method")
      .populate("userId", "username email mobile")
      .populate("approvedBy", "username email")
      .populate("returnId", "type status productName quantity")
      .lean();

    const responseData = {
      ...populatedRefund,
      returnPolicy: populatedRefund?.orderId
        ? getReturnPolicyEligibility(populatedRefund.orderId)
        : null,
    };

    return resHandler(res, 200, result.message, responseData);
  } catch (error) {
    console.error("syncRefundStatus error:", error);
    return res.status(error.statusCode || 500).json({
      success: false,
      message: error.message || "Failed to check Razorpay refund status",
    });
  }
};
