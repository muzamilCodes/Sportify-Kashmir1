"use client";

import { Suspense, useMemo, useEffect, useState, useCallback } from "react";
import {
  Grid,
  List,
  Search,
  ChevronDown,
  SlidersHorizontal,
  ChevronLeft,
  ChevronRight,
  LayoutGrid,
  Folder,
  Trophy,
  X,
} from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import toast from "react-hot-toast";
import ProductCard from "@/components/ProductCard";
import { cachedJson, setCachedJson } from "@/lib/clientCache";
import { resolveProductImage } from "@/lib/imageHelper";
import ProductImage from "@/components/ProductImage";

interface Product {
  _id: string;
  name: string;
  description: string;
  price: number;
  discount?: number;
  productImgUrls: string[];
  colors: string[];
  sizes: string[];
  isAvailable: boolean;
  isArchived: boolean;
  category?: { _id: string; name: string } | string | null;
  subcategory?: string;
  brand?: { _id: string; name: string } | string;
  tags?: string[];
  stock: number;
  rating?: number;
  reviewCount?: number;
  batSpecs?: {
    weightRange?: string;
    willowGrade?: string;
    grains?: string;
    handleType?: string;
    batSize?: string;
    pressing?: string;
    ballType?: string;
  };
}

interface Category {
  _id: string;
  name: string;
  image?: string;
  subcategories?: string[];
}

interface Brand {
  _id: string;
  name: string;
  image?: string;
  logo?: string;
}

const ITEMS_PER_PAGE = 20;

function stemWord(word: string): string {
  const lower = word.toLowerCase().trim();
  if (lower.length <= 3) return lower;
  return lower
    .replace(/ies$/, "y")
    .replace(/(ches|shes|xes|zes|sses)$/, (m) => m.slice(0, -2))
    .replace(/s$/, "");
}

function getCategoryIdAndName(cat: Product["category"]): { id: string; name: string } {
  if (!cat) return { id: "", name: "" };
  if (typeof cat === "object") {
    return { id: String(cat._id || ""), name: String(cat.name || "").trim() };
  }
  const str = String(cat).trim();
  const isObjId = /^[0-9a-fA-F]{24}$/.test(str);
  return { id: isObjId ? str : "", name: isObjId ? "" : str };
}

function productMatchesSportCategory(product: Product, categoryFilter: string, allCategories: Category[]): boolean {
  if (categoryFilter === "all") return true;
  const targetLower = categoryFilter.toLowerCase().trim();
  const { id: pCatId, name: pCatName } = getCategoryIdAndName(product.category);
  const pCatLower = pCatName.toLowerCase();

  if (pCatId && pCatId === categoryFilter) return true;
  if (pCatLower && (pCatLower === targetLower || pCatLower.includes(targetLower) || targetLower.includes(pCatLower))) {
    return true;
  }

  // Resolve target category name when categoryFilter is an ObjectId
  const matchedCatObj = allCategories.find((c) => c._id === categoryFilter || c.name.toLowerCase() === targetLower);
  const resolvedName = (matchedCatObj?.name || categoryFilter).toLowerCase().trim();
  if (matchedCatObj && pCatId && pCatId === matchedCatObj._id) return true;

  // Fallback for legacy/unlinked products in MongoDB (e.g. Cricket bats with category: null)
  if (!pCatLower) {
    const text = `${product.name || ""} ${product.subcategory || ""} ${(product.tags || []).join(" ")}`.toLowerCase();
    if (resolvedName === "cricket" && /\b(cricket|willow|bat|stump|wickets?|kashmir willow)\b/.test(text)) {
      return true;
    }
    if (resolvedName === "football" && /\b(football|soccer|shin guard|goalkeeper)\b/.test(text)) {
      return true;
    }
    if (resolvedName === "volleyball" && /\b(volleyball|volley)\b/.test(text)) {
      return true;
    }
    if (resolvedName === "badminton" && /\b(badminton|shuttle|racquet|racket)\b/.test(text)) {
      return true;
    }
  }

  return false;
}

