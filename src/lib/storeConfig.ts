export const STORE_CONFIG = {
  name: "Sportify Kashmir",
  tagline: "Handcrafted Kashmir Willow Cricket Bats & Sports Gear",
  siteUrl: process.env.NEXT_PUBLIC_SITE_URL || "https://sportify-kashmir1.vercel.app",
  dispatchOrigin: "Handwara, Kashmir",
  workshopOrigin: "Handwara, Kashmir",
  addressShort: "Main Market Qalamabad, Handwara, Kashmir 193221",
  phoneDisplay: "+91 9682645127",
  whatsappNumber: "919682645127",
  email: "sportifykashmir68@gmail.com",
  // Replace /hero-banner-*.webp with your workshop or custom product photos in /public/
  heroImages: {
    primary: process.env.NEXT_PUBLIC_HERO_IMAGE_1 || "/hero-banner-1.webp",
    secondary: process.env.NEXT_PUBLIC_HERO_IMAGE_2 || "/hero-banner-2.webp",
    guide: process.env.NEXT_PUBLIC_HERO_IMAGE_3 || "/hero-banner-3.webp",
  },
  freeShippingThreshold: 999,
  standardKashmirShippingFee: 49,
  northIndiaShippingFee: 79,
  panIndiaShippingFee: 99,
  defaultCodFee: 0,
  shippingPromiseShort: "1–3 business days across Kashmir Valley",
  shippingPromiseDetailed: "Dispatched from Handwara • 1–3 business days across Kashmir Valley",
  returnPolicySummary: "7-day replacement guarantee",
  social: {
    instagram: "https://www.instagram.com/sportifykashmir",
    youtube: "https://www.youtube.com/@sportifykashmir",
    googleBusiness: "https://www.google.com/maps/search/?api=1&query=Sportify+Kashmir+Handwara+Qalamabad",
    whatsapp: "https://wa.me/919682645127",
  },
} as const;

export interface ProductPricing {
  originalPrice: number;
  finalPrice: number;
  discountPercent: number;
  isDiscounted: boolean;
  savings: number;
}

export function calculateProductPricing(price?: number, discount?: number): ProductPricing {
  const originalPrice = Math.max(0, Math.round(Number(price) || 0));
  const discountPercent = Math.max(0, Math.min(100, Math.round(Number(discount) || 0)));
  const finalPrice =
    discountPercent > 0
      ? Math.round(originalPrice * (1 - discountPercent / 100))
      : originalPrice;
  const isDiscounted = discountPercent > 0 && finalPrice < originalPrice;
  const savings = Math.max(0, originalPrice - finalPrice);

  return {
    originalPrice,
    finalPrice,
    discountPercent,
    isDiscounted,
    savings,
  };
}

export function formatInr(amount: number): string {
  return `₹${Math.round(Number(amount) || 0).toLocaleString("en-IN")}`;
}

export function isProductInStock(product: {
  isAvailable?: boolean;
  isArchived?: boolean;
  stock?: number;
} | null | undefined): boolean {
  if (!product) return false;
  if (product.isAvailable === false || product.isArchived === true) return false;
  return Number(product.stock ?? 0) > 0;
}

export function buildWhatsAppUrl(message: string): string {
  return `https://wa.me/${STORE_CONFIG.whatsappNumber}?text=${encodeURIComponent(message)}`;
}

export interface SavedDeliveryLocation {
  pincode: string;
  area: string;
  label: string;
  speed: string;
  express: boolean;
  userId?: string;
}

function getCurrentStoredUserId(): string {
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

export function getSavedLocation(explicitUserId?: string): SavedDeliveryLocation | null {
  if (typeof window === "undefined") return null;
  try {
    const uid = explicitUserId || getCurrentStoredUserId();
    // Never show a previous user's or global cached address to guests or other users
    if (!uid) return null;
    const raw = localStorage.getItem(`sportify_delivery_location_${uid}`);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed?.pincode && /^\d{6}$/.test(parsed.pincode) && (!parsed.userId || parsed.userId === uid)) {
        return parsed;
      }
    }
  } catch {
    // Ignore storage read issues
  }
  return null;
}

export function saveLocationSelection(loc: SavedDeliveryLocation, explicitUserId?: string): void {
  if (typeof window === "undefined") return;
  try {
    // Clear legacy global keys so addresses never leak across accounts
    localStorage.removeItem("sportify_delivery_location");
    localStorage.removeItem("deliveryPincode");
    localStorage.removeItem("selectedDeliveryArea");

    const uid = explicitUserId || loc.userId || getCurrentStoredUserId();
    if (uid) {
      const scoped: SavedDeliveryLocation = { ...loc, userId: uid };
      localStorage.setItem(`sportify_delivery_location_${uid}`, JSON.stringify(scoped));
      window.dispatchEvent(new CustomEvent("pincodeUpdated", { detail: scoped }));
    }
  } catch {
    // Ignore storage quota issues
  }
}

export function clearSavedLocation(explicitUserId?: string): void {
  if (typeof window === "undefined") return;
  try {
    const uid = explicitUserId || getCurrentStoredUserId();
    localStorage.removeItem("sportify_delivery_location");
    localStorage.removeItem("deliveryPincode");
    localStorage.removeItem("selectedDeliveryArea");
    if (uid) {
      localStorage.removeItem(`sportify_delivery_location_${uid}`);
    }
    window.dispatchEvent(new CustomEvent("pincodeUpdated", { detail: null }));
  } catch {
    // Ignore storage errors
  }
}
