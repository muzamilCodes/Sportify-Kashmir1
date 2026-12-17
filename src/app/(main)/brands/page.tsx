"use client";

import { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  AlertTriangle,
  Award,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  LayoutGrid,
  Search,
  ShoppingBag,
  Star,
} from "lucide-react";
import toast from "react-hot-toast";
import ProductCard from "@/components/ProductCard";
import ProductImage from "@/components/ProductImage";
import EmptyState from "@/components/shared/EmptyState";
import { ProductGridSkeleton } from "@/components/shared/SkeletonLoaders";
import { cachedJson, setCachedJson } from "@/lib/clientCache";
import { calculateProductPricing, isProductInStock } from "@/lib/storeConfig";

interface BrandItem {
  _id: string;
  name: string;
  logo?: string;
  image?: string;
  description?: string;
  rating?: number;
  discount?: number;
}

interface Product {
  _id: string;
  name: string;
  description?: string;
  price: number;
  discount?: number;
  productImgUrls: string[];
  colors?: string[];
  sizes?: string[];
  isAvailable: boolean;
  isArchived?: boolean;
  category?: { _id: string; name: string } | string;
  subcategory?: string;
  brand?: { _id: string; name: string } | string | null;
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

function getBrandIdAndName(brand: Product["brand"]): { id: string; name: string } {
  if (!brand) return { id: "", name: "" };
  if (typeof brand === "object") {
    return { id: String(brand._id || ""), name: String(brand.name || "").trim() };
  }
  const str = String(brand).trim();
  const isObjId = /^[0-9a-fA-F]{24}$/.test(str);
  return { id: isObjId ? str : "", name: isObjId ? "" : str };
}

function BrandsPageContent() {
  const searchParams = useSearchParams();
  const initialBrandParam = searchParams.get("brand") || "all";

  const [brands, setBrands] = useState<BrandItem[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedBrand, setSelectedBrand] = useState<string>(initialBrandParam);
  const [searchTerm, setSearchTerm] = useState("");
  const [sortBy, setSortBy] = useState("featured");
  const [currentPage, setCurrentPage] = useState(1);
  const [showMobileBrands, setShowMobileBrands] = useState(false);
  const [wishlist, setWishlist] = useState<string[]>([]);

  const API_URL = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000").replace(/\/$/, "");

  const loadData = useCallback(async () => {
    try {
      setError(null);
      setLoading(true);
      const [brandRes, prodRes] = await Promise.all([
        cachedJson<{ success: boolean; data?: BrandItem[] }>(`${API_URL}/brand/all`, 60_000),
        cachedJson<{ success: boolean; data?: Product[] | { items?: Product[] } }>(`${API_URL}/product/getAll`, 60_000),
      ]);

      if (brandRes?.success && Array.isArray(brandRes.data)) {
        setBrands(brandRes.data);
      } else {
        setBrands([]);
      }

      const rawProducts = Array.isArray(prodRes?.data)
        ? prodRes.data
        : prodRes?.data && "items" in prodRes.data && Array.isArray(prodRes.data.items)
        ? prodRes.data.items
        : [];
      const activeProducts = rawProducts.filter((p) => isProductInStock(p));
      activeProducts.forEach((p) => {
        if (p?._id) setCachedJson(`${API_URL}/product/get/${p._id}`, { success: true, data: p }, 120_000);
      });
      setProducts(activeProducts);
    } catch {
      setError("We couldn't load brands right now. Please try again.");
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
    const paramBrand = searchParams.get("brand") || "all";
    setSelectedBrand(paramBrand);
    setCurrentPage(1);
  }, [searchParams]);

  const selectBrand = (brandNameOrAll: string) => {
    setSelectedBrand(brandNameOrAll);
    setCurrentPage(1);
    setShowMobileBrands(false);
    if (typeof window !== "undefined") {
      const url = new URL(window.location.href);
      if (brandNameOrAll === "all") url.searchParams.delete("brand");
      else url.searchParams.set("brand", brandNameOrAll);
      window.history.replaceState({}, "", url.pathname + url.search);
    }
  };

  const brandMetaMap = useMemo(() => {
    const map: Record<string, { count: number; coverImage: string }> = {};
    for (const b of brands) {
      const key = b.name.toLowerCase();
      const matching = products.filter((p) => {
        const { id, name } = getBrandIdAndName(p.brand);
        return (id && id === b._id) || (name && name.toLowerCase() === key);
      });
      const fallbackProdImg =
        matching.find((p) => Array.isArray(p.productImgUrls) && p.productImgUrls[0])?.productImgUrls?.[0] || "";
      map[key] = {
        count: matching.length,
        coverImage: b.image || b.logo || fallbackProdImg,
      };
    }
    return map;
  }, [brands, products]);

  const activeBrandObj = useMemo(() => {
    if (selectedBrand === "all") return null;
    const target = selectedBrand.toLowerCase().trim();
    return (
      brands.find(
        (b) =>
          b._id === selectedBrand ||
          b.name.toLowerCase() === target ||
          slugify(b.name) === slugify(selectedBrand)
      ) || null
    );
  }, [brands, selectedBrand]);

  const filteredProducts = useMemo(() => {
    let list = [...products];
    if (selectedBrand !== "all") {
      const target = selectedBrand.toLowerCase().trim();
      const targetSlug = slugify(selectedBrand);
      list = list.filter((p) => {
        const { id, name } = getBrandIdAndName(p.brand);
        if (activeBrandObj && id === activeBrandObj._id) return true;
        if (name && (name.toLowerCase() === target || slugify(name) === targetSlug)) return true;
        return false;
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
  }, [products, selectedBrand, activeBrandObj, searchTerm, sortBy]);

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

  if (error) {
    return (
      <div className="min-h-screen bg-[#FAFAF9] dark:bg-[#0B1120] py-12 px-4">
        <EmptyState
          variant="default"
          icon={<AlertTriangle className="w-12 h-12" />}
          title="Brands are unavailable"
          description={error}
          actionLabel="Try Again"
          onAction={loadData}
        />
      </div>
    );
  }

  return (
    <div className="sk-page-shell bg-[#FAFAF9] dark:bg-[#0B1120] min-h-screen">
      <div className="container max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
        <div className="flex flex-col lg:flex-row gap-6 items-start">
          {/* ─── Left Brands Sidebar (Matches clean /products layout) ─── */}
          <aside aria-label="Sports brands sidebar" className="w-full lg:w-[268px] shrink-0">
            <button
              type="button"
              onClick={() => setShowMobileBrands((prev) => !prev)}
              className="lg:hidden w-full flex items-center justify-between px-4 py-3 bg-white dark:bg-[#131C2E] border border-slate-200 dark:border-slate-800 rounded-2xl text-sm font-bold text-[#0F172A] dark:text-white shadow-xs mb-2 cursor-pointer"
            >
              <span className="flex items-center gap-2">
                <LayoutGrid size={16} className="text-[#F97316]" />
                <span>Brands{activeBrandObj ? `: ${activeBrandObj.name}` : ""}</span>
              </span>
              <ChevronDown
                size={16}
                className={`transition-transform ${showMobileBrands ? "rotate-180" : ""}`}
              />
            </button>

            <div
              className={`${
                showMobileBrands ? "block" : "hidden"
              } lg:block bg-white dark:bg-[#131C2E] border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-xs lg:sticky lg:top-28 max-h-[78vh] overflow-y-auto`}
            >
              <h2 className="text-[11px] font-extrabold uppercase tracking-[0.1em] text-slate-500 dark:text-slate-400 px-1 mb-3">
                Brands
              </h2>

              <div className="space-y-1">
                <button
                  type="button"
                  onClick={() => selectBrand("all")}
                  className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl text-xs sm:text-[13px] transition cursor-pointer ${
                    selectedBrand === "all"
                      ? "bg-orange-50 dark:bg-[#F97316]/15 text-[#EA580C] dark:text-[#F97316] font-bold"
                      : "text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800/70 font-semibold"
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <Award size={16} className="text-[#F97316] shrink-0" />
                    <span>All Brands</span>
                  </span>
                  <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400">
                    {products.length}
                  </span>
                </button>

                {brands.map((brand) => {
                  const meta = brandMetaMap[brand.name.toLowerCase()] || { count: 0, coverImage: brand.image || brand.logo || "" };
                  const isActive =
                    activeBrandObj?._id === brand._id ||
                    selectedBrand.toLowerCase() === brand.name.toLowerCase();

                  return (
                    <button
                      key={brand._id}
                      type="button"
                      onClick={() => selectBrand(brand.name)}
                      className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-xs sm:text-[13px] transition cursor-pointer text-left ${
                        isActive
                          ? "bg-orange-50 dark:bg-[#F97316]/15 text-[#EA580C] dark:text-[#F97316] font-bold"
                          : "text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800/70 font-medium"
                      }`}
                    >
                      <span className="flex items-center gap-2.5 min-w-0">
                        {meta.coverImage ? (
                          <span className="w-7 h-7 rounded-full overflow-hidden border border-slate-200 dark:border-slate-700 bg-white p-0.5 shrink-0 relative">
                            <ProductImage
                              product={meta.coverImage}
                              alt={brand.name}
                              fill
                              sizes="28px"
                              className="w-full h-full object-contain"
                            />
                          </span>
                        ) : (
                          <span className="w-7 h-7 rounded-full bg-orange-50 dark:bg-[#F97316]/15 text-[#F97316] text-[10px] font-extrabold flex items-center justify-center shrink-0">
                            {brand.name.slice(0, 2).toUpperCase()}
                          </span>
                        )}
                        <span className="truncate">{brand.name}</span>
                      </span>
                      <span className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 shrink-0">
                        {meta.count}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </aside>

          {/* ─── Right Main Brand Showcase + Products Grid ─── */}
          <div className="flex-1 min-w-0 w-full space-y-5">
            {/* Active Brand Header or Top Brand Strip */}
            {activeBrandObj ? (
              <div className="bg-white dark:bg-[#131C2E] rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-center gap-4 min-w-0">
                  {(brandMetaMap[activeBrandObj.name.toLowerCase()]?.coverImage || activeBrandObj.image || activeBrandObj.logo) ? (
                    <div className="relative w-16 h-16 sm:w-20 sm:h-20 rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-700 bg-white p-1.5 shrink-0">
                      <ProductImage
                        product={brandMetaMap[activeBrandObj.name.toLowerCase()]?.coverImage || activeBrandObj.image || activeBrandObj.logo}
                        alt={activeBrandObj.name}
                        fill
                        sizes="80px"
                        className="w-full h-full object-contain"
                      />
                    </div>
                  ) : (
                    <div className="w-16 h-16 rounded-2xl bg-orange-50 dark:bg-[#F97316]/15 text-[#F97316] flex items-center justify-center font-black text-xl shrink-0">
                      {activeBrandObj.name.slice(0, 2).toUpperCase()}
                    </div>
                  )}
                  <div className="min-w-0">
                    <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#F97316] mb-1">
                      <Award size={12} />
                      <span>Official Brand Store</span>
                    </div>
                    <h1 className="font-display text-xl sm:text-2xl font-black text-[#0F172A] dark:text-white truncate">
                      {activeBrandObj.name}
                    </h1>
                    <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 line-clamp-2 mt-0.5">
                      {activeBrandObj.description || `Browse genuine ${activeBrandObj.name} sports equipment & gear.`}
                    </p>
                  </div>
                </div>
                <Link
                  href={`/brands/${slugify(activeBrandObj.name)}`}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-[#0F172A] dark:text-white hover:border-[#F97316] hover:text-[#F97316] transition shrink-0"
                >
                  <span>Brand Page</span>
                  <ExternalLink size={13} />
                </Link>
              </div>
            ) : (
              <div className="bg-white dark:bg-[#131C2E] rounded-2xl border border-slate-200 dark:border-slate-800 p-4 sm:p-5 shadow-xs space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <h1 className="font-display text-lg sm:text-xl font-black text-[#0F172A] dark:text-white">
                      Shop by Sports Brands
                    </h1>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Pick any brand on the left to view its gear &amp; logos
                    </p>
                  </div>
                  <span className="text-xs font-bold text-[#F97316] bg-orange-50 dark:bg-[#F97316]/15 px-3 py-1 rounded-full shrink-0">
                    {brands.length} Brands
                  </span>
                </div>
                {brands.length > 0 && (
                  <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 gap-2.5 pt-1">
                    {brands.slice(0, 6).map((b) => {
                      const meta = brandMetaMap[b.name.toLowerCase()] || { count: 0, coverImage: b.image || b.logo || "" };
                      return (
                        <button
                          key={b._id}
                          type="button"
                          onClick={() => selectBrand(b.name)}
                          className="group flex flex-col items-center p-2.5 rounded-xl border border-slate-200 dark:border-slate-800 hover:border-[#F97316] bg-[#FAFAF9] dark:bg-slate-900/50 transition cursor-pointer text-center"
                        >
                          {meta.coverImage ? (
                            <span className="relative w-11 h-11 rounded-full overflow-hidden bg-white border border-slate-200 p-1 mb-1.5 group-hover:scale-105 transition-transform">
                              <ProductImage
                                product={meta.coverImage}
                                alt={b.name}
                                fill
                                sizes="44px"
                                className="w-full h-full object-contain"
                              />
                            </span>
                          ) : (
                            <span className="w-11 h-11 rounded-full bg-orange-50 dark:bg-[#F97316]/15 text-[#F97316] font-extrabold text-xs flex items-center justify-center mb-1.5">
                              {b.name.slice(0, 2).toUpperCase()}
                            </span>
                          )}
                          <span className="text-xs font-bold text-[#0F172A] dark:text-white truncate w-full group-hover:text-[#F97316]">
                            {b.name}
                          </span>
                          <span className="text-[10px] text-slate-500">{meta.count} items</span>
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
                      placeholder="Search brand products..."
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
                      aria-label="Sort brand products"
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
                  {activeBrandObj ? `No in-stock products for ${activeBrandObj.name} yet` : "No matching brand products found"}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 mb-4">
                  Select another brand on the left or browse our full sports catalog.
                </p>
                <div className="flex flex-wrap items-center justify-center gap-2">
                  {selectedBrand !== "all" && (
                    <button
                      type="button"
                      onClick={() => selectBrand("all")}
                      className="px-4 py-2 rounded-xl bg-[#F97316] text-white text-xs font-bold hover:bg-orange-600 transition cursor-pointer"
                    >
                      Show All Brands
                    </button>
                  )}
                  <Link
                    href="/products"
                    className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-[#0F172A] dark:text-white hover:border-[#F97316] transition"
                  >
                    Browse All Gear
                  </Link>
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

export default function BrandsPage() {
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
      <BrandsPageContent />
    </Suspense>
  );
}
