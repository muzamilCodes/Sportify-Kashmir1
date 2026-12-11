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

export const TRANSLATIONS: Record<LanguageCode, Record<string, string>> = {
  EN: {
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

    // Home Page Sections
    "home.featured": "Featured Bats & Gear",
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

    // Why Choose Features Grid (matching existing component keys safely)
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
  },

  HI: {
    // Navbar & Header
    "nav.all": "सभी श्रेणियां",
    "nav.kashmirExpress": "कश्मीर डिस्पैच",
    "nav.cricket": "क्रिकेट विलो",
    "nav.football": "फुटबॉल",
    "nav.badminton": "बैडमिंटन",
    "nav.gym": "जिम एवं फिटनेस",
    "nav.buyAgain": "फिर से ऑर्डर करें",
    "nav.reorder": "फिर से ऑर्डर करें",
    "nav.prime": "स्पोर्टिफाई प्लस",
    "nav.plus": "स्पोर्टिफाई प्लस",
    "nav.wholesale": "अकादमी थोक",
    "nav.service": "ग्राहक सहायता",
    "nav.searchPlaceholder": "कश्मीर विलो बैट, बॉल, स्पोर्ट्स गियर खोजें...",
    "nav.deliverTo": "डिलीवरी पिन",
    "nav.choosePincode": "पिनकोड दर्ज करें",
    "nav.helloSignIn": "नमस्ते, साइन इन",
    "nav.accountLists": "मेरा अकाउंट",
    "nav.myAccount": "मेरा अकाउंट",
    "nav.returnsOrders": "ऑर्डर व ट्रैकिंग",
    "nav.cart": "कार्ट",
    "nav.admin": "एडमिन पैनल",
    "nav.signOut": "साइन आउट",
    "nav.manageProfile": "प्रोफ़ाइल प्रबंधित करें",
    "nav.language": "भाषा",
    "nav.freeShippingBanner": "₹999 से ऊपर के ऑर्डर पर मुफ्त शिपिंग",

    // Hero Slides
    "hero.slide1.title": "हस्तनिर्मित कश्मीरी",
    "hero.slide1.highlight": "विलो क्रिकेट बैट",
    "hero.slide1.subtitle": "संगम और अनंतनाग वर्कशॉप में तैयार, हंदवाड़ा, कश्मीर से सीधा डिस्पैच।",
    "hero.slide1.badge": "कश्मीर वर्कशॉप से हस्तनिर्मित",
    "hero.slide1.button": "क्रिकेट बैट खरीदें",

    "hero.slide2.title": "मैच ग्रेड गियर",
    "hero.slide2.highlight": "व अकादमी किट",
    "hero.slide2.subtitle": "₹999 से ऊपर मुफ्त शिपिंग और सटीक स्पेसिफिकेशन के साथ खेल उपकरण।",
    "hero.slide2.badge": "कश्मीर क्लब्स द्वारा भरोसेमंद",
    "hero.slide2.button": "खेल सामान देखें",

    "hero.slide3.title": "नॉकिंग-इन और",
    "hero.slide3.highlight": "मैच तैयारी",
    "hero.slide3.subtitle": "आपकी बल्लेबाजी शैली के अनुसार सही वजन, ग्रेन और हैंडल विकल्प।",
    "hero.slide3.badge": "लेदर और टेनिस बॉल के लिए",
    "hero.slide3.button": "सही बैट चुनें",

    // Home Page Sections
    "home.featured": "विशेष कश्मीरी बैट व गियर",
    "home.featuredBats": "विशेष कश्मीरी क्रिकेट बैट",
    "home.featuredProducts": "विशेष कश्मीरी बैट व गियर",
    "home.featuredSub": "तुरंत भेजने के लिए तैयार स्टॉक उत्पाद",
    "home.specialDeals": "सीमित समय के ऑफर",
    "home.specialDealsSub": "स्टॉक में उपलब्ध उत्पादों पर पारदर्शी बचत",
    "home.recentlyViewed": "हाल ही में देखे गए उत्पाद",
    "home.viewAll": "सभी उत्पाद देखें",
    "home.loadMore": "और उत्पाद लोड करें",
    "home.whyChoose": "स्पोर्टिफाई कश्मीर क्यों चुनें?",
    "home.expressDelivery": "₹999 से ऊपर मुफ्त शिपिंग",
    "home.expressDeliveryDesc": "हंदवाड़ा, कश्मीर से डिस्पैच और घाटी में 1–3 दिन में डिलीवरी।",
    "home.genuineWillow": "हस्तनिर्मित कश्मीरी विलो",
    "home.genuineWillowDesc": "संगम और अनंतनाग वर्कशॉप में तैयार चयनित विलो बैट।",
    "home.securePayments": "UPI, कार्ड और कैश ऑन डिलीवरी",
    "home.securePaymentsDesc": "Razorpay UPI (GPay, PhonePe, Paytm), कार्ड या COD द्वारा भुगतान करें।",
    "home.authenticQuality": "व्हाट्सएप सहायता व 7-दिन रिप्लेसमेंट",
    "home.authenticQualityDesc": "+91 9682645127 पर सीधी मदद और आसान 7-दिन बदलाव।",

    "features.fastDelivery.title": "₹999 से ऊपर मुफ्त शिपिंग",
    "features.fastDelivery.desc": "हंदवाड़ा, कश्मीर से डिस्पैच और घाटी में 1–3 दिन में डिलीवरी।",
    "features.genuineGear.title": "सटीक स्पेसिफिकेशन व पारदर्शी कीमत",
    "features.genuineGear.desc": "स्पष्ट वजन, विलो ग्रेड, ग्रेन जानकारी और साफ बिलिंग।",
    "features.support.title": "व्हाट्सएप विशेषज्ञ सहायता",
    "features.support.desc": "हैंडल साइज, वजन और नॉकिंग सलाह के लिए +91 9682645127 पर जुड़ें।",
    "features.authenticWillow.title": "संगम व अनंतनाग कारीगरी",
    "features.authenticWillow.desc": "सीज़न्ड कश्मीरी विलो बैट 7-दिन की रिप्लेसमेंट गारंटी के साथ।",

    // Product Card
    "product.addToCart": "कार्ट में जोड़ें",
    "product.buyNow": "अभी खरीदें",
    "product.outOfStock": "स्टॉक में नहीं",
    "product.inStock": "स्टॉक में उपलब्ध",
    "product.freeDelivery": "मुफ्त शिपिंग ₹999+",
    "product.off": "छूट",
    "product.noReviews": "अभी कोई समीक्षा नहीं",
    "product.notifyWhatsApp": "WhatsApp पर सूचित करें",

    // Profile & Orders
    "profile.myProfile": "मेरी प्रोफ़ाइल",
    "profile.editProfile": "प्रोफ़ाइल एडिट करें",
    "profile.changePhoto": "फोटो बदलें",
    "profile.addresses": "डिलीवरी पते",
    "profile.orders": "मेरे ऑर्डर",
    "profile.wishlist": "पसंदीदा सूची",
    "profile.settings": "अकाउंट सेटिंग्स",
    "profile.phone": "फ़ोन नंबर",
    "profile.email": "ईमेल पता",
    "profile.city": "शहर / स्थान",
    "profile.save": "सेव करें",

    // Footer
    "footer.about": "स्पोर्टिफाई कश्मीर के बारे में",
    "footer.aboutDesc": "हंदवाड़ा स्थित कश्मीरी विलो क्रिकेट बैट और खेल सामान का भरोसेमंद स्टोर।",
    "footer.quickLinks": "त्वरित लिंक्स",
    "footer.customerService": "ग्राहक सेवा",
    "footer.trackOrder": "ऑर्डर ट्रैक करें",
    "footer.allRights": "सर्वाधिकार सुरक्षित। कश्मीरी खिलाड़ियों के लिए समर्पित।",
  },

  UR: {
    // Navbar & Header
    "nav.all": "تمام زمرے",
    "nav.kashmirExpress": "کشمیر ڈسپیچ",
    "nav.cricket": "کرکٹ ولو",
    "nav.football": "فٹ بال",
    "nav.badminton": "بیڈمنٹن",
    "nav.gym": "جم اور فٹنس",
    "nav.buyAgain": "دوبارہ آرڈر کریں",
    "nav.reorder": "دوبارہ آرڈر کریں",
    "nav.prime": "اسپورٹیفائی پلس",
    "nav.plus": "اسپورٹیفائی پلس",
    "nav.wholesale": "اکیڈمی ہول سیل",
    "nav.service": "کسٹمر سپورٹ",
    "nav.searchPlaceholder": "کشمیر ولو بیٹ، بال، اسپورٹس سامان تلاش کریں...",
    "nav.deliverTo": "ڈیلیوری پن",
    "nav.choosePincode": "پن کوڈ درج کریں",
    "nav.helloSignIn": "ہیلو، لاگ ان کریں",
    "nav.accountLists": "میرا اکاؤنٹ",
    "nav.myAccount": "میرا اکاؤنٹ",
    "nav.returnsOrders": "آرڈرز اور ٹریکنگ",
    "nav.cart": "کارٹ",
    "nav.admin": "ایڈمن پینل",
    "nav.signOut": "سائن آؤٹ",
    "nav.manageProfile": "پروفائل کا انتظام",
    "nav.language": "زبان",
    "nav.freeShippingBanner": "₹999 سے اوپر آرڈرز پر مفت شپنگ",

    // Hero Slides
    "hero.slide1.title": "دستکاری کشمیری",
    "hero.slide1.highlight": "ولو کرکٹ بیٹس",
    "hero.slide1.subtitle": "سنگم اور اننت ناگ ورکشاپس میں تیار، ہندواڑہ، کشمیر سے براہ راست ترسیل۔",
    "hero.slide1.badge": "کشمیر ورکشاپس کی دستکاری",
    "hero.slide1.button": "کرکٹ بیٹ خریدیں",

    "hero.slide2.title": "میچ گریڈ گئیر",
    "hero.slide2.highlight": "اور اکیڈمی کٹس",
    "hero.slide2.subtitle": "₹999 سے اوپر مفت شپنگ اور شفاف تفصیلات کے ساتھ کھیلوں کا سامان۔",
    "hero.slide2.badge": "کشمیر کلبز کا اعتماد",
    "hero.slide2.button": "کھیل سامان دیکھیں",

    "hero.slide3.title": "نوکنگ اور",
    "hero.slide3.highlight": "میچ کی تیاری",
    "hero.slide3.subtitle": "آپ کی بیٹنگ کے مطابق وزن، گرینز اور ہینڈل کے درست انتخاب۔",
    "hero.slide3.badge": "لیدر اور ٹینس بال کے لیے",
    "hero.slide3.button": "اپنا بیٹ تلاش کریں",

    // Home Page Sections
    "home.featured": "نمایاں بیٹس اور سامان",
    "home.featuredBats": "نمایاں کشمیری کرکٹ بیٹس",
    "home.featuredProducts": "نمایاں بیٹس اور سامان",
    "home.featuredSub": "فوری ترسیل کے لیے دستیاب اسٹاک مصنوعات",
    "home.specialDeals": "محدود وقت کی پیشکشیں",
    "home.specialDealsSub": "دستیاب کشمیر ولو اور اسپورٹس گئیر پر شفاف بچت",
    "home.recentlyViewed": "حالیہ دیکھی گئی اشیاء",
    "home.viewAll": "تمام مصنوعات دیکھیں",
    "home.loadMore": "مزید سامان دیکھیں",
    "home.whyChoose": "اسپورٹیفائی کشمیر کیوں منتخب کریں؟",
    "home.expressDelivery": "₹999 سے اوپر مفت شپنگ",
    "home.expressDeliveryDesc": "ہندواڑہ، کشمیر سے ترسیل اور وادی میں 1 تا 3 دن میں ڈیلیوری۔",
    "home.genuineWillow": "دستکاری کشمیری ولو",
    "home.genuineWillowDesc": "سنگم اور اننت ناگ ورکشاپس میں تیار منتخب ولو بیٹس۔",
    "home.securePayments": "UPI، کارڈز اور کیش آن ڈیلیوری",
    "home.securePaymentsDesc": "Razorpay UPI (GPay، PhonePe، Paytm)، کارڈز یا COD کے ذریعے ادائیگی۔",
    "home.authenticQuality": "واٹس ایپ مدد اور 7 دن تبدیلی",
    "home.authenticQualityDesc": "+91 9682645127 پر براہ راست رہنمائی اور آسان 7 دن ریپلیسمنٹ۔",

    "features.fastDelivery.title": "₹999 سے اوپر مفت شپنگ",
    "features.fastDelivery.desc": "ہندواڑہ، کشمیر سے ترسیل اور وادی میں 1 تا 3 کاروباری دن میں ڈیلیوری۔",
    "features.genuineGear.title": "درست تفصیلات اور شفاف قیمت",
    "features.genuineGear.desc": "واضح وزن، ولو گریڈ، گرینز کی معلومات اور شفاف بلنگ۔",
    "features.support.title": "واٹس ایپ ماہر مدد",
    "features.support.desc": "ہینڈل سائز، وزن اور نوکنگ رہنمائی کے لیے +91 9682645127 پر رابطہ کریں۔",
    "features.authenticWillow.title": "سنگم اور اننت ناگ دستکاری",
    "features.authenticWillow.desc": "7 دن کی تبدیلی کی ضمانت کے ساتھ سیزنڈ کشمیر ولو بیٹس۔",

    // Product Card
    "product.addToCart": "کارٹ میں شامل کریں",
    "product.buyNow": "ابھی خریدیں",
    "product.outOfStock": "اسٹاک ختم",
    "product.inStock": "اسٹاک موجود ہے",
    "product.freeDelivery": "مفت شپنگ ₹999+",
    "product.off": "چھوٹ",
    "product.noReviews": "ابھی تک کوئی ریویو نہیں",
    "product.notifyWhatsApp": "واٹس ایپ پر اطلاع پائیں",

    // Profile & Orders
    "profile.myProfile": "میری پروفائل",
    "profile.editProfile": "پروفائل تبدیل کریں",
    "profile.changePhoto": "تصویر تبدیل کریں",
    "profile.addresses": "ڈیلیوری پتے",
    "profile.orders": "میرے آرڈرز",
    "profile.wishlist": "پسندیدہ اشیاء",
    "profile.settings": "اکاؤنٹ سیٹنگز",
    "profile.phone": "فون نمبر",
    "profile.email": "ای میل ایڈریس",
    "profile.city": "شہر / مقام",
    "profile.save": "محفوظ کریں",

    // Footer
    "footer.about": "اسپورٹیفائی کشمیر کے بارے میں",
    "footer.aboutDesc": "ہندواڑہ، کشمیر سے چلنے والا کشمیری ولو کرکٹ بیٹس اور اسپورٹس اسٹور۔",
    "footer.quickLinks": "فوری لنکس",
    "footer.customerService": "کسٹمر سپورٹ",
    "footer.trackOrder": "آرڈر ٹریک کریں",
    "footer.allRights": "جملہ حقوق محفوظ ہیں۔ کشمیری کھلاڑیوں کے لیے تیار کردہ۔",
  },

  KS: {
    // Navbar & Header
    "nav.all": "سٲری کٹیگری",
    "nav.kashmirExpress": "کٔشیٖر ڈِسپیچ",
    "nav.cricket": "کِرکٔٹ ویلو",
    "nav.football": "فُٹ بال",
    "nav.badminton": "بیڈمنٹن",
    "nav.gym": "جِم تہٕ فِٹنیس",
    "nav.buyAgain": "بیٚیہِ خریٖدِو",
    "nav.reorder": "بیٚیہِ خریٖدِو",
    "nav.prime": "سپورٹیفائی پلس",
    "nav.plus": "سپورٹیفائی پلس",
    "nav.wholesale": "اکیڈمی تھوک",
    "nav.service": "خدمت گاہک",
    "nav.searchPlaceholder": "کٔشیٖر ویلو بیٹ، بال، سامان تلاشن کٔریو...",
    "nav.deliverTo": "پُژناوُن پِن",
    "nav.choosePincode": "پِن کوڈ ترٛٲوِو",
    "nav.helloSignIn": "سَلام، لاگ اِن",
    "nav.accountLists": "میٚون کھاتہٕ",
    "nav.myAccount": "میٚون کھاتہٕ",
    "nav.returnsOrders": "آرڈر تہٕ ٹریکنگ",
    "nav.cart": "کارٹ",
    "nav.admin": "ایڈمن پینل",
    "nav.signOut": "لاگ آؤٹ",
    "nav.manageProfile": "پروفائل پربندھ",
    "nav.language": "زبان",
    "nav.freeShippingBanner": "₹999 پیٚٹھٕ مَفت شِپنگ",

    // Hero Slides
    "hero.slide1.title": "اصل کٔشیٖر ہُنٛد",
    "hero.slide1.highlight": "ویلو کِرکٔٹ بیٹ",
    "hero.slide1.subtitle": "سنگم تہٕ اننت ناگ ورکشاپ منٛز تیار، ہندوارہ کٔشیٖر پیٚٹھٕ سؠدھ۔",
    "hero.slide1.badge": "کٔشیٖر ورکشاپ دستکٲری",
    "hero.slide1.button": "کِرکٔٹ بیٹ خریٖدِو",

    "hero.slide2.title": "میچ گریڈ سامان",
    "hero.slide2.highlight": "تہٕ اکیڈمی کِٹ",
    "hero.slide2.subtitle": "₹999 پیٚٹھٕ مَفت شِپنگ تہٕ صاف تفصیلات سٟتؠ کِھلٲڑؠن ہُنٛد سامان۔",
    "hero.slide2.badge": "کٔشیٖر کلبن ہُنٛد اعتماد",
    "hero.slide2.button": "سپورٹس سامان وُچھِو",

    "hero.slide3.title": "نوکنگ تہٕ",
    "hero.slide3.highlight": "میچ تیٲری",
    "hero.slide3.subtitle": "تُہنٛدِس کھیلس مُطابق وزن، گرین تہٕ ہینڈل۔",
    "hero.slide3.badge": "لیدر تہٕ ٹینس بال خٲطرٕ",
    "hero.slide3.button": "بیٹ چُناوِو",

    // Home Page Sections
    "home.featured": "خاص بیٹ تہٕ سامان",
    "home.featuredBats": "خاص کٔشیٖر کِرکٔٹ بیٹ",
    "home.featuredProducts": "خاص بیٹ تہٕ سامان",
    "home.featuredSub": "سِٹاک منٛز دستیاب اصل دستکٲری سامان",
    "home.specialDeals": "خاص آفر تہٕ ڈسکاؤنٹ",
    "home.specialDealsSub": "سِٹاک سامانَس پیٚٹھ صاف تہٕ سؠدھ بچت",
    "home.recentlyViewed": "حال ہی منٛز وُچھِتھ سامان",
    "home.viewAll": "سٲری سامان وُچھِو",
    "home.loadMore": "بیٚیہِ سامان ہاوِو",
    "home.whyChoose": "سپورٹیفائی کٔشیٖر کیازِ چُھناوِو؟",
    "home.expressDelivery": "₹999 پیٚٹھٕ مَفت شِپنگ",
    "home.expressDeliveryDesc": "ہندوارہ کٔشیٖر پیٚٹھٕ ۱ تا ۳ دۄہن منٛز وادی منٛز ڈیلیوری۔",
    "home.genuineWillow": "اصل دستکٲری کٔشیٖر ویلو",
    "home.genuineWillowDesc": "سنگم تہٕ اننت ناگ کاریگرن ہُنٛد تیار کرنہٕ آمُت سامان۔",
    "home.securePayments": "UPI، کارڈ تہٕ کیش آن ڈیلیوری",
    "home.securePaymentsDesc": "GPay، PhonePe، Paytm یا کیش آن ڈیلیوری سٟتؠ ادائیگی۔",
    "home.authenticQuality": "واٹس ایپ مدد تہٕ ۷ دۄہ واپسی",
    "home.authenticQualityDesc": "+91 9682645127 پیٚٹھٕ سؠدھ مدد تہٕ ۷ دۄہن منٛز تبدیلی۔",

    "features.fastDelivery.title": "₹999 پیٚٹھٕ مَفت شِپنگ",
    "features.fastDelivery.desc": "ہندوارہ کٔشیٖر پیٚٹھٕ ۱ تا ۳ دۄہن منٛز وادی منٛز ڈیلیوری۔",
    "features.genuineGear.title": "صاف وزن تہٕ قٟمَت",
    "features.genuineGear.desc": "ویلو گریڈ، گرین، تہٕ قیمت ہٕنٛز پوری جانکٲری۔",
    "features.support.title": "واٹس ایپ ماہر مدد",
    "features.support.desc": "ہینڈل تہٕ وزن ہٕنٛدِس مشورَس خٲطرٕ +91 9682645127 پیٚٹھٕ رابطہٕ کٔریو۔",
    "features.authenticWillow.title": "سنگم تہٕ اننت ناگ دستکٲری",
    "features.authenticWillow.desc": "۷ دۄہن ہٕنٛز واپسی ضمانت سٟتؠ اصل کٔشیٖر ویلو۔",

    // Product Card
    "product.addToCart": "کارٹ منٛز ترٛٲوِو",
    "product.buyNow": "وۄنؠ خریٖدِو",
    "product.outOfStock": "مال ختم",
    "product.inStock": "دستیاب چُھ",
    "product.freeDelivery": "مُفت شِپنگ ₹999+",
    "product.off": "ڈسکاؤنٹ",
    "product.noReviews": "وُنؠ کانٛہہ ریویو نہٕ",
    "product.notifyWhatsApp": "واٹس ایپ پیٚٹھٕ خبر دِیو",

    // Profile & Orders
    "profile.myProfile": "میٚٲنؠ پروفائل",
    "profile.editProfile": "پروفائل بدلاوِو",
    "profile.changePhoto": "فوٹو بدلاوِو",
    "profile.addresses": "ڈیلیوری پتہٕ",
    "profile.orders": "میٚٲنؠ آرڈر",
    "profile.wishlist": "پسندیدہ فِہرِست",
    "profile.settings": "کھاتہٕ سیٹنگز",
    "profile.phone": "فون نَمبر",
    "profile.email": "ای میل ایڈریس",
    "profile.city": "شَہَر / جاے",
    "profile.save": "سیو کٔریو",

    // Footer
    "footer.about": "سپورٹیفائی کٔشیٖر مُتعلق",
    "footer.aboutDesc": "ہندوارہ کٔشیٖر ہُنٛد مَشہوٗر کرکٹ بیٹ تہٕ سپورٹس سٹور۔",
    "footer.quickLinks": "ضروری لنکس",
    "footer.customerService": "گاہک خدمت",
    "footer.trackOrder": "آرڈر ٹریک کٔریو",
    "footer.allRights": "سٲری حقوق محفوظ۔ کٔشیٖر کین کھلاڑین خٲطرٕ۔",
  },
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
  t: (key: string, defaultText?: string) => TRANSLATIONS.EN[key] || defaultText || key,
});

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const [language, setLanguageState] = useState<LanguageCode>("EN");

  useEffect(() => {
    const saved = localStorage.getItem("preferredLanguage") as LanguageCode;
    if (saved && ["EN", "HI", "UR", "KS"].includes(saved)) {
      setLanguageState(saved);
    }
  }, []);

  const setLanguage = (lang: LanguageCode) => {
    setLanguageState(lang);
    localStorage.setItem("preferredLanguage", lang);
    window.dispatchEvent(new Event("languageChanged"));
  };

  const t = (key: string, defaultText?: string): string => {
    const langDict = TRANSLATIONS[language] || TRANSLATIONS.EN;
    const resolved = langDict[key] || TRANSLATIONS.EN[key] || defaultText;
    if (resolved) return resolved;
    // Last-resort humanization so raw dotted keys never reach shoppers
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
