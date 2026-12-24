const mongoose = require("mongoose");
const jwt = require("jsonwebtoken");
const Cart = require("../models/cartModel");
const Order = require("../models/orderModel");
const Coupon = require("../models/couponModel");
const { Product } = require("../models/productModel");
const { User } = require("../models/userModel");
const { Address } = require("../models/addressModel");
const Setting = require("../models/settingModel");
const { Refund } = require("../models/refundModel");
const { Payment } = require("../models/paymentModel");
const { createNotification } = require("../utilities/notificationService");
const { detectRefundSource } = require("../utilities/refundPayoutService");
const { resHandler } = require("../utilities/resHandler");
const { notifyOrderEvent, normalizeOrderStatus } = require("../utilities/orderNotificationService");
const { createOrderWithInventory, releaseOrderInventory } = require("../utilities/inventoryService");
const { getPricedCart } = require("../utilities/cartPricing");
const { calculateCouponDiscount, markCouponUsed, calculateShippingCharge } = require("../utilities/couponHelper");
const { getReturnPolicyEligibility } = require("../utilities/returnPolicy");
const {
  generateTrackingMetadata,
  getDefaultLocationForStatus,
  fetchPopulatedOrder,
  publishOrderUpdate,
  subscribeOrder,
  subscribeUserOrders,
} = require("../utilities/orderLiveHub");

function extractStreamUserId(req) {
  let token;
  const authHeader = req.headers?.authorization;
  if (authHeader && authHeader.startsWith("Bearer ")) {
    token = authHeader.split(" ")[1];
  } else if (req.query?.token) {
    token = String(req.query.token);
  }
  if (!token) return null;
  try {
    const decoded = jwt.verify(token, process.env.SECRET_KEY);
    return decoded.userId || decoded.id || null;
  } catch {
    return null;
  }
}

async function resolveOrderByIdentifier(orderIdParam) {
  if (!orderIdParam) return null;
  const query = mongoose.Types.ObjectId.isValid(orderIdParam)
    ? { _id: orderIdParam }
    : { $or: [{ trackingId: orderIdParam }, { orderId: orderIdParam }] };
  return Order.findOne(query)
    .select("-rejectionOtp")
    .populate("userId", "username email mobile isAdmin")
    .populate("shippingAddress", "firstName lastName street city state pincode email mobile")
    .populate("products.productId", "name price discount productImgUrls returnPolicy")
    .lean();
}

async function getActingUser(req) {
  if (!req.userId) return null;
  return User.findById(req.userId).select("username email mobile isAdmin");
}

function getStatusHistoryNote(status, actorRole) {
  if (status === "cancelled" && actorRole === "customer") {
    return "Order cancelled by customer";
  }
  if (status === "confirmed") return "Order confirmed by admin";
  if (status === "shipped") return "Order marked as shipped";
  if (status === "out_for_delivery") return "Order marked out for delivery";
  if (status === "delivered") return "Order marked as delivered";
  return "Order status updated";
}

async function ensureCancellationRefundRecord({ order, actingUser, reason, isPreDelivery }) {
  try {
    const isPaidPrepaid = order.paymentMethod !== "cod" && order.paymentStatus === "paid";
    const amount = Math.round(Number(order.orderValue || order.totalAmount || 0) * 100) / 100;
    if (!isPaidPrepaid || amount <= 0) return null;

    const existing = await Refund.findOne({
      orderId: order._id,
      status: { $in: ["requested", "processing", "processed"] },
    }).lean();
    if (existing) {
      order.refundStatus = existing.status === "processed" ? "refunded" : existing.status;
      order.refundAmount = existing.amount || amount;
      return existing;
    }

    const paymentDoc = await Payment.findOne({ orderId: order._id })
      .select("_id paymentGateway gatewayPaymentId method")
      .lean()
      .catch(() => null);
    const refundMethod = detectRefundSource(order, paymentDoc);
    const orderNumber = order.orderId || order._id.toString().slice(-8);
    const stageText = isPreDelivery ? "before delivery" : "after delivery";
    const actorText = actingUser?.isAdmin ? "admin" : "customer";
    const finalReason =
      reason || `Order cancelled by ${actorText} ${stageText} (Cancellation Refund)`;

    const refundDoc = await Refund.create({
      orderId: order._id,
      orderNumber,
      ...(paymentDoc?._id ? { paymentId: paymentDoc._id } : {}),
      userId: order.userId || actingUser?._id,
      refundType: "cancellation_refund",
      refundMethod,
      amount,
      currency: "INR",
      status: "requested",
      reason: finalReason,
      notes: isPreDelivery
        ? `Pre-delivery cancellation — awaiting admin approval (${refundMethod === "razorpay" ? "Razorpay Auto Refund" : refundMethod === "wallet" ? "Sportify Pay Wallet Auto Refund" : "Manual Refund"})`
        : `Post-delivery cancellation — awaiting admin approval`,
    });

    order.refundStatus = "requested";
    order.refundAmount = amount;

    await createNotification({
      recipientType: "admin",
      title: `🚫 Cancellation Refund Pending (#${orderNumber})`,
      message: `Paid order #${orderNumber} (₹${amount.toLocaleString("en-IN")}) was cancelled ${stageText} by ${actorText}. Approve refund in /admin/refunds.`,
      type: "alert",
      link: "/admin/refunds",
      data: { refundId: refundDoc._id, orderId: order._id, refundType: "cancellation_refund" },
    }).catch(() => {});

    return refundDoc;
  } catch (err) {
    console.warn("ensureCancellationRefundRecord warning:", err?.message);
    return null;
  }
}

exports.createOrder = async (req, res) => {
  // create Order for single product
  try {
    const userId = req.userId; // token // logged in user's userId
    const { productId } = req.query;
    const { addressId } = req.query;
    const { quantity } = req.body;
    let productsArr = [];
    let orderValue = 0;

    if (!quantity || !Number.isInteger(Number(quantity)) || Number(quantity) <= 0) {
      return resHandler(res, 400, "Quantity must be a positive integer");
    }

    if (!productId || !addressId || !userId) {
      return resHandler(res, 400, "Some query Params are missing!");
    }

    const [user, product, address] = await Promise.all([
      User.findById(userId),
      Product.findById(productId),
      Address.findOne({ _id: addressId, userId }),
    ]);

    if (!user) return resHandler(res, 404, "User not found");
    if (!product || product.isArchived || product.isAvailable === false) {
      return resHandler(res, 404, "Product not found or unavailable");
    }
    if (!address) {
      return resHandler(res, 403, "Selected delivery address does not belong to your account");
    }

    const qty = Number(quantity);
    const unitPrice = Math.round(
      Math.max(0, Number(product.price || 0) * (1 - Math.min(100, Math.max(0, Number(product.discount || 0))) / 100)) *
        100
    ) / 100;
    const orderProduct = { productId, quantity: qty, price: unitPrice };

    productsArr.push(orderProduct);
    orderValue = Math.round(unitPrice * qty * 100) / 100;

    const order = await createOrderWithInventory(Order, {
      userId: userId, // Already should be ObjectId from token
      shippingAddress: addressId,
      products: productsArr,
      subtotal: orderValue,
      orderValue: orderValue,
      totalAmount: orderValue,
      paymentMethod: "cod",
      paymentStatus: "pending",
      ...generateTrackingMetadata(),
      orderStatus: "pending",
      statusHistory: [
        {
          status: "pending",
          changedAt: new Date(),
          changedByRole: "system",
          note: "Order created",
        },
      ],
    });

    if (order) {
      if (Array.isArray(user.orders)) {
        user.orders.push(order._id);
        await user.save();
      }
      void publishOrderUpdate(Order, order._id);
      void notifyOrderEvent(order._id, { type: "created", status: "pending" }).catch((err) => {
        console.warn("Async order notification failed:", err?.message);
      });

      resHandler(res, 200, "Order created Succesfully!", order);
    }
  } catch (error) {
    console.error(error);
    return resHandler(res, error?.statusCode || 500, error?.statusCode ? error.message : "Server Error!");
  }
};

