const Return = require("../models/returnModel");
const { Refund } = require("../models/refundModel");
const { Payment } = require("../models/paymentModel");
const Order = require("../models/orderModel");
const { createNotification, sendUserRefundNotification } = require("../utilities/notificationService");
const { getReturnPolicyEligibility } = require("../utilities/returnPolicy");
const { publishOrderUpdate } = require("../utilities/orderLiveHub");
const { executeRefundPayout } = require("../utilities/refundPayoutService");

function resolveOrderItemUnitPrice(orderItem, order) {
  if (Number(orderItem?.price) > 0) return Number(orderItem.price);
  const rawPrice = Number(orderItem?.productId?.price || 0);
  const discount = Math.max(0, Math.min(100, Number(orderItem?.productId?.discount || 0)));
  if (rawPrice > 0) {
    return Math.round(rawPrice * (1 - discount / 100) * 100) / 100;
  }
  return Number(order?.orderValue || 0);
}

// 1. Customer: Submit Return / Refund / Replacement Request (strictly within 7-day post-delivery policy)
exports.requestReturn = async (req, res) => {
  try {
    const userId = req.userId;
    const { orderId, productId, type, reason, description, images, quantity = 1 } = req.body;

    if (!orderId || !reason?.trim()) {
      return res.status(400).json({
        success: false,
        message: "Order ID and return/refund reason are required",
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
        message: "Refund or return requests can only be submitted after the order has been delivered.",
      });
    }

    if (!policy.isWithinReturnWindow) {
      return res.status(400).json({
        success: false,
        message: `Your 7-day return & refund policy expired on ${
          policy.returnDeadline ? policy.returnDeadline.toLocaleDateString("en-IN") : "an earlier date"
        }. Refunds are no longer applicable for this order.`,
      });
    }

    // Freeze true deliveredAt before any order mutations bump updatedAt
    if (!order.deliveredAt && policy.deliveredAt) {
      order.deliveredAt = policy.deliveredAt;
    }

    const orderItem = productId
      ? order.products.find(
          (p) => (p.productId?._id || p.productId)?.toString() === productId.toString()
        )
      : order.products.find((p) => p?.productId?.returnPolicy !== "not_returnable") || order.products[0];

    if (!orderItem) {
      return res.status(400).json({ success: false, message: "Selected product is not part of this order" });
    }

    if (orderItem.productId?.returnPolicy === "not_returnable") {
      return res.status(400).json({
        success: false,
        message: "This product is marked under Not Return Policy and is not eligible for return or refund.",
      });
    }

    const resolvedProductId = orderItem.productId?._id || orderItem.productId;
    const existingActive = await Return.findOne({
      orderId: order._id,
      userId,
      productId: resolvedProductId,
      status: { $nin: ["rejected"] },
    }).lean();

    if (existingActive) {
      return res.status(409).json({
        success: false,
        message: `A ${existingActive.type} request (${existingActive.status}) already exists for this item.`,
      });
    }

    const normalizedType =
      type === "replacement" ? "replacement" : type === "refund" ? "refund" : "return";

    if (normalizedType !== "replacement") {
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
    }

    const maxQty = Math.max(1, Number(orderItem.quantity || 1));
    const requestedQty = Math.min(maxQty, Math.max(1, Number(quantity || 1)));
    const productName = orderItem.productId?.name || "Sports Product";
    const productPrice = resolveOrderItemUnitPrice(orderItem, order);
    const computedRefundAmount =
      order.products.length === 1 && requestedQty === maxQty
        ? Math.max(0, Number(order.orderValue || productPrice * requestedQty))
        : Math.min(
            Number(order.orderValue || productPrice * requestedQty),
            Math.round(productPrice * requestedQty * 100) / 100
          );

    const newReturn = await Return.create({
      orderId: order._id,
      orderNumber: order.orderId || order._id.toString().slice(-8),
      userId,
      productId: resolvedProductId,
      productName,
      productPrice,
      quantity: requestedQty,
      type: normalizedType,
      reason: String(reason).trim(),
      description: description ? String(description).trim() : "",
      images: Array.isArray(images) ? images : [],
      status: "requested",
      refundAmount: normalizedType === "replacement" ? 0 : computedRefundAmount,
    });

    let createdRefundDoc = null;
    if (normalizedType !== "replacement") {
      const paymentDoc = await Payment.findOne({ orderId: order._id }).select("_id").lean().catch(() => null);
      createdRefundDoc = await Refund.create({
        orderId: order._id,
        orderNumber: order.orderId || order._id.toString().slice(-8),
        returnId: newReturn._id,
        ...(paymentDoc?._id ? { paymentId: paymentDoc._id } : {}),
        userId,
        refundType: "return_refund",
        amount: computedRefundAmount,
        currency: "INR",
        status: "requested",
        reason: String(reason).trim(),
        notes: description
          ? String(description).trim()
          : "Awaiting return approval and product receipt",
      });
      newReturn.refundId = createdRefundDoc._id;
      await newReturn.save();

      order.refundStatus = "requested";
      order.refundAmount = computedRefundAmount;
    }

    await order.save();
    void publishOrderUpdate(Order, order._id);

    const label =
      normalizedType === "replacement"
        ? "Replacement"
        : normalizedType === "refund"
        ? "Refund"
        : "Return & Refund";

    await createNotification({
      recipientType: "admin",
      title: `🔄 New ${label} Request (#${newReturn.orderNumber})`,
      message: `${label} requested for ${productName} (within 7-day window). Reason: ${newReturn.reason}`,
      type: "alert",
      link: normalizedType === "replacement" ? "/admin/replacements" : "/admin/returns",
      data: { returnId: newReturn._id, orderId: order._id },
    }).catch(() => {});

    if (normalizedType !== "replacement") {
      void sendUserRefundNotification({
        userId,
        order,
        refund: createdRefundDoc,
        returnDoc: newReturn,
        status: "requested",
      });
    }

    return res.status(201).json({
      success: true,
      message:
        normalizedType === "replacement"
          ? `${label} request submitted! Flow: Replacement Requested → Approved → Old Product Received → New Product Shipped → Delivered.`
          : `${label} request submitted! Flow: Return Requested → Return Approved → Product Received → Refund Processing → Refund Completed (5–7 working days).`,
      data: newReturn,
    });
  } catch (error) {
    console.error("Request return error:", error);
    return res.status(500).json({ success: false, message: error.message });
  }
};

