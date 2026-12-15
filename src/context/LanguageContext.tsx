"use client";

import React, { createContext, useContext, useState, useEffect } from "react";
import { STORE_CONFIG } from "@/lib/storeConfig";

export type LanguageCode = "EN" | "HI" | "UR" | "KS";

export interface LanguageOption {
  code: LanguageCode;
  name: string;
  nativeName: string;
  flag: string;
}

export const LANGUAGES: LanguageOption[] = [
  { code: "EN", name: "English", nativeName: "English", flag: "🇮🇳" },
  { code: "HI", name: "Hindi", nativeName: "हिन्दी", flag: "🇮🇳" },
  { code: "UR", name: "Urdu", nativeName: "اردو", flag: "🇮🇳" },
  { code: "KS", name: "Kashmiri", nativeName: "کٲشُر", flag: "🏔️" },
];

export const EN_TRANSLATIONS: Record<string, string> = {
  // Navbar & Header
  "nav.all": "All",
  "nav.kashmirExpress": "Kashmir Dispatch",
  "nav.cricket": "Cricket Willow",
  "nav.football": "Football",
  "nav.badminton": "Badminton",
  "nav.gym": "Gym & Fitness",
  "nav.buyAgain": "Reorder",
  "nav.reorder": "Reorder",
  "nav.prime": "Sportify Plus",
  "nav.plus": "Sportify Plus",
  "nav.wholesale": "Academy Wholesale",
  "nav.service": "Customer Support",
  "nav.searchPlaceholder": "Search Kashmir willow cricket bats, leather balls, grips, sportswear...",
  "nav.deliverTo": "Deliver to",
  "nav.choosePincode": "Enter pincode",
  "nav.helloSignIn": "Hello, Sign in",
  "nav.accountLists": "My Account",
  "nav.myAccount": "My Account",
  "nav.returnsOrders": "Orders & Tracking",
  "nav.cart": "Cart",
  "nav.admin": "Admin Panel",
  "nav.signOut": "Sign Out",
  "nav.manageProfile": "Manage Profile",
  "nav.language": "Language",
  "nav.freeShippingBanner": STORE_CONFIG.shippingPromiseShort,

  // Hero Slides
  "hero.slide1.title": "Handcrafted Kashmir",
  "hero.slide1.highlight": "Willow Cricket Bats",
  "hero.slide1.subtitle": "Hand-selected clefts from Sangam & Anantnag workshops, dispatched from Handwara, Kashmir.",
  "hero.slide1.badge": "Handcrafted in Kashmir Workshops",
  "hero.slide1.button": "Shop Cricket Bats",

  "hero.slide2.title": "Match-Grade Gear",
  "hero.slide2.highlight": "& Academy Kits",
  "hero.slide2.subtitle": "Club & academy sports equipment with transparent specs and free shipping above ₹999.",
  "hero.slide2.badge": "Trusted by Kashmir Clubs",
  "hero.slide2.button": "Explore Sports Gear",

  "hero.slide3.title": "Knock-In, Press",
  "hero.slide3.highlight": "& Match Preparation",
  "hero.slide3.subtitle": "Custom blade weights, grain counts, and toe-guard options tailored to your batting style.",
  "hero.slide3.badge": "Built for Leather & Tennis Ball Play",
  "hero.slide3.button": "Find Your Bat",
  "hero.trust.handcrafted": "100% Handcrafted",
  "hero.trust.replacement": "7-Day Replacement",
  "hero.trust.whatsapp": "WhatsApp Support",

  // Home Page Sections
  "home.featured": "Featured Bats & Gear",
  "home.featuredSports": "Featured Sports Gear",
  "home.featuredBats": "Featured Cricket Bats",
  "home.featuredProducts": "Featured Bats & Gear",
  "home.featuredSub": "In-stock handcrafted bats & trending picks ready to dispatch",
  "home.specialDeals": "Limited Time Offers",
  "home.specialDealsSub": "Honest savings on in-stock Kashmir willow & sports gear",
  "home.recentlyViewed": "Recently Viewed",
  "home.viewAll": "View All Products",
  "home.loadMore": "Load More Products",
  "home.whyChoose": "Why Shop With Sportify Kashmir",
  "home.expressDelivery": STORE_CONFIG.shippingPromiseShort,
  "home.expressDeliveryDesc": "Dispatched from Handwara, Kashmir with 1–3 business day Valley delivery.",
  "home.genuineWillow": "Handcrafted Kashmir Willow",
  "home.genuineWillowDesc": "Selected willow billets finished in Sangam & Anantnag workshops.",
  "home.securePayments": "UPI, Cards & Cash on Delivery",
  "home.securePaymentsDesc": "Pay via Razorpay UPI (GPay, PhonePe, Paytm), Cards or COD.",
  "home.authenticQuality": "Verified Support & 7-Day Returns",
  "home.authenticQualityDesc": "Real WhatsApp assistance (+91 9682645127) and easy 7-day replacement.",

  // Why Choose Features Grid
  "features.fastDelivery.title": STORE_CONFIG.shippingPromiseShort,
  "features.fastDelivery.desc": "Dispatched directly from Handwara, Kashmir with 1–3 day delivery across the Valley.",
  "features.genuineGear.title": "Honest Specs & Pricing",
  "features.genuineGear.desc": "Clear weights, willow grades, grain info, and transparent GST billing.",
  "features.support.title": "WhatsApp Expert Help",
  "features.support.desc": "Direct specialist advice on handle size, weight & knocking-in at +91 9682645127.",
  "features.authenticWillow.title": "Sangam & Anantnag Craft",
  "features.authenticWillow.desc": "Seasoned Kashmir willow bats backed by a 7-day replacement guarantee.",

  // Product Card
  "product.addToCart": "Add to Cart",
  "product.buyNow": "Buy Now",
  "product.outOfStock": "Out of Stock",
  "product.inStock": "In Stock",
  "product.freeDelivery": "Free Shipping ₹999+",
  "product.off": "OFF",
  "product.noReviews": "No reviews yet",
  "product.notifyWhatsApp": "Notify me on WhatsApp",

  // Profile & Orders
  "profile.myProfile": "My Profile",
  "profile.editProfile": "Edit Profile",
  "profile.changePhoto": "Change Photo",
  "profile.addresses": "Delivery Addresses",
  "profile.orders": "My Orders",
  "profile.wishlist": "Wishlist",
  "profile.settings": "Account Settings",
  "profile.phone": "Phone Number",
  "profile.email": "Email Address",
  "profile.city": "City / Location",
  "profile.save": "Save Changes",

  // Footer
  "footer.about": "About Sportify Kashmir",
  "footer.aboutDesc": "Handwara-based Kashmir willow cricket bat & sports store craft-finished in Sangam & Anantnag workshops.",
  "footer.quickLinks": "Quick Links",
  "footer.customerService": "Customer Support",
  "footer.trackOrder": "Track Order",
  "footer.allRights": "All Rights Reserved. Crafted for Kashmir athletes.",
};