exports.createCartorder = async (req, res) => {
  try {
    const userId = req.userId;

    const { cartId, addressId } = req.query;


    if (!cartId || !addressId || !userId) {
      return resHandler(res, 400, "No params Found!");
    }

    const [cart, user, address] = await Promise.all([
      Cart.findById(cartId),
      User.findById(userId),
      Address.findOne({ _id: addressId, userId }),
    ]);

    if (!cart || !Array.isArray(cart.products) || cart.products.length === 0) {
      return resHandler(res, 404, "Cart Empty!");
    }

    // Check if cart belongs to user
    if (cart.userId.toString() !== userId.toString()) {
      return resHandler(res, 403, "Cart does not belong to user!");
    }

    if (!address) {
      return resHandler(res, 403, "Selected delivery address does not belong to your account!");
    }

    const { products, total: orderValue } = await getPricedCart(userId);

    const createOrder = await createOrderWithInventory(Order, {
      userId: userId, // Already ObjectId from token
      shippingAddress: addressId,
      products,
      subtotal: orderValue,
      orderValue,
      totalAmount: orderValue,
      paymentMethod: "cod",
      paymentStatus: "pending",
      ...generateTrackingMetadata(),
      orderStatus: "pending",
      statusHistory: [
        {
          status: "pending",
          changedAt: new Date(),
          changedByRole: "system",
          note: "Order created",
        },
      ],
    });

    if (createOrder) {
      if (Array.isArray(user.orders)) {
        user.orders.push(createOrder._id);
      }
      cart.cartValue = 0;
      cart.products = [];
      await Promise.all([
        Array.isArray(user.orders) ? user.save() : Promise.resolve(),
        cart.save(),
      ]);
      void publishOrderUpdate(Order, createOrder._id);
      void notifyOrderEvent(createOrder._id, { type: "created", status: "pending" }).catch((err) => {
        console.warn("Async order notification failed:", err?.message);
      });
      resHandler(res, 201, "Order Created", createOrder);
    }
  } catch (error) {
    console.error(error);
    return resHandler(res, error?.statusCode || 500, error?.statusCode ? error.message : "Server Error!");
  }
};