// 2. Customer: Get My Return Requests
exports.getMyReturns = async (req, res) => {
  try {
    const returns = await Return.find({ userId: req.userId })
      .populate("productId", "name productImgUrls price")
      .populate("orderId", "orderId orderValue orderStatus deliveredAt statusHistory createdAt updatedAt refundStatus")
      .populate("refundId", "gatewayRefundId status refundMethod gatewayResponse")
      .sort({ createdAt: -1 })
      .lean();

    const enriched = returns.map((item) => ({
      ...item,
      returnPolicy: item.orderId ? getReturnPolicyEligibility(item.orderId) : null,
    }));

    return res.status(200).json({
      success: true,
      data: enriched,
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

// 3. Admin: Get All Returns
exports.getAdminReturns = async (req, res) => {
  try {
    const { status, page = 1, limit = 50 } = req.query;
    const query = {};
    if (status && status !== "all") query.status = status;

    const pageNum = parseInt(page);
    const limitNum = parseInt(limit);
    const skip = (pageNum - 1) * limitNum;

    const total = await Return.countDocuments(query);
    const returns = await Return.find(query)
      .populate("userId", "username email mobile profilePic")
      .populate("productId", "name productImgUrls price")
      .populate("orderId", "orderId orderValue orderStatus paymentMethod paymentStatus deliveredAt statusHistory createdAt updatedAt refundStatus")
      .populate("refundId", "gatewayRefundId status refundMethod gatewayResponse")
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limitNum)
      .lean();

    const enriched = returns.map((item) => ({
      ...item,
      returnPolicy: item.orderId ? getReturnPolicyEligibility(item.orderId) : null,
    }));

    return res.status(200).json({
      success: true,
      data: enriched,
      pagination: {
        total,
        page: pageNum,
        pages: Math.ceil(total / limitNum),
      },
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

// 4. Admin: Update Return / Replacement Status with strict 5-step pipeline enforcement
exports.updateReturnStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { status, adminNote, refundAmount } = req.body;
    const allowedStatuses = [
      "requested",
      "approved",
      "picked_up",
      "received",
      "refund_processing",
      "refunded",
      "replacement_shipped",
      "replaced",
      "rejected",
    ];

    if (!allowedStatuses.includes(status)) {
      return res.status(400).json({ success: false, message: "Invalid return/replacement status." });
    }

    const returnDoc = await Return.findById(id).populate("userId", "username email");
    if (!returnDoc) {
      return res.status(404).json({ success: false, message: "Return request not found" });
    }

    const previousStatus = returnDoc.status;
    const isReplacement = returnDoc.type === "replacement";

    if (isReplacement && (status === "refund_processing" || status === "refunded")) {
      return res.status(400).json({
        success: false,
        message:
          "Replacements do not issue refunds. Follow: Approved → Old Product Received → New Product Shipped → Delivered.",
      });
    }
    if (!isReplacement && (status === "replacement_shipped" || status === "replaced")) {
      return res.status(400).json({
        success: false,
        message: "This is a Return (refund) request, not a Replacement.",
      });
    }

    // Strict pipeline guards for Return refund initiation
    if (!isReplacement && (status === "refund_processing" || status === "refunded")) {
      if (previousStatus !== "received" && previousStatus !== "refund_processing") {
        return res.status(400).json({
          success: false,
          message: "Please mark 'Product Received' before initiating the refund.",
        });
      }
      const approvedReplacement = await Return.findOne({
        orderId: returnDoc.orderId,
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
    }

    // Strict step guards for Replacement pipeline
    if (isReplacement && status === "replacement_shipped" && previousStatus !== "received") {
      return res.status(400).json({
        success: false,
        message: "Please mark 'Old Product Received' before shipping the new product.",
      });
    }
    if (isReplacement && status === "replaced" && previousStatus !== "replacement_shipped") {
      return res.status(400).json({
        success: false,
        message: "Please mark 'New Product Shipped' before marking Replacement Delivered.",
      });
    }

    let payoutResult = null;
    let linkedOrder = returnDoc.orderId ? await Order.findById(returnDoc.orderId) : null;
    const linkedRefund = !isReplacement
      ? (returnDoc.refundId && (await Refund.findById(returnDoc.refundId))) ||
        (await Refund.findOne({ returnId: returnDoc._id }))
      : null;

    let effectiveReturnStatus = status;
    if (!isReplacement && (status === "refund_processing" || status === "refunded")) {
      const resolvedAmount =
        refundAmount !== undefined
          ? Number(refundAmount)
          : Number(linkedRefund?.amount || returnDoc.refundAmount || linkedOrder?.orderValue || 0);
      try {
        payoutResult = await executeRefundPayout({
          order: linkedOrder,
          refund: linkedRefund,
          returnDoc,
          amount: resolvedAmount,
        });
        // Only mark Refund Completed ("refunded") when Razorpay explicitly confirms status === "processed"
        if (payoutResult.confirmedStatus === "processing") {
          effectiveReturnStatus = "refund_processing";
        } else {
          effectiveReturnStatus = "refunded";
        }
      } catch (payoutErr) {
        console.error("Return refund payout failed:", payoutErr.message);
        if (linkedRefund) {
          linkedRefund.status = "failed";
          linkedRefund.notes = adminNote ? `${adminNote} | ${payoutErr.message}` : payoutErr.message;
          await linkedRefund.save();
        }
        if (linkedOrder) {
          linkedOrder.refundStatus = "failed";
          await linkedOrder.save();
          void publishOrderUpdate(Order, linkedOrder._id);
        }
        return res.status(payoutErr.statusCode || 502).json({
          success: false,
          message: payoutErr.message || "Automatic refund payout failed.",
        });
      }
    }

    returnDoc.status = effectiveReturnStatus;
    if (adminNote !== undefined) returnDoc.adminNote = String(adminNote).trim();
    if (refundAmount !== undefined) returnDoc.refundAmount = Number(refundAmount);
    returnDoc.processedAt = new Date();

    await returnDoc.save();

    // Sync linked Refund record & Order refund status (for Return flow only)
    let syncedRefund = null;
    if (!isReplacement) {
      if (linkedRefund) {
        if (effectiveReturnStatus === "refund_processing") {
          linkedRefund.status = "processing";
          linkedRefund.approvedBy = req.userId;
          linkedRefund.approvedAt = linkedRefund.approvedAt || new Date();
          if (payoutResult) {
            linkedRefund.refundMethod = payoutResult.method;
            if (payoutResult.gatewayRefundId) linkedRefund.gatewayRefundId = payoutResult.gatewayRefundId;
            if (payoutResult.gatewayResponse) linkedRefund.gatewayResponse = payoutResult.gatewayResponse;
          }
        } else if (effectiveReturnStatus === "refunded") {
          linkedRefund.status = "processed";
          linkedRefund.processedAt = new Date();
          linkedRefund.approvedBy = req.userId;
          linkedRefund.approvedAt = linkedRefund.approvedAt || new Date();
          if (payoutResult) {
            linkedRefund.refundMethod = payoutResult.method;
            if (payoutResult.gatewayRefundId) linkedRefund.gatewayRefundId = payoutResult.gatewayRefundId;
            if (payoutResult.gatewayResponse) linkedRefund.gatewayResponse = payoutResult.gatewayResponse;
          }
        } else if (effectiveReturnStatus === "rejected") {
          linkedRefund.status = "cancelled";
          linkedRefund.processedAt = new Date();
          linkedRefund.approvedBy = req.userId;
          linkedRefund.approvedAt = linkedRefund.approvedAt || new Date();
        }
        if (adminNote !== undefined) linkedRefund.notes = String(adminNote).trim();
        if (refundAmount !== undefined) linkedRefund.amount = Number(refundAmount);
        await linkedRefund.save();
        syncedRefund = linkedRefund;
      }

      if (linkedOrder) {
        if (effectiveReturnStatus === "refund_processing") {
          linkedOrder.refundStatus = "processing";
          linkedOrder.refundAmount = Number(returnDoc.refundAmount || linkedOrder.orderValue || 0);
        } else if (effectiveReturnStatus === "refunded") {
          linkedOrder.refundStatus = "refunded";
          linkedOrder.refundAmount = Number(returnDoc.refundAmount || linkedOrder.orderValue || 0);
          linkedOrder.paymentStatus = "refunded";
        } else if (effectiveReturnStatus === "rejected") {
          linkedOrder.refundStatus = "none";
        }
        await linkedOrder.save();
        void publishOrderUpdate(Order, linkedOrder._id);
      }
    }

    // Restore inventory once product is physically received back (guarded by inventoryReleased inside releaseOrderInventory)
    if (
      (effectiveReturnStatus === "received" || effectiveReturnStatus === "refunded") &&
      previousStatus !== "received" &&
      previousStatus !== "refund_processing" &&
      previousStatus !== "refunded" &&
      !isReplacement &&
      returnDoc.type !== "exchange" &&
      returnDoc.orderId
    ) {
      try {
        const { releaseOrderInventory } = require("../utilities/inventoryService");
        if (linkedOrder) {
          await releaseOrderInventory(
            linkedOrder,
            `Return ${effectiveReturnStatus} (#${returnDoc.orderNumber || returnDoc._id})`
          );
        }
      } catch (invErr) {
        console.warn("Return inventory restore skipped:", invErr?.message);
      }
    }

    // Notify Customer accurately for every step
    if (returnDoc.userId) {
      const targetUserId = returnDoc.userId._id || returnDoc.userId;
      if (isReplacement) {
        const replacementCopy = {
          approved: {
            title: "✅ Replacement Approved",
            msg: `Your replacement request for order #${returnDoc.orderNumber} is approved. Please keep the old product ready for return.`,
          },
          received: {
            title: "📦 Old Product Received",
            msg: `We received your old product for order #${returnDoc.orderNumber}. Your new replacement will be shipped soon.`,
          },
          replacement_shipped: {
            title: "🚚 New Product Shipped",
            msg: `Your replacement product for order #${returnDoc.orderNumber} has been shipped!`,
          },
          replaced: {
            title: "🎉 Replacement Delivered",
            msg: `Your replacement product for order #${returnDoc.orderNumber} has been delivered.`,
          },
          rejected: {
            title: "❌ Replacement Request Rejected",
            msg: `Your replacement request for order #${returnDoc.orderNumber} was rejected.`,
          },
        };
        const info = replacementCopy[effectiveReturnStatus] || {
          title: `Replacement Update: ${effectiveReturnStatus.replace(/_/g, " ")}`,
          msg: `Your replacement for order #${returnDoc.orderNumber} is now: ${effectiveReturnStatus.replace(/_/g, " ")}.`,
        };

        await createNotification({
          recipientType: "user",
          userId: targetUserId,
          title: info.title,
          message: `${info.msg}${adminNote ? " Note: " + adminNote : ""}`,
          type: "order_status",
          link: `/orders/${returnDoc.orderId}`,
          data: { orderId: returnDoc.orderId, returnId: returnDoc._id, status: effectiveReturnStatus },
        }).catch(() => {});
      } else if (
        effectiveReturnStatus === "refund_processing" ||
        effectiveReturnStatus === "refunded" ||
        effectiveReturnStatus === "rejected"
      ) {
        void sendUserRefundNotification({
          userId: targetUserId,
          user: typeof returnDoc.userId === "object" ? returnDoc.userId : null,
          refund: syncedRefund,
          returnDoc,
          status: effectiveReturnStatus === "refund_processing" ? "processing" : effectiveReturnStatus,
          note: adminNote,
        });
      } else {
        const returnStepCopy = {
          approved: {
            title: "✅ Return Approved",
            msg: `Your return request for order #${returnDoc.orderNumber} is approved. Once we receive the product back, we will initiate your refund (5–7 working days).`,
          },
          picked_up: {
            title: "🚚 Return Picked Up",
            msg: `Your return parcel for order #${returnDoc.orderNumber} has been picked up.`,
          },
          received: {
            title: "📦 Product Received",
            msg: `We received your returned product for order #${returnDoc.orderNumber}. Your refund will be initiated shortly (5–7 working days).`,
          },
        };
        const info = returnStepCopy[effectiveReturnStatus] || {
          title: `Return Update: ${effectiveReturnStatus.replace(/_/g, " ")}`,
          msg: `Your return for order #${returnDoc.orderNumber} is now: ${effectiveReturnStatus.replace(/_/g, " ")}.`,
        };

        await createNotification({
          recipientType: "user",
          userId: targetUserId,
          title: info.title,
          message: `${info.msg}${adminNote ? " Note: " + adminNote : ""}`,
          type: "order_status",
          link: `/orders/${returnDoc.orderId}`,
          data: { orderId: returnDoc.orderId, returnId: returnDoc._id, status: effectiveReturnStatus },
        }).catch(() => {});
      }
    }

    return res.status(200).json({
      success: true,
      message:
        payoutResult?.message ||
        `Request updated to ${effectiveReturnStatus.replace(/_/g, " ")}`,
      data: returnDoc,
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};