function ProductsContent() {
  const searchParams = useSearchParams();
  const categoryParam = searchParams.get("category");
  const initialSearch = searchParams.get("search") || searchParams.get("q") || "";

  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [brands, setBrands] = useState<Brand[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [retryCount, setRetryCount] = useState(0);
  const [searchTerm, setSearchTerm] = useState(initialSearch);
  const [priceRange, setPriceRange] = useState({ min: 0, max: 50000 });
  const [showFilters, setShowFilters] = useState(false);
  const [showMobileCats, setShowMobileCats] = useState(false);
  const [expandedSidebarCat, setExpandedSidebarCat] = useState<string>(categoryParam || "");
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");
  const [selectedCategory, setSelectedCategory] = useState(categoryParam || "all");
  const [selectedBrand, setSelectedBrand] = useState("all");
  const [selectedSize, setSelectedSize] = useState("all");
  const [selectedColor, setSelectedColor] = useState("all");
  const [minRating, setMinRating] = useState(0);
  const [availability, setAvailability] = useState("all");
  const [willowGrade, setWillowGrade] = useState("all");
  const [ballTypeFilter, setBallTypeFilter] = useState("all");
  const [handleTypeFilter, setHandleTypeFilter] = useState("all");
  const [batSizeFilter, setBatSizeFilter] = useState("all");
  const [weightFilter, setWeightFilter] = useState("all");
  const [sortBy, setSortBy] = useState("newest");
  const [wishlist, setWishlist] = useState<string[]>([]);
  const [currentPage, setCurrentPage] = useState(1);

  const API_URL = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000").replace(/\/$/, "");

  const getImageUrl = useCallback((url: string) => {
    return resolveProductImage(url);
  }, []);

  const calculateDiscountedPrice = useCallback((price: number, discount?: number) => {
    if (discount && discount > 0) {
      return price - (price * discount) / 100;
    }
    return price;
  }, []);

  useEffect(() => {
    let isMounted = true;

    async function loadData() {
      try {
        setLoading(true);
        const [prodRes, catRes, brandRes] = await Promise.all([
          cachedJson<{ success: boolean; data: any }>(`${API_URL}/product/getAll`),
          cachedJson<{ success: boolean; data: any }>(`${API_URL}/category/all`).catch(() => ({ success: false, data: [] })),
          cachedJson<{ success: boolean; data: any }>(`${API_URL}/brand/all`).catch(() => ({ success: false, data: [] })),
        ]);

        if (isMounted) {
          if (prodRes?.success && prodRes.data) {
            const rawList = Array.isArray(prodRes.data) ? prodRes.data : prodRes.data?.items || [];
            rawList.forEach((p: any) => {
              if (p?._id) {
                setCachedJson(`preview:${API_URL}/product/get/${p._id}`, { success: true, data: p }, 120_000);
              }
            });
            const availableProducts = rawList.filter(
              (product: any) => product.isAvailable !== false && !product.isArchived
            );
            setLoadError(null);
            setProducts(availableProducts);
          } else {
            setLoadError("Unable to connect to the store server. Please check your connection or make sure the backend is running.");
          }
          if (catRes?.success && catRes.data) {
            setCategories(Array.isArray(catRes.data) ? catRes.data : catRes.data?.items || []);
          }
          if (brandRes?.success && brandRes.data) {
            setBrands(Array.isArray(brandRes.data) ? brandRes.data : brandRes.data?.items || []);
          }
        }
      } catch (error) {
        console.error("Error loading products data:", error);
        if (isMounted) {
          setLoadError("Unable to connect to the store server. Please check your connection or make sure the backend is running.");
        }
      } finally {
        if (isMounted) setLoading(false);
      }
    }

    loadData();

    const savedWishlist = localStorage.getItem("wishlist");
    if (savedWishlist) {
      try {
        setWishlist(JSON.parse(savedWishlist));
      } catch {
        setWishlist([]);
      }
    }

    return () => {
      isMounted = false;
    };
  }, [API_URL, retryCount]);

  useEffect(() => {
    const currentSearch = searchParams.get("search") || searchParams.get("q") || "";
    const currentCategory = searchParams.get("category") || "all";
    setSearchTerm(currentSearch);
    setSelectedCategory(currentCategory);
    if (currentCategory !== "all") {
      setExpandedSidebarCat(currentCategory);
    }
  }, [searchParams]);

  const syncUrlParams = useCallback(
    (nextCat: string, nextSearch: string) => {
      if (typeof window === "undefined") return;
      const params = new URLSearchParams();
      if (nextCat && nextCat !== "all") params.set("category", nextCat);
      if (nextSearch.trim()) params.set("search", nextSearch.trim());
      const qs = params.toString();
      const nextUrl = qs ? `${window.location.pathname}?${qs}` : window.location.pathname;
      window.history.replaceState(null, "", nextUrl);
    },
    []
  );

  const selectCategory = useCallback(
    (catName: string, subSearch = "") => {
      setSelectedCategory(catName);
      setSearchTerm(subSearch);
      if (catName !== "all") {
        setExpandedSidebarCat(catName);
      }
      syncUrlParams(catName, subSearch);
    },
    [syncUrlParams]
  );

  // Count how many products match each category for sidebar badges
  const categoryCounts = useMemo(() => {
    const map: Record<string, number> = {};
    for (const cat of categories) {
      map[cat.name.toLowerCase()] = products.filter((p) =>
        productMatchesSportCategory(p, cat.name, categories)
      ).length;
    }
    return map;
  }, [categories, products]);

  // High performance memoized filtering & sorting with plural-stem & subcategory matching
  const filteredProducts = useMemo(() => {
    let filtered = products;

    if (selectedCategory !== "all") {
      filtered = filtered.filter((product) =>
        productMatchesSportCategory(product, selectedCategory, categories)
      );
    }

    if (searchTerm.trim()) {
      const q = searchTerm.toLowerCase().trim();
      const rawWords = q.split(/\s+/).filter(Boolean);
      const stemmedWords = rawWords.map(stemWord);

      filtered = filtered.filter((product) => {
        const { name: catName } = getCategoryIdAndName(product.category);
        const brandName =
          typeof product.brand === "object"
            ? product.brand?.name?.toLowerCase() || ""
            : String(product.brand || "").toLowerCase();
        const tags = Array.isArray(product.tags) ? product.tags.join(" ").toLowerCase() : "";
        const specs = product.batSpecs
          ? Object.values(product.batSpecs).join(" ").toLowerCase()
          : "";
        const sub = String(product.subcategory || "").toLowerCase();
        const name = (product.name || "").toLowerCase();
        const desc = (product.description || "").toLowerCase();
        const fullContent = `${name} ${desc} ${sub} ${catName.toLowerCase()} ${brandName} ${tags} ${specs}`;

        // Special cricket bat subcategory disambiguation ("Cricket Bats" -> willow/bat without mistakenly needing plural "bats")
        if (q === "cricket bats" || q === "cricket bat") {
          return /\b(bat|willow)\b/.test(`${name} ${sub} ${tags}`) && !/\btable tennis\b/.test(fullContent);
        }
        if (q === "leather cricket balls" || q === "leather cricket ball") {
          return /\bleather\b/.test(fullContent) && /\bball\b/.test(`${name} ${sub} ${tags}`) && !/\bcricket bat\b/.test(name);
        }
        if (q === "tennis cricket balls" || q === "tennis cricket ball") {
          return /\btennis\b/.test(fullContent) && /\bball\b/.test(`${name} ${sub} ${tags}`);
        }

        // Sport aliases
        if (q === "cricket" || q === "willow") {
          if (/\b(cricket|bat|willow|stump|wicket|leather|ball)\b/.test(fullContent)) return true;
        }
        if (q === "football" || q === "soccer") {
          if (/\b(football|stud|soccer|turf|shin|goalkeeper)\b/.test(fullContent)) return true;
        }
        if (q === "volleyball" || q === "volleyballs") {
          if (/\b(volleyball|volley)\b/.test(fullContent)) return true;
        }
        if (q === "badminton") {
          if (/\b(badminton|racket|shuttle|yonex|lining)\b/.test(fullContent)) return true;
        }
        if (q === "gym" || q === "fitness") {
          if (/\b(gym|fitness|dumbbell|weight|bench|workout|yoga|mat)\b/.test(fullContent)) return true;
        }

        return stemmedWords.every(
          (sw, idx) => fullContent.includes(rawWords[idx]) || fullContent.includes(sw)
        );
      });
    }

    if (selectedBrand !== "all") {
      filtered = filtered.filter((product) =>
        typeof product.brand === "object"
          ? product.brand?._id === selectedBrand
          : product.brand === selectedBrand
      );
    }

    if (selectedSize !== "all") {
      filtered = filtered.filter((product) => product.sizes?.includes(selectedSize));
    }

    if (selectedColor !== "all") {
      filtered = filtered.filter((product) => product.colors?.includes(selectedColor));
    }

    if (minRating > 0) {
      filtered = filtered.filter((product) => (product.rating || 0) >= minRating);
    }

    if (availability === "in-stock") {
      filtered = filtered.filter((product) => product.stock > 0 && product.isAvailable);
    } else if (availability === "out-of-stock") {
      filtered = filtered.filter((product) => product.stock === 0 || !product.isAvailable);
    }

    if (priceRange.min > 0 || priceRange.max < 50000) {
      filtered = filtered.filter(
        (product) => product.price >= priceRange.min && product.price <= priceRange.max
      );
    }

    if (willowGrade !== "all") {
      filtered = filtered.filter((p) => {
        const g = (p.batSpecs?.willowGrade || `${p.name} ${p.description || ""}`).toLowerCase();
        return g.includes(willowGrade.toLowerCase());
      });
    }

    if (ballTypeFilter !== "all") {
      filtered = filtered.filter((p) => {
        const b = (p.batSpecs?.ballType || `${p.name} ${p.description || ""}`).toLowerCase();
        return b.includes(ballTypeFilter.toLowerCase()) || b.includes("both");
      });
    }

    if (handleTypeFilter !== "all") {
      filtered = filtered.filter((p) => {
        const h = (p.batSpecs?.handleType || `${p.name} ${p.description || ""}`).toLowerCase();
        return h.includes(handleTypeFilter.toLowerCase());
      });
    }

    if (batSizeFilter !== "all") {
      filtered = filtered.filter((p) => {
        const s = `${p.batSpecs?.batSize || ""} ${(p.sizes || []).join(" ")} ${p.name}`.toLowerCase();
        return s.includes(batSizeFilter.toLowerCase());
      });
    }

    if (weightFilter !== "all") {
      filtered = filtered.filter((p) => {
        const wText = (p.batSpecs?.weightRange || `${p.name} ${p.description || ""}`).toLowerCase();
        const match = wText.match(/(\d{3,4})\s*g/);
        const grams = match ? Number(match[1]) : 0;
        if (weightFilter === "light") return grams > 0 ? grams < 1160 : wText.includes("light");
        if (weightFilter === "medium") return grams > 0 ? grams >= 1160 && grams <= 1220 : true;
        if (weightFilter === "heavy") return grams > 0 ? grams > 1220 : wText.includes("heavy");
        return true;
      });
    }

    const sorted = [...filtered];
    switch (sortBy) {
      case "price-low":
        sorted.sort(
          (a, b) =>
            calculateDiscountedPrice(a.price, a.discount) -
            calculateDiscountedPrice(b.price, b.discount)
        );
        break;
      case "price-high":
        sorted.sort(
          (a, b) =>
            calculateDiscountedPrice(b.price, b.discount) -
            calculateDiscountedPrice(a.price, a.discount)
        );
        break;
      case "discount":
        sorted.sort((a, b) => (b.discount || 0) - (a.discount || 0));
        break;
      case "newest":
      default:
        sorted.sort((a, b) => b._id?.localeCompare(a._id) || 0);
        break;
    }

    return sorted;
  }, [
    products,
    categories,
    searchTerm,
    selectedCategory,
    selectedBrand,
    selectedSize,
    selectedColor,
    minRating,
    availability,
    willowGrade,
    ballTypeFilter,
    handleTypeFilter,
    batSizeFilter,
    weightFilter,
    priceRange,
    sortBy,
    calculateDiscountedPrice,
  ]);

  useEffect(() => {
    setCurrentPage(1);
  }, [
    searchTerm,
    selectedCategory,
    selectedBrand,
    selectedSize,
    selectedColor,
    minRating,
    availability,
    willowGrade,
    ballTypeFilter,
    handleTypeFilter,
    batSizeFilter,
    weightFilter,
    priceRange,
    sortBy,
  ]);

  const totalPages = Math.ceil(filteredProducts.length / ITEMS_PER_PAGE) || 1;
  const paginatedProducts = useMemo(() => {
    const start = (currentPage - 1) * ITEMS_PER_PAGE;
    return filteredProducts.slice(start, start + ITEMS_PER_PAGE);
  }, [filteredProducts, currentPage]);

  const suggestions = useMemo(() => {
    if (searchTerm.trim().length < 2) return [];
    const q = searchTerm.toLowerCase();
    return products.filter((product) => product.name.toLowerCase().includes(q)).slice(0, 4);
  }, [products, searchTerm]);

  const handleAddToCart = useCallback(
    async (productId: string, e: React.MouseEvent) => {
      e.preventDefault();
      e.stopPropagation();
      try {
        const token = localStorage.getItem("token");
        if (!token) {
          toast.error("Please login first");
          window.location.href = "/login";
          return;
        }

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
      }
    },
    [API_URL]
  );

  const toggleWishlist = useCallback((productId: string, e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setWishlist((prev) => {
      let updated: string[];
      if (prev.includes(productId)) {
        updated = prev.filter((id) => id !== productId);
        toast.success("Removed from wishlist");
      } else {
        updated = [...prev, productId];
        toast.success("Added to wishlist");
      }
      localStorage.setItem("wishlist", JSON.stringify(updated));
      return updated;
    });
  }, []);

  const clearFilters = useCallback(() => {
    setSearchTerm("");
    setSelectedCategory("all");
    setExpandedSidebarCat("");
    setSelectedBrand("all");
    setSelectedSize("all");
    setSelectedColor("all");
    setMinRating(0);
    setAvailability("all");
    setWillowGrade("all");
    setBallTypeFilter("all");
    setHandleTypeFilter("all");
    setBatSizeFilter("all");
    setWeightFilter("all");
    setPriceRange({ min: 0, max: 50000 });
    setSortBy("newest");
    setCurrentPage(1);
    syncUrlParams("all", "");
  }, [syncUrlParams]);

  const sortOptions = [
    { value: "newest", label: "Latest Arrivals" },
    { value: "price-low", label: "Price: Low to High" },
    { value: "price-high", label: "Price: High to Low" },
    { value: "discount", label: "Biggest Discount" },
  ];

  const renderCategoriesSidebarContent = () => (
    <div className="space-y-1.5">
      <button
        type="button"
        onClick={() => selectCategory("all", "")}
        className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl text-xs sm:text-[13px] transition cursor-pointer ${
          selectedCategory === "all" && !searchTerm.trim()
            ? "bg-orange-50 dark:bg-[#F97316]/15 text-[#EA580C] dark:text-[#F97316] font-bold border border-orange-200 dark:border-[#F97316]/30"
            : "text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800/70 font-medium"
        }`}
      >
        <span className="flex items-center gap-2.5">
          <LayoutGrid size={15} className="shrink-0 text-[#F97316]" />
          <span>All Categories</span>
        </span>
        <span className="text-[11px] font-semibold px-1.5 py-0.5 rounded-full bg-white/80 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
          {products.length}
        </span>
      </button>

      {categories.map((cat) => {
        const isCatActive =
          selectedCategory.toLowerCase() === cat.name.toLowerCase() || selectedCategory === cat._id;
        const isExpanded =
          expandedSidebarCat.toLowerCase() === cat.name.toLowerCase() || expandedSidebarCat === cat._id;
        const subs = Array.isArray(cat.subcategories) ? cat.subcategories : [];
        const count = categoryCounts[cat.name.toLowerCase()] || 0;
        const catThumb =
          cat.image ||
          products.find((p) => productMatchesSportCategory(p, cat.name, categories))?.productImgUrls?.[0] ||
          "";

        return (
          <div key={cat._id} className="space-y-1">
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => {
                  selectCategory(cat.name, "");
                  setExpandedSidebarCat((prev) =>
                    prev.toLowerCase() === cat.name.toLowerCase() && isCatActive ? "" : cat.name
                  );
                }}
                className={`flex-1 flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-xs sm:text-[13px] transition cursor-pointer text-left ${
                  isCatActive && !searchTerm.trim()
                    ? "bg-orange-50 dark:bg-[#F97316]/15 text-[#EA580C] dark:text-[#F97316] font-bold"
                    : isCatActive
                    ? "text-[#EA580C] dark:text-[#F97316] font-semibold bg-orange-50/50 dark:bg-[#F97316]/10"
                    : "text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800/70 font-medium"
                }`}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  {catThumb ? (
                    <span className="w-6 h-6 rounded-md overflow-hidden border border-slate-200 dark:border-slate-700 shrink-0 relative bg-white">
                      <ProductImage
                        product={catThumb}
                        alt=""
                        fill
                        sizes="24px"
                        className="w-full h-full object-cover"
                      />
                    </span>
                  ) : subs.length > 0 ? (
                    <Trophy size={14} className="shrink-0 text-slate-500" />
                  ) : (
                    <Folder size={14} className="shrink-0 text-slate-400" />
                  )}
                  <span className="truncate">{cat.name}</span>
                </span>
                <span className="flex items-center gap-1.5 shrink-0">
                  {count > 0 && (
                    <span className="text-[10px] font-semibold text-slate-500 dark:text-slate-400">
                      {count}
                    </span>
                  )}
                  {subs.length > 0 && (
                    <ChevronRight
                      size={14}
                      className={`text-slate-400 transition-transform duration-150 ${
                        isExpanded ? "rotate-90 text-[#F97316]" : ""
                      }`}
                    />
                  )}
                </span>
              </button>
            </div>

            {isExpanded && subs.length > 0 && (
              <div className="pl-7 pr-1 py-1 space-y-1 border-l-2 border-orange-100 dark:border-slate-800 ml-4">
                {subs.map((sub) => {
                  const isSubActive =
                    isCatActive && searchTerm.trim().toLowerCase() === sub.toLowerCase();
                  return (
                    <button
                      key={sub}
                      type="button"
                      onClick={() => selectCategory(cat.name, sub)}
                      className={`w-full text-left px-2.5 py-1.5 rounded-lg text-xs transition cursor-pointer block ${
                        isSubActive
                          ? "bg-[#F97316] text-white font-bold"
                          : "text-slate-600 dark:text-slate-300 hover:text-[#EA580C] hover:bg-orange-50/60 dark:hover:bg-slate-800"
                      }`}
                    >
                      {sub}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );

  const hasActiveChips =
    selectedCategory !== "all" ||
    Boolean(searchTerm.trim()) ||
    selectedBrand !== "all" ||
    willowGrade !== "all" ||
    ballTypeFilter !== "all" ||
    priceRange.min > 0 ||
    priceRange.max < 50000;

  return (
    <div className="sk-page-shell bg-[#FAFAF9] dark:bg-[#0B1120] min-h-screen">
      <div className="container max-w-[1400px] mx-auto px-3 sm:px-6 lg:px-8 py-5 sm:py-8">
        <div className="flex flex-col lg:flex-row gap-6 items-start">
          {/* ─── Left Categories Sidebar (Matches clean white shop layout) ─── */}
          <aside
            aria-label="Product categories sidebar"
            className="w-full lg:w-[260px] shrink-0"
          >
            {/* Mobile Toggle Header */}
            <button
              type="button"
              onClick={() => setShowMobileCats((prev) => !prev)}
              className="lg:hidden w-full flex items-center justify-between px-4 py-3 bg-white dark:bg-[#131C2E] border border-slate-200 dark:border-slate-800 rounded-2xl text-sm font-bold text-[#0F172A] dark:text-white shadow-xs mb-2 cursor-pointer"
            >
              <span className="flex items-center gap-2">
                <LayoutGrid size={16} className="text-[#F97316]" />
                <span>
                  Categories{selectedCategory !== "all" ? `: ${selectedCategory}` : ""}
                </span>
              </span>
              <ChevronDown
                size={16}
                className={`transition-transform ${showMobileCats ? "rotate-180" : ""}`}
              />
            </button>

            <div
              className={`${
                showMobileCats ? "block" : "hidden"
              } lg:block bg-white dark:bg-[#131C2E] border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-xs lg:sticky lg:top-28 max-h-[75vh] overflow-y-auto`}
            >
              <h2 className="text-[11px] font-extrabold uppercase tracking-[0.1em] text-slate-500 dark:text-slate-400 px-1 mb-3">
                Categories
              </h2>
              {renderCategoriesSidebarContent()}
            </div>
          </aside>

          {/* ─── Right Main Products Area ─── */}
          <div className="flex-1 min-w-0 w-full">
            {/* Compact Top Toolbar */}
            <div className="bg-white dark:bg-[#131C2E] rounded-2xl border border-slate-200 dark:border-slate-800 p-4 mb-5 shadow-xs space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300">
                  Showing{" "}
                  <span className="font-bold text-[#0F172A] dark:text-white">
                    {filteredProducts.length > 0 ? paginatedProducts.length : 0}
                  </span>{" "}
                  of{" "}
                  <span className="font-bold text-[#0F172A] dark:text-white">
                    {filteredProducts.length}
                  </span>{" "}
                  products
                </p>

                <div className="flex flex-wrap items-center gap-2">
                  {/* Inline Quick Search */}
                  <div className="relative flex-1 sm:w-56 min-w-[140px]">
                    <label htmlFor="products-search-input" className="sr-only">
                      Search products
                    </label>
                    <Search
                      className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                      size={15}
                    />
                    <input
                      id="products-search-input"
                      type="text"
                      placeholder="Search bats, balls, gear..."
                      value={searchTerm}
                      onChange={(e) => setSearchTerm(e.target.value)}
                      className="w-full pl-8 pr-3 py-2 text-base sm:text-sm bg-[#F5F4F5] dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-[#F97316] text-[#0F172A] dark:text-white outline-none"
                    />
                    {suggestions.length > 0 && (
                      <div className="absolute left-0 right-0 top-full mt-2 z-30 overflow-hidden rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 shadow-xl divide-y divide-slate-100 dark:divide-slate-700">
                        {suggestions.map((product) => (
                          <Link
                            key={product._id}
                            href={`/product/${product._id}`}
                            className="flex items-center gap-2.5 px-3 py-2 hover:bg-orange-50 dark:hover:bg-slate-700 transition"
                          >
                            <div className="relative h-8 w-8 rounded-md overflow-hidden shrink-0 bg-[#F5F4F5]">
                              <ProductImage
                                product={product}
                                alt={product.name}
                                width={32}
                                height={32}
                                className="object-cover"
                              />
                            </div>
                            <span className="min-w-0 flex-1 truncate text-xs font-medium text-[#0F172A] dark:text-white">
                              {product.name}
                            </span>
                          </Link>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Sort By */}
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-slate-500 hidden sm:inline">Sort by</span>
                    <div className="relative">
                      <select
                        id="products-sort-select"
                        value={sortBy}
                        onChange={(e) => setSortBy(e.target.value)}
                        aria-label="Sort products"
                        className="appearance-none pl-3 pr-8 py-2 text-xs sm:text-sm border border-slate-200 dark:border-slate-700 rounded-xl bg-white dark:bg-slate-800 text-[#0F172A] dark:text-white focus:ring-2 focus:ring-[#F97316] cursor-pointer font-medium"
                      >
                        {sortOptions.map((option) => (
                          <option key={option.value} value={option.value}>
                            {option.label}
                          </option>
                        ))}
                      </select>
                      <ChevronDown
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-500 pointer-events-none"
                        size={14}
                      />
                    </div>
                  </div>

                  {/* View Mode Toggle */}
                  <div
                    className="flex gap-1 border border-slate-200 dark:border-slate-700 rounded-xl p-1 bg-white dark:bg-slate-800"
                    role="group"
                    aria-label="Product layout mode"
                  >
                    <button
                      type="button"
                      onClick={() => setViewMode("grid")}
                      aria-label="Switch to grid view"
                      aria-pressed={viewMode === "grid"}
                      className={`p-1.5 rounded-lg transition cursor-pointer ${
                        viewMode === "grid"
                          ? "bg-[#F97316] text-white"
                          : "text-slate-600 dark:text-slate-300 hover:bg-slate-100"
                      }`}
                    >
                      <Grid size={15} />
                    </button>
                    <button
                      type="button"
                      onClick={() => setViewMode("list")}
                      aria-label="Switch to list view"
                      aria-pressed={viewMode === "list"}
                      className={`p-1.5 rounded-lg transition cursor-pointer ${
                        viewMode === "list"
                          ? "bg-[#F97316] text-white"
                          : "text-slate-600 dark:text-slate-300 hover:bg-slate-100"
                      }`}
                    >
                      <List size={15} />
                    </button>
                  </div>

                  {/* Filters Toggle */}
                  <button
                    type="button"
                    onClick={() => setShowFilters(!showFilters)}
                    aria-label="Toggle filter options"
                    aria-expanded={showFilters}
                    className={`flex items-center gap-1.5 px-3 py-2 text-xs sm:text-sm font-semibold rounded-xl border transition cursor-pointer ${
                      showFilters
                        ? "bg-[#F97316] text-white border-[#F97316]"
                        : "border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-[#0F172A] dark:text-slate-200 hover:bg-slate-50"
                    }`}
                  >
                    <SlidersHorizontal size={14} />
                    <span>Filters</span>
                  </button>
                </div>
              </div>

              {/* Active Filter Pills */}
              {hasActiveChips && (
                <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                  {selectedCategory !== "all" && (
                    <button
                      type="button"
                      onClick={() => selectCategory("all", searchTerm)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-orange-50 dark:bg-[#F97316]/15 text-[#EA580C] dark:text-[#F97316] text-xs font-semibold cursor-pointer"
                    >
                      <span>Category: {selectedCategory}</span>
                      <X size={12} />
                    </button>
                  )}
                  {searchTerm.trim() && (
                    <button
                      type="button"
                      onClick={() => selectCategory(selectedCategory, "")}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-slate-100 dark:bg-slate-800 text-[#0F172A] dark:text-slate-200 text-xs font-semibold cursor-pointer"
                    >
                      <span>Filter: {searchTerm}</span>
                      <X size={12} />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={clearFilters}
                    className="text-xs font-bold text-slate-500 hover:text-[#EA580C] underline ml-auto cursor-pointer"
                  >
                    Clear All
                  </button>
                </div>
              )}

              {/* Expanded Spec & Price Filters */}
              {showFilters && (
                <div className="pt-3 border-t border-slate-200 dark:border-slate-700 space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">
                        Price Range (₹)
                      </label>
                      <div className="flex gap-1.5 items-center">
                        <input
                          id="filter-price-min"
                          type="number"
                          value={priceRange.min}
                          onChange={(e) => setPriceRange({ ...priceRange, min: Number(e.target.value) })}
                          aria-label="Minimum price"
                          className="w-full px-2.5 py-1.5 text-xs border border-slate-200 dark:border-slate-700 rounded-xl bg-white dark:bg-slate-800 text-[#0F172A] dark:text-white"
                          placeholder="Min"
                        />
                        <span className="text-slate-400 text-xs">-</span>
                        <input
                          id="filter-price-max"
                          type="number"
                          value={priceRange.max}
                          onChange={(e) => setPriceRange({ ...priceRange, max: Number(e.target.value) })}
                          aria-label="Maximum price"
                          className="w-full px-2.5 py-1.5 text-xs border border-slate-200 dark:border-slate-700 rounded-xl bg-white dark:bg-slate-800 text-[#0F172A] dark:text-white"
                          placeholder="Max"
                        />
                      </div>
                    </div>

                    <div>
                      <label htmlFor="filter-brand" className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">
                        Brand
                      </label>
                      <select
                        id="filter-brand"
                        value={selectedBrand}
                        onChange={(e) => setSelectedBrand(e.target.value)}
                        className="w-full p-2 text-xs border border-slate-200 dark:border-slate-700 rounded-xl bg-white dark:bg-slate-800 text-[#0F172A] dark:text-white"
                      >
                        <option value="all">All Brands</option>
                        {brands.map((b) => (
                          <option key={b._id} value={b._id}>
                            {b.name}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label htmlFor="filter-rating" className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">
                        Rating
                      </label>
                      <select
                        id="filter-rating"
                        value={minRating}
                        onChange={(e) => setMinRating(Number(e.target.value))}
                        className="w-full p-2 text-xs border border-slate-200 dark:border-slate-700 rounded-xl bg-white dark:bg-slate-800 text-[#0F172A] dark:text-white"
                      >
                        <option value={0}>Any rating</option>
                        <option value={4}>4★ &amp; above</option>
                        <option value={3}>3★ &amp; above</option>
                      </select>
                    </div>

                    <div>
                      <label htmlFor="filter-availability" className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">
                        Availability
                      </label>
                      <select
                        id="filter-availability"
                        value={availability}
                        onChange={(e) => setAvailability(e.target.value)}
                        className="w-full p-2 text-xs border border-slate-200 dark:border-slate-700 rounded-xl bg-white dark:bg-slate-800 text-[#0F172A] dark:text-white"
                      >
                        <option value="all">All products</option>
                        <option value="in-stock">In stock</option>
                        <option value="out-of-stock">Out of stock</option>
                      </select>
                    </div>
                  </div>

                  {/* Cricket Bat Spec Filters */}
                  <div className="pt-2 border-t border-slate-100 dark:border-slate-800">
                    <p className="text-xs font-bold text-[#0F172A] dark:text-white mb-2">
                      Cricket Bat Filters
                    </p>
                    <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                      <select
                        aria-label="Filter by willow grade"
                        value={willowGrade}
                        onChange={(e) => setWillowGrade(e.target.value)}
                        className="w-full p-2 text-xs border border-slate-200 dark:border-slate-700 rounded-xl bg-white dark:bg-slate-800 text-[#0F172A] dark:text-white"
                      >
                        <option value="all">Any Grade</option>
                        <option value="Grade 1">Grade 1</option>
                        <option value="Grade 2">Grade 2</option>
                        <option value="Grade 3">Grade 3</option>
                      </select>
                      <select
                        aria-label="Filter by ball type"
                        value={ballTypeFilter}
                        onChange={(e) => setBallTypeFilter(e.target.value)}
                        className="w-full p-2 text-xs border border-slate-200 dark:border-slate-700 rounded-xl bg-white dark:bg-slate-800 text-[#0F172A] dark:text-white"
                      >
                        <option value="all">Any Ball</option>
                        <option value="Leather">Leather Ball</option>
                        <option value="Tennis">Tennis Ball</option>
                      </select>
                      <select
                        aria-label="Filter by handle type"
                        value={handleTypeFilter}
                        onChange={(e) => setHandleTypeFilter(e.target.value)}
                        className="w-full p-2 text-xs border border-slate-200 dark:border-slate-700 rounded-xl bg-white dark:bg-slate-800 text-[#0F172A] dark:text-white"
                      >
                        <option value="all">Any Handle</option>
                        <option value="Short Handle">Short Handle</option>
                        <option value="Long Handle">Long Handle</option>
                      </select>
                      <select
                        aria-label="Filter by bat size"
                        value={batSizeFilter}
                        onChange={(e) => setBatSizeFilter(e.target.value)}
                        className="w-full p-2 text-xs border border-slate-200 dark:border-slate-700 rounded-xl bg-white dark:bg-slate-800 text-[#0F172A] dark:text-white"
                      >
                        <option value="all">Any Size</option>
                        <option value="SH">SH (Short Handle)</option>
                        <option value="Harrow">Harrow</option>
                        <option value="Youth">Youth / Size 4-6</option>
                      </select>
                      <select
                        aria-label="Filter by weight range"
                        value={weightFilter}
                        onChange={(e) => setWeightFilter(e.target.value)}
                        className="w-full p-2 text-xs border border-slate-200 dark:border-slate-700 rounded-xl bg-white dark:bg-slate-800 text-[#0F172A] dark:text-white"
                      >
                        <option value="all">Any Weight</option>
                        <option value="light">Light (&lt;1160g)</option>
                        <option value="medium">Medium (1160–1220g)</option>
                        <option value="heavy">Heavy (&gt;1220g)</option>
                      </select>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Product Grid / Empty / Loading */}
            {loading ? (
              <div className="grid grid-cols-2 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-3 sm:gap-4">
                {[...Array(8)].map((_, i) => (
                  <div
                    key={i}
                    className="bg-white dark:bg-[#131C2E] rounded-2xl border border-slate-200 dark:border-slate-800 p-3 animate-pulse"
                  >
                    <div className="aspect-square bg-slate-100 dark:bg-slate-800 rounded-xl mb-3" />
                    <div className="h-4 bg-slate-100 dark:bg-slate-800 rounded w-3/4 mb-2" />
                    <div className="h-3 bg-slate-100 dark:bg-slate-800 rounded w-1/2 mb-3" />
                    <div className="h-9 bg-slate-100 dark:bg-slate-800 rounded-xl" />
                  </div>
                ))}
              </div>
            ) : filteredProducts.length === 0 ? (
              <div className="text-center py-14 bg-white dark:bg-[#131C2E] rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs px-4">
                <div className="w-14 h-14 bg-[#F5F4F5] dark:bg-slate-800 rounded-full flex items-center justify-center mx-auto mb-3">
                  <Search className="w-7 h-7 text-slate-500" />
                </div>
                <h2 className="text-base font-bold text-[#0F172A] dark:text-white mb-1">
                  {loadError && products.length === 0
                    ? "Unable to load products"
                    : `No products found${searchTerm ? ` for "${searchTerm}"` : ""}`}
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
                  {loadError && products.length === 0
                    ? loadError
                    : "Browse all items in this category or reset filters."}
                </p>
                <div className="flex items-center justify-center gap-2 flex-wrap">
                  {selectedCategory !== "all" && searchTerm.trim() && (
                    <button
                      type="button"
                      onClick={() => selectCategory(selectedCategory, "")}
                      className="bg-[#0F172A] text-white px-4 py-2 text-xs font-bold rounded-xl hover:bg-slate-800 transition cursor-pointer"
                    >
                      View All {selectedCategory}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={
                      loadError && products.length === 0
                        ? () => {
                            setLoadError(null);
                            setRetryCount((c) => c + 1);
                          }
                        : clearFilters
                    }
                    className="bg-[#F97316] text-white px-5 py-2 text-xs font-bold rounded-xl hover:bg-[#EA580C] transition cursor-pointer"
                  >
                    {loadError && products.length === 0 ? "Retry Loading Products" : "Show All Products"}
                  </button>
                </div>
              </div>
            ) : viewMode === "grid" ? (
              <div className="grid grid-cols-2 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-3 sm:gap-4 items-stretch">
                {paginatedProducts.map((product, index) => {
                  const discountedPrice = calculateDiscountedPrice(product.price, product.discount);
                  const hasDiscount = Boolean(product.discount && product.discount > 0);

                  return (
                    <ProductCard
                      key={product._id}
                      product={product as any}
                      priority={index < 4 && currentPage === 1}
                      showBuyNow={false}
                      discountedPrice={discountedPrice}
                      hasDiscount={hasDiscount}
                      wishlist={wishlist}
                      getImageUrl={getImageUrl}
                      handleAddToCart={handleAddToCart}
                      toggleWishlist={toggleWishlist}
                    />
                  );
                })}
              </div>
            ) : (
              <div className="space-y-3">
                {paginatedProducts.map((product) => {
                  const discountedPrice = calculateDiscountedPrice(product.price, product.discount);
                  const hasDiscount = Boolean(product.discount && product.discount > 0);

                  return (
                    <div
                      key={product._id}
                      className="bg-white dark:bg-[#131C2E] rounded-xl border border-slate-200 dark:border-slate-800 p-3 sm:p-4 hover:shadow-md transition"
                    >
                      <div className="flex gap-3 sm:gap-4">
                        <Link
                          href={`/product/${product._id}`}
                          className="relative w-24 h-24 sm:w-28 sm:h-28 bg-[#F5F4F5] dark:bg-slate-800 rounded-lg overflow-hidden shrink-0 flex items-center justify-center p-2"
                        >
                          <ProductImage
                            product={product}
                            alt={product.name}
                            fill
                            className="w-full h-full object-contain"
                          />
                          {hasDiscount && (
                            <div className="absolute top-1.5 left-1.5 bg-[#F97316] text-white text-[10px] font-bold px-1.5 py-0.5 rounded z-10">
                              -{product.discount}%
                            </div>
                          )}
                        </Link>

                        <div className="flex-1 min-w-0 flex flex-col justify-between">
                          <div>
                            <Link href={`/product/${product._id}`}>
                              <h2 className="font-semibold text-sm sm:text-base text-[#0F172A] dark:text-white mb-1 line-clamp-2 hover:text-[#F97316] transition">
                                {product.name}
                              </h2>
                            </Link>
                            <p className="text-slate-600 dark:text-slate-400 text-xs mb-2 line-clamp-1">
                              {product.description}
                            </p>
                          </div>

                          <div className="flex items-center justify-between flex-wrap gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                            <div>
                              <span className="text-base sm:text-lg font-bold text-[#0F172A] dark:text-white">
                                ₹{Math.round(discountedPrice).toLocaleString("en-IN")}
                              </span>
                              {hasDiscount && (
                                <span className="ml-2 text-xs text-slate-500 line-through">
                                  ₹{Math.round(product.price).toLocaleString("en-IN")}
                                </span>
                              )}
                            </div>
                            <button
                              type="button"
                              onClick={(e) => handleAddToCart(product._id, e)}
                              disabled={!product.isAvailable || product.stock === 0}
                              aria-label={`Add ${product.name} to cart`}
                              className="px-4 py-2 bg-[#0F172A] dark:bg-white text-white dark:text-[#0F172A] text-xs sm:text-sm rounded-xl font-semibold hover:bg-[#F97316] dark:hover:bg-[#F97316] dark:hover:text-white transition disabled:opacity-50 flex items-center gap-1.5 cursor-pointer"
                            >
                              Add to Cart
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Pagination */}
            {totalPages > 1 && (
              <div className="mt-8 flex items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setCurrentPage((p) => Math.max(p - 1, 1));
                    window.scrollTo({ top: 120, behavior: "smooth" });
                  }}
                  disabled={currentPage === 1}
                  aria-label="Previous page"
                  className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 disabled:opacity-40 disabled:cursor-not-allowed hover:bg-slate-50 transition"
                >
                  <ChevronLeft size={16} />
                </button>

                <div className="flex items-center gap-1">
                  {[...Array(totalPages)].map((_, i) => {
                    const pageNum = i + 1;
                    if (
                      pageNum === 1 ||
                      pageNum === totalPages ||
                      (pageNum >= currentPage - 1 && pageNum <= currentPage + 1)
                    ) {
                      return (
                        <button
                          key={pageNum}
                          type="button"
                          onClick={() => {
                            setCurrentPage(pageNum);
                            window.scrollTo({ top: 120, behavior: "smooth" });
                          }}
                          aria-label={`Go to page ${pageNum}`}
                          aria-current={currentPage === pageNum ? "page" : undefined}
                          className={`w-8 h-8 rounded-xl font-bold text-xs transition cursor-pointer ${
                            currentPage === pageNum
                              ? "bg-[#F97316] text-white shadow-xs"
                              : "border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-100"
                          }`}
                        >
                          {pageNum}
                        </button>
                      );
                    }
                    if (pageNum === currentPage - 2 || pageNum === currentPage + 2) {
                      return (
                        <span key={pageNum} className="px-1 text-slate-400">
                          ...
                        </span>
                      );
                    }
                    return null;
                  })}
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setCurrentPage((p) => Math.min(p + 1, totalPages));
                    window.scrollTo({ top: 120, behavior: "smooth" });
                  }}
                  disabled={currentPage === totalPages}
                  aria-label="Next page"
                  className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 disabled:opacity-40 disabled:cursor-not-allowed hover:bg-slate-50 transition"
                >
                  <ChevronRight size={16} />
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export default function ProductsPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-white flex items-center justify-center">
          <div className="text-center">
            <div className="inline-block animate-spin rounded-full h-10 w-10 border-3 border-orange-500 border-t-transparent" />
            <p className="mt-3 text-xs font-semibold text-slate-600">Loading products...</p>
          </div>
        </div>
      }
    >
      <ProductsContent />
    </Suspense>
  );
}