exports.updateOrderStatus = async (req, res, orderStatus) => {
  try {
    const { orderId } = req.params;
    const normalizedStatus = normalizeOrderStatus(orderStatus);
    const order = await Order.findById(orderId);
    if (!order) return res.status(404).json({ success: false, message: "Order not found" });

    const actingUser = await getActingUser(req);
    const currentStatus = normalizeOrderStatus(order.orderStatus);

    if (normalizedStatus !== "cancelled" && !actingUser?.isAdmin) {
      return res.status(403).json({ success: false, message: "Admin access required to update order status" });
    }

    if (normalizedStatus === "cancelled" && !actingUser) {
      return res.status(401).json({ success: false, message: "Authentication required" });
    }
    if (normalizedStatus === "cancelled" && !actingUser.isAdmin && String(order.userId) !== String(req.userId)) {
      return res.status(403).json({ success: false, message: "You can only cancel your own orders" });
    }

    if (normalizedStatus === "cancelled" && !actingUser?.isAdmin) {
      const ownerId = order.userId ? order.userId.toString() : "";
      if (!ownerId || ownerId !== req.userId.toString()) {
        return res.status(403).json({ success: false, message: "You can only cancel your own order" });
      }
    }

    if (currentStatus === normalizedStatus) {
      return res.status(200).json({
        success: true,
        message: `Order is already ${normalizedStatus.replace(/_/g, " ")}`,
        order,
      });
    }

    // Simple rule: Before delivery = Cancel (no OTP); after delivery = Return or Replacement (no customer cancel)
    if (currentStatus === "delivered" && normalizedStatus === "cancelled" && !actingUser?.isAdmin) {
      return res.status(400).json({
        success: false,
        message:
          "Delivered orders cannot be cancelled. Please request a Return (for refund) or Replacement (for a new product) within 7 days of delivery.",
      });
    }
    if (currentStatus === "delivered" && normalizedStatus !== "cancelled") {
      return res.status(400).json({
        success: false,
        message: "This order is already delivered. Its status cannot be changed.",
      });
    }

    if (currentStatus === "cancelled") {
      return res.status(400).json({
        success: false,
        message: "This order is already cancelled. Its status cannot be changed.",
      });
    }

    if (normalizedStatus === "cancelled") {
      await releaseOrderInventory(order);
    }

    const customLocation =
      typeof req.body?.trackingLocation === "string" && req.body.trackingLocation.trim()
        ? req.body.trackingLocation.trim()
        : null;
    const customCourier =
      typeof req.body?.courierPartner === "string" && req.body.courierPartner.trim()
        ? req.body.courierPartner.trim()
        : null;
    const customNote =
      typeof req.body?.note === "string" && req.body.note.trim() ? req.body.note.trim() : null;

    let cancellationRefund = null;
    if (normalizedStatus === "cancelled") {
      if (typeof order.set === "function") {
        order.set("rejectionOtp", undefined);
      } else {
        delete order.rejectionOtp;
      }
      order.rejectionDetails = {
        isRejected: true,
        rejectedAt: new Date(),
        reason: customNote || (actingUser?.isAdmin ? "Cancelled by admin" : "Cancelled by customer"),
        rejectedWithOtp: false,
        rejectedByRole: actingUser?.isAdmin ? "admin" : "customer",
      };
      if (order.paymentMethod !== "cod" && order.paymentStatus === "paid") {
        cancellationRefund = await ensureCancellationRefundRecord({
          order,
          actingUser,
          reason: customNote,
          isPreDelivery: currentStatus !== "delivered",
        });
      } else if (!actingUser?.isAdmin) {
        const orderNumber = order.orderId || order._id.toString().slice(-8);
        const actorName = actingUser?.username || actingUser?.email || "Customer";
        await createNotification({
          recipientType: "admin",
          title: `🚫 Order Cancelled by Customer (#${orderNumber})`,
          message: `${actorName} cancelled COD order #${orderNumber}. Reason: ${customNote || "Cancelled by customer"}`,
          type: "alert",
          link: "/admin/cancellations",
          data: { orderId: order._id, cancelledBy: "customer" },
        }).catch(() => {});
      }
    }

    order.orderStatus = normalizedStatus;
    if (normalizedStatus === "delivered" && !order.deliveredAt) {
      order.deliveredAt = new Date();
    }
    if (!order.trackingId) {
      const generated = generateTrackingMetadata(order.createdAt || new Date());
      order.trackingId = generated.trackingId;
      if (!order.estimatedDeliveryAt) order.estimatedDeliveryAt = generated.estimatedDeliveryAt;
    }
    order.trackingLocation = customLocation || getDefaultLocationForStatus(normalizedStatus);
    if (customCourier) order.courierPartner = customCourier;

    order.statusHistory = Array.isArray(order.statusHistory) ? order.statusHistory : [];
    order.statusHistory.push({
      status: normalizedStatus,
      changedAt: new Date(),
      changedByRole: actingUser?.isAdmin ? "admin" : "customer",
      changedByUser: req.userId,
      note: customNote || getStatusHistoryNote(normalizedStatus, actingUser?.isAdmin ? "admin" : "customer"),
    });

    await order.save();

    void publishOrderUpdate(Order, order._id);
    void notifyOrderEvent(order._id, {
      type: "status",
      status: normalizedStatus,
    }).catch((err) => {
      console.warn("Async status notification failed:", err?.message);
    });

    const sanitizedOrder =
      typeof order.toObject === "function" ? order.toObject() : { ...order };
    delete sanitizedOrder.rejectionOtp;

    const responseMsg =
      normalizedStatus === "cancelled" && cancellationRefund
        ? `Order cancelled! Cancellation refund of ₹${Number(cancellationRefund.amount || order.orderValue || 0).toLocaleString("en-IN")} is pending admin approval (5–7 working days via original payment method).`
        : `Order ${normalizedStatus}!`;

    return res.status(200).json({
      success: true,
      message: responseMsg,
      order: sanitizedOrder,
      ...(cancellationRefund ? { cancellationRefundId: cancellationRefund._id } : {}),
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};
// exports.updateOrderStatus = async (req, res, orderStatus) => {
//   try {
//     const { orderId } = req.params;

//     let order = await Order.findById(orderId);

//     if (!order) {
//       return resHandler(res, 404, "Order not Found!");
//     }

//     const oldStatus = order.orderStatus;
//     order.orderStatus = orderStatus;
//     await order.save();

//     // ✅ Send email notification to user
//     const userDetails = await getUserDetails(order);
//     if (userDetails.email) {
//       await sendOrderEmail(order, userDetails.email, userDetails.name, orderStatus);
//     }

//     return resHandler(res, 200, `Order ${orderStatus}!`, order);
//   } catch (error) {
//     console.error(error);
//     return resHandler(res, 500, "Server Error!");
//   }
// };
exports.fetchAllOrders = async (req, res) => {
  try {
    const orders = await Order.find()
      .select("-rejectionOtp")
      .populate('userId', 'username email mobile')
      .populate('shippingAddress', 'firstName lastName street city state pincode email mobile')
      .populate('products.productId', 'name price discount productImgUrls sku returnPolicy')
      .sort({ createdAt: -1 });

    if (orders.length > 0) {
      return resHandler(res, 200, `${orders.length} orders  Found!`, orders);
    } else {
      return resHandler(res, 200, "No orders found!", []);
    }
  } catch (error) {
    console.error(error);
    return resHandler(res, 500, "Server Error!");
  }
};

exports.fetchOrderById = async (req, res) => {
  try {
    const { orderId } = req.params;
    const order = await resolveOrderByIdentifier(orderId);
    if (!order) {
      return res.status(404).json({ success: false, message: "Order not found" });
    }
    const actingUser = await getActingUser(req);
    if (!actingUser?.isAdmin && String(order.userId?._id || order.userId) !== String(req.userId)) {
      return res.status(403).json({ success: false, message: "You can only view your own orders" });
    }
    return res.status(200).json({ success: true, data: order });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ success: false, message: "Server Error!" });
  }
};
exports.createOrderFromCheckout = async (req, res) => {
  try {
    const { paymentMethod, shippingAddress, cartId, guestAddress, customerDetails } = req.body;
    const userId = req.userId;

    let cart;
    let orderData = {
      paymentMethod,
      orderStatus: 'pending'
    };

    if (userId) {
      if (!shippingAddress) {
        return res.status(400).json({ success: false, message: "Shipping address is required" });
      }
      const ownedAddress = await Address.findOne({ _id: shippingAddress, userId }).lean();
      if (!ownedAddress) {
        return res.status(403).json({ success: false, message: "Selected shipping address does not belong to your account" });
      }
      orderData.userId = userId;
      orderData.shippingAddress = shippingAddress;

      cart = await Cart.findOne({ userId });
    } else {
      orderData.guestAddress = {
        fullName: guestAddress?.fullName || customerDetails?.name || "Guest User",
        mobileNumber: guestAddress?.mobileNumber || customerDetails?.phone || "",
        email: guestAddress?.email || customerDetails?.email || "",
        street: guestAddress?.street || "",
        city: guestAddress?.city || "",
        state: guestAddress?.state || "",
        postalCode: guestAddress?.postalCode || guestAddress?.pincode || "",
      };

      cart = cartId ? await Cart.findById(cartId) : null;
    }

    if (!cart || cart.products.length === 0) {
      return res.status(400).json({
        success: false,
        message: "Cart is empty"
      });
    }

    // Recompute line-item prices & total from DB Product instead of trusting cart.cartValue
    const populatedProducts = [];
    let recomputedTotal = 0;
    for (const item of cart.products) {
      const prod = await Product.findById(item.productId).select("price discount isArchived isAvailable stock name").lean();
      if (!prod || prod.isArchived || prod.isAvailable === false) {
        return res.status(400).json({ success: false, message: `"${prod?.name || "Product"}" is unavailable` });
      }
      const qty = Number(item.quantity || 0);
      if (!Number.isInteger(qty) || qty <= 0) {
        return res.status(400).json({ success: false, message: "Invalid cart quantity" });
      }
      const unitPrice = Math.round(Number(prod.price || 0) * (1 - Math.min(100, Math.max(0, Number(prod.discount || 0))) / 100) * 100) / 100;
      const customFee = item.customName ? 199 : 0;
      recomputedTotal += (unitPrice + customFee) * qty;
      populatedProducts.push({
        productId: item.productId,
        quantity: qty,
        size: item.size || "",
        color: item.color || "",
        customName: item.customName || "",
        customizationFee: customFee,
        priceAtPurchase: unitPrice,
      });
    }
    recomputedTotal = Math.round(recomputedTotal * 100) / 100;

    orderData.products = populatedProducts;
    orderData.orderValue = recomputedTotal;
    orderData.subtotal = recomputedTotal;
    orderData.totalAmount = recomputedTotal;
    Object.assign(orderData, generateTrackingMetadata());
    orderData.statusHistory = [
      {
        status: "pending",
        changedAt: new Date(),
        changedByRole: "system",
        note: "Order created",
      },
    ];

    if (paymentMethod === 'razorpay') {
      const Razorpay = require('razorpay');
      const razorpay = new Razorpay({
        key_id: process.env.RAZORPAY_KEY_ID,
        key_secret: process.env.RAZORPAY_KEY_SECRET,
      });

      const options = {
        amount: Math.round(recomputedTotal * 100),
        currency: 'INR',
        receipt: `order_${Date.now()}`,
      };

      const razorpayOrder = await razorpay.orders.create(options);
      // Do NOT decrement inventory or persist unpaid Order prematurely; return paymentOrder for /orders/verify
      return res.status(200).json({
        success: true,
        message: "Payment order initiated",
        data: {
          paymentOrder: razorpayOrder
        }
      });
    } else {
      const order = await createOrderWithInventory(Order, orderData);

      if (userId) {
        cart.products = [];
        cart.cartValue = 0;
        await Promise.all([
          cart.save(),
          User.findByIdAndUpdate(userId, { $push: { orders: order._id } }),
        ]);
      } else {
        await Cart.findByIdAndDelete(cartId);
      }

      const responseOrder = (await fetchPopulatedOrder(Order, order._id).catch(() => null)) || order;
      void publishOrderUpdate(Order, responseOrder);
      void notifyOrderEvent(order._id, { type: "created", status: "pending" }).catch((err) => {
        console.warn("Async order notification failed:", err?.message);
      });

      return res.status(200).json({
        success: true,
        message: "Order placed successfully",
        data: { order: responseOrder }
      });
    }
  } catch (error) {
    console.error('Order creation error:', error);
    return res.status(500).json({
      success: false,
      message: "Failed to create order"
    });
  }
};


//     const { paymentMethod, shippingAddress, cartId, guestAddress } = req.body;
//     const userId = req.userId; // from optionalAuthorize middleware

//     let cart;
//     let orderData = {
//       paymentMethod,
//       orderStatus: 'pending'
//     };

//     // Handle logged in user vs guest
//     if (userId) {
//       // Logged in user
//       orderData.userId = userId;
//       orderData.shippingAddress = shippingAddress;

//       // Get user's cart
//       cart = await Cart.findOne({ userId });
//     } else {
//       // Guest user
//       orderData.guestAddress = guestAddress;

//       // Get guest cart by cartId
//       cart = await Cart.findById(cartId);
//     }

//     if (!cart || cart.products.length === 0) {
//       return res.status(400).json({
//         success: false,
//         message: "Cart is empty"
//       });
//     }

//     orderData.products = cart.products;
//     orderData.orderValue = cart.cartValue;

//     // Handle payment
//     if (paymentMethod === 'razorpay') {
//       // For Razorpay, we'll create order but payment will be handled on frontend
//       const Razorpay = require('razorpay');
//       const razorpay = new Razorpay({
//         key_id: process.env.RAZORPAY_KEY_ID,
//         key_secret: process.env.RAZORPAY_KEY_SECRET,
//       });

//       const options = {
//         amount: Math.round(cart.cartValue * 100), // amount in paisa
//         currency: 'INR',
//         receipt: `order_${Date.now()}`,
//       };

//       const razorpayOrder = await razorpay.orders.create(options);

//       orderData.razorpayOrderId = razorpayOrder.id;

//       const order = await Order.create(orderData);

//       return res.status(200).json({
//         success: true,
//         message: "Order created successfully",
//         data: {
//           order: order,
//           paymentOrder: razorpayOrder
//         }
//       });
//     } else {
//       // Cash on Delivery
//       const order = await Order.create(orderData);

//       // Clear cart after successful order
//       if (userId) {
//         cart.products = [];
//         cart.cartValue = 0;
//         await cart.save();
//       } else {
//         // For guest, we might want to keep cart or clear it
//         await Cart.findByIdAndDelete(cartId);
//       }

//       return res.status(200).json({
//         success: true,
//         message: "Order placed successfully",
//         data: {
//           order: order
//         }
//       });
//     }

//   } catch (error) {
//     console.error('Order creation error:', error);
//     return res.status(500).json({
//       success: false,
//       message: "Failed to create order"
//     });
//   }
// };


// Add this function at the end of your orderController.js
exports.verifyAndCreateOrder = async (req, res) => {
  try {
    const {
      razorpay_order_id,
      razorpay_payment_id,
      razorpay_signature,
      shippingAddressId,
      guestAddress,
    } = req.body;

    const userId = req.userId;
    const crypto = require("crypto");

    if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
      return res.status(400).json({ success: false, message: "Missing Razorpay verification details" });
    }

    // Verify Razorpay signature with constant-time comparison
    const hmac = crypto.createHmac("sha256", String(process.env.RAZORPAY_KEY_SECRET || "").trim());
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

    // Idempotency guard: prevent duplicate orders on retries or replayed payment IDs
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

    const [{ products, total }, setting, addressDoc] = await Promise.all([
      getPricedCart(userId),
      Setting.findOne().select("freeShippingThreshold").lean(),
      shippingAddressId
        ? Address.findOne({ _id: shippingAddressId, userId }).select("pincode").lean()
        : Promise.resolve(null),
    ]);
    if (shippingAddressId && !addressDoc) {
      return res.status(403).json({ success: false, message: "Selected address does not belong to your account" });
    }
    const { code: appliedCode, discountAmount: serverDiscount, freeShipping } = await calculateCouponDiscount(
      req.body.couponCode,
      total,
      userId
    );
    const shippingCharge = calculateShippingCharge(
      total,
      addressDoc?.pincode || guestAddress?.postalCode,
      setting?.freeShippingThreshold || 999,
      freeShipping
    );
    const finalTotal = Math.max(0, Math.round((total - serverDiscount + shippingCharge) * 100) / 100);
    const Razorpay = require("razorpay");
    const razorpay = new Razorpay({ key_id: process.env.RAZORPAY_KEY_ID, key_secret: process.env.RAZORPAY_KEY_SECRET });
    const [paymentOrder, paymentDetails] = await Promise.all([
      razorpay.orders.fetch(razorpay_order_id),
      razorpay.payments.fetch(razorpay_payment_id).catch(() => null),
    ]);
    if (paymentOrder.amount !== Math.round(finalTotal * 100) || paymentOrder.currency !== "INR") {
      return res.status(400).json({ success: false, message: "Payment amount does not match the current cart" });
    }
    if (paymentDetails && (paymentDetails.status === "failed" || (paymentDetails.order_id && paymentDetails.order_id !== razorpay_order_id))) {
      return res.status(400).json({ success: false, message: "Payment verification failed at gateway" });
    }

    // Only server-derived cart data is persisted; the browser never controls prices or line items.
    let orderData = {
      products,
      subtotal: total,
      discount: serverDiscount,
      shippingCharge,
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
          note: "Order created",
        },
      ],
    };

    if (userId) {
      orderData.userId = userId;
      orderData.shippingAddress = shippingAddressId;
    } else if (guestAddress) {
      orderData.guestAddress = guestAddress;
    }

    if (appliedCode) {
      orderData.couponCode = appliedCode;
    }

    const order = await createOrderWithInventory(Order, orderData);

    await Promise.all([
      appliedCode ? markCouponUsed(appliedCode, userId) : Promise.resolve(),
      userId
        ? Cart.findOneAndUpdate({ userId: userId }, { $set: { products: [], cartValue: 0 } })
        : Promise.resolve(),
      userId
        ? User.findByIdAndUpdate(userId, { $push: { orders: order._id } })
        : Promise.resolve(),
    ]);

    const responseOrder = (await fetchPopulatedOrder(Order, order._id).catch(() => null)) || order;
    void publishOrderUpdate(Order, responseOrder);
    void notifyOrderEvent(order._id, { type: "created", status: "pending" }).catch((err) => {
      console.warn("Async order notification failed:", err?.message);
    });

    return res.status(200).json({
      success: true,
      message: "Order created successfully",
      data: responseOrder,
    });
  } catch (error) {
    console.error("Verify and create order error:", error);
    const status = error.statusCode || (error.name === "ValidationError" || error.name === "CastError" ? 400 : 500);
    return res.status(status).json({
      success: false,
      message: error.message,
      ...(error.unavailableItems ? { unavailableItems: error.unavailableItems } : {}),
    });
  }
};

