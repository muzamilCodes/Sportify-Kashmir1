"use client";

import { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Folder,
  LayoutGrid,
  MessageCircle,
  Search,
  ShoppingBag,
  Trophy,
} from "lucide-react";
import toast from "react-hot-toast";
import ProductCard from "@/components/ProductCard";
import ProductImage from "@/components/ProductImage";
import { ProductGridSkeleton } from "@/components/shared/SkeletonLoaders";
import { cachedJson, setCachedJson } from "@/lib/clientCache";
import { calculateProductPricing, isProductInStock, STORE_CONFIG } from "@/lib/storeConfig";

export interface CategoryItem {
  _id: string;
  name: string;
  description?: string;
  image?: string;
  subcategories?: string[];
  slug?: string;
}

interface ProductItem {
  _id: string;
  name: string;
  description?: string;
  price: number;
  discount?: number;
  productImgUrls: string[];
  isAvailable: boolean;
  isArchived?: boolean;
  category?: { _id: string; name: string } | string;
  subcategory?: string;
  stock: number;
  rating?: number;
  reviewCount?: number;
}

const ITEMS_PER_PAGE = 20;

const slugify = (value: string) =>
  String(value || "")
    .toLowerCase()
    .trim()
    .replace(/[^\w\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-");

function getCategoryIdAndName(cat: ProductItem["category"]): { id: string; name: string } {
  if (!cat) return { id: "", name: "" };
  if (typeof cat === "object") {
    return { id: String(cat._id || ""), name: String(cat.name || "").trim() };
  }
  const str = String(cat).trim();
  const isObjId = /^[0-9a-fA-F]{24}$/.test(str);
  return { id: isObjId ? str : "", name: isObjId ? "" : str };
}

function productMatchesCategory(product: ProductItem, catNameOrId: string, allCategories: CategoryItem[]): boolean {
  if (catNameOrId === "all") return true;
  const targetLower = catNameOrId.toLowerCase().trim();
  const { id, name } = getCategoryIdAndName(product.category);
  const pCatLower = name.toLowerCase();

  if (id && id === catNameOrId) return true;
  if (pCatLower && (pCatLower === targetLower || pCatLower.includes(targetLower) || targetLower.includes(pCatLower))) {
    return true;
  }

  const matchedCat = allCategories.find((c) => c._id === catNameOrId || c.name.toLowerCase() === targetLower);
  if (matchedCat && id && id === matchedCat._id) return true;

  if (!pCatLower) {
    const text = `${product.name || ""} ${product.subcategory || ""}`.toLowerCase();
    if (targetLower === "cricket" && /\b(cricket|willow|bat|stump|wickets?)\b/.test(text)) {
      return true;
    }
  }
  return false;
}

function CategoriesContent({
  initialCategories = [],
  initialProducts = [],
}: {
  initialCategories?: CategoryItem[];
  initialCounts?: Record<string, number>;
  initialProducts?: ProductItem[];
}) {
  const searchParams = useSearchParams();
  const initialCatParam = searchParams.get("category") || "all";

  const [categories, setCategories] = useState<CategoryItem[]>(initialCategories);
  const [products, setProducts] = useState<ProductItem[]>(
    initialProducts.filter((p) => isProductInStock(p))
  );
  const [loading, setLoading] = useState<boolean>(initialCategories.length === 0 || initialProducts.length === 0);
  const [selectedCategory, setSelectedCategory] = useState<string>(initialCatParam);
  const [selectedSub, setSelectedSub] = useState<string>("");
  const [expandedCat, setExpandedCat] = useState<string>(initialCatParam !== "all" ? initialCatParam : "");
  const [searchTerm, setSearchTerm] = useState("");
  const [sortBy, setSortBy] = useState("featured");
  const [currentPage, setCurrentPage] = useState(1);
  const [showMobileCats, setShowMobileCats] = useState(false);
  const [wishlist, setWishlist] = useState<string[]>([]);

  const API_URL = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000").replace(/\/$/, "");

  const loadData = useCallback(async () => {
    try {
      const [catRes, prodRes] = await Promise.all([
        cachedJson<{ success: boolean; data?: CategoryItem[] }>(`${API_URL}/category/all`, 60_000),
        cachedJson<{ success: boolean; data?: ProductItem[] | { items?: ProductItem[] } }>(`${API_URL}/product/getAll`, 60_000),
      ]);
      if (catRes?.success && Array.isArray(catRes.data)) setCategories(catRes.data);
      const rawProds = Array.isArray(prodRes?.data)
        ? prodRes.data
        : prodRes?.data && "items" in prodRes.data && Array.isArray(prodRes.data.items)
        ? prodRes.data.items
        : [];
      const inStock = rawProds.filter((p) => isProductInStock(p));
      if (inStock.length > 0) {
        inStock.forEach((p) => {
          if (p?._id) setCachedJson(`${API_URL}/product/get/${p._id}`, { success: true, data: p }, 120_000);
        });
        setProducts(inStock);
      }
    } catch (err) {
      console.error("Error fetching categories:", err);
    } finally {
      setLoading(false);
    }
  }, [API_URL]);

  useEffect(() => {
    void loadData();
    try {
      const saved = localStorage.getItem("wishlist");
      if (saved) setWishlist(JSON.parse(saved));
    } catch {}
  }, [loadData]);

  useEffect(() => {
    const param = searchParams.get("category") || "all";
    setSelectedCategory(param);
    if (param !== "all") setExpandedCat(param);
    setSelectedSub("");
    setCurrentPage(1);
  }, [searchParams]);

  const selectCategory = (catNameOrAll: string, sub = "") => {
    setSelectedCategory(catNameOrAll);
    setSelectedSub(sub);
    setCurrentPage(1);
    setShowMobileCats(false);
    if (typeof window !== "undefined") {
      const url = new URL(window.location.href);
      if (catNameOrAll === "all") url.searchParams.delete("category");
      else url.searchParams.set("category", catNameOrAll);
      window.history.replaceState({}, "", url.pathname + url.search);
    }
  };

  const categoryMetaMap = useMemo(() => {
    const map: Record<string, { count: number; coverImage: string }> = {};
    for (const cat of categories) {
      const key = cat.name.toLowerCase();
      const matching = products.filter((p) => productMatchesCategory(p, cat.name, categories));
      const fallbackImg =
        matching.find((p) => Array.isArray(p.productImgUrls) && p.productImgUrls[0])?.productImgUrls?.[0] || "";
      map[key] = {
        count: matching.length,
        coverImage: cat.image || fallbackImg,
      };
    }
    return map;
  }, [categories, products]);

  const activeCategoryObj = useMemo(() => {
    if (selectedCategory === "all") return null;
    const target = selectedCategory.toLowerCase().trim();
    return categories.find((c) => c._id === selectedCategory || c.name.toLowerCase() === target) || null;
  }, [categories, selectedCategory]);

  const filteredProducts = useMemo(() => {
    let list = [...products];
    if (selectedCategory !== "all") {
      list = list.filter((p) => productMatchesCategory(p, selectedCategory, categories));
    }

    if (selectedSub.trim()) {
      const s = selectedSub.toLowerCase().trim();
      const stem = s.replace(/(es|s)$/i, "");
      list = list.filter((p) => {
        const hay = `${p.name || ""} ${p.subcategory || ""} ${p.description || ""}`.toLowerCase();
        return hay.includes(s) || (stem.length >= 3 && hay.includes(stem));
      });
    }

    if (searchTerm.trim()) {
      const q = searchTerm.toLowerCase().trim();
      list = list.filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          String(p.description || "").toLowerCase().includes(q)
      );
    }

    switch (sortBy) {
      case "price-low":
        list.sort((a, b) => calculateProductPricing(a.price, a.discount).finalPrice - calculateProductPricing(b.price, b.discount).finalPrice);
        break;
      case "price-high":
        list.sort((a, b) => calculateProductPricing(b.price, b.discount).finalPrice - calculateProductPricing(a.price, a.discount).finalPrice);
        break;
      case "discount":
        list.sort((a, b) => (b.discount || 0) - (a.discount || 0));
        break;
      default:
        break;
    }
    return list;
  }, [products, selectedCategory, categories, selectedSub, searchTerm, sortBy]);

  const totalPages = Math.max(1, Math.ceil(filteredProducts.length / ITEMS_PER_PAGE));
  const paginatedProducts = filteredProducts.slice(
    (currentPage - 1) * ITEMS_PER_PAGE,
    currentPage * ITEMS_PER_PAGE
  );

  const toggleWishlist = (productId: string, e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const updated = wishlist.includes(productId)
      ? wishlist.filter((id) => id !== productId)
      : [...wishlist, productId];
    setWishlist(updated);
    try {
      localStorage.setItem("wishlist", JSON.stringify(updated));
    } catch {}
    toast.success(wishlist.includes(productId) ? "Removed from wishlist" : "Added to wishlist");
  };

  return (
    <div className="sk-page-shell bg-[#FAFAF9] dark:bg-[#0B1120] min-h-screen">
      <div className="container max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
        <div className="flex flex-col lg:flex-row gap-6 items-start">
          {/* ─── Left Categories Sidebar (Matches clean /products layout) ─── */}
          <aside aria-label="Sports categories sidebar" className="w-full lg:w-[268px] shrink-0">
            <button
              type="button"
              onClick={() => setShowMobileCats((prev) => !prev)}
              className="lg:hidden w-full flex items-center justify-between px-4 py-3 bg-white dark:bg-[#131C2E] border border-slate-200 dark:border-slate-800 rounded-2xl text-sm font-bold text-[#0F172A] dark:text-white shadow-xs mb-2 cursor-pointer"
            >
              <span className="flex items-center gap-2">
                <LayoutGrid size={16} className="text-[#F97316]" />
                <span>Categories{activeCategoryObj ? `: ${activeCategoryObj.name}` : ""}</span>
              </span>
              <ChevronDown
                size={16}
                className={`transition-transform ${showMobileCats ? "rotate-180" : ""}`}
              />
            </button>

            <div
              className={`${
                showMobileCats ? "block" : "hidden"
              } lg:block bg-white dark:bg-[#131C2E] border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-xs lg:sticky lg:top-28 max-h-[78vh] overflow-y-auto`}
            >
              <h2 className="text-[11px] font-extrabold uppercase tracking-[0.1em] text-slate-500 dark:text-slate-400 px-1 mb-3">
                Categories
              </h2>

              <div className="space-y-1">
                <button
                  type="button"
                  onClick={() => selectCategory("all")}
                  className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl text-xs sm:text-[13px] transition cursor-pointer ${
                    selectedCategory === "all"
                      ? "bg-orange-50 dark:bg-[#F97316]/15 text-[#EA580C] dark:text-[#F97316] font-bold"
                      : "text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800/70 font-semibold"
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <LayoutGrid size={15} className="text-[#F97316] shrink-0" />
                    <span>All Categories</span>
                  </span>
                  <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400">
                    {products.length}
                  </span>
                </button>

                {categories.map((cat) => {
                  const meta = categoryMetaMap[cat.name.toLowerCase()] || { count: 0, coverImage: cat.image || "" };
                  const subs = Array.isArray(cat.subcategories) ? cat.subcategories : [];
                  const isActive =
                    activeCategoryObj?._id === cat._id ||
                    selectedCategory.toLowerCase() === cat.name.toLowerCase();
                  const isExpanded =
                    expandedCat.toLowerCase() === cat.name.toLowerCase() || expandedCat === cat._id;

                  return (
                    <div key={cat._id} className="space-y-1">
                      <button
                        type="button"
                        onClick={() => {
                          selectCategory(cat.name);
                          setExpandedCat((prev) =>
                            prev.toLowerCase() === cat.name.toLowerCase() && isActive ? "" : cat.name
                          );
                        }}
                        className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-xs sm:text-[13px] transition cursor-pointer text-left ${
                          isActive
                            ? "bg-orange-50 dark:bg-[#F97316]/15 text-[#EA580C] dark:text-[#F97316] font-bold"
                            : "text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800/70 font-medium"
                        }`}
                      >
                        <span className="flex items-center gap-2.5 min-w-0">
                          {meta.coverImage ? (
                            <span className="w-7 h-7 rounded-lg overflow-hidden border border-slate-200 dark:border-slate-700 bg-white shrink-0 relative">
                              <ProductImage
                                product={meta.coverImage}
                                alt={cat.name}
                                fill
                                sizes="28px"
                                className="w-full h-full object-cover"
                              />
                            </span>
                          ) : subs.length > 0 ? (
                            <Trophy size={15} className="shrink-0 text-slate-400" />
                          ) : (
                            <Folder size={15} className="shrink-0 text-slate-400" />
                          )}
                          <span className="truncate">{cat.name}</span>
                        </span>
                        <span className="flex items-center gap-1.5 shrink-0">
                          <span className="text-[10px] font-semibold text-slate-500 dark:text-slate-400">
                            {meta.count}
                          </span>
                          {subs.length > 0 && (
                            <ChevronRight
                              size={13}
                              className={`text-slate-400 transition-transform ${isExpanded ? "rotate-90" : ""}`}
                            />
                          )}
                        </span>
                      </button>

                      {isExpanded && subs.length > 0 && (
                        <div className="pl-9 pr-1 space-y-1 pb-1">
                          {subs.map((sub) => {
                            const isSubActive = isActive && selectedSub.toLowerCase() === sub.toLowerCase();
                            return (
                              <button
                                key={sub}
                                type="button"
                                onClick={() => selectCategory(cat.name, isSubActive ? "" : sub)}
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
            </div>
          </aside>

          {/* ─── Right Main Category Showcase + Products Grid ─── */}
          <div className="flex-1 min-w-0 w-full space-y-5">
            {activeCategoryObj ? (
              <div className="bg-white dark:bg-[#131C2E] rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-center gap-4 min-w-0">
                  {(categoryMetaMap[activeCategoryObj.name.toLowerCase()]?.coverImage || activeCategoryObj.image) ? (
                    <div className="relative w-16 h-16 sm:w-20 sm:h-20 rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-700 bg-slate-100 shrink-0">
                      <ProductImage
                        product={categoryMetaMap[activeCategoryObj.name.toLowerCase()]?.coverImage || activeCategoryObj.image}
                        alt={activeCategoryObj.name}
                        fill
                        sizes="80px"
                        className="w-full h-full object-cover"
                      />
                    </div>
                  ) : (
                    <div className="w-16 h-16 rounded-2xl bg-orange-50 dark:bg-[#F97316]/15 text-[#F97316] flex items-center justify-center shrink-0">
                      <Trophy size={28} />
                    </div>
                  )}
                  <div className="min-w-0">
                    <h1 className="font-display text-xl sm:text-2xl font-black text-[#0F172A] dark:text-white truncate">
                      {activeCategoryObj.name}
                    </h1>
                    <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 line-clamp-2 mt-0.5">
                      {activeCategoryObj.description || `Explore genuine ${activeCategoryObj.name} equipment & gear crafted in Kashmir.`}
                    </p>
                  </div>
                </div>
                <Link
                  href={`/categories/${slugify(activeCategoryObj.name)}`}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-[#0F172A] dark:text-white hover:border-[#F97316] hover:text-[#F97316] transition shrink-0"
                >
                  <span>Full Category</span>
                  <ExternalLink size={13} />
                </Link>
              </div>
            ) : (
              <div className="bg-white dark:bg-[#131C2E] rounded-2xl border border-slate-200 dark:border-slate-800 p-4 sm:p-5 shadow-xs space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <h1 className="font-display text-lg sm:text-xl font-black text-[#0F172A] dark:text-white">
                      Shop by Sport Category
                    </h1>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Authentic Handwara &amp; Sangam crafted gear • {STORE_CONFIG.shippingPromiseShort}
                    </p>
                  </div>
                  <span className="text-xs font-bold text-[#F97316] bg-orange-50 dark:bg-[#F97316]/15 px-3 py-1 rounded-full shrink-0">
                    {categories.length} Categories
                  </span>
                </div>
                {categories.length > 0 && (
                  <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 gap-2.5 pt-1">
                    {categories.slice(0, 6).map((cat) => {
                      const meta = categoryMetaMap[cat.name.toLowerCase()] || { count: 0, coverImage: cat.image || "" };
                      return (
                        <button
                          key={cat._id}
                          type="button"
                          onClick={() => selectCategory(cat.name)}
                          className="group relative aspect-square rounded-xl overflow-hidden bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-[#F97316] transition cursor-pointer text-left"
                        >
                          {meta.coverImage && (
                            <ProductImage
                              product={meta.coverImage}
                              alt={cat.name}
                              fill
                              sizes="(max-width: 640px) 32vw, 150px"
                              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                            />
                          )}
                          <div className="absolute inset-0 bg-gradient-to-t from-[#0F172A]/90 via-[#0F172A]/20 to-transparent" />
                          <div className="absolute inset-x-2 bottom-2 flex items-center justify-between gap-1 z-10">
                            <span className="text-xs font-bold text-white truncate">{cat.name}</span>
                            <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-white/90 dark:bg-slate-900/90 text-[#0F172A] dark:text-white shrink-0">
                              {meta.count}
                            </span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* Toolbar matching /products */}
            <div className="bg-white dark:bg-[#131C2E] rounded-2xl border border-slate-200 dark:border-slate-800 p-4 shadow-xs">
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
                  <div className="relative flex-1 sm:w-56 min-w-[180px]">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={15} />
                    <input
                      type="text"
                      placeholder="Search category products..."
                      value={searchTerm}
                      onChange={(e) => {
                        setSearchTerm(e.target.value);
                        setCurrentPage(1);
                      }}
                      className="w-full pl-8 pr-3 py-2 text-xs sm:text-sm bg-[#F5F4F5] dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-[#F97316] text-[#0F172A] dark:text-white outline-none"
                    />
                  </div>

                  <div className="relative">
                    <select
                      value={sortBy}
                      onChange={(e) => setSortBy(e.target.value)}
                      aria-label="Sort category products"
                      className="appearance-none pl-3 pr-8 py-2 text-xs sm:text-sm border border-slate-200 dark:border-slate-700 rounded-xl bg-white dark:bg-slate-800 text-[#0F172A] dark:text-white focus:ring-2 focus:ring-[#F97316] cursor-pointer font-medium"
                    >
                      <option value="featured">Featured</option>
                      <option value="price-low">Price: Low to High</option>
                      <option value="price-high">Price: High to Low</option>
                      <option value="discount">Biggest Discount</option>
                    </select>
                    <ChevronDown
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-500 pointer-events-none"
                      size={14}
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Products Grid */}
            {loading ? (
              <ProductGridSkeleton count={8} />
            ) : paginatedProducts.length === 0 ? (
              <div className="bg-white dark:bg-[#131C2E] rounded-2xl border border-slate-200 dark:border-slate-800 p-10 text-center">
                <ShoppingBag className="w-12 h-12 text-slate-300 mx-auto mb-3" />
                <h3 className="text-base font-bold text-[#0F172A] dark:text-white">
                  {activeCategoryObj ? `Products coming soon for ${activeCategoryObj.name}` : "No matching products found"}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 mb-4">
                  Need this gear right away? Message our Handwara store directly or browse available items.
                </p>
                <div className="flex flex-wrap items-center justify-center gap-2">
                  <a
                    href={`https://wa.me/${STORE_CONFIG.whatsappNumber}?text=${encodeURIComponent(`Hi Sportify Kashmir, please notify me when ${activeCategoryObj?.name || "new"} gear is stocked.`)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#16A34A] text-white text-xs font-bold hover:bg-green-700 transition"
                  >
                    <MessageCircle size={14} />
                    Notify on WhatsApp
                  </a>
                  {selectedCategory !== "all" && (
                    <button
                      type="button"
                      onClick={() => selectCategory("all")}
                      className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-[#0F172A] dark:text-white hover:border-[#F97316] transition cursor-pointer"
                    >
                      All Categories
                    </button>
                  )}
                </div>
              </div>
            ) : (
              <>
                <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4">
                  {paginatedProducts.map((product) => (
                    <ProductCard
                      key={product._id}
                      product={product}
                      wishlist={wishlist}
                      toggleWishlist={toggleWishlist}
                    />
                  ))}
                </div>

                {totalPages > 1 && (
                  <div className="flex items-center justify-center gap-2 pt-2">
                    <button
                      type="button"
                      onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                      disabled={currentPage === 1}
                      className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#131C2E] disabled:opacity-40 cursor-pointer"
                      aria-label="Previous page"
                    >
                      <ChevronLeft size={16} />
                    </button>
                    <span className="text-xs font-semibold text-slate-600 dark:text-slate-300 px-3">
                      Page {currentPage} of {totalPages}
                    </span>
                    <button
                      type="button"
                      onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                      disabled={currentPage === totalPages}
                      className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#131C2E] disabled:opacity-40 cursor-pointer"
                      aria-label="Next page"
                    >
                      <ChevronRight size={16} />
                    </button>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export default function CategoriesClient(props: {
  initialCategories?: CategoryItem[];
  initialCounts?: Record<string, number>;
  initialProducts?: ProductItem[];
}) {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#FAFAF9] dark:bg-[#0B1120] py-8 px-4">
          <div className="max-w-[1400px] mx-auto">
            <ProductGridSkeleton count={8} />
          </div>
        </div>
      }
    >
      <CategoriesContent {...props} />
    </Suspense>
  );
}
