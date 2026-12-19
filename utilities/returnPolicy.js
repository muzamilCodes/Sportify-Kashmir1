const RETURN_WINDOW_DAYS = 7;
const RETURN_WINDOW_MS = RETURN_WINDOW_DAYS * 24 * 60 * 60 * 1000;

function normalizeStatus(status) {
  return String(status || "")
    .trim()
    .toLowerCase()
    .replace(/-/g, "_");
}

function getOrderDeliveredAt(order) {
  if (!order) return null;
  if (normalizeStatus(order.orderStatus) !== "delivered") return null;

  if (order.deliveredAt) {
    const d = new Date(order.deliveredAt);
    if (!Number.isNaN(d.getTime())) return d;
  }

  if (Array.isArray(order.statusHistory)) {
    for (let i = order.statusHistory.length - 1; i >= 0; i -= 1) {
      const entry = order.statusHistory[i];
      if (normalizeStatus(entry?.status) === "delivered" && entry?.changedAt) {
        const d = new Date(entry.changedAt);
        if (!Number.isNaN(d.getTime())) return d;
      }
    }
  }

  const fallback = order.updatedAt || order.createdAt;
  if (fallback) {
    const d = new Date(fallback);
    if (!Number.isNaN(d.getTime())) return d;
  }
  return null;
}

function getReturnPolicyEligibility(order, nowMs = Date.now()) {
  const status = normalizeStatus(order?.orderStatus);
  if (status !== "delivered") {
    return {
      isDelivered: false,
      deliveredAt: null,
      returnDeadline: null,
      remainingMs: 0,
      remainingDays: 0,
      isWithinReturnWindow: false,
      isExpired: false,
      windowDays: RETURN_WINDOW_DAYS,
    };
  }

  const deliveredAt = getOrderDeliveredAt(order);
  if (!deliveredAt) {
    return {
      isDelivered: true,
      deliveredAt: null,
      returnDeadline: null,
      remainingMs: 0,
      remainingDays: 0,
      isWithinReturnWindow: false,
      isExpired: true,
      windowDays: RETURN_WINDOW_DAYS,
    };
  }

  const deadlineMs = deliveredAt.getTime() + RETURN_WINDOW_MS;
  const remainingMs = Math.max(0, deadlineMs - nowMs);
  const isWithinReturnWindow = nowMs <= deadlineMs;
  const remainingDays = isWithinReturnWindow
    ? Math.max(1, Math.ceil(remainingMs / (24 * 60 * 60 * 1000)))
    : 0;

  return {
    isDelivered: true,
    deliveredAt,
    returnDeadline: new Date(deadlineMs),
    remainingMs,
    remainingDays,
    isWithinReturnWindow,
    isExpired: !isWithinReturnWindow,
    windowDays: RETURN_WINDOW_DAYS,
  };
}

module.exports = {
  RETURN_WINDOW_DAYS,
  RETURN_WINDOW_MS,
  getOrderDeliveredAt,
  getReturnPolicyEligibility,
};