// Get orders for logged in user only
exports.getUserOrders = async (req, res) => {
  try {
    const userId = req.userId;

    const orders = await Order.find({ userId })
      .select("-rejectionOtp")
      .populate('userId', 'username email mobile isAdmin')
      .populate('shippingAddress', 'firstName lastName street city state pincode email mobile')
      .populate('products.productId', 'name price discount productImgUrls returnPolicy')
      .sort({ createdAt: -1 })
      .lean();

    return res.status(200).json({
      success: true,
      message: "User orders fetched",
      data: orders
    });
  } catch (error) {
    console.error("Get user orders error:", error);
    return res.status(500).json({
      success: false,
      message: "Server error"
    });
  }
};


exports.createCODOrder = async (req, res) => {
  try {
    const userId = req.userId;
    const { shippingAddress, couponCode, discountAmount } = req.body;

    if (!shippingAddress || !mongoose.Types.ObjectId.isValid(shippingAddress)) {
      return res.status(400).json({
        success: false,
        message: "Please select a valid delivery address",
      });
    }

    const addressDoc = await Address.findOne({ _id: shippingAddress, userId }).lean();
    if (!addressDoc) {
      return res.status(400).json({
        success: false,
        message: "Selected delivery address was not found for your account",
      });
    }

    const [{ products, total }, setting] = await Promise.all([
      getPricedCart(userId),
      Setting.findOne().select("codFee freeShippingThreshold").lean(),
    ]);
    const { code: appliedCode, discountAmount: serverDiscount, freeShipping } = await calculateCouponDiscount(
      couponCode,
      total,
      userId
    );
    const shippingCharge = calculateShippingCharge(
      total,
      addressDoc?.pincode,
      setting?.freeShippingThreshold || 999,
      freeShipping
    );
    const codFee = Math.max(0, Math.round(Number(setting?.codFee || 0)));
    const orderFinalValue = Math.max(0, Math.round((total - serverDiscount + shippingCharge + codFee) * 100) / 100);

    const orderData = {
      userId: userId,
      shippingAddress: shippingAddress,
      products: products,
      subtotal: total,
      shippingCharge,
      codFee,
      orderValue: orderFinalValue,
      totalAmount: orderFinalValue,
      paymentMethod: "cod",
      paymentStatus: "pending",
      ...generateTrackingMetadata(),
      orderStatus: "pending",
      statusHistory: [
        {
          status: "pending",
          changedAt: new Date(),
          changedByRole: "system",
          note: "Order created",
        },
      ],
    };

    if (appliedCode) {
      orderData.couponCode = appliedCode;
      orderData.discount = serverDiscount;
    }

    const order = await createOrderWithInventory(Order, orderData);

    await Promise.all([
      User.findByIdAndUpdate(userId, { $push: { orders: order._id } }),
      appliedCode ? markCouponUsed(appliedCode, userId) : Promise.resolve(),
      Cart.findOneAndUpdate({ userId: userId }, { $set: { products: [], cartValue: 0 } }),
    ]);

    const responseOrder = (await fetchPopulatedOrder(Order, order._id).catch(() => null)) || order;
    void publishOrderUpdate(Order, responseOrder);
    void notifyOrderEvent(order._id, { type: "created", status: "pending" }).catch((err) => {
      console.warn("Async order notification failed:", err?.message);
    });

    return res.status(200).json({
      success: true,
      message: "COD Order placed successfully",
      data: responseOrder,
    });
  } catch (error) {
    console.error("COD Order error:", error);
    const status = error.statusCode || (error.name === "ValidationError" || error.name === "CastError" ? 400 : 500);
    return res.status(status).json({
      success: false,
      message: error.message || "Failed to place COD order",
      ...(error.unavailableItems ? { unavailableItems: error.unavailableItems } : {}),
    });
  }
};

