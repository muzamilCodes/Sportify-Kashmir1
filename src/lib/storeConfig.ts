export const STORE_CONFIG = {
  name: "Sportify Kashmir",
  tagline: "Handcrafted Kashmir Willow Cricket Bats & Sports Gear",
  siteUrl: process.env.NEXT_PUBLIC_SITE_URL || "https://sportify-kashmir1.vercel.app",
  dispatchOrigin: "Handwara, Kashmir",
  workshopOrigin: "Sangam & Anantnag, Kashmir",
  addressShort: "Main Market Qalamabad, Handwara, Kashmir 193221",
  phoneDisplay: "+91 9682645127",
  whatsappNumber: "919682645127",
  email: "sportify68@gmail.com",
  // Replace /hero-bat-cutout.webp with your workshop or custom product photo in /public/ (WebP/AVIF recommended)
  heroImages: {
    primary: process.env.NEXT_PUBLIC_HERO_IMAGE_1 || "/hero-bat-cutout.webp",
    secondary: process.env.NEXT_PUBLIC_HERO_IMAGE_2 || "/hero-banner-2.webp",
    guide: process.env.NEXT_PUBLIC_HERO_IMAGE_3 || "/hero-banner-3.webp",
  },
  freeShippingThreshold: 999,
  standardKashmirShippingFee: 49,
  northIndiaShippingFee: 79,
  panIndiaShippingFee: 99,
  defaultCodFee: 0,
  shippingPromiseShort: "Free shipping on orders above ₹999",
  shippingPromiseDetailed: "Free shipping on orders above ₹999 across Kashmir & India • 1–3 business days in Kashmir Valley",
  returnPolicySummary: "7-day easy replacement guarantee",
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
}

export function getSavedLocation(): SavedDeliveryLocation | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem("sportify_delivery_location");
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed?.pincode && /^\d{6}$/.test(parsed.pincode)) {
        return parsed;
      }
    }
    const legacyPin = localStorage.getItem("deliveryPincode");
    if (legacyPin && /^\d{6}$/.test(legacyPin)) {
      const isJK = legacyPin.startsWith("19") || legacyPin.startsWith("18");
      const area = localStorage.getItem("selectedDeliveryArea") || (isJK ? "Kashmir" : "Delivery Pin");
      return {
        pincode: legacyPin,
        area,
        label: `${area.split("/")[0].trim()} ${legacyPin}`,
        speed: isJK ? "1–3 Business Days • Kashmir Express" : "4–7 Business Days • Courier",
        express: isJK,
      };
    }
  } catch {
    // Ignore storage read issues
  }
  return null;
}

export function saveLocationSelection(loc: SavedDeliveryLocation): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem("sportify_delivery_location", JSON.stringify(loc));
    localStorage.setItem("deliveryPincode", loc.pincode);
    localStorage.setItem("selectedDeliveryArea", loc.area);
    window.dispatchEvent(new CustomEvent("pincodeUpdated", { detail: loc }));
  } catch {
    // Ignore storage quota issues
  }
}
