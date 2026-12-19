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

export type ProductReturnPolicyValue = "return_policy" | "not_returnable";

export interface ProductReturnPolicyLike {
  returnPolicy?: string | null;
}

export function isProductReturnable(product?: ProductReturnPolicyLike | string | null): boolean {
  if (!product || typeof product !== "object") return true;
  return product.returnPolicy !== "not_returnable";
}

export function orderHasReturnableItems(
  products?: Array<{ productId?: ProductReturnPolicyLike | string | null }> | null
): boolean {
  if (!Array.isArray(products) || products.length === 0) return true;
  return products.some((item) => isProductReturnable(item?.productId));
}

export function getReturnPolicyDisplay(product?: ProductReturnPolicyLike | string | null) {
  const returnable = isProductReturnable(product);
  return returnable
    ? {
        value: "return_policy" as ProductReturnPolicyValue,
        isReturnable: true,
        label: "7-Day Return Policy",
        shortLabel: "Return Policy",
        detail: "Eligible for 7-day easy return & replacement after delivery.",
      }
    : {
        value: "not_returnable" as ProductReturnPolicyValue,
        isReturnable: false,
        label: "Not Return Policy",
        shortLabel: "Not Return Policy",
        detail: "Non-returnable item — final sale with no returns or refunds after delivery.",
      };
}

export interface CancellationOrderLike {
  orderStatus?: string;
  rejectionDetails?: {
    isRejected?: boolean;
    reason?: string;
    rejectedAt?: string;
    rejectedByRole?: string;
  };
  statusHistory?: Array<{
    status?: string;
    changedAt?: string;
    changedByRole?: string;
    note?: string;
  }>;
}

export function getCancellationInfo(order?: CancellationOrderLike | null): {
  isCancelled: boolean;
  actor: "customer" | "admin" | null;
  label: string;
  reason: string;
  cancelledAt?: string;
} {
  if (!order) {
    return { isCancelled: false, actor: null, label: "Cancelled", reason: "" };
  }
  const isCancelled =
    Boolean(order.rejectionDetails?.isRejected) ||
    normalizeStatus(order.orderStatus) === "cancelled";
  if (!isCancelled) {
    return { isCancelled: false, actor: null, label: "", reason: "" };
  }

  const cancelHistory = order.statusHistory
    ?.slice()
    .reverse()
    .find((h) => normalizeStatus(h.status) === "cancelled");
  const rawRole = order.rejectionDetails?.rejectedByRole || cancelHistory?.changedByRole;
  const actor: "customer" | "admin" | null =
    rawRole === "customer"
      ? "customer"
      : rawRole === "admin" || rawRole === "delivery_partner"
      ? "admin"
      : null;

  const label =
    actor === "customer"
      ? "Cancelled by Customer"
      : actor === "admin"
      ? "Cancelled by Admin"
      : "Cancelled";

  const rawReason = order.rejectionDetails?.reason || cancelHistory?.note || "";
  const reason = rawReason
    .replace(/\s*\(Verified with 4-digit Customer OTP\)/gi, "")
    .trim();

  return {
    isCancelled: true,
    actor,
    label,
    reason,
    cancelledAt: order.rejectionDetails?.rejectedAt || cancelHistory?.changedAt,
  };
}
