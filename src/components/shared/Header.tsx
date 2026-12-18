"use client";

import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Menu,
  X,
  User,
  ShoppingCart,
  ChevronDown,
  Heart,
  LogOut,
  ClipboardList,
  Search,
  Sparkles,
  Loader2,
  Tag,
  Download,
  MapPin,
  Building2,
  Check,
  Camera,
  Mic,
  QrCode,
  Shield,
  Trophy,
} from "lucide-react";
import toast from "react-hot-toast";
import dynamic from "next/dynamic";
import ThemeToggle from "@/components/shared/ThemeToggle";
import ProfileAvatar from "@/components/shared/ProfileAvatar";
import { useCartCount } from "@/components/providers/CartCountProvider";
import { resolveProductImage } from "@/lib/imageHelper";
import ProductImage from "@/components/ProductImage";
import { cachedJson, setCachedJson } from "@/lib/clientCache";
import { useLanguage, LANGUAGES } from "@/context/LanguageContext";
import {
  STORE_CONFIG,
  getSavedLocation,
  type SavedDeliveryLocation,
} from "@/lib/storeConfig";

const VoiceSearchModal = dynamic(
  () => import("@/components/shared/SearchModals").then((m) => m.VoiceSearchModal),
  { ssr: false }
);
const VisualSearchModal = dynamic(
  () => import("@/components/shared/SearchModals").then((m) => m.VisualSearchModal),
  { ssr: false }
);
const QrScannerModal = dynamic(
  () => import("@/components/shared/SearchModals").then((m) => m.QrScannerModal),
  { ssr: false }
);
const NotificationCenter = dynamic(
  () => import("@/components/shared/NotificationCenter"),
  { ssr: false }
);
const PrimeMembershipModal = dynamic(
  () => import("@/components/shared/PrimeMembershipModal"),
  { ssr: false }
);
const RufusAIAssistant = dynamic(
  () => import("@/components/shared/RufusAIAssistant"),
  { ssr: false }
);
const HeaderSideDrawer = dynamic(
  () => import("@/components/shared/HeaderSideDrawer"),
  { ssr: false }
);
const HeaderPincodeModal = dynamic(
  () => import("@/components/shared/HeaderPincodeModal"),
  { ssr: false }
);

const getProfileImageUrl = (profilePic: string | undefined) => {
  if (!profilePic) return null;
  const clean = profilePic.trim().replace(/\\/g, "/");
  if (!clean) return null;
  if (clean.startsWith("http") || clean.startsWith("data:") || clean.startsWith("blob:")) return clean;
  const API_URL = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000").replace(/\/$/, "");
  if (clean.startsWith("/uploads/")) return `${API_URL}${clean}`;
  if (clean.startsWith("uploads/")) return `${API_URL}/${clean}`;
  return `${API_URL}/uploads/${clean.replace(/^\/+/, "")}`;
};

const SEARCH_CATEGORIES = [
  { id: "all", label: "All", matchKey: "all" },
  { id: "cricket", label: "Cricket", matchKey: "cricket" },
  { id: "football", label: "Football", matchKey: "football" },
  { id: "badminton", label: "Badminton", matchKey: "badminton" },
  { id: "gym", label: "Gym & Fitness", matchKey: "gym" },
  { id: "running", label: "Running", matchKey: "running" },
  { id: "wear", label: "Sports Wear", matchKey: "wear" },
  { id: "tennis", label: "Tennis", matchKey: "tennis" },
  { id: "basketball", label: "Basketball", matchKey: "basketball" },
  { id: "volleyball", label: "Volleyball", matchKey: "volleyball" },
  { id: "cycling", label: "Cycling", matchKey: "cycling" },
];

