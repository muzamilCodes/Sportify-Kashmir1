import { STORE_CONFIG } from "@/lib/storeConfig";

export interface SpinSliceConfig {
  id: string;
  label: string;
  discountType: "Percentage" | "Fixed Amount" | "Free Shipping" | "None";
  discountValue: number;
  maxDiscountAmount?: number;
  minOrderValue: number;
  validityHours: number;
  weight: number;
  bg: string;
  color: string;
  icon: string;
  title: string;
}

export interface ActiveSpinCoupon {
  code: string;
  label: string;
  discountType: "Percentage" | "Fixed Amount" | "Free Shipping" | "None";
  discountValue: number;
  discountTitle: string;
  minOrderValue: number;
  expiresAt: number; // epoch ms
}

export const SPIN_STORAGE_KEYS = {
  DEVICE_ID: "sportify_spin_device_id",
  ACTIVE_COUPON: "sportify_spin_coupon_v3",
  ACTIVE_COUPON_PREFIX: "sportify_spin_coupon_v4_",
  AUTO_SHOWN_ONCE: "sportify_spin_auto_shown_v1",
  AUTO_SHOWN_PREFIX: "sportify_spin_auto_shown_v2_",
  SPIN_DONE_SESSION: "sportify_spin_done_session_v1",
  INSTALL_DISMISSED_UNTIL: "sportify_install_dismissed_until_v1",
  INSTALL_COMPLETED: "sportify_install_completed_v1",
} as const;

export function getCurrentSpinUserId(): string {
  if (typeof window === "undefined") return "";
  try {
    const token = localStorage.getItem("token");
    const rawUser = localStorage.getItem("user");
    if (!token || !rawUser) return "";
    const parsed = JSON.parse(rawUser);
    return String(parsed?._id || parsed?.id || "").trim();
  } catch {
    return "";
  }
}

export function getSpinCouponStorageKey(userId?: string): string {
  const uid = userId || getCurrentSpinUserId();
  return uid ? `${SPIN_STORAGE_KEYS.ACTIVE_COUPON_PREFIX}${uid}` : "";
}

export function getSpinAutoShownKey(userId?: string): string {
  const uid = userId || getCurrentSpinUserId();
  return uid ? `${SPIN_STORAGE_KEYS.AUTO_SHOWN_PREFIX}${uid}` : "";
}

export const SPIN_WHEEL_DEFAULTS = {
  enabled: true,
  singleSpinLifetime: false,
  cooldownDays: 7,
  winningProbabilityPercent: 20,
  autoOpenDelayMs: 20000, // Opens once per week 20 seconds after first visit
  installPromptDelayMs: 45000, // At least 45s & after spin finishes
  installDismissDays: 7,
  slices: [
    {
      id: "OFF_5",
      label: "5% OFF",
      discountType: "Percentage",
      discountValue: 5,
      maxDiscountAmount: 500,
      minOrderValue: 499,
      validityHours: 48,
      weight: 10,
      bg: "#F97316",
      color: "#FFFFFF",
      icon: "🏏",
      title: "5% Instant Discount on Orders ₹499+",
    },
    {
      id: "TRY_AGAIN_1",
      label: "TRY AGAIN",
      discountType: "None",
      discountValue: 0,
      maxDiscountAmount: 0,
      minOrderValue: 0,
      validityHours: 0,
      weight: 27,
      bg: "#0F172A",
      color: "#F8FAFC",
      icon: "🎯",
      title: "Better Luck Next Week!",
    },
    {
      id: "OFF_10",
      label: "10% OFF",
      discountType: "Percentage",
      discountValue: 10,
      maxDiscountAmount: 1000,
      minOrderValue: 999,
      validityHours: 48,
      weight: 6,
      bg: "#16A34A",
      color: "#FFFFFF",
      icon: "🔥",
      title: "10% OFF on Willow & Gear (Min ₹999)",
    },
    {
      id: "TRY_AGAIN_2",
      label: "TRY AGAIN",
      discountType: "None",
      discountValue: 0,
      maxDiscountAmount: 0,
      minOrderValue: 0,
      validityHours: 0,
      weight: 27,
      bg: "#475569",
      color: "#FFFFFF",
      icon: "🎯",
      title: "Better Luck Next Week!",
    },
    {
      id: "OFF_15",
      label: "15% OFF",
      discountType: "Percentage",
      discountValue: 15,
      maxDiscountAmount: 1000,
      minOrderValue: 1499,
      validityHours: 48,
      weight: 4,
      bg: "#DC2626",
      color: "#FFFFFF",
      icon: "⭐",
      title: "15% OFF on Orders ₹1,499+ (Max ₹1,000)",
    },
    {
      id: "TRY_AGAIN_3",
      label: "TRY AGAIN",
      discountType: "None",
      discountValue: 0,
      maxDiscountAmount: 0,
      minOrderValue: 0,
      validityHours: 0,
      weight: 26,
      bg: "#334155",
      color: "#F8FAFC",
      icon: "🎯",
      title: "Better Luck Next Week!",
    },
  ] as SpinSliceConfig[],
};

