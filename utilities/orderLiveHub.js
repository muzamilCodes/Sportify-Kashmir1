const { EventEmitter } = require("events");

const orderEmitter = new EventEmitter();
orderEmitter.setMaxListeners(0);

const DEFAULT_LOCATIONS_BY_STATUS = {
  pending: "Order Received • Handwara Fulfilment Warehouse, Kashmir",
  processing: "Order Confirmed & Packing • Srinagar Hub",
  confirmed: "Packed & Quality Checked • Srinagar Dispatch Hub",
  shipped: "In Transit • Sportify Kashmir Express Linehaul",
  out_for_delivery: "Out for Delivery • Delivery Partner Assigned",
  delivered: "Delivered to Customer",
  cancelled: "Order Cancelled",
  rejected: "Delivery Declined at Doorstep",
};

function generateTrackingMetadata(baseDate = new Date()) {
  const stamp = baseDate.getTime().toString(36).toUpperCase().slice(-6);
  const rand = Math.floor(100 + Math.random() * 900);
  const estimatedDeliveryAt = new Date(baseDate.getTime() + 3 * 24 * 60 * 60 * 1000);
  return {
    trackingId: `SKTRK-${stamp}-${rand}`,
    courierPartner: "Sportify Kashmir Express",
    trackingLocation: DEFAULT_LOCATIONS_BY_STATUS.pending,
    estimatedDeliveryAt,
  };
}

function getDefaultLocationForStatus(status) {
  const key = String(status || "pending").toLowerCase().replace(/-/g, "_");
  return DEFAULT_LOCATIONS_BY_STATUS[key] || DEFAULT_LOCATIONS_BY_STATUS.pending;
}

async function fetchPopulatedOrder(OrderModel, orderId) {
  if (!orderId) return null;
  return OrderModel.findById(orderId)
    .select("-rejectionOtp")
    .populate("userId", "username email mobile isAdmin")
    .populate("shippingAddress", "firstName lastName street city state pincode email mobile")
    .populate("products.productId", "name price discount productImgUrls returnPolicy")
    .lean();
}

function emitPopulatedOrder(orderDoc) {
  if (!orderDoc?._id) return;
  const orderKey = `order:${String(orderDoc._id)}`;
  orderEmitter.emit(orderKey, orderDoc);
  const ownerId = orderDoc.userId?._id || orderDoc.userId;
  if (ownerId) {
    orderEmitter.emit(`user:${String(ownerId)}`, orderDoc);
  }
}

async function publishOrderUpdate(OrderModel, orderOrId) {
  try {
    if (!OrderModel || !orderOrId) return null;
    const isPopulated =
      typeof orderOrId === "object" &&
      orderOrId._id &&
      Array.isArray(orderOrId.products) &&
      orderOrId.products.every((p) => !p?.productId || typeof p.productId === "object");

    const snapshot = isPopulated
      ? orderOrId
      : await fetchPopulatedOrder(OrderModel, orderOrId._id || orderOrId);

    if (snapshot) {
      emitPopulatedOrder(snapshot);
    }
    return snapshot;
  } catch (err) {
    console.warn("[orderLiveHub] Failed to publish order update:", err?.message);
    return null;
  }
}

function subscribeOrder(orderId, listener) {
  const eventName = `order:${String(orderId)}`;
  orderEmitter.on(eventName, listener);
  return () => orderEmitter.off(eventName, listener);
}

function subscribeUserOrders(userId, listener) {
  const eventName = `user:${String(userId)}`;
  orderEmitter.on(eventName, listener);
  return () => orderEmitter.off(eventName, listener);
}

module.exports = {
  DEFAULT_LOCATIONS_BY_STATUS,
  generateTrackingMetadata,
  getDefaultLocationForStatus,
  fetchPopulatedOrder,
  emitPopulatedOrder,
  publishOrderUpdate,
  subscribeOrder,
  subscribeUserOrders,
};
