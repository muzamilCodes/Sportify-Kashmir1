"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  ChevronRight,
  Compass,
  Package,
  Search,
  Sparkles,
  Tag,
  Trophy,
  X,
} from "lucide-react";
import ProductImage from "@/components/ProductImage";
import { cachedJson } from "@/lib/clientCache";
import { resolveProductImage } from "@/lib/imageHelper";
import { calculateProductPricing, isProductInStock } from "@/lib/storeConfig";

export interface SportCategoryRecord {
  _id: string;
  name: string;
  description?: string;
  image?: string;
  subcategories?: string[];
}

interface SportProductRecord {
  _id: string;
  name: string;
  price: number;
  discount?: number;
  isAvailable?: boolean;
  isArchived?: boolean;
  stock?: number;
  category?: { _id?: string; name?: string } | string;
  subcategory?: string;
  productImgUrls?: string[];
  images?: string[];
}

interface SportsDirectoryClientProps {
  initialCategories?: SportCategoryRecord[];
  initialProducts?: SportProductRecord[];
}

function getCategoryRef(cat: SportProductRecord["category"]): { id: string; name: string } {
  if (!cat) return { id: "", name: "" };
  if (typeof cat === "object") {
    return { id: String(cat._id || ""), name: String(cat.name || "").trim() };
  }
  const str = String(cat).trim();
  const isObjId = /^[0-9a-fA-F]{24}$/.test(str);
  return { id: isObjId ? str : "", name: isObjId ? "" : str };
}

