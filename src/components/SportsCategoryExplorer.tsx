import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { isProductInStock } from "@/lib/storeConfig";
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
  maxDiscount: number;
  coverImage: string;
  link: string;
}

function buildCategoryTiles(catData: DbCategory[], prods: any[]): CategoryTile[] {
  return catData.map((cat: DbCategory) => {
    const matching = prods.filter((p) => {
      if (!isProductInStock(p)) return false;
      const pCat = typeof p.category === "object" ? p.category?.name : p.category;
      const pName = String(p.name || "").toLowerCase();
      const cLower = cat.name?.toLowerCase() || "";
      if (pCat?.toLowerCase() === cLower) return true;
      if (!pCat && cLower === "cricket" && /\b(cricket|willow|bat|stump)\b/.test(pName)) return true;
      return false;
    });

    const maxDiscount = matching.reduce(
      (max, p) => Math.max(max, Number(p.discount || 0)),
      0
    );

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
      maxDiscount,
      coverImage,
      link: `/products?category=${encodeURIComponent(cat.name)}`,
    };
  });
}

export default function SportsCategoryExplorer({
  initialCategories = [],
  initialProducts = [],
}: {
  initialCategories?: DbCategory[];
  initialProducts?: any[];
}) {
  const categories = buildCategoryTiles(initialCategories, initialProducts);
  if (categories.length === 0) return null;

  return (
    <section aria-labelledby="categories-heading" className="w-full cv-auto">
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

      {/* Decathlon-Style Square Photo Category Strip */}
      <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-8 gap-3">
        {categories.map((cat) => (
          <Link
            key={cat.id}
            href={cat.link}
            className="group relative aspect-square rounded-xl overflow-hidden bg-[#F5F4F5] dark:bg-[#131C2E] border border-slate-200 dark:border-slate-800 hover:border-[#F97316] shadow-xs hover:shadow-md transition cursor-pointer"
          >
            <ProductImage
              src={cat.coverImage}
              alt={cat.name}
              fill
              sizes="(max-width: 640px) 32vw, 150px"
              className="object-cover object-center group-hover:scale-105 transition-transform duration-300"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#0F172A]/85 via-[#0F172A]/20 to-transparent pointer-events-none" />

            {cat.maxDiscount > 0 && (
              <span className="absolute top-2 left-2 bg-[#DC2626] text-white text-[10px] font-bold px-1.5 py-0.5 rounded shadow-xs z-10">
                Up to {cat.maxDiscount}% OFF
              </span>
            )}

            <div className="absolute inset-x-2 bottom-2 flex items-center justify-between gap-1 z-10">
              <span className="text-xs sm:text-[13px] font-bold text-white truncate drop-shadow-xs">
                {cat.name}
              </span>
              {cat.itemCount > 0 && (
                <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-white/90 text-[#0F172A] shrink-0">
                  {cat.itemCount}
                </span>
              )}
            </div>
          </Link>
        ))}

        {/* Quick "View All" Tile */}
        <Link
          href="/products"
          className="group relative aspect-square rounded-xl overflow-hidden bg-[#F5F4F5] dark:bg-[#131C2E] border border-dashed border-slate-300 dark:border-slate-700 hover:border-[#F97316] flex flex-col items-center justify-center text-center p-3 transition cursor-pointer"
        >
          <span className="w-9 h-9 rounded-full bg-[#F97316] text-white flex items-center justify-center mb-2 group-hover:scale-110 transition-transform">
            <ChevronRight size={18} />
          </span>
          <span className="text-xs font-bold text-[#0F172A] dark:text-white group-hover:text-[#F97316]">
            All Gear
          </span>
          <span className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5">
            {initialProducts.length}+ Items
          </span>
        </Link>
      </div>
    </section>
  );
}