export function getOrCreateSpinDeviceId(): string {
  if (typeof window === "undefined") return "";
  try {
    const existing = localStorage.getItem(SPIN_STORAGE_KEYS.DEVICE_ID);
    if (existing && /^[a-zA-Z0-9_-]{8,80}$/.test(existing)) {
      return existing;
    }
    const cookieMatch = document.cookie.match(/(?:^|;\s*)sk_dev_client=([^;]+)/);
    if (cookieMatch?.[1] && /^[a-zA-Z0-9_-]{8,80}$/.test(cookieMatch[1])) {
      localStorage.setItem(SPIN_STORAGE_KEYS.DEVICE_ID, cookieMatch[1]);
      return cookieMatch[1];
    }
    const rand =
      typeof crypto !== "undefined" && crypto.randomUUID
        ? `skdev_${crypto.randomUUID().replace(/-/g, "").slice(0, 20)}`
        : `skdev_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`;
    localStorage.setItem(SPIN_STORAGE_KEYS.DEVICE_ID, rand);
    document.cookie = `sk_dev_client=${rand}; max-age=31536000; path=/; SameSite=Lax`;
    return rand;
  } catch {
    return "";
  }
}

export function getSavedSpinCoupon(explicitUserId?: string): ActiveSpinCoupon | null {
  if (typeof window === "undefined") return null;
  try {
    const key = getSpinCouponStorageKey(explicitUserId);
    if (!key) return null;
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as ActiveSpinCoupon;
    const isDisallowedType =
      parsed?.discountType !== "Percentage" ||
      Number(parsed?.discountValue || 0) <= 0 ||
      Number(parsed?.discountValue || 0) >= 100;
    if (!parsed?.code || !parsed?.expiresAt || parsed.expiresAt <= Date.now() || isDisallowedType) {
      localStorage.removeItem(key);
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function saveSpinCoupon(coupon: ActiveSpinCoupon | null, explicitUserId?: string): void {
  if (typeof window === "undefined") return;
  try {
    // Always clear legacy unscoped key so rewards never leak across accounts
    localStorage.removeItem(SPIN_STORAGE_KEYS.ACTIVE_COUPON);
    const key = getSpinCouponStorageKey(explicitUserId);
    if (!coupon) {
      if (key) localStorage.removeItem(key);
      window.dispatchEvent(new CustomEvent("sportify:spin-won", { detail: null }));
      return;
    }
    if (key) {
      localStorage.setItem(key, JSON.stringify(coupon));
    }
    window.dispatchEvent(new CustomEvent("sportify:spin-won", { detail: coupon }));
  } catch {
    // Ignore storage quota errors
  }
}

export function markSpinCycleDone(): void {
  if (typeof window === "undefined") return;
  try {
    (window as any).__sportifySpinDone = true;
    sessionStorage.setItem(SPIN_STORAGE_KEYS.SPIN_DONE_SESSION, String(Date.now()));
    window.dispatchEvent(new CustomEvent("sportify:spin-done"));
  } catch {
    // Ignore errors
  }
}

export function setActivePopupLock(name: "spin" | "install" | null): void {
  if (typeof window === "undefined") return;
  (window as any).__sportifyActivePopup = name;
  window.dispatchEvent(new CustomEvent("sportify:popup-change", { detail: { active: name } }));
}

export function getActivePopupLock(): "spin" | "install" | null {
  if (typeof window === "undefined") return null;
  return (window as any).__sportifyActivePopup || null;
}

export function computeCheckoutShipping(
  subtotal: number,
  pincode?: string,
  freeShippingCoupon?: boolean,
  threshold: number = STORE_CONFIG.freeShippingThreshold
): number {
  if (subtotal <= 0 || subtotal >= threshold || freeShippingCoupon) {
    return 0;
  }
  const cleanPin = String(pincode || "").trim();
  if (cleanPin.startsWith("19")) return STORE_CONFIG.standardKashmirShippingFee;
  const northIndia = ["11", "12", "13", "14", "15", "16", "17", "18", "20", "24"];
  if (northIndia.some((p) => cleanPin.startsWith(p))) {
    return STORE_CONFIG.northIndiaShippingFee;
  }
  return cleanPin ? STORE_CONFIG.panIndiaShippingFee : STORE_CONFIG.standardKashmirShippingFee;
}