export default function SportsDirectoryClient({
  initialCategories = [],
  initialProducts = [],
}: SportsDirectoryClientProps) {
  const [categories, setCategories] = useState<SportCategoryRecord[]>(initialCategories);
  const [products, setProducts] = useState<SportProductRecord[]>(initialProducts);
  const [loading, setLoading] = useState<boolean>(
    initialCategories.length === 0 && initialProducts.length === 0
  );
  const [searchTerm, setSearchTerm] = useState("");
  const [inStockOnly, setInStockOnly] = useState(false);

  const API_URL = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000").replace(/\/$/, "");

  useEffect(() => {
    if (initialCategories.length > 0 && initialProducts.length > 0) return;
    let active = true;
    Promise.all([
      initialCategories.length > 0
        ? Promise.resolve(null)
        : cachedJson<{ success: boolean; data?: SportCategoryRecord[] }>(
            `${API_URL}/category/all`,
            60_000
          ),
      initialProducts.length > 0
        ? Promise.resolve(null)
        : cachedJson<{ success: boolean; data?: SportProductRecord[] | { items?: SportProductRecord[] } }>(
            `${API_URL}/product/getAll`,
            60_000
          ),
    ])
      .then(([catRes, prodRes]) => {
        if (!active) return;
        if (catRes?.success && Array.isArray(catRes.data)) {
          setCategories(catRes.data);
        }
        const rawProds = Array.isArray(prodRes?.data)
          ? prodRes.data
          : prodRes?.data && "items" in prodRes.data && Array.isArray(prodRes.data.items)
          ? prodRes.data.items
          : [];
        if (rawProds.length > 0) {
          setProducts(rawProds);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [API_URL, initialCategories.length, initialProducts.length]);

  const inStockProducts = useMemo(
    () => products.filter((p) => isProductInStock(p)),
    [products]
  );

  const sportCards = useMemo(() => {
    const cards = categories.map((cat) => {
      const catNameLower = String(cat.name || "").toLowerCase().trim();
      const matchingProducts = inStockProducts.filter((p) => {
        const { id, name } = getCategoryRef(p.category);
        const pNameLower = name.toLowerCase();
        if (id && id === cat._id) return true;
        if (pNameLower && pNameLower === catNameLower) return true;
        if (!id && !pNameLower && catNameLower === "cricket") {
          return /\b(cricket|willow|bat|stump|wickets?)\b/i.test(String(p.name || ""));
        }
        return false;
      });

      const discounts = matchingProducts
        .map((p) => calculateProductPricing(p.price, p.discount))
        .filter((d) => d.isDiscounted && d.discountPercent > 0)
        .map((d) => d.discountPercent);
      const maxDiscount = discounts.length > 0 ? Math.max(...discounts) : 0;

      const firstWithImg = matchingProducts.find(
        (p) =>
          (Array.isArray(p.productImgUrls) && p.productImgUrls[0]) ||
          (Array.isArray(p.images) && p.images[0])
      );

      const coverImage = cat.image
        ? resolveProductImage(cat.image)
        : firstWithImg
        ? resolveProductImage(firstWithImg)
        : "/hero-banner-1.webp";

      const subs = Array.isArray(cat.subcategories)
        ? cat.subcategories.filter((s) => Boolean(String(s || "").trim()))
        : [];

      return {
        _id: cat._id,
        name: cat.name,
        description: cat.description || "",
        itemCount: matchingProducts.length,
        maxDiscount,
        coverImage,
        subcategories: subs,
        href: `/products?category=${encodeURIComponent(cat.name)}`,
      };
    });

    return cards.sort((a, b) => {
      if (b.itemCount !== a.itemCount) return b.itemCount - a.itemCount;
      return a.name.localeCompare(b.name);
    });
  }, [categories, inStockProducts]);

  const filteredSports = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return sportCards.filter((sport) => {
      if (inStockOnly && sport.itemCount === 0) return false;
      if (!q) return true;
      return (
        sport.name.toLowerCase().includes(q) ||
        sport.description.toLowerCase().includes(q) ||
        sport.subcategories.some((sub) => sub.toLowerCase().includes(q))
      );
    });
  }, [sportCards, searchTerm, inStockOnly]);

  const totalInStock = inStockProducts.length;

  return (
    <div className="sk-page-shell bg-[#FAFAF9] dark:bg-[#0B1120] min-h-screen py-3 sm:py-5">
      <div className="container max-w-[1400px] mx-auto px-3 sm:px-6 lg:px-8 space-y-3.5 sm:space-y-4">
        {/* Breadcrumb */}
        <nav
          aria-label="Breadcrumb"
          className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400"
        >
          <Link href="/" className="hover:text-[#F97316] transition">
            Home
          </Link>
          <ChevronRight size={13} />
          <span className="font-semibold text-[#0F172A] dark:text-white">All Sports</span>
        </nav>

        {/* Hero / Filter Header */}
        <section className="rounded-2xl bg-[#0F172A] text-white p-4 sm:p-5 lg:p-6 border border-slate-800 shadow-sm relative overflow-hidden">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-12 -top-12 w-44 h-44 rounded-full border border-white/10"
          />
          <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-3.5">
            <div className="space-y-1.5 max-w-2xl">
              <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#F97316]/15 border border-[#F97316]/30 text-[#F97316] text-[11px] font-bold">
                <Trophy size={12} />
                <span>
                  {sportCards.length > 0
                    ? `${sportCards.length} Sports Categories • ${totalInStock} In-Stock Items`
                    : "Official Sportify Kashmir Catalog"}
                </span>
              </div>
              <h1 className="font-display text-xl sm:text-3xl font-extrabold tracking-tight text-white">
                Explore All Sports
              </h1>
              <p className="text-xs sm:text-sm text-slate-300 leading-snug">
                Browse live sports categories, subcategories, Kashmir willow cricket bats, team gear, and fitness equipment stocked in Handwara, Kashmir.
              </p>
            </div>

            {/* Search & Quick Filter Bar */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 w-full lg:w-auto">
              <div className="relative flex-1 sm:w-72">
                <Search
                  size={15}
                  className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"
                />
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Search sport or gear (e.g. Cricket)..."
                  aria-label="Search sports categories"
                  className="w-full min-h-[44px] pl-9 pr-9 py-2 rounded-xl bg-white/10 border border-white/15 text-base sm:text-sm text-white placeholder-slate-400 outline-none focus:border-[#F97316] focus:bg-slate-900"
                />
                {searchTerm && (
                  <button
                    type="button"
                    onClick={() => setSearchTerm("")}
                    aria-label="Clear sport search"
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-white cursor-pointer"
                  >
                    <X size={15} />
                  </button>
                )}
              </div>

              <button
                type="button"
                onClick={() => setInStockOnly((prev) => !prev)}
                aria-pressed={inStockOnly}
                className={`min-h-[44px] px-4 py-2 rounded-xl text-xs font-bold border transition cursor-pointer whitespace-nowrap ${
                  inStockOnly
                    ? "bg-[#F97316] border-[#F97316] text-[#0F172A]"
                    : "bg-white/10 border-white/15 text-white hover:border-[#F97316]"
                }`}
              >
                {inStockOnly ? "Showing In-Stock" : "In-Stock Only"}
              </button>
            </div>
          </div>
        </section>

        {/* Live Sports Grid */}
        {loading ? (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-2.5 sm:gap-3.5">
            {Array.from({ length: 8 }).map((_, i) => (
              <div
                key={i}
                className="rounded-2xl bg-white dark:bg-[#131C2E] border border-slate-200 dark:border-slate-800 overflow-hidden"
              >
                <div className="aspect-[16/10] skeleton-shimmer" />
                <div className="p-3 space-y-2">
                  <div className="h-4 w-2/3 rounded skeleton-shimmer" />
                  <div className="h-3 w-full rounded skeleton-shimmer" />
                  <div className="h-7 w-full rounded-xl skeleton-shimmer" />
                </div>
              </div>
            ))}
          </div>
        ) : filteredSports.length === 0 ? (
          <div className="rounded-2xl bg-white dark:bg-[#131C2E] border border-slate-200 dark:border-slate-800 p-8 sm:p-12 text-center space-y-4">
            <Trophy size={36} className="mx-auto text-[#F97316]" />
            <div className="space-y-1">
              <h2 className="text-lg font-bold text-[#0F172A] dark:text-white">
                No matching sports found
              </h2>
              <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
                Try clearing your filter or browse all products in the store.
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-3">
              {(searchTerm || inStockOnly) && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchTerm("");
                    setInStockOnly(false);
                  }}
                  className="sk-btn-secondary px-5 py-2.5 text-xs cursor-pointer"
                >
                  Reset Filters
                </button>
              )}
              <Link href="/products" className="sk-btn-primary px-5 py-2.5 text-xs inline-flex items-center gap-1.5">
                <span>Browse All Products</span>
                <ArrowRight size={14} />
              </Link>
            </div>
          </div>
        ) : (
          <section aria-label="Sports categories directory">
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-2.5 sm:gap-3.5">
              {filteredSports.map((sport) => (
                <article
                  key={sport._id}
                  className="group rounded-2xl bg-white dark:bg-[#131C2E] border border-slate-200 dark:border-slate-800 hover:border-[#F97316] shadow-xs hover:shadow-md transition flex flex-col overflow-hidden"
                >
                  {/* Visual Header */}
                  <Link
                    href={sport.href}
                    className="relative aspect-[16/10] w-full bg-[#F5F4F5] dark:bg-slate-800 overflow-hidden block"
                  >
                    <ProductImage
                      src={sport.coverImage}
                      alt={sport.name}
                      fill
                      disableAspectRatio
                      sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 20vw"
                      className="object-cover object-center group-hover:scale-105 transition-transform duration-300"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#0F172A]/85 via-[#0F172A]/20 to-transparent pointer-events-none" />

                    {sport.maxDiscount > 0 && (
                      <span className="absolute top-2 left-2 bg-[#DC2626] text-white text-[10px] font-bold px-1.5 py-0.5 rounded-md shadow-xs">
                        Up to {sport.maxDiscount}% OFF
                      </span>
                    )}

                    <span className="absolute top-2 right-2 text-[10px] font-bold px-2 py-0.5 rounded-full bg-white/95 dark:bg-slate-900/95 text-[#0F172A] dark:text-white shadow-xs">
                      {sport.itemCount > 0 ? `${sport.itemCount} items` : "Explore"}
                    </span>

                    <h2 className="absolute bottom-2 left-2.5 right-2.5 font-display text-sm sm:text-base font-extrabold text-white truncate drop-shadow-xs">
                      {sport.name}
                    </h2>
                  </Link>

                  {/* Body + Subcategories */}
                  <div className="p-2.5 sm:p-3 flex flex-col flex-1 justify-between gap-2">
                    <div className="space-y-1.5">
                      {sport.description && (
                        <p className="text-[11px] text-slate-600 dark:text-slate-300 line-clamp-2 leading-snug">
                          {sport.description}
                        </p>
                      )}

                      {sport.subcategories.length > 0 && (
                        <div className="flex flex-wrap gap-1">
                          {sport.subcategories.slice(0, 4).map((sub) => (
                            <Link
                              key={sub}
                              href={`/products?category=${encodeURIComponent(sport.name)}&search=${encodeURIComponent(sub)}`}
                              className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-[#F5F4F5] dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-[#F97316] hover:text-[#0F172A] transition"
                            >
                              {sub}
                            </Link>
                          ))}
                        </div>
                      )}
                    </div>

                    <Link
                      href={sport.href}
                      className="pt-1.5 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs font-bold text-[#EA580C] dark:text-[#F97316] group-hover:underline"
                    >
                      <span>Shop {sport.name}</span>
                      <ChevronRight size={14} className="group-hover:translate-x-0.5 transition-transform" />
                    </Link>
                  </div>
                </article>
              ))}
            </div>
          </section>
        )}

        {/* Quick Sports Collections Strip */}
        <section aria-label="Quick collections" className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3">
          <Link
            href="/bat-finder"
            className="p-3 rounded-xl bg-white dark:bg-[#131C2E] border border-slate-200 dark:border-slate-800 hover:border-[#F97316] transition flex items-center gap-2.5"
          >
            <span className="w-9 h-9 rounded-lg bg-[#F97316]/15 text-[#F97316] flex items-center justify-center shrink-0">
              <Compass size={16} />
            </span>
            <div className="min-w-0">
              <p className="text-xs sm:text-sm font-bold text-[#0F172A] dark:text-white truncate">Bat Finder</p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">60-sec sizing quiz</p>
            </div>
          </Link>

          <Link
            href="/bundles"
            className="p-3 rounded-xl bg-white dark:bg-[#131C2E] border border-slate-200 dark:border-slate-800 hover:border-[#F97316] transition flex items-center gap-2.5"
          >
            <span className="w-9 h-9 rounded-lg bg-[#F97316]/15 text-[#F97316] flex items-center justify-center shrink-0">
              <Package size={16} />
            </span>
            <div className="min-w-0">
              <p className="text-xs sm:text-sm font-bold text-[#0F172A] dark:text-white truncate">Combo Bundles</p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">Save 10% on kits</p>
            </div>
          </Link>

          <Link
            href="/sale"
            className="p-3 rounded-xl bg-white dark:bg-[#131C2E] border border-slate-200 dark:border-slate-800 hover:border-[#F97316] transition flex items-center gap-2.5"
          >
            <span className="w-9 h-9 rounded-lg bg-[#F97316]/15 text-[#F97316] flex items-center justify-center shrink-0">
              <Tag size={16} />
            </span>
            <div className="min-w-0">
              <p className="text-xs sm:text-sm font-bold text-[#0F172A] dark:text-white truncate">Season Deals</p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">Verified offers</p>
            </div>
          </Link>

          <Link
            href="/wholesale"
            className="p-3 rounded-xl bg-white dark:bg-[#131C2E] border border-slate-200 dark:border-slate-800 hover:border-[#F97316] transition flex items-center gap-2.5"
          >
            <span className="w-9 h-9 rounded-lg bg-[#F97316]/15 text-[#F97316] flex items-center justify-center shrink-0">
              <Sparkles size={16} />
            </span>
            <div className="min-w-0">
              <p className="text-xs sm:text-sm font-bold text-[#0F172A] dark:text-white truncate">Wholesale</p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">Clubs &amp; academies</p>
            </div>
          </Link>
        </section>
      </div>
    </div>
  );
}
