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
  // Replace with your custom workshop/product photos in /public/ (WebP recommended)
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

export interface PincodeData {
  location: string;
  areas?: string[];
  district?: string;
  speed: string;
  express: boolean;
}

export const KASHMIR_PINCODES: Record<string, PincodeData> = {
  "190001": { location: "Lal Chowk / Residency Road, Srinagar", district: "Srinagar", areas: ["Lal Chowk", "Residency Road", "GPO Srinagar", "Munshi Bagh", "Amira Kadal"], speed: "1–2 Business Days • Kashmir Express", express: true },
  "190002": { location: "Downtown / Maharaj Gunj, Srinagar", district: "Srinagar", areas: ["SR Gunj", "Zaina Kadal", "Maharaj Gunj", "Nowhatta"], speed: "1–2 Business Days • Kashmir Express", express: true },
  "190003": { location: "Batamaloo / Dalgate / Sonwar, Srinagar", district: "Srinagar", areas: ["Batamaloo", "Dalgate", "Sonwar Bagh", "Boulevard Road"], speed: "1–2 Business Days • Kashmir Express", express: true },
  "190004": { location: "Soura / SKIMS / Buchpora, Srinagar", district: "Srinagar", areas: ["Soura", "SKIMS Institute", "Buchpora", "Illahi Bagh"], speed: "1–2 Business Days • Kashmir Express", express: true },
  "190005": { location: "Hazratbal / Kashmir University, Srinagar", district: "Srinagar", areas: ["Hazratbal", "Kashmir University", "Naseem Bagh", "Habak"], speed: "1–2 Business Days • Kashmir Express", express: true },
  "190006": { location: "Nowshera / Hawal / Zadibal, Srinagar", district: "Srinagar", areas: ["Nowshera", "Hawal", "Alamgari Bazar", "Zadibal"], speed: "1–2 Business Days • Kashmir Express", express: true },
  "190007": { location: "Jawahar Nagar / Rajbagh, Srinagar", district: "Srinagar", areas: ["Jawahar Nagar", "Rajbagh", "Mehjoor Nagar", "Zero Bridge"], speed: "1–2 Business Days • Kashmir Express", express: true },
  "190008": { location: "Natipora / Chanapora / Sanat Nagar, Srinagar", district: "Srinagar", areas: ["Natipora", "Chanapora", "Rambagh", "Sanat Nagar"], speed: "1–2 Business Days • Kashmir Express", express: true },
  "190009": { location: "Hyderpora / Rawalpora / Peerbagh, Srinagar", district: "Srinagar", areas: ["Hyderpora Chowk", "Peerbagh", "Rawalpora", "Baghi Mehtab"], speed: "1–2 Business Days • Kashmir Express", express: true },
  "190010": { location: "Bemina / Qamarwari, Srinagar", district: "Srinagar", areas: ["Bemina Main", "Qamarwari Chowk", "Parimpora Crossing"], speed: "1–2 Business Days • Kashmir Express", express: true },
  "190011": { location: "Chanapora / Housing Colony, Srinagar", district: "Srinagar", areas: ["Chanapora Main Town", "Housing Colony", "Budshah Nagar"], speed: "1–2 Business Days • Kashmir Express", express: true },
  "190012": { location: "Baghat / Barzulla, Srinagar", district: "Srinagar", areas: ["Baghat Kanipora", "Barzulla", "Parraypora"], speed: "1–2 Business Days • Kashmir Express", express: true },
  "190013": { location: "Eidgah / Safa Kadal, Srinagar", district: "Srinagar", areas: ["Eidgah", "Safa Kadal", "Noorbagh"], speed: "1–2 Business Days • Kashmir Express", express: true },
  "190014": { location: "Rawalpora / Rangreth, Srinagar", district: "Srinagar", areas: ["Rawalpora", "Rangreth IT Park", "Wanbal"], speed: "1–2 Business Days • Kashmir Express", express: true },
  "190015": { location: "Rangreth SIDCO, Srinagar", district: "Srinagar", areas: ["Rangreth SIDCO", "Industrial Complex", "Kralpora"], speed: "1–2 Business Days • Kashmir Express", express: true },
  "190017": { location: "Karan Nagar / SMHS, Srinagar", district: "Srinagar", areas: ["Karan Nagar", "SMHS Hospital Area", "Chotta Bazar"], speed: "1–2 Business Days • Kashmir Express", express: true },
  "190018": { location: "Rainawari / Saida Kadal, Srinagar", district: "Srinagar", areas: ["Rainawari", "Saida Kadal", "Kathi Darwaza"], speed: "1–2 Business Days • Kashmir Express", express: true },
  "190019": { location: "Shalteng / Parimpora, Srinagar", district: "Srinagar", areas: ["Shalteng", "Parimpora", "Maloora", "Zainakote"], speed: "1–2 Business Days • Kashmir Express", express: true },
  "190020": { location: "Humhama / Airport Road, Srinagar", district: "Srinagar", areas: ["Humhama", "Srinagar Airport", "Friends Colony"], speed: "1–2 Business Days • Kashmir Express", express: true },
  "190021": { location: "Nishat / Harwan / Shalimar, Srinagar", district: "Srinagar", areas: ["Nishat", "Harwan", "Shalimar", "Brein"], speed: "1–2 Business Days • Kashmir Express", express: true },
  "190022": { location: "Zakura / Tailbal, Srinagar", district: "Srinagar", areas: ["Zakura", "Tailbal", "Gulab Bagh"], speed: "1–2 Business Days • Kashmir Express", express: true },
  "190023": { location: "Pantha Chowk / Nowgam, Srinagar", district: "Srinagar", areas: ["Pantha Chowk", "Lasjan", "Nowgam Station", "Zewan"], speed: "1–2 Business Days • Kashmir Express", express: true },
  "190024": { location: "Lawaypora / Mujgund, Srinagar", district: "Srinagar", areas: ["Lawaypora", "Mujgund", "Narbal Border"], speed: "1–2 Business Days • Kashmir Express", express: true },
  "190025": { location: "Zewan / Khanmoh / Balhama, Srinagar", district: "Srinagar", areas: ["Zewan", "Khanmoh Industrial Estate", "Balhama"], speed: "1–2 Business Days • Kashmir Express", express: true },
  "191111": { location: "Budgam Main Town / Ompora", district: "Budgam", areas: ["Budgam Main Town", "Ompora Housing Colony", "Railway Station Budgam"], speed: "1–2 Business Days • Kashmir Express", express: true },
  "191112": { location: "Chadoora / Nagam, Budgam", district: "Budgam", areas: ["Chadoora Main Town", "Nagam", "Wathora"], speed: "1–2 Business Days • Kashmir Express", express: true },
  "191113": { location: "Charar-i-Sharief, Budgam", district: "Budgam", areas: ["Charar-i-Sharief", "Pakherpora Crossing"], speed: "1–3 Business Days • Kashmir Express", express: true },
  "191121": { location: "Khansahib / Doodhpathri Route, Budgam", district: "Budgam", areas: ["Khansahib Town", "Raithan"], speed: "1–3 Business Days • Kashmir Express", express: true },
  "191201": { location: "Ganderbal Main Town / Beehama", district: "Ganderbal", areas: ["Ganderbal Main Town", "Beehama Chowk", "Duderhama"], speed: "1–2 Business Days • Kashmir Express", express: true },
  "191202": { location: "Kangan Town, Ganderbal", district: "Ganderbal", areas: ["Kangan Main Market", "Preng", "Gund"], speed: "1–3 Business Days • Kashmir Express", express: true },
  "191203": { location: "Lar / Manasbal, Ganderbal", district: "Ganderbal", areas: ["Lar Main Town", "Manasbal Lake Belt"], speed: "1–3 Business Days • Kashmir Express", express: true },
  "192101": { location: "Anantnag Main / Lal Chowk", district: "Anantnag", areas: ["Anantnag Head Post Office", "KP Road", "Lal Chowk Anantnag"], speed: "1–2 Business Days • Workshop Direct", express: true },
  "192102": { location: "Janglat Mandi / Ashajipora, Anantnag", district: "Anantnag", areas: ["Janglat Mandi", "Nai Basti", "Ashajipora"], speed: "1–2 Business Days • Workshop Direct", express: true },
  "192121": { location: "Sangam Bat Market / Pampore", district: "Pulwama / Anantnag", areas: ["Sangam Bat Market", "Pampore Saffron Town", "Halmulla"], speed: "1–2 Business Days • Direct Workshop Dispatch", express: true },
  "192122": { location: "Awantipora / Bijbehara", district: "Pulwama / Anantnag", areas: ["Awantipora Town", "IUST Campus", "Bijbehara"], speed: "1–2 Business Days • Kashmir Express", express: true },
  "192123": { location: "Tral Main Town, Pulwama", district: "Pulwama", areas: ["Tral Main Town", "Dadsara", "Lurgam"], speed: "1–3 Business Days • Kashmir Express", express: true },
  "192124": { location: "Sethar / Halmulla Bat Cluster", district: "Anantnag", areas: ["Sethar Cricket Bat Cluster", "Halmulla", "Bijbehara"], speed: "1–2 Business Days • Direct Workshop Dispatch", express: true },
  "192126": { location: "Pahalgam / Lidder Valley, Anantnag", district: "Anantnag", areas: ["Pahalgam Main Market", "Laripora"], speed: "2–3 Business Days • Kashmir Express", express: true },
  "192201": { location: "Achabal / Dialgam, Anantnag", district: "Anantnag", areas: ["Achabal", "Dialgam"], speed: "1–3 Business Days • Kashmir Express", express: true },
  "192221": { location: "Qazigund / Lower Munda", district: "Anantnag", areas: ["Qazigund Town", "Lower Munda"], speed: "1–3 Business Days • Kashmir Express", express: true },
  "192231": { location: "Kulgam Main Town", district: "Kulgam", areas: ["Kulgam Main Town", "Chawalgam", "Bugam"], speed: "1–3 Business Days • Kashmir Express", express: true },
  "192301": { location: "Pulwama Main Town", district: "Pulwama", areas: ["Pulwama Main Town", "Murran Chowk", "Chatapora"], speed: "1–2 Business Days • Kashmir Express", express: true },
  "192307": { location: "Shopian Main Town", district: "Shopian", areas: ["Shopian Main Town", "Batapora", "Bongam"], speed: "1–3 Business Days • Kashmir Express", express: true },
  "193101": { location: "Baramulla Main Town / Old Town", district: "Baramulla", areas: ["Baramulla Main Town", "Tehsil Road", "Cariappa Park", "Kanthbagh"], speed: "1–2 Business Days • North Kashmir Express", express: true },
  "193121": { location: "Pattan Main Town, Baramulla", district: "Baramulla", areas: ["Pattan Main Town", "Palhalan", "Mirgund"], speed: "1–2 Business Days • North Kashmir Express", express: true },
  "193201": { location: "Sopore Main Town / Iqbal Market", district: "Baramulla", areas: ["Sopore Main Town", "Iqbal Market", "Main Chowk Sopore"], speed: "1–2 Business Days • North Kashmir Express", express: true },
  "193221": { location: "Handwara Main Town / Chogal (Store Hub)", district: "Kupwara", areas: ["Main Market Handwara", "Chogal", "Kulangam", "Wadipora Handwara", "Magam Handwara"], speed: "Same-Day / 24h Local Dispatch from Handwara Hub", express: true },
  "193222": { location: "Kupwara Main Town / Rigipora", district: "Kupwara", areas: ["Kupwara Main Town", "Rigipora", "Batergam", "Bumhama"], speed: "1–2 Business Days • North Kashmir Express", express: true },
  "193223": { location: "Sogam / Lolab Valley, Kupwara", district: "Kupwara", areas: ["Sogam Lolab", "Chandigam", "Khurhama"], speed: "1–3 Business Days • North Kashmir Express", express: true },
  "193224": { location: "Trehgam Town, Kupwara", district: "Kupwara", areas: ["Trehgam Town", "Meelyal", "Hiri"], speed: "1–3 Business Days • North Kashmir Express", express: true },
  "193302": { location: "Langate / Rohama Belt, Kupwara", district: "Kupwara / Baramulla", areas: ["Langate Main Town", "Rohama", "Ladoora"], speed: "1–2 Business Days • North Kashmir Express", express: true },
  "193305": { location: "Qalamabad / Mawar / Langate, Handwara", district: "Kupwara", areas: ["Qalamabad", "Mawar Valley", "Langate", "Sanzippora", "Nowgam Handwara"], speed: "Same-Day / 24h Local Dispatch from Handwara Hub", express: true },
  "193401": { location: "Magam / Kunzer / Tangmarg Gateway", district: "Budgam / Baramulla", areas: ["Magam Main Town", "Kunzer", "Tangmarg Gateway"], speed: "1–2 Business Days • Kashmir Express", express: true },
  "193402": { location: "Tangmarg / Gulmarg", district: "Baramulla", areas: ["Tangmarg Main Chowk", "Gulmarg"], speed: "1–3 Business Days • Kashmir Express", express: true },
  "193403": { location: "Uri Border Town, Baramulla", district: "Baramulla", areas: ["Uri Main Town", "Lagama"], speed: "2–3 Business Days • Priority Express", express: true },
  "193502": { location: "Bandipora Main Town", district: "Bandipora", areas: ["Bandipora Main Town", "Gulshan Chowk", "Kaloosa"], speed: "1–3 Business Days • Kashmir Express", express: true },
  "193503": { location: "Sumbal Town, Bandipora", district: "Bandipora", areas: ["Sumbal Town", "Shadipora"], speed: "1–3 Business Days • Kashmir Express", express: true },
};