export default function Header() {
  const router = useRouter();
  const pathname = usePathname();
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isSideDrawerOpen, setIsSideDrawerOpen] = useState(false);
  const [isUserMenuOpen, setIsUserMenuOpen] = useState(false);
  const [isLangMenuOpen, setIsLangMenuOpen] = useState(false);
  const { cartCount, cartBump } = useCartCount();
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [user, setUser] = useState<any>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedSearchCat, setSelectedSearchCat] = useState("all");
  const [searchSuggestions, setSearchSuggestions] = useState<any[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [imageError, setImageError] = useState(false);
  const [quickBuyProducts, setQuickBuyProducts] = useState<any[]>([]);
  const [populatedCatText, setPopulatedCatText] = useState<string>("");
  const [storeCategories, setStoreCategories] = useState<
    Array<{ _id: string; name: string; image?: string; subcategories?: string[] }>
  >([]);
  const [categoryCounts, setCategoryCounts] = useState<Record<string, number>>({});
  const [addingCartId, setAddingCartId] = useState<string | null>(null);
  const [isVoiceModalOpen, setIsVoiceModalOpen] = useState(false);
  const [isVisualModalOpen, setIsVisualModalOpen] = useState(false);
  const [isQrModalOpen, setIsQrModalOpen] = useState(false);
  const [isPrimeModalOpen, setIsPrimeModalOpen] = useState(false);
  const [isRufusOpen, setIsRufusOpen] = useState(false);
  const [deliveryLocation, setDeliveryLocation] = useState<SavedDeliveryLocation | null>(null);
  const [isPincodeModalOpen, setIsPincodeModalOpen] = useState(false);
  const [storeSettings, setStoreSettings] = useState<{
    logoUrl?: string;
    announcementText?: string;
  } | null>(null);

  const { language, setLanguage, currentLangOption, t } = useLanguage();

  const userMenuRef = useRef<HTMLDivElement>(null);
  const langMenuRef = useRef<HTMLDivElement>(null);
  const searchContainerRef = useRef<HTMLDivElement>(null);
  const megaMenuRef = useRef<HTMLDivElement>(null);

  const API_URL = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000").replace(/\/$/, "");

  useEffect(() => {
    let isMounted = true;
    const timer = setTimeout(() => {
      cachedJson<any>(`${API_URL}/admin/public/settings`)
        .then((res) => {
          if (isMounted && res?.success && res.data) {
            setStoreSettings(res.data);
          }
        })
        .catch(() => {});
    }, 3000);

    return () => {
      isMounted = false;
      clearTimeout(timer);
    };
  }, [API_URL]);

  useEffect(() => {
    setImageError(false);
  }, [user?.profilePic, user?._id]);

  // Load saved delivery location & listen for updates from Product/Cart pages
  useEffect(() => {
    const syncLoc = () => {
      setDeliveryLocation(getSavedLocation());
    };
    syncLoc();
    window.addEventListener("pincodeUpdated", syncLoc);
    return () => window.removeEventListener("pincodeUpdated", syncLoc);
  }, []);

  // Listen for custom toggleAmazonSideDrawer event from bottom nav
  useEffect(() => {
    const handleDrawer = () => setIsSideDrawerOpen((prev) => !prev);
    window.addEventListener("toggleAmazonSideDrawer", handleDrawer);
    return () => window.removeEventListener("toggleAmazonSideDrawer", handleDrawer);
  }, []);

  // Click outside handlers
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (userMenuRef.current && !userMenuRef.current.contains(event.target as Node)) {
        setIsUserMenuOpen(false);
      }
      if (langMenuRef.current && !langMenuRef.current.contains(event.target as Node)) {
        setIsLangMenuOpen(false);
      }
      if (searchContainerRef.current && !searchContainerRef.current.contains(event.target as Node)) {
        setShowSuggestions(false);
      }
      if (megaMenuRef.current && !megaMenuRef.current.contains(event.target as Node)) {
        setIsMenuOpen(false);
      }
    };
    const handleEsc = (event: KeyboardEvent) => {
      if (event.key === "Escape") setIsMenuOpen(false);
    };
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleEsc);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleEsc);
    };
  }, []);

  // Lock body scroll only when side drawer transitions open/closed
  useEffect(() => {
    if (isSideDrawerOpen) {
      document.body.style.overflow = "hidden";
    } else if (document.body.style.overflow === "hidden") {
      document.body.style.overflow = "";
    }
  }, [isSideDrawerOpen]);

  // Smart search suggestions
  useEffect(() => {
    const query = searchQuery.trim();
    if (query.length < 2) {
      setSearchSuggestions([]);
      setIsSearching(false);
      return;
    }

    setIsSearching(true);
    const timeout = setTimeout(async () => {
      try {
        const catFilter = selectedSearchCat !== "all" ? `&category=${selectedSearchCat}` : "";
        const res = await fetch(`${API_URL}/product/getAll?search=${encodeURIComponent(query)}${catFilter}&limit=6`);
        const data = await res.json();
        if (data.success && data.data) {
          const items = Array.isArray(data.data) ? data.data : data.data.items || [];
          items.forEach((p: any) => {
            if (p?._id) {
              setCachedJson(`${API_URL}/product/get/${p._id}`, { success: true, data: p }, 120_000);
            }
          });
          setSearchSuggestions(items.slice(0, 6));
          setShowSuggestions(true);
        } else {
          setSearchSuggestions([]);
        }
      } catch (err) {
        console.error("Search error:", err);
        setSearchSuggestions([]);
      } finally {
        setIsSearching(false);
      }
    }, 250);

    return () => clearTimeout(timeout);
  }, [searchQuery, selectedSearchCat, API_URL]);

  // Auth checking
  useEffect(() => {
    const checkAuth = () => {
      const token = localStorage.getItem("token");
      const userData = localStorage.getItem("user");

      if (token && userData) {
        try {
          const parsedUser = JSON.parse(userData);
          setUser(parsedUser);
          setIsLoggedIn(true);
          setImageError(false);
        } catch {
          setIsLoggedIn(false);
          setUser(null);
        }
      } else {
        setIsLoggedIn(false);
        setUser(null);
      }
    };

    checkAuth();

    window.addEventListener("authUpdated", checkAuth);
    window.addEventListener("userUpdated", checkAuth);
    return () => {
      window.removeEventListener("authUpdated", checkAuth);
      window.removeEventListener("userUpdated", checkAuth);
    };
  }, [pathname]);

  // Load categories (with subcategories) + quick buy products cleanly for Decathlon-style Mega-Menu
  useEffect(() => {
    let isMounted = true;
    const loadNavData = async () => {
      try {
        const [catRes, prodRes] = await Promise.all([
          cachedJson<{ success: boolean; data: any }>(`${API_URL}/category/all`),
          cachedJson<{ success: boolean; data: any }>(`${API_URL}/product/getAll`),
        ]);
        if (!isMounted) return;
        if (catRes?.success && Array.isArray(catRes.data)) {
          setStoreCategories(catRes.data);
        }
        if (prodRes?.success && prodRes.data) {
          const raw = Array.isArray(prodRes.data) ? prodRes.data : prodRes.data?.items || [];
          const inStock = raw.filter((p: any) => !p?.isArchived && p?.isAvailable !== false && (p?.stock ?? 0) > 0);
          setQuickBuyProducts(inStock.slice(0, 3));
          const counts: Record<string, number> = {};
          const nameList: string[] = [];
          for (const p of inStock) {
            const cName = (typeof p.category === "object" ? p.category?.name : p.category) || "";
            if (cName) {
              const lower = cName.toLowerCase();
              nameList.push(lower);
              counts[lower] = (counts[lower] || 0) + 1;
            }
          }
          setCategoryCounts(counts);
          setPopulatedCatText(nameList.join("|"));
        }
      } catch {
        // silent fallback
      }
    };
    void loadNavData();
    return () => {
      isMounted = false;
    };
  }, [API_URL]);

  const hasPopulatedCategory = (keyword: string) => {
    const key = keyword.toLowerCase();
    if (!populatedCatText) return key === "cricket";
    return populatedCatText.includes(key);
  };

  const visibleSearchCategories = SEARCH_CATEGORIES.filter(
    (c) => c.id === "all" || hasPopulatedCategory(c.matchKey)
  );

  const handleQuickAddToCart = async (productId: string, e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const token = localStorage.getItem("token");
    if (!token) {
      toast.error("Please login to add items to cart");
      router.push("/login");
      return;
    }
    setAddingCartId(productId);
    try {
      const response = await fetch(`${API_URL}/cart/addtoCart/${productId}`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ quantity: 1 }),
      });
      const result = await response.json();
      if (result.success) {
        toast.success("Added to cart!");
        window.dispatchEvent(new Event("cartUpdated"));
      } else {
        toast.error(result.message || "Failed to add to cart");
      }
    } catch {
      toast.error("Failed to add to cart");
    } finally {
      setAddingCartId(null);
    }
  };

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const query = searchQuery.trim();
    if (query) {
      setShowSuggestions(false);
      const catParam = selectedSearchCat !== "all" ? `&category=${selectedSearchCat}` : "";
      router.push(`/products?search=${encodeURIComponent(query)}${catParam}`);
      setIsMenuOpen(false);
    }
  };

  const handleLogout = () => {
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    localStorage.removeItem("cartId");
    setIsLoggedIn(false);
    setUser(null);
    setIsUserMenuOpen(false);
    toast.success("Logged out successfully");
    window.dispatchEvent(new Event("authUpdated"));
    router.push("/login");
  };

  const profileImageUrl = getProfileImageUrl(user?.profilePic);

  // Hide store header on admin routes
  if (pathname?.startsWith("/admin")) {
    return null;
  }

  return (
    <header suppressHydrationWarning className="sticky top-0 z-50 bg-white dark:bg-[#0F172A] border-b border-slate-200 dark:border-slate-800/80 shadow-xs">
      {/* ── Top Announcement Bar (Desktop only, dynamic from /admin/settings; hides legacy Free Express Delivery banner) ── */}
      {storeSettings?.announcementText &&
        !/free express delivery on kashmir orders above/i.test(storeSettings.announcementText) && (
        <div className="hidden lg:flex bg-[#F5F4F5] dark:bg-[#162032] text-[#0F172A] dark:text-slate-200 text-xs font-medium py-1.5 px-4 text-center tracking-wide items-center justify-center gap-2 border-b border-slate-200 dark:border-slate-800">
          <span className="w-1.5 h-1.5 rounded-full bg-[#F97316]" aria-hidden="true" />
          <span>{storeSettings.announcementText}</span>
        </div>
      )}

      {/* ═══════════════════════════════════════════════════════════════════════
          PRIMARY HEADER BAR (Clean White Decathlon-style + Sportify Orange)
      ═══════════════════════════════════════════════════════════════════════ */}
      <div className="bg-white dark:bg-[#0F172A] text-[#0F172A] dark:text-white px-3 sm:px-6 lg:px-8 py-2.5 lg:py-3">
        {/* Compact Mobile Row 1: Responsive Menu Toggle | Logo | Theme | Cart | Account */}
        <div className="flex lg:hidden items-center justify-between gap-2 pb-2">
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={() => setIsSideDrawerOpen((prev) => !prev)}
              aria-expanded={isSideDrawerOpen}
              className="min-w-[42px] min-h-[42px] flex items-center justify-center rounded-xl bg-[#F5F4F5] dark:bg-white/10 hover:bg-slate-200 dark:hover:bg-white/15 border border-slate-200 dark:border-white/15 text-[#0F172A] dark:text-white hover:text-[#F97316] active:scale-95 transition cursor-pointer shrink-0"
              aria-label={isSideDrawerOpen ? "Close navigation menu" : "Open navigation menu"}
            >
              {isSideDrawerOpen ? <X size={20} /> : <Menu size={20} />}
            </button>

            <Link href="/" className="flex items-center gap-2 min-w-0 shrink-0">
              <div className="w-7 h-7 bg-[#F97316] rounded-lg flex items-center justify-center shrink-0">
                <Trophy size={15} className="text-white" />
              </div>
              <span className="font-display text-sm font-bold tracking-tight text-[#0F172A] dark:text-white truncate">
                Sportify<span className="text-[#F97316]">Kashmir</span>
              </span>
            </Link>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <ThemeToggle className="min-w-[40px] min-h-[40px]" />
            <Link
              href="/cart"
              aria-label="Shopping cart"
              className="relative min-w-[40px] min-h-[40px] flex items-center justify-center text-[#0F172A] dark:text-white hover:text-[#F97316] transition rounded-xl"
            >
              <ShoppingCart size={20} />
              <span className={`absolute top-1 right-0.5 bg-[#F97316] text-white text-[10px] font-black rounded-full min-w-[16px] h-4 px-1 flex items-center justify-center leading-none ${cartBump ? "animate-cart-bounce" : ""}`}>
                {cartCount}
              </span>
            </Link>
            <Link
              href={isLoggedIn ? "/profile" : "/login"}
              aria-label={isLoggedIn ? "My account" : "Sign in"}
              className="min-w-[40px] min-h-[40px] flex items-center justify-center text-[#0F172A] dark:text-white hover:text-[#F97316] transition rounded-xl"
            >
              {isLoggedIn && user?.profilePic ? (
                <div className="w-6 h-6 rounded-full overflow-hidden border border-[#F97316] flex items-center justify-center">
                  <ProfileAvatar
                    src={user.profilePic}
                    alt={user.username || "Profile"}
                    apiUrl={API_URL}
                    className="w-full h-full object-cover"
                    fallback={<User size={18} />}
                  />
                </div>
              ) : (
                <User size={20} />
              )}
            </Link>
          </div>
        </div>

        <div className="max-w-[1400px] mx-auto hidden lg:flex items-center justify-between gap-6">
          {/* ── Left: Clean Brand Wordmark ── */}
          <div className="flex items-center gap-4 shrink-0">
            <Link
              href="/"
              className="flex items-center gap-2.5 py-1 rounded-xl shrink-0 group"
            >
              {storeSettings?.logoUrl ? (
                <img
                  src={
                    storeSettings.logoUrl.startsWith("http") || storeSettings.logoUrl.startsWith("data:")
                      ? storeSettings.logoUrl
                      : `${API_URL}${storeSettings.logoUrl}`
                  }
                  alt="Sportify Kashmir"
                  className="h-8 max-w-[150px] object-contain"
                />
              ) : (
                <>
                  <div className="w-8 h-8 bg-[#F97316] rounded-xl flex items-center justify-center transition-transform group-hover:scale-105">
                    <Trophy size={16} className="text-white" />
                  </div>
                  <span className="font-display text-lg font-bold tracking-tight text-[#0F172A] dark:text-white">
                    Sportify<span className="text-[#F97316]">Kashmir</span>
                  </span>
                </>
              )}
            </Link>

            {/* ── Desktop Deliver To Location Button ── */}
            <button
              type="button"
              onClick={() => setIsPincodeModalOpen(true)}
              className="hidden xl:flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#F5F4F5] dark:bg-white/5 hover:bg-slate-200/70 dark:hover:bg-white/10 border border-slate-200 dark:border-white/10 transition text-left cursor-pointer shrink-0"
              aria-label="Choose delivery pincode"
            >
              <MapPin size={15} className="text-[#F97316] shrink-0" />
              <div className="flex flex-col leading-tight">
                <span className="text-[10px] text-slate-500 dark:text-slate-400 font-medium truncate max-w-[120px]">
                  {t("nav.deliverTo", "Deliver to")} {isLoggedIn && user ? (user.username || "You") : STORE_CONFIG.dispatchOrigin.split(",")[0]}
                </span>
                <span className="text-xs font-semibold text-[#0F172A] dark:text-white whitespace-nowrap">
                  {deliveryLocation ? deliveryLocation.label : t("nav.choosePincode", "Enter pincode")}
                </span>
              </div>
            </button>
          </div>

          {/* ── Desktop Search Bar (Clean Decathlon pill) ── */}
          <div className="hidden lg:block flex-1 min-w-0 max-w-xl relative" ref={searchContainerRef}>
            <form onSubmit={handleSearch} className="flex h-10 rounded-full overflow-hidden bg-[#F5F4F5] dark:bg-slate-900 border border-slate-200 dark:border-slate-700">
              {/* Category Select Pill */}
              <div className="relative flex items-center bg-slate-200/60 dark:bg-slate-800 text-[#0F172A] dark:text-slate-200 border-r border-slate-200 dark:border-slate-700 hover:bg-slate-200 transition cursor-pointer">
                <select
                  aria-label="Search category"
                  value={selectedSearchCat}
                  onChange={(e) => setSelectedSearchCat(e.target.value)}
                  className="h-full px-3.5 text-xs font-semibold bg-transparent appearance-none cursor-pointer outline-none pr-6 text-[#0F172A] dark:text-slate-200"
                >
                  {visibleSearchCategories.map((c) => (
                    <option key={c.id} value={c.id} className="text-slate-900 dark:text-white bg-white dark:bg-slate-900">
                      {c.label}
                    </option>
                  ))}
                </select>
                <ChevronDown size={12} className="absolute right-2 text-slate-500 pointer-events-none" />
              </div>

              {/* Input */}
              <input
                id="header-search-desktop"
                name="search"
                type="text"
                aria-label="Search sports products"
                placeholder={t("nav.searchPlaceholder", "Search Kashmir willow bats, gear, balls...")}
                value={searchQuery}
                onFocus={() => {
                  if (searchQuery.trim().length >= 2) setShowSuggestions(true);
                }}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="flex-1 min-w-0 px-3.5 text-sm text-[#0F172A] dark:text-white bg-transparent placeholder-slate-500 outline-none"
              />

              {/* Subtle Utility Search Actions */}
              <div className="flex items-center gap-0.5 px-1.5 bg-transparent text-slate-500 shrink-0">
                <button
                  type="button"
                  onClick={() => setIsVisualModalOpen(true)}
                  className="p-1.5 hover:text-[#F97316] text-slate-500 dark:text-slate-400 transition rounded-lg cursor-pointer"
                  title="Visual Search / AI Lens"
                >
                  <Camera size={16} />
                </button>
                <button
                  type="button"
                  onClick={() => setIsVoiceModalOpen(true)}
                  className="p-1.5 hover:text-[#F97316] text-slate-500 dark:text-slate-400 transition rounded-lg cursor-pointer"
                  title="Voice Search"
                >
                  <Mic size={16} />
                </button>
                <button
                  type="button"
                  onClick={() => setIsQrModalOpen(true)}
                  className="p-1.5 hover:text-[#F97316] text-slate-500 dark:text-slate-400 transition rounded-lg cursor-pointer"
                  title="QR Scanner"
                >
                  <QrCode size={16} />
                </button>
              </div>

              {/* Orange Primary Search Submit Button */}
              <button
                type="submit"
                aria-label="Submit search"
                className="w-11 bg-[#F97316] hover:bg-[#EA580C] text-white flex items-center justify-center transition cursor-pointer shrink-0"
              >
                {isSearching ? <Loader2 size={17} className="animate-spin" /> : <Search size={18} />}
              </button>
            </form>

            {/* Smart Search Suggestions Dropdown */}
            {showSuggestions && searchSuggestions.length > 0 && (
              <div className="absolute left-0 right-0 top-full mt-1 bg-white text-gray-900 rounded-md shadow-2xl border border-gray-200 overflow-hidden z-50">
                <div className="p-2 border-b border-gray-100 bg-gray-50 flex items-center justify-between text-xs text-gray-500 font-semibold px-3">
                  <span>Search Suggestions</span>
                  <span className="text-[11px] font-normal">{searchSuggestions.length} items found</span>
                </div>
                <div className="max-h-80 overflow-y-auto divide-y divide-gray-100">
                  {searchSuggestions.map((item) => {
                    const hasDiscount = item.discount && item.discount > 0;
                    const finalPrice = hasDiscount ? item.price - (item.price * item.discount) / 100 : item.price;

                    return (
                      <Link
                        key={item._id}
                        href={`/product/${item._id}`}
                        onClick={() => setShowSuggestions(false)}
                        className="flex items-center gap-3 p-2.5 hover:bg-orange-50 transition group"
                      >
                        <div className="relative w-10 h-10 rounded-md overflow-hidden bg-gray-50 shrink-0 border border-gray-200 flex items-center justify-center p-1">
                          <ProductImage
                            product={item}
                            alt={item.name}
                            width={40}
                            height={40}
                            className="object-contain"
                          />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-xs font-semibold text-gray-900 truncate group-hover:text-orange-600">
                            {item.name}
                          </p>
                          <div className="flex items-center gap-2 mt-0.5">
                            <span className="text-xs font-bold text-orange-600">
                              ₹{Math.round(finalPrice).toLocaleString("en-IN")}
                            </span>
                            {hasDiscount && (
                              <span className="text-[10px] text-gray-400 line-through">
                                ₹{item.price}
                              </span>
                            )}
                          </div>
                        </div>
                      </Link>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* ── Right Section Actions: User, Orders, Cart, Theme ── */}
          <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
            {/* ── Language Flag & Real Switcher Dropdown (Desktop & Tablet) ── */}
            <div className="relative hidden xl:flex" ref={langMenuRef}>
              <button
                type="button"
                onClick={() => setIsLangMenuOpen(!isLangMenuOpen)}
                className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-white/10 text-xs font-bold text-[#0F172A] dark:text-white cursor-pointer group"
                title="Change language"
              >
                <span className="text-base leading-none">{currentLangOption.flag}</span>
                <span className="tracking-wide uppercase text-[11px] font-black">{currentLangOption.code}</span>
                <ChevronDown size={10} className={`text-slate-500 dark:text-gray-400 group-hover:text-[#F97316] transition-transform ${isLangMenuOpen ? "rotate-180" : ""}`} />
              </button>

              {/* Language Selection Modal Dropdown */}
              {isLangMenuOpen && (
                <div className="absolute right-0 top-full mt-1 w-56 bg-white text-gray-900 rounded-xl shadow-2xl border border-gray-200 py-2 z-50 animate-in fade-in slide-in-from-top-1 duration-150">
                  <div className="px-3 py-1.5 border-b border-gray-100 flex items-center justify-between text-[11px] font-extrabold text-gray-500 uppercase tracking-wider">
                    <span>{t("nav.language", "Select Language")}</span>
                    <span className="text-orange-600 font-bold">4 Available</span>
                  </div>
                  <div className="p-1 space-y-0.5">
                    {LANGUAGES.map((item) => {
                      const isSelected = item.code === language;
                      return (
                        <button
                          key={item.code}
                          type="button"
                          onClick={() => {
                            setLanguage(item.code);
                            setIsLangMenuOpen(false);
                            toast.success(`Language set to ${item.name} (${item.nativeName})`);
                          }}
                          className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-bold transition cursor-pointer ${
                            isSelected
                              ? "bg-orange-50 text-orange-600 border border-orange-200"
                              : "hover:bg-gray-100 text-gray-800"
                          }`}
                        >
                          <div className="flex items-center gap-2.5">
                            <span className="text-base leading-none">{item.flag}</span>
                            <div className="text-left">
                              <p className="leading-tight font-extrabold">{item.name}</p>
                              <span className="text-[10px] text-gray-400 font-normal">{item.nativeName}</span>
                            </div>
                          </div>
                          {isSelected && <Check size={15} className="text-orange-600 shrink-0" />}
                        </button>
                      );
                    })}
                  </div>
                  <div className="mt-1 px-3 py-1.5 bg-gray-50 border-t border-gray-100 text-[10px] text-gray-500 text-center">
                    🇮🇳 Serving Athletes across Kashmir
                  </div>
                </div>
              )}
            </div>

            {/* ── My Account Dropdown (Desktop Only, mobile has 'Account' in bottom nav) ── */}
            <div className="relative hidden lg:block" ref={userMenuRef}>
              <button
                type="button"
                onClick={() => setIsUserMenuOpen(!isUserMenuOpen)}
                className="flex items-center gap-1.5 px-2 py-1 sm:py-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-white/10 text-left cursor-pointer"
                aria-label="My Account"
              >
                {isLoggedIn && user?.profilePic ? (
                  <div className="w-6 h-6 sm:w-7 sm:h-7 rounded-full overflow-hidden border border-[#F97316] shrink-0 flex items-center justify-center">
                    <ProfileAvatar
                      src={user.profilePic}
                      alt={user.username || "Profile"}
                      apiUrl={API_URL}
                      className="w-full h-full object-cover"
                      fallback={<User size={15} className="text-slate-600 dark:text-slate-300" />}
                    />
                  </div>
                ) : (
                  <User size={18} className="text-slate-700 dark:text-gray-300 shrink-0 lg:hidden" />
                )}
                <div className="flex flex-col leading-tight">
                  <span className="text-[10px] sm:text-[11px] text-slate-500 dark:text-gray-300 font-normal truncate max-w-[85px] sm:max-w-[110px]">
                    {isLoggedIn && user ? `Hello, ${user.username || user.email?.split("@")[0]}` : t("nav.helloSignIn", "Hello, Sign in")}
                  </span>
                  <span className="text-[11px] sm:text-xs font-bold text-[#0F172A] dark:text-white flex items-center gap-0.5 whitespace-nowrap">
                    <span>{t("nav.myAccount", "My Account")}</span>
                    <ChevronDown size={10} className={`text-slate-500 dark:text-gray-400 transition-transform ${isUserMenuOpen ? "rotate-180" : ""}`} />
                  </span>
                </div>
              </button>

              {/* Mega Dropdown Menu (mounted lazily only when open) */}
              {isUserMenuOpen && (
              <div
                className="fixed sm:absolute inset-x-2 sm:inset-x-auto sm:right-0 top-14 sm:top-full mt-1 w-auto sm:w-[580px] lg:w-[660px] max-h-[82vh] overflow-y-auto overscroll-contain bg-white text-gray-900 rounded-2xl sm:rounded-lg shadow-2xl border border-gray-200 z-50"
              >
                {/* Top Profile Strip */}
                <div className="px-4 py-2.5 bg-gray-50 border-b border-gray-100 flex items-center justify-between sticky top-0 z-10">
                  <div className="flex items-center gap-2 text-xs text-gray-600">
                    <span>Who is shopping?</span>
                    {isLoggedIn && user ? (
                      <span className="font-bold text-gray-900 flex items-center gap-1.5 truncate max-w-[180px]">
                        <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0" />
                        {user.username || user.email}
                      </span>
                    ) : (
                      <span className="font-medium text-gray-500">Guest</span>
                    )}
                  </div>
                  <Link
                    href={isLoggedIn ? "/profile" : "/login"}
                    onClick={() => setIsUserMenuOpen(false)}
                    className="text-xs font-bold text-orange-600 hover:text-orange-700 hover:underline"
                  >
                    {isLoggedIn ? "Manage Profile ›" : "Sign In ›"}
                  </Link>
                </div>

                {/* 3-Column Grid */}
                <div className="grid grid-cols-1 sm:grid-cols-12 divide-y sm:divide-y-0 sm:divide-x divide-gray-100 p-4 gap-4 text-xs">
                  {/* Col 1: Buy It Again */}
                  <div className="sm:col-span-5 pr-0 sm:pr-2">
                    <div className="flex items-center justify-between pb-1.5 mb-2 border-b border-gray-100">
                      <p className="font-extrabold text-gray-900 uppercase tracking-wider">
                        {t("nav.reorder", "Reorder")}
                      </p>
                      <Link
                        href="/products"
                        onClick={() => setIsUserMenuOpen(false)}
                        className="text-[11px] text-orange-600 font-semibold hover:underline"
                      >
                        View All
                      </Link>
                    </div>
                    <div className="space-y-2.5">
                      {quickBuyProducts.length > 0 ? (
                        quickBuyProducts.map((prod) => (
                          <div
                            key={prod._id}
                            className="flex items-center gap-2.5 p-1.5 rounded-lg hover:bg-gray-50 transition group"
                          >
                            <Link
                              href={`/product/${prod._id}`}
                              onClick={() => setIsUserMenuOpen(false)}
                              className="w-11 h-11 rounded-md bg-gray-50 shrink-0 border border-gray-200 flex items-center justify-center p-1"
                            >
                              <ProductImage
                                product={prod}
                                alt={prod.name}
                                width={44}
                                height={44}
                                className="object-contain"
                              />
                            </Link>
                            <div className="min-w-0 flex-1">
                              <Link
                                href={`/product/${prod._id}`}
                                onClick={() => setIsUserMenuOpen(false)}
                              >
                                <p className="font-semibold text-gray-900 truncate group-hover:text-orange-600">
                                  {prod.name}
                                </p>
                              </Link>
                              <p className="font-bold text-orange-600">
                                ₹{Math.round(prod.discount ? prod.price - (prod.price * prod.discount) / 100 : prod.price).toLocaleString("en-IN")}
                              </p>
                              <button
                                type="button"
                                onClick={(e) => handleQuickAddToCart(prod._id, e)}
                                disabled={addingCartId === prod._id}
                                className="mt-1 px-2.5 py-1 text-[11px] font-bold rounded-lg bg-[#0F172A] hover:bg-[#F97316] hover:text-[#0F172A] text-white transition flex items-center gap-1 cursor-pointer"
                              >
                                {addingCartId === prod._id ? (
                                  <Loader2 size={10} className="animate-spin" />
                                ) : (
                                  <ShoppingCart size={10} />
                                )}
                                <span>Add to cart</span>
                              </button>
                            </div>
                          </div>
                        ))
                      ) : (
                        <div className="text-center py-4 text-gray-400">
                          <span>No past orders yet</span>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Col 2: Quick Links */}
                  <div className="sm:col-span-3 px-0 sm:px-2 pt-2 sm:pt-0">
                    <p className="font-extrabold text-gray-900 uppercase tracking-wider pb-1.5 mb-2 border-b border-gray-100">
                      Quick Links
                    </p>
                    <ul className="space-y-2 font-medium text-gray-700">
                      <li>
                        <Link href="/wishlist" onClick={() => setIsUserMenuOpen(false)} className="hover:text-orange-600 flex items-center gap-1.5">
                          <Heart size={13} className="text-orange-500" />
                          <span>Wishlist</span>
                        </Link>
                      </li>
                      <li>
                        <Link href="/wholesale" onClick={() => setIsUserMenuOpen(false)} className="hover:text-orange-600 flex items-center gap-1.5">
                          <Building2 size={13} className="text-orange-500" />
                          <span>Academy Wholesale</span>
                        </Link>
                      </li>
                      <li>
                        <Link href="/sale" onClick={() => setIsUserMenuOpen(false)} className="hover:text-orange-600 flex items-center gap-1.5">
                          <Tag size={13} className="text-orange-500" />
                          <span>Deals &amp; Sale</span>
                        </Link>
                      </li>
                    </ul>
                  </div>

                  {/* Col 3: My Account */}
                  <div className="sm:col-span-4 pl-0 sm:pl-2 pt-2 sm:pt-0">
                    <p className="font-extrabold text-gray-900 uppercase tracking-wider pb-1.5 mb-2 border-b border-gray-100">
                      {t("nav.myAccount", "My Account")}
                    </p>
                    {isLoggedIn && user ? (
                      <ul className="space-y-2 font-medium text-gray-700">
                        {user?.isAdmin && (
                          <li>
                            <Link href="/admin" onClick={() => setIsUserMenuOpen(false)} className="text-orange-600 font-bold hover:underline">
                              ⭐ Admin Dashboard
                            </Link>
                          </li>
                        )}
                        <li>
                          <Link href="/profile" onClick={() => setIsUserMenuOpen(false)} className="hover:text-orange-600 flex items-center gap-1.5">
                            <User size={13} className="text-gray-500" />
                            <span>{t("nav.myAccount", "My Account")}</span>
                          </Link>
                        </li>
                        <li>
                          <Link href="/orders" onClick={() => setIsUserMenuOpen(false)} className="hover:text-orange-600 flex items-center gap-1.5">
                            <ClipboardList size={13} className="text-gray-500" />
                            <span>My Orders</span>
                          </Link>
                        </li>
                        <li>
                          <Link href="/address" onClick={() => setIsUserMenuOpen(false)} className="hover:text-orange-600 flex items-center gap-1.5">
                            <MapPin size={13} className="text-gray-500" />
                            <span>My Addresses</span>
                          </Link>
                        </li>
                        <li>
                          <button
                            type="button"
                            onClick={() => {
                              setIsUserMenuOpen(false);
                              window.dispatchEvent(new CustomEvent("show-pwa-install"));
                            }}
                            className="text-orange-600 hover:underline flex items-center gap-1.5 cursor-pointer"
                          >
                            <Download size={13} />
                            <span>Install App</span>
                          </button>
                        </li>
                        <li className="pt-2 border-t border-gray-100">
                          <button
                            type="button"
                            onClick={handleLogout}
                            className="text-red-600 hover:text-red-700 font-bold flex items-center gap-1.5 cursor-pointer"
                          >
                            <LogOut size={13} />
                            <span>Sign Out</span>
                          </button>
                        </li>
                      </ul>
                    ) : (
                      <div className="space-y-2">
                        <Link
                          href="/login"
                          onClick={() => setIsUserMenuOpen(false)}
                          className="block w-full py-2.5 bg-[#F97316] hover:bg-[#EA580C] text-[#0F172A] font-bold text-center rounded-xl transition"
                        >
                          Sign In
                        </Link>
                        <p className="text-[11px] text-gray-500 text-center">
                          New customer?{" "}
                          <Link href="/signup" onClick={() => setIsUserMenuOpen(false)} className="text-orange-600 font-bold hover:underline">
                            Start here.
                          </Link>
                        </p>
                      </div>
                    )}
                  </div>
                </div>
              </div>
              )}
            </div>

            {/* ── Notification Center Bell (Desktop & Mobile) ── */}
            <div className="flex items-center">
              <NotificationCenter />
            </div>

            {/* ── Returns & Orders Button (Desktop Only) ── */}
            <Link
              href="/orders"
              className="hidden lg:flex flex-col leading-tight px-2 py-1 sm:py-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-white/10 text-left shrink-0"
              aria-label="Returns and orders"
            >
              <span className="text-[10px] sm:text-[11px] text-slate-500 dark:text-gray-300 font-normal">{t("nav.returnsOrders", "Returns")}</span>
              <span className="text-[11px] sm:text-xs font-bold text-[#0F172A] dark:text-white whitespace-nowrap">&amp; Orders</span>
            </Link>

            {/* ── Cart Button (Desktop Only, mobile has Cart in bottom nav) ── */}
            <Link
              href="/cart"
              className="hidden lg:flex items-center gap-1.5 px-2.5 py-1 sm:py-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-white/10 shrink-0 relative"
              aria-label="Shopping cart"
            >
              <div className="relative">
                <ShoppingCart size={23} className="text-[#0F172A] dark:text-white" />
                <span className={`absolute -top-1.5 left-2.5 bg-[#F97316] text-white text-[10px] sm:text-xs font-black rounded-full h-4 min-w-4 px-1 flex items-center justify-center leading-none shadow-xs ${cartBump ? "animate-cart-bounce" : ""}`}>
                  {cartCount}
                </span>
              </div>
              <span className="hidden sm:inline text-xs font-bold text-[#0F172A] dark:text-white mt-0.5">{t("nav.cart", "Cart")}</span>
            </Link>

            {/* Theme Toggle */}
            <div className="hidden lg:block pl-0.5">
              <ThemeToggle />
            </div>
          </div>
        </div>

        {/* ── Mobile Row 2: Full-Width Search Bar (16px font to prevent zoom) ── */}
        <div className="lg:hidden px-0.5">
          <form onSubmit={handleSearch} className="flex items-center h-11 bg-[#F5F4F5] dark:bg-slate-900 rounded-full overflow-hidden border border-slate-200 dark:border-slate-700 focus-within:ring-2 focus-within:ring-[#F97316] transition">
            <div className="pl-3 pr-1 text-slate-500 flex items-center shrink-0">
              <Search size={18} />
            </div>

            <input
              id="header-search-mobile"
              name="search"
              type="text"
              aria-label="Search sports products"
              placeholder="Search Kashmir willow bats, gear..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="flex-1 min-w-0 px-1.5 text-base text-[#0F172A] dark:text-white placeholder-slate-500 dark:placeholder-slate-400 outline-none bg-transparent"
            />

            <div className="flex items-center gap-0.5 pr-1 shrink-0 text-slate-600">
              <button
                type="button"
                onClick={() => setIsVisualModalOpen(true)}
                className="min-w-[36px] min-h-[36px] flex items-center justify-center hover:text-[#F97316] text-slate-600 rounded-full cursor-pointer"
                aria-label="Visual search"
              >
                <Camera size={17} />
              </button>
              <button
                type="button"
                onClick={() => setIsQrModalOpen(true)}
                className="min-w-[36px] min-h-[36px] flex items-center justify-center hover:text-[#F97316] text-slate-600 rounded-full cursor-pointer"
                aria-label="Scan barcode or QR"
              >
                <QrCode size={17} />
              </button>
            </div>
          </form>
        </div>
      </div>

      {/* Mobile Horizontal Category & Quick Chip Row */}
      <div className="lg:hidden bg-white dark:bg-[#162032] text-[#0F172A] dark:text-white px-3 py-2 border-t border-slate-100 dark:border-slate-800/80 overflow-x-auto scrollbar-none">
        <div className="flex items-center gap-2 whitespace-nowrap">
          <button
            type="button"
            onClick={() => setIsPincodeModalOpen(true)}
            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#F5F4F5] dark:bg-white/10 text-xs font-medium text-[#0F172A] dark:text-slate-200 shrink-0 cursor-pointer hover:bg-slate-200 transition"
          >
            <MapPin size={12} className="text-[#F97316]" />
            <span>{deliveryLocation ? deliveryLocation.label : t("nav.choosePincode", "Enter pincode")}</span>
          </button>
          <Link
            href="/sports"
            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#0F172A] dark:bg-white text-white dark:text-[#0F172A] text-xs font-bold shrink-0"
          >
            All Sports
          </Link>
          {(storeCategories.length > 0
            ? [...storeCategories]
                .sort((a, b) => (categoryCounts[b.name.toLowerCase()] || 0) - (categoryCounts[a.name.toLowerCase()] || 0))
                .slice(0, 3)
            : []
          ).map((cat) => (
            <Link
              key={cat._id}
              href={`/products?category=${encodeURIComponent(cat.name)}`}
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#F5F4F5] dark:bg-white/10 hover:bg-[#F97316] hover:text-white text-xs font-medium text-[#0F172A] dark:text-slate-200 transition shrink-0"
            >
              {cat.image && (
                <span className="w-4 h-4 rounded-full overflow-hidden shrink-0 inline-block relative bg-white">
                  <ProductImage product={cat.image} alt="" fill sizes="16px" className="object-cover" />
                </span>
              )}
              <span>{cat.name}</span>
            </Link>
          ))}
          <Link href="/bat-finder" className="px-3 py-1 rounded-full border border-[#F97316]/60 text-[#EA580C] dark:text-[#F97316] text-xs font-semibold shrink-0">
            Bat Finder
          </Link>
          <Link href="/bundles" className="px-3 py-1 rounded-full bg-[#F5F4F5] dark:bg-white/10 hover:bg-[#F97316] hover:text-white text-xs font-medium text-[#0F172A] dark:text-slate-200 transition shrink-0">
            Bundles
          </Link>
          <Link href="/sale" className="px-3 py-1 rounded-full bg-[#F97316] text-white text-xs font-bold shrink-0">
            Deals
          </Link>
        </div>
      </div>

      {/* ═══════════════════════════════════════════════════════════════════════
          CLEAN DESKTOP SUB-NAVIGATION (Decathlon-Style All Sports + Categories)
      ═══════════════════════════════════════════════════════════════════════ */}
      <div className="relative hidden lg:block" ref={megaMenuRef}>
        <nav aria-label="Primary Store Categories" className="bg-white dark:bg-[#162032] text-[#0F172A] dark:text-white px-6 lg:px-8 py-2 text-[13px] font-medium border-t border-slate-100 dark:border-slate-800/80 overflow-x-auto scrollbar-none">
          <div className="max-w-[1400px] mx-auto flex items-center justify-between gap-6">
            <div className="flex items-center gap-5 whitespace-nowrap">
              {/* Decathlon-style "All Sports" Mega-Menu Trigger */}
              <button
                type="button"
                onClick={() => setIsMenuOpen((prev) => !prev)}
                aria-expanded={isMenuOpen}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg border font-semibold transition cursor-pointer ${
                  isMenuOpen
                    ? "bg-[#F97316] border-[#F97316] text-white"
                    : "bg-[#F5F4F5] dark:bg-white/10 hover:bg-slate-200/80 dark:hover:bg-white/15 border-slate-200 dark:border-white/10 text-[#0F172A] dark:text-white hover:text-[#F97316]"
                }`}
              >
                {isMenuOpen ? <X size={15} /> : <Menu size={15} />}
                <span>All Sports</span>
                <ChevronDown size={13} className={`transition-transform duration-150 ${isMenuOpen ? "rotate-180" : ""}`} />
              </button>

              <span className="h-3.5 w-px bg-slate-200 dark:bg-slate-700" aria-hidden="true" />

              {/* Keep top horizontal bar concise (All Sports dropdown holds every category & subcategory) */}
              {(() => {
                const topCoreCats = [...storeCategories]
                  .filter((c) => {
                    const cnt = categoryCounts[c.name.toLowerCase()] || 0;
                    return cnt > 0 || /^(cricket|football|volleyball)$/i.test(c.name);
                  })
                  .sort((a, b) => {
                    const priority = (n: string) =>
                      /cricket/i.test(n) ? 3 : /football/i.test(n) ? 2 : /volleyball/i.test(n) ? 1 : 0;
                    const diff = priority(b.name) - priority(a.name);
                    if (diff !== 0) return diff;
                    return (categoryCounts[b.name.toLowerCase()] || 0) - (categoryCounts[a.name.toLowerCase()] || 0);
                  })
                  .slice(0, 3);

                if (topCoreCats.length === 0) {
                  return (
                    <>
                      <Link href="/products?search=cricket" className="text-slate-700 dark:text-slate-200 hover:text-[#F97316] transition">
                        {t("nav.cricket", "Cricket")}
                      </Link>
                      {hasPopulatedCategory("football") && (
                        <Link href="/products?search=football" className="text-slate-700 dark:text-slate-200 hover:text-[#F97316] transition">
                          {t("nav.football", "Football")}
                        </Link>
                      )}
                    </>
                  );
                }
                return topCoreCats.map((cat) => (
                  <Link
                    key={cat._id}
                    href={`/products?category=${encodeURIComponent(cat.name)}`}
                    className="text-slate-700 dark:text-slate-200 hover:text-[#F97316] transition font-medium"
                  >
                    {cat.name}
                  </Link>
                ));
              })()}

              <Link href="/bat-finder" className="text-slate-700 dark:text-slate-200 hover:text-[#F97316] transition">
                Bat Finder
              </Link>
              <Link href="/bundles" className="text-slate-700 dark:text-slate-200 hover:text-[#F97316] transition">
                Bundles
              </Link>
              <Link href="/sale" className="text-[#EA580C] dark:text-[#F97316] hover:text-orange-600 font-bold transition">
                Deals
              </Link>
              <Link href="/wholesale" className="text-slate-700 dark:text-slate-200 hover:text-[#F97316] transition">
                {t("nav.wholesale", "Wholesale")}
              </Link>
              <Link href="/blog" className="text-slate-700 dark:text-slate-200 hover:text-[#F97316] transition">
                Guides
              </Link>
            </div>

            {/* Right Quiet Utility: Assistant + Origin */}
            <div className="flex items-center gap-4 shrink-0 whitespace-nowrap">
              <button
                type="button"
                onClick={() => setIsRufusOpen(true)}
                className="flex items-center gap-1.5 text-slate-700 dark:text-slate-200 hover:text-[#F97316] transition cursor-pointer font-medium"
              >
                <Sparkles size={14} className="text-[#F97316]" />
                <span>Ask Assistant</span>
              </button>
              <span className="hidden xl:inline text-xs text-slate-500 dark:text-slate-400 border-l border-slate-200 dark:border-slate-700 pl-4">
                {STORE_CONFIG.shippingPromiseShort}
              </span>
            </div>
          </div>
        </nav>

        {/* Full-Width Decathlon-Style White Mega-Menu Panel */}
        {isMenuOpen && (
          <div
            role="region"
            aria-label="All Sports Mega Menu"
            className="absolute left-0 right-0 top-full bg-white dark:bg-[#0F172A] border-b border-slate-200 dark:border-slate-800 shadow-2xl z-50"
          >
            <div className="max-w-[1400px] mx-auto px-4 sm:px-6 py-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2.5 pb-2.5 mb-3 border-b border-slate-100 dark:border-slate-800">
                <div className="min-w-0">
                  <h3 className="text-sm sm:text-base font-bold text-[#0F172A] dark:text-white">
                    Explore All Sports &amp; Categories
                  </h3>
                  <p className="text-[11px] sm:text-xs text-slate-500 dark:text-slate-400">
                    Browse all categories and subcategories stocked in Handwara &amp; Sangam
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <Link
                    href="/sports"
                    onClick={() => setIsMenuOpen(false)}
                    className="px-3.5 py-1.5 rounded-full bg-[#0F172A] dark:bg-white text-white dark:text-[#0F172A] hover:opacity-90 text-xs font-bold transition whitespace-nowrap"
                  >
                    All Sports
                  </Link>
                  <Link
                    href="/products"
                    onClick={() => setIsMenuOpen(false)}
                    className="px-3.5 py-1.5 rounded-full bg-[#F97316] hover:bg-[#EA580C] text-white text-xs font-bold transition whitespace-nowrap"
                  >
                    Shop All Products
                  </Link>
                  <Link
                    href="/categories"
                    onClick={() => setIsMenuOpen(false)}
                    className="px-3.5 py-1.5 rounded-full bg-[#F5F4F5] dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-[#0F172A] dark:text-white text-xs font-bold transition whitespace-nowrap"
                  >
                    All Categories
                  </Link>
                </div>
              </div>

              <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-2.5 max-h-[72vh] overflow-y-auto pr-1">
                {storeCategories.length > 0 ? (
                  [...storeCategories]
                    .sort((a, b) => {
                      const diff =
                        (categoryCounts[b.name.toLowerCase()] || 0) -
                        (categoryCounts[a.name.toLowerCase()] || 0);
                      return diff !== 0 ? diff : a.name.localeCompare(b.name);
                    })
                    .map((cat) => {
                      const count = categoryCounts[cat.name.toLowerCase()] || 0;
                      const subs = Array.isArray(cat.subcategories) ? cat.subcategories : [];
                      return (
                        <div
                          key={cat._id}
                          className="rounded-xl bg-[#F8FAFC] dark:bg-[#131C2E] border border-slate-200/80 dark:border-slate-800 hover:border-[#F97316]/50 p-2.5 transition flex flex-col justify-between gap-2"
                        >
                          <Link
                            href={`/products?category=${encodeURIComponent(cat.name)}`}
                            onClick={() => setIsMenuOpen(false)}
                            className="flex items-center justify-between gap-2 group"
                          >
                            <span className="flex items-center gap-2 min-w-0">
                              {cat.image && (
                                <span className="w-6 h-6 rounded-md overflow-hidden border border-slate-200 dark:border-slate-700 shrink-0 relative bg-slate-100 dark:bg-slate-800">
                                  <ProductImage
                                    product={cat.image}
                                    alt={cat.name}
                                    fill
                                    sizes="24px"
                                    className="w-full h-full object-cover"
                                  />
                                </span>
                              )}
                              <span className="text-xs sm:text-[13px] font-bold text-[#0F172A] dark:text-white group-hover:text-[#F97316] transition truncate">
                                {cat.name}
                              </span>
                            </span>
                            {count > 0 && (
                              <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200/70 dark:border-slate-700 shrink-0">
                                {count}
                              </span>
                            )}
                          </Link>
                          {subs.length > 0 ? (
                            <div className="flex flex-wrap gap-1">
                              {subs.map((sub) => (
                                <Link
                                  key={sub}
                                  href={`/products?category=${encodeURIComponent(cat.name)}&search=${encodeURIComponent(sub)}`}
                                  onClick={() => setIsMenuOpen(false)}
                                  className="text-[11px] px-2 py-0.5 rounded-md bg-white dark:bg-slate-800/90 border border-slate-200/70 dark:border-slate-700/80 text-slate-700 dark:text-slate-300 hover:bg-[#F97316] hover:text-white hover:border-[#F97316] transition"
                                >
                                  {sub}
                                </Link>
                              ))}
                            </div>
                          ) : (
                            <Link
                              href={`/products?category=${encodeURIComponent(cat.name)}`}
                              onClick={() => setIsMenuOpen(false)}
                              className="text-[11px] text-slate-500 dark:text-slate-400 hover:text-[#F97316] transition block"
                            >
                              Browse all {cat.name} →
                            </Link>
                          )}
                        </div>
                      );
                    })
                ) : (
                  [
                    { label: "Cricket Willow & Bats", href: "/products?search=cricket" },
                    { label: "Football & Team Gear", href: "/products?search=football" },
                    { label: "Badminton & Rackets", href: "/products?search=badminton" },
                    { label: "Gym & Fitness", href: "/products?search=gym" },
                    { label: "Running & Footwear", href: "/products?search=running" },
                    { label: "Sports Wear & Kits", href: "/products?search=wear" },
                  ].map((fallback) => (
                    <div
                      key={fallback.label}
                      className="rounded-xl bg-[#F8FAFC] dark:bg-[#131C2E] border border-slate-200/80 dark:border-slate-800 p-2.5 space-y-1"
                    >
                      <Link
                        href={fallback.href}
                        onClick={() => setIsMenuOpen(false)}
                        className="block text-xs sm:text-[13px] font-bold text-[#0F172A] dark:text-white hover:text-[#F97316] transition"
                      >
                        {fallback.label}
                      </Link>
                      <Link
                        href={fallback.href}
                        onClick={() => setIsMenuOpen(false)}
                        className="text-[11px] text-slate-500 dark:text-slate-400 hover:text-[#F97316] transition block"
                      >
                        Browse gear →
                      </Link>
                    </div>
                  ))
                )}

                {/* Store Quick Links & Collections Card */}
                <div className="rounded-xl bg-orange-50/70 dark:bg-[#131C2E] border border-orange-200/70 dark:border-[#F97316]/30 p-2.5 space-y-1.5">
                  <p className="text-xs sm:text-[13px] font-bold text-[#0F172A] dark:text-white">
                    In The Spotlight
                  </p>
                  <div className="flex flex-wrap gap-1">
                    <Link href="/sale" onClick={() => setIsMenuOpen(false)} className="text-[11px] font-semibold px-2 py-0.5 rounded-md bg-[#F97316] text-white hover:bg-[#EA580C] transition">
                      Deals &amp; Offers
                    </Link>
                    <Link href="/new-arrivals" onClick={() => setIsMenuOpen(false)} className="text-[11px] px-2 py-0.5 rounded-md bg-white dark:bg-slate-800 border border-slate-200/70 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:text-[#F97316] transition">
                      New Arrivals
                    </Link>
                    <Link href="/bat-finder" onClick={() => setIsMenuOpen(false)} className="text-[11px] px-2 py-0.5 rounded-md bg-white dark:bg-slate-800 border border-slate-200/70 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:text-[#F97316] transition">
                      Bat Finder
                    </Link>
                    <Link href="/bundles" onClick={() => setIsMenuOpen(false)} className="text-[11px] px-2 py-0.5 rounded-md bg-white dark:bg-slate-800 border border-slate-200/70 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:text-[#F97316] transition">
                      Combo Bundles
                    </Link>
                    <Link href="/wholesale" onClick={() => setIsMenuOpen(false)} className="text-[11px] px-2 py-0.5 rounded-md bg-white dark:bg-slate-800 border border-slate-200/70 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:text-[#F97316] transition">
                      Wholesale
                    </Link>
                    <Link href="/about" onClick={() => setIsMenuOpen(false)} className="text-[11px] px-2 py-0.5 rounded-md bg-white dark:bg-slate-800 border border-slate-200/70 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:text-[#F97316] transition">
                      Workshop Story
                    </Link>
                    <Link href="/blog" onClick={() => setIsMenuOpen(false)} className="text-[11px] px-2 py-0.5 rounded-md bg-white dark:bg-slate-800 border border-slate-200/70 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:text-[#F97316] transition">
                      Care Guides
                    </Link>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Lazy-Loaded Side Drawer, Pincode Picker, and Search Modals */}
      {isSideDrawerOpen && (
        <HeaderSideDrawer
          isOpen={isSideDrawerOpen}
          onClose={() => setIsSideDrawerOpen(false)}
          isLoggedIn={isLoggedIn}
          user={user}
          populatedCatText={populatedCatText}
          storeCategories={storeCategories}
          onOpenPlusModal={() => setIsPrimeModalOpen(true)}
          onOpenPincodeModal={() => setIsPincodeModalOpen(true)}
          onOpenAssistant={() => setIsRufusOpen(true)}
          onLogout={handleLogout}
        />
      )}
      {isVoiceModalOpen && (
        <VoiceSearchModal
          isOpen={isVoiceModalOpen}
          onClose={() => setIsVoiceModalOpen(false)}
          onTranscript={(text) => {
            setSearchQuery(text);
            router.push(`/products?search=${encodeURIComponent(text)}`);
          }}
        />
      )}
      {isVisualModalOpen && (
        <VisualSearchModal
          isOpen={isVisualModalOpen}
          onClose={() => setIsVisualModalOpen(false)}
        />
      )}
      {isQrModalOpen && (
        <QrScannerModal
          isOpen={isQrModalOpen}
          onClose={() => setIsQrModalOpen(false)}
        />
      )}
      {isPrimeModalOpen && (
        <PrimeMembershipModal
          isOpen={isPrimeModalOpen}
          onClose={() => setIsPrimeModalOpen(false)}
        />
      )}
      {isRufusOpen && (
        <RufusAIAssistant
          isOpen={isRufusOpen}
          onClose={() => setIsRufusOpen(false)}
        />
      )}
      {isPincodeModalOpen && (
        <HeaderPincodeModal
          isOpen={isPincodeModalOpen}
          onClose={() => setIsPincodeModalOpen(false)}
          apiUrl={API_URL}
        />
      )}
    </header>
  );
}
