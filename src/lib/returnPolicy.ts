export const RETURN_WINDOW_DAYS = 7;
export const RETURN_WINDOW_MS = RETURN_WINDOW_DAYS * 24 * 60 * 60 * 1000;

export interface ReturnPolicyOrderLike {
  orderStatus?: string;
  deliveredAt?: string | Date | null;
  updatedAt?: string | Date | null;
  createdAt?: string | Date | null;
  statusHistory?: Array<{
    status?: string;
    changedAt?: string | Date | null;
  }>;
}

export interface OrderReturnPolicyStatus {
  isDelivered: boolean;
  deliveredAt: Date | null;
  deadlineAt: Date | null;
  isEligible: boolean;
  isExpired: boolean;
  remainingMs: number;
  remainingDays: number;
  remainingHours: number;
}

function normalizeStatus(status?: string): string {
  return String(status || "")
    .trim()
    .toLowerCase()
    .replace(/-/g, "_");
}

export function getOrderDeliveredAt(order?: ReturnPolicyOrderLike | null): Date | null {
  if (!order || normalizeStatus(order.orderStatus) !== "delivered") {
    return null;
  }

  if (order.deliveredAt) {
    const parsed = new Date(order.deliveredAt);
    if (!Number.isNaN(parsed.getTime())) return parsed;
  }

  if (Array.isArray(order.statusHistory)) {
    for (let i = order.statusHistory.length - 1; i >= 0; i -= 1) {
      const entry = order.statusHistory[i];
      if (normalizeStatus(entry?.status) === "delivered" && entry?.changedAt) {
        const parsed = new Date(entry.changedAt);
        if (!Number.isNaN(parsed.getTime())) return parsed;
      }
    }
  }

  const fallback = order.updatedAt || order.createdAt;
  if (fallback) {
    const parsed = new Date(fallback);
    if (!Number.isNaN(parsed.getTime())) return parsed;
  }

  return null;
}

export function getOrderReturnPolicy(
  order?: ReturnPolicyOrderLike | null,
  nowMs = Date.now()
): OrderReturnPolicyStatus {
  if (!order || normalizeStatus(order.orderStatus) !== "delivered") {
    return {
      isDelivered: false,
      deliveredAt: null,
      deadlineAt: null,
      isEligible: false,
      isExpired: false,
      remainingMs: 0,
      remainingDays: 0,
      remainingHours: 0,
    };
  }

  const deliveredAt = getOrderDeliveredAt(order);
  if (!deliveredAt) {
    return {
      isDelivered: true,
      deliveredAt: null,
      deadlineAt: null,
      isEligible: false,
      isExpired: true,
      remainingMs: 0,
      remainingDays: 0,
      remainingHours: 0,
    };
  }

  const deadlineMs = deliveredAt.getTime() + RETURN_WINDOW_MS;
  const remainingMs = Math.max(0, deadlineMs - nowMs);
  const isEligible = nowMs <= deadlineMs;

  return {
    isDelivered: true,
    deliveredAt,
    deadlineAt: new Date(deadlineMs),
    isEligible,
    isExpired: !isEligible,
    remainingMs,
    remainingDays: isEligible ? Math.max(1, Math.ceil(remainingMs / (24 * 60 * 60 * 1000))) : 0,
    remainingHours: isEligible ? Math.max(1, Math.ceil(remainingMs / (60 * 60 * 1000))) : 0,
  };
}
