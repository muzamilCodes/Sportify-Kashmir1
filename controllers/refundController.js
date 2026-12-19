const { Refund } = require("../models/refundModel");
const { Payment } = require("../models/paymentModel");
const Return = require("../models/returnModel");
const Order = require("../models/orderModel");
const { resHandler } = require("../utilities/resHandler");
const { createNotification } = require("../utilities/notificationService");
const { getReturnPolicyEligibility } = require("../utilities/returnPolicy");
const { publishOrderUpdate } = require("../utilities/orderLiveHub");

exports.getAllRefunds = async (req, res) => {
  try {
    const refunds = await Refund.find()
      .populate(
        "orderId",
        "orderId orderValue orderStatus paymentMethod paymentStatus deliveredAt statusHistory createdAt updatedAt refundStatus"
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
      .populate("orderId", "orderId orderValue orderStatus deliveredAt statusHistory createdAt updatedAt refundStatus")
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

    return res.status(201).json({
      success: true,
      message: "Refund request submitted successfully within your 7-day return policy.",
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

    refund.status = status;
    if (typeof notes === "string") {
      refund.notes = notes;
    }

    if (["processed", "cancelled", "failed"].includes(status)) {
      refund.processedAt = new Date();
    }

    if (["processed", "cancelled"].includes(status)) {
      refund.approvedBy = req.userId;
      refund.approvedAt = new Date();
    }

    await refund.save();

    if (refund.orderId) {
      const order = await Order.findById(refund.orderId);
      if (order) {
        if (status === "requested") order.refundStatus = "requested";
        else if (status === "processing") order.refundStatus = "processing";
        else if (status === "processed") {
          order.refundStatus = "refunded";
          order.refundAmount = Number(refund.amount || order.orderValue || 0);
          order.paymentStatus = "refunded";
        } else if (status === "failed") order.refundStatus = "failed";
        else if (status === "cancelled") order.refundStatus = "none";
        await order.save();
        void publishOrderUpdate(Order, order._id);
      }
    }

    if (refund.returnId) {
      const linkedReturn = await Return.findById(refund.returnId);
      if (linkedReturn) {
        if (status === "processing") linkedReturn.status = "approved";
        else if (status === "processed") linkedReturn.status = "refunded";
        else if (status === "cancelled" || status === "failed") linkedReturn.status = "rejected";
        linkedReturn.processedAt = new Date();
        await linkedReturn.save();
      }
    }

    if (refund.userId) {
      await createNotification({
        recipientType: "user",
        userId: refund.userId,
        title:
          status === "processed"
            ? "💳 Refund Completed"
            : status === "processing"
            ? "⏳ Refund In Progress"
            : status === "cancelled"
            ? "❌ Refund Request Cancelled"
            : `Refund Status: ${status}`,
        message: `Your refund request of ₹${Number(refund.amount || 0).toLocaleString("en-IN")} for order #${
          refund.orderNumber || String(refund.orderId).slice(-8)
        } is now ${status}.`,
        type: "order_status",
        link: `/orders/${refund.orderId}`,
        data: { orderId: refund.orderId, refundId: refund._id, status },
      }).catch(() => {});
    }

    const populatedRefund = await Refund.findById(refundId)
      .populate(
        "orderId",
        "orderId orderValue orderStatus paymentMethod paymentStatus deliveredAt statusHistory createdAt updatedAt refundStatus"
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

    return resHandler(res, 200, "Refund status updated successfully!", responseData);
  } catch (error) {
    console.error(error);
    return resHandler(res, 500, "Server Error!");
  }
};
