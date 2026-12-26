"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { cachedJson } from "@/lib/clientCache";
import { calculateProductPricing, isProductInStock } from "@/lib/storeConfig";
import { resolveProductImage } from "@/lib/imageHelper";
import ProductImage from "@/components/ProductImage";

interface DbCategory {
  _id: string;
  name: string;
  description?: string;
  image?: string;
}

interface CategoryTile {
  id: string;
  name: string;
  itemCount: number;
  offerLabel: string | null;
  coverImage: string;
  link: string;
}

function getCategoryRef(cat: any): { id: string; name: string } {
  if (!cat) return { id: "", name: "" };
  if (typeof cat === "object") {
    return { id: String(cat._id || ""), name: String(cat.name || "").trim() };
  }
  const str = String(cat).trim();
  const isObjId = /^[0-9a-fA-F]{24}$/.test(str);
  return { id: isObjId ? str : "", name: isObjId ? "" : str };
}

function buildCategoryTiles(catData: DbCategory[], prods: any[]): CategoryTile[] {
  const tiles = catData.map((cat: DbCategory) => {
    const cLower = String(cat.name || "").toLowerCase().trim();
    const matching = prods.filter((p) => {
      if (!isProductInStock(p)) return false;
      const { id: pCatId, name: pCatName } = getCategoryRef(p.category);
      const pCatLower = pCatName.toLowerCase();
      if (pCatId && pCatId === cat._id) return true;
      if (pCatLower && pCatLower === cLower) return true;
      if (!pCatId && !pCatLower && cLower === "cricket") {
        const pName = String(p.name || "").toLowerCase();
        return /\b(cricket|willow|bat|stump|wickets?)\b/.test(pName);
      }
      return false;
    });

    const realDiscounts = matching
      .map((p) => calculateProductPricing(p.price, p.discount))
      .filter((pricing) => pricing.isDiscounted && pricing.discountPercent > 0)
      .map((pricing) => pricing.discountPercent);

    let offerLabel: string | null = null;
    if (realDiscounts.length > 0) {
      const minD = Math.min(...realDiscounts);
      const maxD = Math.max(...realDiscounts);
      offerLabel = minD === maxD ? `${maxD}% OFF` : `Up to ${maxD}% OFF`;
    }

    const firstProdImg = matching.find((p) => Array.isArray(p.productImgUrls) && p.productImgUrls[0]);
    const coverImage = cat.image
      ? resolveProductImage(cat.image)
      : firstProdImg
      ? resolveProductImage(firstProdImg)
      : "/hero-banner-1.webp";

    return {
      id: cat._id,
      name: cat.name,
      itemCount: matching.length,
      offerLabel,
      coverImage,
      link: `/products?category=${encodeURIComponent(cat.name)}`,
    };
  });

  // Put categories with active stocked items first while keeping up to 11 + All Gear (clean 2 rows)
  return tiles.sort((a, b) => b.itemCount - a.itemCount);
}