interface LanguageContextType {
  language: LanguageCode;
  setLanguage: (lang: LanguageCode) => void;
  currentLangOption: LanguageOption;
  t: (key: string, defaultText?: string) => string;
}

const LanguageContext = createContext<LanguageContextType>({
  language: "EN",
  setLanguage: () => {},
  currentLangOption: LANGUAGES[0],
  t: (key: string, defaultText?: string) => EN_TRANSLATIONS[key] || defaultText || key,
});

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const [language, setLanguageState] = useState<LanguageCode>("EN");
  const [extraDict, setExtraDict] = useState<Record<string, Record<string, string>>>({});

  const loadLocale = async (lang: LanguageCode) => {
    if (lang === "EN" || extraDict[lang]) return;
    try {
      const mod = await import("@/context/translationsExtra");
      setExtraDict(mod.EXTRA_TRANSLATIONS);
    } catch {
      // Fallback safely to English
    }
  };

  useEffect(() => {
    const saved = localStorage.getItem("preferredLanguage") as LanguageCode;
    if (saved && ["HI", "UR", "KS"].includes(saved)) {
      setLanguageState(saved);
      void loadLocale(saved);
    }
  }, []);

  const setLanguage = (lang: LanguageCode) => {
    setLanguageState(lang);
    localStorage.setItem("preferredLanguage", lang);
    if (lang !== "EN") {
      void loadLocale(lang);
    }
    window.dispatchEvent(new Event("languageChanged"));
  };

  const t = (key: string, defaultText?: string): string => {
    const langDict = language === "EN" ? EN_TRANSLATIONS : extraDict[language] || EN_TRANSLATIONS;
    const resolved = langDict[key] || EN_TRANSLATIONS[key] || defaultText;
    if (resolved) return resolved;
    const tail = key.split(".").pop() || key;
    return tail.replace(/([A-Z])/g, " $1").trim();
  };

  const currentLangOption = LANGUAGES.find((l) => l.code === language) || LANGUAGES[0];

  return (
    <LanguageContext.Provider value={{ language, setLanguage, currentLangOption, t }}>
      {children}
    </LanguageContext.Provider>
  );
}

export const useLanguage = () => useContext(LanguageContext);