// Send email notification helper
async function sendOrderEmail(order, userEmail, userName, status) {
  try {
    const sendEmail = require("../utilities/emailService");

    const statusMessages = {
      processing: {
        subject: "🔄 Order Being Processed - Sportify Kashmir",
        title: "Your Order is Being Processed!",
        message: `Your order #${order._id.toString().slice(-8)} has been received and is now being processed. We'll notify you once it's shipped.`,
      },
      shipped: {
        subject: "🚚 Order Shipped - Sportify Kashmir",
        title: "Your Order Has Been Shipped!",
        message: `Great news! Your order #${order._id.toString().slice(-8)} has been shipped and is on its way to you.`,
      },
      delivered: {
        subject: "✅ Order Delivered - Sportify Kashmir",
        title: "Order Delivered Successfully!",
        message: `Your order #${order._id.toString().slice(-8)} has been delivered. We hope you enjoy your purchase!`,
      },
      cancelled: {
        subject: "❌ Order Cancelled - Sportify Kashmir",
        title: "Order Cancelled",
        message: `Your order #${order._id.toString().slice(-8)} has been cancelled. If this was a mistake, please contact support.`,
      },
    };

    const msg = statusMessages[status];
    if (!msg) return;

    const html = sendEmail.getOrderStatusTemplate(
      order,
      msg.title,
      msg.message,
      `${process.env.FRONTEND_URL || "http://localhost:3000"}/orders/${order._id}`
    );

    await sendEmail(userEmail, msg.subject, html);
    console.log(`✅ Email sent to ${userEmail} for status: ${status}`);
  } catch (error) {
    console.error("sendOrderEmail error:", error.message);
  }
}

// Get user email and name
async function getUserDetails(order) {
  if (order.userId) {
    const user = await User.findById(order.userId);
    return { email: user?.email, name: user?.username, mobile: user?.mobile };
  } else if (order.guestAddress) {
    return {
      email: order.guestAddress.email,
      name: order.guestAddress.fullName,
      mobile: order.guestAddress.mobileNumber,
    };
  }
  return { email: null, name: null, mobile: null };
}