export default function SportsCategoryExplorer({
  initialCategories = [],
  initialProducts = [],
}: {
  initialCategories?: DbCategory[];
  initialProducts?: any[];
}) {
  const [catList, setCatList] = useState<DbCategory[]>(initialCategories);
  const [prodList, setProdList] = useState<any[]>(initialProducts);

  useEffect(() => {
    if (catList.length > 0 && prodList.length > 0) return;
    const apiUrl = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000").replace(/\/$/, "");
    let cancelled = false;
    Promise.all([
      catList.length > 0 ? Promise.resolve(null) : cachedJson<{ success: boolean; data?: DbCategory[] }>(`${apiUrl}/category/all`, 60_000),
      prodList.length > 0 ? Promise.resolve(null) : cachedJson<{ success: boolean; data?: any }>(`${apiUrl}/product/getAll`, 60_000),
    ])
      .then(([catRes, prodRes]) => {
        if (cancelled) return;
        if (catRes?.success && Array.isArray(catRes.data) && catRes.data.length > 0) {
          setCatList(catRes.data);
        }
        const rawProds = Array.isArray(prodRes?.data)
          ? prodRes.data
          : prodRes?.data?.items && Array.isArray(prodRes.data.items)
          ? prodRes.data.items
          : [];
        if (rawProds.length > 0) setProdList(rawProds);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [catList.length, prodList.length]);

  const categories = buildCategoryTiles(catList, prodList);
  if (categories.length === 0) return null;

  const inStockCount = prodList.filter((p) => isProductInStock(p)).length;
  const totalTiles = categories.length + 1; // categories + All Gear tile
  const colsPerRow = Math.max(4, Math.min(8, Math.ceil(totalTiles / 2)));
  const desktopColsClass =
    colsPerRow === 4
      ? "md:grid-cols-4"
      : colsPerRow === 5
      ? "md:grid-cols-5"
      : colsPerRow === 6
      ? "md:grid-cols-6"
      : colsPerRow === 7
      ? "md:grid-cols-7"
      : "md:grid-cols-8";

  return (
    <section aria-labelledby="categories-heading" className="w-full">
      <div className="flex items-center justify-between mb-4 gap-4">
        <h2 id="categories-heading" className="sk-section-title text-xl sm:text-2xl text-[#0F172A] dark:text-[#F8FAFC]">
          Shop by Sport
        </h2>

        <Link
          href="/categories"
          className="text-xs sm:text-sm font-semibold text-[#EA580C] dark:text-[#F97316] hover:underline flex items-center gap-1 shrink-0"
        >
          <span>All Categories</span>
          <ChevronRight size={15} />
        </Link>
      </div>

      {/* Exact 2-Row ("2 Lines") full-width compact grid with zero empty right-side gap */}
      <div
        className={`grid grid-rows-2 grid-flow-col auto-cols-[calc((100%-24px)/3)] sm:auto-cols-[calc((100%-36px)/4)] gap-3 overflow-x-auto scrollbar-none pb-1 md:grid-rows-none md:grid-flow-row md:auto-cols-auto md:overflow-visible md:pb-0 ${desktopColsClass}`}
      >
        {categories.map((cat, idx) => (
          <Link
            key={cat.id}
            href={cat.link}
            className="group relative aspect-square md:aspect-auto md:h-[152px] rounded-xl overflow-hidden bg-[#F5F4F5] dark:bg-[#131C2E] border border-slate-200 dark:border-slate-800 hover:border-[#F97316] shadow-xs hover:shadow-md transition cursor-pointer"
          >
            <ProductImage
              src={cat.coverImage}
              alt={cat.name}
              fill
              priority={idx < 2}
              loading={idx < 4 ? "eager" : "lazy"}
              disableAspectRatio
              sizes="(max-width: 640px) 130px, 220px"
              className="object-cover object-center group-hover:scale-105 transition-transform duration-300"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#0F172A]/85 via-[#0F172A]/20 to-transparent pointer-events-none" />

            {cat.offerLabel && (
              <span className="absolute top-2 left-2 bg-[#DC2626] text-white text-[10px] font-bold px-1.5 py-0.5 rounded shadow-xs z-10">
                {cat.offerLabel}
              </span>
            )}

            <div className="absolute inset-x-2 bottom-2 flex items-center justify-between gap-1 z-10">
              <span className="text-xs sm:text-[13px] font-bold text-white truncate drop-shadow-xs">
                {cat.name}
              </span>
              {cat.itemCount > 0 && (
                <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-white/90 dark:bg-slate-900/90 text-[#0F172A] dark:text-white shrink-0">
                  {cat.itemCount}
                </span>
              )}
            </div>
          </Link>
        ))}

        {/* Quick "View All" Tile */}
        <Link
          href="/products"
          className="group relative aspect-square md:aspect-auto md:h-[152px] rounded-xl overflow-hidden bg-[#F5F4F5] dark:bg-[#131C2E] border border-dashed border-slate-300 dark:border-slate-700 hover:border-[#F97316] flex flex-col items-center justify-center text-center p-3 transition cursor-pointer"
        >
          <span className="w-9 h-9 rounded-full bg-[#F97316] text-white flex items-center justify-center mb-2 group-hover:scale-110 transition-transform">
            <ChevronRight size={18} />
          </span>
          <span className="text-xs font-bold text-[#0F172A] dark:text-white group-hover:text-[#F97316]">
            All Gear
          </span>
          <span className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5">
            {inStockCount > 0 ? `${inStockCount} Items` : "Browse All"}
          </span>
        </Link>
      </div>
    </section>
  );
}