export const JK_POSTAL_REGIONS: Record<string, { district: string; speed: string; express: boolean }> = {
  "190": { district: "Srinagar & Central Valley", speed: "1–2 Business Days • Kashmir Express", express: true },
  "191": { district: "Ganderbal & Budgam Districts", speed: "1–2 Business Days • Kashmir Express", express: true },
  "192": { district: "Anantnag, Pulwama, Kulgam & Shopian", speed: "1–2 Business Days • Workshop Direct", express: true },
  "193": { district: "Handwara, Kupwara, Baramulla, Sopore & Bandipora", speed: "1–2 Business Days • North Kashmir Hub", express: true },
  "194": { district: "Leh & Kargil (Ladakh Division)", speed: "3–4 Business Days • Priority Express", express: true },
  "180": { district: "Jammu City & Tawi", speed: "2–3 Business Days • Priority Express", express: true },
  "181": { district: "Samba, Reasi & Katra", speed: "2–3 Business Days • Priority Express", express: true },
  "182": { district: "Udhampur, Ramban, Doda & Kishtwar", speed: "2–3 Business Days • Priority Express", express: true },
  "184": { district: "Kathua & Outer Jammu", speed: "2–3 Business Days • Priority Express", express: true },
  "185": { district: "Rajouri & Poonch", speed: "2–3 Business Days • Priority Express", express: true },
};