// Update order value (Admin only)
exports.updateOrderValue = async (req, res) => {
  try {
    const { orderId } = req.params;
    const { newOrderValue } = req.body;

    if (!newOrderValue || newOrderValue <= 0) {
      return res.status(400).json({
        success: false,
        message: "Invalid order value",
      });
    }

    const order = await Order.findById(orderId);
    if (!order) {
      return res.status(404).json({
        success: false,
        message: "Order not found",
      });
    }

    const oldValue = order.orderValue;
    order.orderValue = newOrderValue;
    await order.save();

    // Send email to user about price change
    const userDetails = await getUserDetails(order);
    if (userDetails.email) {
      await sendOrderPriceUpdateEmail(order, userDetails.email, userDetails.name, oldValue, newOrderValue);
    }

    return res.status(200).json({
      success: true,
      message: "Order value updated successfully",
      data: order,
    });
  } catch (error) {
    console.error("Update order value error:", error);
    return res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// Helper function for price update email
async function sendOrderPriceUpdateEmail(order, userEmail, userName, oldValue, newValue) {
  try {
    const sendEmail = require("../utilities/emailService");

    const html = `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #e0e0e0; border-radius: 10px;">
        <h2 style="color: #ea580c;">Order Price Updated</h2>
        <p>Dear ${userName || "Customer"},</p>
        <p>The total amount for your order #${order._id.toString().slice(-8)} has been updated.</p>
        <p><strong>Old Amount:</strong> ₹${oldValue}</p>
        <p><strong>New Amount:</strong> ₹${newValue}</p>
        <p>Please check your order details for more information.</p>
        <a href="${process.env.FRONTEND_URL || "http://localhost:3000"}/orders/${order._id}" style="display: inline-block; background: linear-gradient(135deg, #ea580c, #dc2626); color: white; padding: 10px 20px; text-decoration: none; border-radius: 5px;">View Order</a>
      </div>
    `;

    await sendEmail(userEmail, `Order Price Updated - #${order._id.toString().slice(-8)}`, html);
  } catch (error) {
    console.error("Price update email error:", error);
  }
}

function maskEmail(email) {
  if (!email || !email.includes("@")) return email || "";
  const [local, domain] = email.split("@");
  if (local.length <= 2) return `${local[0]}*@${domain}`;
  return `${local.slice(0, 2)}***${local.slice(-1)}@${domain}`;
}

function validatePostDeliveryOtpCancellation(order, actingUser) {
  if (actingUser?.isAdmin) return null;
  const policy = getReturnPolicyEligibility(order);
  if (!policy.isWithinReturnWindow) {
    return `Your 7-day cancellation & return window expired on ${
      policy.returnDeadline ? policy.returnDeadline.toLocaleDateString("en-IN") : "an earlier date"
    }. This order can no longer be cancelled.`;
  }
  const hasReturnableItem =
    !Array.isArray(order.products) ||
    order.products.length === 0 ||
    order.products.some((item) => item?.productId?.returnPolicy !== "not_returnable");
  if (!hasReturnableItem) {
    return "Items in this order are marked under Not Return Policy and cannot be cancelled after delivery.";
  }
  return null;
}

/**
 * 4-Digit Delivery Rejection / Post-Delivery Cancellation OTP System (Flipkart Style)
 * 1. Generate & send 4-digit OTP to customer's registered email
 */
exports.sendDeliveryRejectionOtp = async (req, res) => {
  try {
    const sendEmail = require("../utilities/emailService");
    const crypto = require("crypto");
    const { orderId } = req.params;
    const { reason } = req.body || {};

    const order = await Order.findById(orderId)
      .populate("userId", "username email mobile")
      .populate("shippingAddress", "firstName lastName email mobile")
      .populate("products.productId", "name returnPolicy");

    if (!order) {
      return res.status(404).json({ success: false, message: "Order not found" });
    }

    const actingUser = await getActingUser(req);
    const isOwner = order.userId && String(order.userId._id || order.userId) === String(req.userId);
    if (!isOwner && !actingUser?.isAdmin) {
      return res.status(403).json({ success: false, message: "Access denied for this order" });
    }

    const currentStatus = normalizeOrderStatus(order.orderStatus);
    const isPostDelivery = currentStatus === "delivered";
    if (currentStatus === "cancelled") {
      return res.status(400).json({ success: false, message: "Order is already cancelled" });
    }
    if (isPostDelivery) {
      const restrictionMsg = validatePostDeliveryOtpCancellation(order, actingUser);
      if (restrictionMsg) {
        return res.status(400).json({ success: false, message: restrictionMsg });
      }
    }

    // Generate cryptographically secure 4-digit numeric OTP (1000 - 9999)
    const rejectionCode = crypto.randomInt(1000, 10000).toString();
    const expiresAt = new Date(Date.now() + 5 * 60 * 1000); // 5 minutes validity

    order.rejectionOtp = {
      code: rejectionCode,
      expiresAt: expiresAt,
      attempts: 0,
      isUsed: false,
      requestedAt: new Date(),
      reason:
        reason ||
        (isPostDelivery
          ? "Customer requested cancellation after delivery"
          : "Customer declined delivery at doorstep"),
    };

    await order.save();

    // Determine recipient details
    const customerEmail =
      order.shippingAddress?.email ||
      order.guestAddress?.email ||
      order.userId?.email;

    const customerName =
      order.shippingAddress?.firstName ||
      order.guestAddress?.fullName ||
      order.userId?.username ||
      "Customer";

    if (!customerEmail) {
      return res.status(400).json({
        success: false,
        message: "No customer email found for this order to send the cancellation OTP",
      });
    }

    const emailHtml = sendEmail.getDeliveryRejectionOtpTemplate(
      rejectionCode,
      order,
      customerName,
      order.rejectionOtp.reason
    );

    const subjectLabel = isPostDelivery ? "Order Cancellation OTP" : "Delivery Rejection OTP";
    const emailSent = await sendEmail(
      customerEmail,
      `🔐 ${subjectLabel} (${rejectionCode}) for Order #${order._id.toString().slice(-8)}`,
      emailHtml,
      { priority: "high" }
    );

    return res.status(200).json({
      success: true,
      message: isPostDelivery
        ? "4-digit cancellation OTP sent successfully to customer's email"
        : "4-digit rejection OTP sent successfully to customer's email",
      expiresAt: expiresAt,
      maskedEmail: maskEmail(customerEmail),
      emailDelivered: Boolean(emailSent),
    });
  } catch (error) {
    console.error("sendDeliveryRejectionOtp error:", error);
    return res.status(500).json({ success: false, message: error.message || "Failed to send rejection OTP" });
  }
};

/**
 * 4-Digit Delivery Rejection / Post-Delivery Cancellation OTP System (Flipkart Style)
 * 2. Verify 4-digit OTP to confirm cancellation or doorstep rejection
 */
exports.verifyDeliveryRejectionOtp = async (req, res) => {
  try {
    const sendEmail = require("../utilities/emailService");
    const { orderId } = req.params;
    const { otp, rejectionReason } = req.body || {};

    if (!otp || String(otp).trim().length !== 4) {
      return res.status(400).json({ success: false, message: "Please provide a valid 4-digit OTP" });
    }

    const order = await Order.findById(orderId)
      .populate("userId", "username email mobile")
      .populate("shippingAddress", "firstName lastName email mobile")
      .populate("products.productId", "name returnPolicy");

    if (!order) {
      return res.status(404).json({ success: false, message: "Order not found" });
    }

    const actingUser = await getActingUser(req);
    const isOwner = order.userId && String(order.userId._id || order.userId) === String(req.userId);
    if (!isOwner && !actingUser?.isAdmin) {
      return res.status(403).json({ success: false, message: "Access denied for this order" });
    }

    const currentStatus = normalizeOrderStatus(order.orderStatus);
    const isPostDelivery = currentStatus === "delivered";
    if (currentStatus === "cancelled") {
      return res.status(400).json({ success: false, message: "Order is already cancelled" });
    }
    if (isPostDelivery) {
      const restrictionMsg = validatePostDeliveryOtpCancellation(order, actingUser);
      if (restrictionMsg) {
        return res.status(400).json({ success: false, message: restrictionMsg });
      }
    }

    if (!order.rejectionOtp || !order.rejectionOtp.code) {
      return res.status(400).json({
        success: false,
        message: "No cancellation OTP has been requested for this order. Please request an OTP first.",
      });
    }

    if (order.rejectionOtp.isUsed) {
      return res.status(400).json({
        success: false,
        message: "This OTP has already been used. Please request a new OTP if needed.",
      });
    }

    // Check expiration (5 min)
    if (new Date() > new Date(order.rejectionOtp.expiresAt)) {
      return res.status(400).json({
        success: false,
        message: "OTP has expired (5-minute limit). Please generate a new OTP.",
        expired: true,
      });
    }

    // Check attempt limit (max 3)
    if (order.rejectionOtp.attempts >= 3) {
      return res.status(400).json({
        success: false,
        message: "Maximum OTP attempts exceeded (3 attempts). Please generate a new OTP.",
        attemptsExceeded: true,
      });
    }

    // Compare OTP
    const cleanInputOtp = String(otp).trim();
    const cleanStoredOtp = String(order.rejectionOtp.code).trim();

    if (cleanInputOtp !== cleanStoredOtp) {
      order.rejectionOtp.attempts = (order.rejectionOtp.attempts || 0) + 1;
      await order.save();

      const remaining = Math.max(0, 3 - order.rejectionOtp.attempts);
      return res.status(400).json({
        success: false,
        message:
          remaining > 0
            ? `Invalid 4-digit OTP. ${remaining} attempt(s) remaining.`
            : "Invalid OTP. Maximum attempts exceeded. Please generate a new OTP.",
        remainingAttempts: remaining,
        attemptsExceeded: remaining === 0,
      });
    }

    // OTP is valid! Delete the stored OTP immediately and cancel the order
    if (typeof order.set === "function") {
      order.set("rejectionOtp", undefined);
    } else {
      delete order.rejectionOtp;
    }
    order.orderStatus = "cancelled";

    const cancelledByRole = actingUser?.isAdmin ? "admin" : "customer";
    const finalReason =
      rejectionReason ||
      (isPostDelivery
        ? cancelledByRole === "customer"
          ? "Customer cancelled order after delivery"
          : "Admin cancelled order after delivery"
        : cancelledByRole === "customer"
        ? "Customer cancelled order"
        : "Admin cancelled order");

    order.rejectionDetails = {
      isRejected: true,
      rejectedAt: new Date(),
      reason: finalReason,
      rejectedWithOtp: true,
      rejectedByRole: cancelledByRole,
    };

    order.statusHistory = Array.isArray(order.statusHistory) ? order.statusHistory : [];
    order.statusHistory.push({
      status: "cancelled",
      changedAt: new Date(),
      changedByRole: cancelledByRole,
      changedByUser: req.userId,
      note:
        cancelledByRole === "customer"
          ? isPostDelivery
            ? `Cancelled by customer after delivery: ${finalReason}`
            : `Cancelled by customer: ${finalReason}`
          : isPostDelivery
          ? `Cancelled by admin after delivery: ${finalReason}`
          : `Cancelled by admin: ${finalReason}`,
    });

    // Release reserved inventory
    order.trackingLocation = getDefaultLocationForStatus("rejected");
    await releaseOrderInventory(order);
    await order.save();
    void publishOrderUpdate(Order, order._id);

    // Send Cancellation Confirmation Email to customer (non-blocking)
    const customerEmail =
      order.shippingAddress?.email ||
      order.guestAddress?.email ||
      order.userId?.email;

    const customerName =
      order.shippingAddress?.firstName ||
      order.guestAddress?.fullName ||
      order.userId?.username ||
      "Customer";

    if (customerEmail) {
      void Promise.resolve().then(async () => {
        try {
          const confirmHtml = sendEmail.getDeliveryRejectionConfirmedTemplate(
            order,
            customerName,
            finalReason,
            cancelledByRole
          );
          const confirmSubject =
            cancelledByRole === "customer"
              ? `❌ Order #${order._id.toString().slice(-8)} Cancelled by Customer`
              : `❌ Order #${order._id.toString().slice(-8)} Cancelled by Admin`;
          await sendEmail(customerEmail, confirmSubject, confirmHtml);
        } catch (e) {
          console.warn("Failed to send cancellation confirmation email:", e.message);
        }
      });
    }

    const sanitizedOrder =
      typeof order.toObject === "function" ? order.toObject() : { ...order };
    delete sanitizedOrder.rejectionOtp;

    const isPaidPrepaid = order.paymentMethod !== "cod" && order.paymentStatus === "paid";
    return res.status(200).json({
      success: true,
      message:
        cancelledByRole === "customer"
          ? `Order cancelled by customer.${
              isPaidPrepaid ? " Your refund will be credited in 5–7 working days." : ""
            }`
          : `Order cancelled by admin.${
              isPaidPrepaid ? " Your refund will be credited in 5–7 working days." : ""
            }`,
      order: sanitizedOrder,
    });
  } catch (error) {
    console.error("verifyDeliveryRejectionOtp error:", error);
    return res.status(500).json({ success: false, message: error.message || "Failed to verify rejection OTP" });
  }
};

// ✅ Delete or Permanently Remove Order (User or Admin)
exports.deleteOrder = async (req, res) => {
  try {
    const { orderId } = req.params;
    const actingUser = await User.findById(req.userId).select("isAdmin");
    if (!actingUser) {
      return res.status(401).json({ success: false, message: "Authentication required" });
    }

    const order = await Order.findById(orderId);
    if (!order) {
      return res.status(404).json({ success: false, message: "Order not found" });
    }

    // Ensure customer can only delete their own order (or admin can delete any)
    if (!actingUser.isAdmin && order.userId && String(order.userId) !== String(req.userId)) {
      return res.status(403).json({ success: false, message: "You can only remove your own orders" });
    }

    // If order was pending, confirmed, or processing, release inventory
    if (["pending", "confirmed", "processing"].includes(order.orderStatus)) {
      try {
        await releaseOrderInventory(order);
      } catch (err) {
        console.warn("Failed to release inventory during order deletion:", err);
      }
    }

    // Delete the order
    await Order.findByIdAndDelete(orderId);

    // Pull order from user document
    if (order.userId) {
      await User.findByIdAndUpdate(order.userId, {
        $pull: { orders: order._id },
      });
    }

    return res.status(200).json({
      success: true,
      message: "Order removed successfully",
    });
  } catch (error) {
    console.error("deleteOrder error:", error);
    return res.status(500).json({ success: false, message: error.message || "Failed to remove order" });
  }
};

// ===================== GET ORDER INVOICE =====================
exports.getOrderInvoice = async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.userId;

    const order = await Order.findById(id)
      .populate("userId", "username email mobile")
      .populate("shippingAddress")
      .populate("products.productId", "name price productImgUrls sku returnPolicy");

    if (!order) {
      return res.status(404).json({ success: false, message: "Order not found" });
    }

    const actingUser = await User.findById(userId).select("isAdmin");
    const isOwner = order.userId && order.userId._id.toString() === userId.toString();
    if (!actingUser?.isAdmin && !isOwner) {
      return res.status(403).json({ success: false, message: "Unauthorized to view this invoice" });
    }

    const orderNumber = order.orderId || order._id.toString().slice(-8);
    const invoiceNumber = order.invoiceNumber || `INV-${new Date(order.createdAt).getFullYear()}-${orderNumber}`;

    const items = (order.products || []).map((p) => {
      const unitPrice = p.price || p.productId?.price || 0;
      const total = unitPrice * p.quantity;
      return {
        productId: p.productId?._id,
        name: p.productId?.name || "Sports Equipment",
        sku: p.productId?.sku || p.size || "SK-PRO",
        unitPrice,
        quantity: p.quantity,
        total,
      };
    });

    const subtotal = order.subtotal || items.reduce((acc, item) => acc + item.total, 0);
    const discount = order.discount || 0;
    const shipping = order.shippingCharge || 0;
    const tax = order.tax || 0;
    const grandTotal = order.totalAmount || order.orderValue || subtotal - discount + shipping + tax;

    const invoiceData = {
      invoiceNumber,
      orderNumber,
      orderDate: order.createdAt,
      paymentMethod: order.paymentMethod?.toUpperCase() || "COD",
      paymentStatus: order.paymentStatus?.toUpperCase() || "PENDING",
      orderStatus: order.orderStatus?.toUpperCase() || "CONFIRMED",
      customer: {
        name: order.shippingAddress?.firstName
          ? `${order.shippingAddress.firstName} ${order.shippingAddress.lastName || ""}`.trim()
          : order.guestAddress?.fullName || order.userId?.username || "Customer",
        email: order.shippingAddress?.email || order.guestAddress?.email || order.userId?.email || "",
        mobile: order.shippingAddress?.mobile || order.guestAddress?.mobileNumber || order.userId?.mobile || "",
        address: order.shippingAddress
          ? `${order.shippingAddress.street || order.shippingAddress.addressLine1 || ""}, ${order.shippingAddress.city || ""}, ${order.shippingAddress.state || "J&K"} - ${order.shippingAddress.pincode || ""}`
          : order.guestAddress
          ? `${order.guestAddress.street || ""}, ${order.guestAddress.city || ""}, ${order.guestAddress.state || "J&K"} - ${order.guestAddress.postalCode || ""}`
          : "Delivery Address Provided",
      },
      seller: {
        name: "Sportify Kashmir",
        address: "Handwara, Qalamabad, Kashmir 193221",
        contact: "+91 9682645127 | sportifykashmir68@gmail.com",
        gst: "GSTIN-01SPORTIFYKMR",
      },
      items,
      financials: {
        subtotal,
        discount,
        couponCode: order.couponCode || "",
        shipping,
        codFee: order.codFee || 0,
        tax,
        grandTotal,
      },
    };

    return res.status(200).json({
      success: true,
      data: invoiceData,
    });
  } catch (error) {
    console.error("getOrderInvoice error:", error);
    return res.status(500).json({ success: false, message: error.message });
  }
};

