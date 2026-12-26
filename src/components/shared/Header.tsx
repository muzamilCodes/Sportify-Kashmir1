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
import HeaderSideDrawer from "@/components/shared/HeaderSideDrawer";
import {
  STORE_CONFIG,
  getSavedLocation,
  saveLocationSelection,
  clearSavedLocation,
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
  const mobileSearchRef = useRef<HTMLDivElement>(null);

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

  const currentUserId = user?._id || user?.id ? String(user._id || user.id) : "";

  useEffect(() => {
    setImageError(false);
  }, [user?.profilePic, currentUserId]);

  // Sync delivery location strictly per logged-in user (never show stale/shared Handwara or another user's address)
  useEffect(() => {
    const uid = isLoggedIn && currentUserId ? currentUserId : "";
    if (!uid) {
      setDeliveryLocation(null);
      return;
    }

    const syncLocal = () => {
      setDeliveryLocation(getSavedLocation(uid));
    };

    const syncFromServer = async () => {
      const token = typeof window !== "undefined" ? localStorage.getItem("token") : null;
      if (!token) {
        setDeliveryLocation(null);
        return;
      }
      try {
        const res = await fetch(`${API_URL}/addresses`, {
          headers: { Authorization: `Bearer ${token}` },
          cache: "no-store",
        });
        if (!res.ok) return;
        const json = await res.json();
        const list = Array.isArray(json?.data) ? json.data : [];
        if (list.length === 0) {
          clearSavedLocation(uid);
          setDeliveryLocation(null);
          return;
        }
        const preferred = list.find((a: any) => a.isDefault) || list[0];
        const pin = String(preferred?.pincode || preferred?.postalCode || "")
          .replace(/\D/g, "")
          .slice(0, 6);
        const area = String(preferred?.city || preferred?.district || preferred?.street || "Saved Address")
          .split("/")[0]
          .trim();
        if (/^\d{6}$/.test(pin)) {
          const isJK = pin.startsWith("19") || pin.startsWith("18");
          const loc = {
            pincode: pin,
            area,
            label: `${area} ${pin}`,
            speed: isJK ? "1–3 Business Days • Kashmir Express" : "4–7 Business Days • Courier",
            express: isJK,
            userId: uid,
          };
          setDeliveryLocation(loc);
          saveLocationSelection(loc, uid);
        }
      } catch {
        // Keep current user's cached location if network temporarily fails
      }
    };

    syncLocal();
    void syncFromServer();

    window.addEventListener("pincodeUpdated", syncLocal);
    window.addEventListener("addressesUpdated", syncFromServer);
    return () => {
      window.removeEventListener("pincodeUpdated", syncLocal);
      window.removeEventListener("addressesUpdated", syncFromServer);
    };
  }, [API_URL, isLoggedIn, currentUserId]);

  // Listen for custom toggleAmazonSideDrawer and openSportifyAssistant events from bottom nav
  useEffect(() => {
    const handleDrawer = () => setIsSideDrawerOpen((prev) => !prev);
    const handleAssistant = () => setIsRufusOpen(true);
    window.addEventListener("toggleAmazonSideDrawer", handleDrawer);
    window.addEventListener("openSportifyAssistant", handleAssistant);
    return () => {
      window.removeEventListener("toggleAmazonSideDrawer", handleDrawer);
      window.removeEventListener("openSportifyAssistant", handleAssistant);
    };
  }, []);

  // Click outside & Escape handlers
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (userMenuRef.current && !userMenuRef.current.contains(event.target as Node)) {
        setIsUserMenuOpen(false);
      }
      if (langMenuRef.current && !langMenuRef.current.contains(event.target as Node)) {
        setIsLangMenuOpen(false);
      }
      const inDesktopSearch = searchContainerRef.current?.contains(event.target as Node);
      const inMobileSearch = mobileSearchRef.current?.contains(event.target as Node);
      if (!inDesktopSearch && !inMobileSearch) {
        setShowSuggestions(false);
      }
    };
    const handleEsc = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setIsSideDrawerOpen(false);
        setIsUserMenuOpen(false);
        setIsLangMenuOpen(false);
        setShowSuggestions(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleEsc);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleEsc);
    };
  }, []);

  // Auto-close open menus/drawers whenever the route changes
  useEffect(() => {
    setIsSideDrawerOpen(false);
    setIsUserMenuOpen(false);
    setIsLangMenuOpen(false);
    setShowSuggestions(false);
  }, [pathname]);

  // Lock body scroll while side drawer is open, always restoring on close/unmount
  useEffect(() => {
    if (!isSideDrawerOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prevOverflow;
    };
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
    const win = window as Window & {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };
    let timerId: ReturnType<typeof setTimeout> | undefined;
    let idleId: number | undefined;
    const schedule = () => {
      // Short defer lets homepage SSR cache priming run first and frees main thread during hydration.
      timerId = setTimeout(() => {
        void loadNavData();
      }, 250);
    };
    if (win.requestIdleCallback) {
      idleId = win.requestIdleCallback(schedule, { timeout: 600 });
    } else {
      schedule();
    }
    return () => {
      isMounted = false;
      if (timerId) clearTimeout(timerId);
      if (idleId !== undefined && win.cancelIdleCallback) win.cancelIdleCallback(idleId);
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
    }
  };

  const handleLogout = () => {
    const prevUserId = currentUserId || undefined;
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    localStorage.removeItem("cartId");
    clearSavedLocation(prevUserId);
    setDeliveryLocation(null);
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
        <div className="flex lg:hidden items-center justify-between gap-1.5 pb-2">
          <div className="flex items-center gap-1.5 min-w-0 flex-1">
            <button
              type="button"
              onClick={() => setIsSideDrawerOpen((prev) => !prev)}
              aria-expanded={isSideDrawerOpen}
              aria-controls="mobile-navigation-drawer"
              className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl bg-[#F5F4F5] dark:bg-white/10 hover:bg-slate-200 dark:hover:bg-white/15 border border-slate-200 dark:border-white/15 text-[#0F172A] dark:text-white hover:text-[#F97316] active:scale-95 transition cursor-pointer shrink-0"
              aria-label={isSideDrawerOpen ? "Close navigation menu" : "Open navigation menu"}
            >
              {isSideDrawerOpen ? <X size={20} /> : <Menu size={20} />}
            </button>

            <Link href="/" className="flex items-center gap-1.5 min-w-0">
              <div className="w-7 h-7 bg-[#F97316] rounded-lg flex items-center justify-center shrink-0">
                <Trophy size={15} className="text-white" />
              </div>
              <span className="font-display text-[13px] min-[380px]:text-sm font-bold tracking-tight text-[#0F172A] dark:text-white truncate">
                Sportify<span className="text-[#C2410C] dark:text-[#F97316]">Kashmir</span>
              </span>
            </Link>
          </div>

          <div className="flex items-center gap-0.5 shrink-0">
            <ThemeToggle className="min-w-[40px] min-h-[40px]" />
            <Link
              href="/cart"
              aria-label={cartCount > 0 ? `Cart (${cartCount})` : "Cart"}
              className="relative min-w-[40px] min-h-[40px] flex items-center justify-center text-[#0F172A] dark:text-white hover:text-[#C2410C] transition rounded-xl"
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
                    Sportify<span className="text-[#C2410C] dark:text-[#F97316]">Kashmir</span>
                  </span>
                </>
              )}
            </Link>

            {/* ── Desktop Deliver To Location Button ── */}
            <button
              type="button"
              onClick={() => setIsPincodeModalOpen(true)}
              className="hidden lg:flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#F5F4F5] dark:bg-white/5 hover:bg-slate-200/70 dark:hover:bg-white/10 border border-slate-200 dark:border-white/10 transition text-left cursor-pointer shrink-0 max-w-[190px]"
              aria-label="Choose delivery pincode"
            >
              <MapPin size={15} className="text-[#F97316] shrink-0" />
              <div className="flex flex-col leading-tight min-w-0">
                <span className="text-[10px] text-slate-500 dark:text-slate-400 font-medium truncate max-w-[135px]">
                  {isLoggedIn && user
                    ? `${t("nav.deliverTo", "Deliver to")} ${user.username || "You"}`
                    : t("nav.deliverTo", "Deliver to")}
                </span>
                <span className="text-xs font-semibold text-[#0F172A] dark:text-white whitespace-nowrap truncate max-w-[140px]">
                  {isLoggedIn
                    ? deliveryLocation
                      ? deliveryLocation.label
                      : "Add address"
                    : "Select location"}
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
              aria-label={cartCount > 0 ? `Cart (${cartCount})` : "Cart"}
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
        <div className="lg:hidden px-0.5 relative" ref={mobileSearchRef}>
          <form onSubmit={handleSearch} className="flex items-center h-11 bg-[#F5F4F5] dark:bg-slate-900 rounded-full overflow-hidden border border-slate-200 dark:border-slate-700 focus-within:ring-2 focus-within:ring-[#F97316] transition">
            <div className="pl-3 pr-1 text-slate-500 flex items-center shrink-0">
              <Search size={18} />
            </div>

            <input
              id="header-search-mobile"
              name="search"
              type="text"
              aria-label="Search sports products"
              placeholder="Search bats, balls, gear..."
              value={searchQuery}
              onFocus={() => {
                if (searchQuery.trim().length >= 2) setShowSuggestions(true);
              }}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="flex-1 min-w-0 px-1.5 text-base text-[#0F172A] dark:text-white placeholder-slate-500 dark:placeholder-slate-400 outline-none bg-transparent"
            />

            <div className="flex items-center gap-0.5 shrink-0 text-slate-600 dark:text-slate-300">
              <button
                type="button"
                onClick={() => setIsVisualModalOpen(true)}
                className="min-w-[36px] min-h-[36px] flex items-center justify-center hover:text-[#F97316] rounded-full cursor-pointer"
                aria-label="Visual search"
              >
                <Camera size={17} />
              </button>
              <button
                type="button"
                onClick={() => setIsQrModalOpen(true)}
                className="min-w-[36px] min-h-[36px] flex items-center justify-center hover:text-[#F97316] rounded-full cursor-pointer"
                aria-label="Scan barcode or QR"
              >
                <QrCode size={17} />
              </button>
              <button
                type="submit"
                aria-label="Submit search"
                className="min-w-[40px] h-11 bg-[#F97316] hover:bg-[#EA580C] text-white flex items-center justify-center transition cursor-pointer shrink-0"
              >
                {isSearching ? <Loader2 size={16} className="animate-spin" /> : <Search size={17} />}
              </button>
            </div>
          </form>

          {showSuggestions && searchSuggestions.length > 0 && (
            <div className="absolute left-0 right-0 top-full mt-1.5 bg-white dark:bg-slate-900 text-gray-900 dark:text-white rounded-xl shadow-2xl border border-gray-200 dark:border-slate-700 overflow-hidden z-50">
              <div className="px-3 py-2 border-b border-gray-100 dark:border-slate-800 bg-gray-50 dark:bg-slate-800/70 flex items-center justify-between text-xs text-gray-500 dark:text-slate-300 font-semibold">
                <span>Suggestions</span>
                <span className="text-[11px] font-normal">{searchSuggestions.length} found</span>
              </div>
              <div className="max-h-[55vh] overflow-y-auto overscroll-contain divide-y divide-gray-100 dark:divide-slate-800">
                {searchSuggestions.map((item) => {
                  const hasDiscount = item.discount && item.discount > 0;
                  const finalPrice = hasDiscount ? item.price - (item.price * item.discount) / 100 : item.price;
                  return (
                    <Link
                      key={item._id}
                      href={`/product/${item._id}`}
                      onClick={() => setShowSuggestions(false)}
                      className="flex items-center gap-3 p-2.5 hover:bg-orange-50 dark:hover:bg-slate-800 transition"
                    >
                      <div className="relative w-10 h-10 rounded-md overflow-hidden bg-gray-50 shrink-0 border border-gray-200 flex items-center justify-center p-1">
                        <ProductImage product={item} alt={item.name} width={40} height={40} className="object-contain" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-xs font-semibold truncate">{item.name}</p>
                        <div className="flex items-center gap-2 mt-0.5">
                          <span className="text-xs font-bold text-orange-600">
                            ₹{Math.round(finalPrice).toLocaleString("en-IN")}
                          </span>
                          {hasDiscount && (
                            <span className="text-[10px] text-gray-400 line-through">₹{item.price}</span>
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
      </div>

      {/* Mobile Horizontal Category & Quick Chip Row */}
      <div className="lg:hidden bg-white dark:bg-[#162032] text-[#0F172A] dark:text-white px-3 py-2 border-t border-slate-100 dark:border-slate-800/80 overflow-x-auto scrollbar-none">
        <div className="flex items-center gap-2 whitespace-nowrap">
          <Link
            href="/sports"
            className="inline-flex items-center gap-1.5 min-h-[34px] px-3.5 py-1.5 rounded-full bg-[#0F172A] dark:bg-white text-white dark:text-[#0F172A] text-xs font-bold shrink-0 active:scale-95 transition"
          >
            All Sports
          </Link>
          <button
            type="button"
            onClick={() => setIsPincodeModalOpen(true)}
            className="inline-flex items-center gap-1.5 min-h-[34px] px-3 py-1.5 rounded-full bg-[#F5F4F5] dark:bg-white/10 text-xs font-medium text-[#0F172A] dark:text-slate-200 shrink-0 cursor-pointer hover:bg-slate-200 transition"
          >
            <MapPin size={12} className="text-[#F97316]" />
            <span>
              {isLoggedIn
                ? deliveryLocation
                  ? deliveryLocation.label
                  : "Add address"
                : "Select location"}
            </span>
          </button>
          {(storeCategories.length > 0
            ? [...storeCategories]
                .sort((a, b) => (categoryCounts[b.name.toLowerCase()] || 0) - (categoryCounts[a.name.toLowerCase()] || 0))
                .slice(0, 4)
            : []
          ).map((cat) => (
            <Link
              key={cat._id}
              href={`/products?category=${encodeURIComponent(cat.name)}`}
              className="inline-flex items-center gap-1.5 min-h-[34px] px-3 py-1.5 rounded-full bg-[#F5F4F5] dark:bg-white/10 hover:bg-[#F97316] hover:text-white text-xs font-medium text-[#0F172A] dark:text-slate-200 transition shrink-0"
            >
              {cat.image && (
                <span className="w-4 h-4 rounded-full overflow-hidden shrink-0 inline-block relative bg-white">
                  <ProductImage product={cat.image} alt="" fill disableAspectRatio sizes="16px" className="object-cover" />
                </span>
              )}
              <span>{cat.name}</span>
            </Link>
          ))}
          <Link href="/bat-finder" className="inline-flex items-center min-h-[34px] px-3 py-1.5 rounded-full border border-[#C2410C]/60 text-[#C2410C] dark:text-[#F97316] text-xs font-semibold shrink-0">
            Bat Finder
          </Link>
          <Link href="/bundles" className="inline-flex items-center min-h-[34px] px-3 py-1.5 rounded-full bg-[#F5F4F5] dark:bg-white/10 hover:bg-[#F97316] hover:text-white text-xs font-medium text-[#0F172A] dark:text-slate-200 transition shrink-0">
            Bundles
          </Link>
          <Link href="/sale" className="inline-flex items-center min-h-[34px] px-3.5 py-1.5 rounded-full bg-[#C2410C] text-white text-xs font-bold shrink-0">
            Deals
          </Link>
        </div>
      </div>

      {/* ═══════════════════════════════════════════════════════════════════════
          CLEAN DESKTOP SUB-NAVIGATION (Exact Same Pill Design as Mobile)
      ═══════════════════════════════════════════════════════════════════════ */}
      <div className="relative hidden lg:block">
        <nav aria-label="Primary Store Categories" className="bg-white dark:bg-[#162032] text-[#0F172A] dark:text-white px-6 lg:px-8 py-2 text-xs font-medium border-t border-slate-100 dark:border-slate-800/80 overflow-x-auto scrollbar-none">
          <div className="max-w-[1400px] mx-auto flex items-center justify-between gap-4">
            <div className="flex items-center gap-2 whitespace-nowrap">
              {/* Same clean "All Sports" pill link as mobile — navigates directly to /sports */}
              <Link
                href="/sports"
                className="inline-flex items-center min-h-[34px] px-3.5 py-1.5 rounded-full bg-[#0F172A] dark:bg-white text-white dark:text-[#0F172A] hover:opacity-90 text-xs font-bold shrink-0 active:scale-95 transition"
              >
                All Sports
              </Link>

              {/* Same clean rounded category pills with thumbnails as mobile */}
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
                  .slice(0, 4);

                if (topCoreCats.length === 0) {
                  return (
                    <>
                      <Link href="/products?search=cricket" className="inline-flex items-center min-h-[34px] px-3 py-1.5 rounded-full bg-[#F5F4F5] dark:bg-white/10 hover:bg-[#F97316] hover:text-white text-[#0F172A] dark:text-slate-200 font-medium transition">
                        {t("nav.cricket", "Cricket")}
                      </Link>
                      {hasPopulatedCategory("football") && (
                        <Link href="/products?search=football" className="inline-flex items-center min-h-[34px] px-3 py-1.5 rounded-full bg-[#F5F4F5] dark:bg-white/10 hover:bg-[#F97316] hover:text-white text-[#0F172A] dark:text-slate-200 font-medium transition">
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
                    className="inline-flex items-center gap-1.5 min-h-[34px] px-3 py-1.5 rounded-full bg-[#F5F4F5] dark:bg-white/10 hover:bg-[#F97316] hover:text-white text-[#0F172A] dark:text-slate-200 font-medium transition shrink-0"
                  >
                    {cat.image && (
                      <span className="w-4 h-4 rounded-full overflow-hidden shrink-0 inline-block relative bg-white">
                        <ProductImage product={cat.image} alt="" fill disableAspectRatio sizes="16px" className="object-cover" />
                      </span>
                    )}
                    <span>{cat.name}</span>
                  </Link>
                ));
              })()}

              <Link href="/bat-finder" className="inline-flex items-center min-h-[34px] px-3 py-1.5 rounded-full border border-[#C2410C]/60 text-[#C2410C] dark:text-[#F97316] hover:bg-[#C2410C] hover:text-white font-semibold transition shrink-0">
                Bat Finder
              </Link>
              <Link href="/bundles" className="inline-flex items-center min-h-[34px] px-3 py-1.5 rounded-full bg-[#F5F4F5] dark:bg-white/10 hover:bg-[#F97316] hover:text-white text-[#0F172A] dark:text-slate-200 font-medium transition shrink-0">
                Bundles
              </Link>
              <Link href="/sale" className="inline-flex items-center min-h-[34px] px-3.5 py-1.5 rounded-full bg-[#C2410C] hover:bg-[#9A3412] text-white font-bold transition shrink-0">
                Deals
              </Link>
              <Link href="/wholesale" className="hidden xl:inline-flex items-center min-h-[34px] px-3 py-1.5 rounded-full bg-[#F5F4F5] dark:bg-white/10 hover:bg-[#F97316] hover:text-white text-[#0F172A] dark:text-slate-200 font-medium transition shrink-0">
                {t("nav.wholesale", "Wholesale")}
              </Link>
              <Link href="/blog" className="hidden xl:inline-flex items-center min-h-[34px] px-3 py-1.5 rounded-full bg-[#F5F4F5] dark:bg-white/10 hover:bg-[#F97316] hover:text-white text-[#0F172A] dark:text-slate-200 font-medium transition shrink-0">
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