export interface SavedDeliveryLocation {
  pincode: string;
  area: string;
  label: string;
  speed: string;
  express: boolean;
}

export interface PincodeLookupResult {
  valid: boolean;
  pincode: string;
  location: string;
  district: string;
  areas: string[];
  speed: string;
  express: boolean;
  codAvailable: boolean;
  shippingFee: number;
  isFreeShipping: boolean;
}

export function resolvePincodeInstant(rawPin: string, orderAmount = 0): PincodeLookupResult {
  const pin = String(rawPin || "").replace(/\D/g, "").slice(0, 6);
  if (!/^\d{6}$/.test(pin)) {
    return {
      valid: false,
      pincode: pin,
      location: "Invalid Pincode",
      district: "",
      areas: [],
      speed: "Enter a valid 6-digit Indian PIN code (e.g. 193221, 190001)",
      express: false,
      codAvailable: false,
      shippingFee: STORE_CONFIG.panIndiaShippingFee,
      isFreeShipping: false,
    };
  }

  const isFree = Number(orderAmount) >= STORE_CONFIG.freeShippingThreshold;
  const known = KASHMIR_PINCODES[pin];
  if (known) {
    return {
      valid: true,
      pincode: pin,
      location: `${known.location} (${pin})`,
      district: known.district || "Kashmir",
      areas: known.areas || [known.location],
      speed: known.speed,
      express: known.express,
      codAvailable: true,
      shippingFee: isFree ? 0 : STORE_CONFIG.standardKashmirShippingFee,
      isFreeShipping: isFree,
    };
  }

  const prefix3 = pin.slice(0, 3);
  const region = JK_POSTAL_REGIONS[prefix3];
  const isJK = pin.startsWith("19") || pin.startsWith("18");
  const isNorthIndia = ["11", "12", "13", "14", "15", "16", "17", "18", "20", "24"].some((p) =>
    pin.startsWith(p)
  );
  const standardFee = isJK
    ? STORE_CONFIG.standardKashmirShippingFee
    : isNorthIndia
    ? STORE_CONFIG.northIndiaShippingFee
    : STORE_CONFIG.panIndiaShippingFee;

  return {
    valid: true,
    pincode: pin,
    location: region ? `${region.district} (${pin})` : isJK ? `Jammu & Kashmir (${pin})` : `Pan-India Delivery (${pin})`,
    district: region?.district || (isJK ? "Jammu & Kashmir" : "Pan-India"),
    areas: [region?.district || (isJK ? "Jammu & Kashmir" : "Standard Courier Zone")],
    speed: region?.speed || (isJK ? "2–3 Business Days • J&K Express" : isNorthIndia ? "3–5 Business Days • Courier" : "4–7 Business Days • Air/Surface"),
    express: isJK,
    codAvailable: true,
    shippingFee: isFree ? 0 : standardFee,
    isFreeShipping: isFree,
  };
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
      const resolved = resolvePincodeInstant(legacyPin);
      const area = localStorage.getItem("selectedDeliveryArea") || resolved.district || resolved.location;
      return {
        pincode: legacyPin,
        area,
        label: `${area.split("/")[0].trim()} ${legacyPin}`,
        speed: resolved.speed,
        express: resolved.express,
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