// ✅ Fast tracking lookup by Mongo _id, orderId, or trackingId
exports.trackOrder = async (req, res) => {
  try {
    const { orderId } = req.params;
    const order = await resolveOrderByIdentifier(orderId);
    if (!order) {
      return res.status(404).json({ success: false, message: "Order or tracking ID not found" });
    }
    const actingUser = await getActingUser(req);
    if (!actingUser?.isAdmin && String(order.userId?._id || order.userId) !== String(req.userId)) {
      return res.status(403).json({ success: false, message: "You can only track your own orders" });
    }
    return res.status(200).json({ success: true, data: order });
  } catch (error) {
    console.error("trackOrder error:", error);
    return res.status(500).json({ success: false, message: "Failed to fetch live tracking" });
  }
};

// ✅ Live Server-Sent Events (SSE) stream for single order tracking
exports.streamOrderTracking = async (req, res) => {
  try {
    const streamUserId = extractStreamUserId(req);
    if (!streamUserId) {
      return res.status(401).json({ success: false, message: "Unauthorized stream" });
    }

    const { orderId } = req.params;
    const order = await resolveOrderByIdentifier(orderId);
    if (!order) {
      return res.status(404).json({ success: false, message: "Order not found" });
    }

    const actingUser = await User.findById(streamUserId).select("isAdmin").lean();
    if (!actingUser?.isAdmin && String(order.userId?._id || order.userId) !== String(streamUserId)) {
      return res.status(403).json({ success: false, message: "Forbidden" });
    }

    res.setHeader("Content-Type", "text/event-stream");
    res.setHeader("Cache-Control", "no-cache, no-transform");
    res.setHeader("Connection", "keep-alive");
    res.setHeader("X-Accel-Buffering", "no");
    if (typeof res.flushHeaders === "function") res.flushHeaders();

    const writeEvent = (eventName, payload) => {
      if (res.writableEnded) return;
      res.write(`event: ${eventName}\ndata: ${JSON.stringify(payload)}\n\n`);
    };

    writeEvent("order", order);

    const unsubscribe = subscribeOrder(order._id, (updatedOrder) => {
      writeEvent("order", updatedOrder);
    });

    const heartbeat = setInterval(() => {
      if (!res.writableEnded) {
        res.write(`: heartbeat ${Date.now()}\n\n`);
      }
    }, 25000);

    req.on("close", () => {
      clearInterval(heartbeat);
      unsubscribe();
    });
  } catch (error) {
    console.error("streamOrderTracking error:", error);
    if (!res.headersSent) {
      return res.status(500).json({ success: false, message: "Failed to open live tracking stream" });
    }
  }
};

// ✅ Live SSE stream for all orders belonging to the authenticated buyer
exports.streamUserOrders = async (req, res) => {
  try {
    const streamUserId = extractStreamUserId(req);
    if (!streamUserId) {
      return res.status(401).json({ success: false, message: "Unauthorized stream" });
    }

    res.setHeader("Content-Type", "text/event-stream");
    res.setHeader("Cache-Control", "no-cache, no-transform");
    res.setHeader("Connection", "keep-alive");
    res.setHeader("X-Accel-Buffering", "no");
    if (typeof res.flushHeaders === "function") res.flushHeaders();

    res.write(`event: ready\ndata: ${JSON.stringify({ userId: streamUserId })}\n\n`);

    const unsubscribe = subscribeUserOrders(streamUserId, (updatedOrder) => {
      if (!res.writableEnded) {
        res.write(`event: order\ndata: ${JSON.stringify(updatedOrder)}\n\n`);
      }
    });

    const heartbeat = setInterval(() => {
      if (!res.writableEnded) {
        res.write(`: heartbeat ${Date.now()}\n\n`);
      }
    }, 25000);

    req.on("close", () => {
      clearInterval(heartbeat);
      unsubscribe();
    });
  } catch (error) {
    console.error("streamUserOrders error:", error);
    if (!res.headersSent) {
      return res.status(500).json({ success: false, message: "Failed to open orders stream" });
    }
  }
};

// ✅ Admin checkpoint update for live location, courier partner, and status
exports.updateOrderTracking = async (req, res) => {
  try {
    const { orderId } = req.params;
    const { orderStatus, trackingLocation, courierPartner, trackingId, estimatedDeliveryAt, note } =
      req.body || {};

    const order = await Order.findById(orderId);
    if (!order) {
      return res.status(404).json({ success: false, message: "Order not found" });
    }

    let nextStatus = normalizeOrderStatus(order.orderStatus);
    if (orderStatus) {
      nextStatus = normalizeOrderStatus(orderStatus);
      const currentStatus = normalizeOrderStatus(order.orderStatus);
      if (currentStatus === "delivered" && nextStatus !== "delivered" && nextStatus !== "cancelled") {
        return res.status(400).json({ success: false, message: "Delivered order status cannot be reversed." });
      }
      if (currentStatus === "cancelled" && nextStatus !== "cancelled") {
        return res.status(400).json({ success: false, message: "Cancelled order status cannot be reversed." });
      }
      if (nextStatus === "cancelled" && currentStatus !== "cancelled") {
        if (typeof order.set === "function") {
          order.set("rejectionOtp", undefined);
        } else {
          delete order.rejectionOtp;
        }
        order.rejectionDetails = {
          isRejected: true,
          rejectedAt: new Date(),
          reason: (typeof note === "string" && note.trim()) || "Cancelled by admin",
          rejectedWithOtp: false,
          rejectedByRole: "admin",
        };
        await releaseOrderInventory(order);
      }
      order.orderStatus = nextStatus;
      if (nextStatus === "delivered" && !order.deliveredAt) {
        order.deliveredAt = new Date();
      }
    }

    if (trackingId && String(trackingId).trim()) {
      order.trackingId = String(trackingId).trim();
    } else if (!order.trackingId) {
      order.trackingId = generateTrackingMetadata(order.createdAt || new Date()).trackingId;
    }

    if (courierPartner && String(courierPartner).trim()) {
      order.courierPartner = String(courierPartner).trim();
    }

    if (trackingLocation && String(trackingLocation).trim()) {
      order.trackingLocation = String(trackingLocation).trim();
    } else if (orderStatus) {
      order.trackingLocation = getDefaultLocationForStatus(nextStatus);
    }

    if (estimatedDeliveryAt) {
      const parsed = new Date(estimatedDeliveryAt);
      if (!Number.isNaN(parsed.getTime())) order.estimatedDeliveryAt = parsed;
    }

    order.statusHistory = Array.isArray(order.statusHistory) ? order.statusHistory : [];
    order.statusHistory.push({
      status: nextStatus,
      changedAt: new Date(),
      changedByRole: "admin",
      changedByUser: req.userId,
      note:
        (note && String(note).trim()) ||
        `${order.trackingLocation || getStatusHistoryNote(nextStatus, "admin")}`,
    });

    await order.save();

    const populated = (await fetchPopulatedOrder(Order, order._id).catch(() => null)) || order;
    void publishOrderUpdate(Order, populated);
    if (orderStatus) {
      void notifyOrderEvent(order._id, { type: "status", status: nextStatus }).catch((err) => {
        console.warn("Async tracking notification failed:", err?.message);
      });
    }

    return res.status(200).json({
      success: true,
      message: "Live order tracking updated",
      data: populated,
    });
  } catch (error) {
    console.error("updateOrderTracking error:", error);
    return res.status(500).json({ success: false, message: error.message || "Failed to update tracking" });
  }
};

