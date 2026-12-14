import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { isProductInStock } from "@/lib/storeConfig";

interface DbCategory {
  _id: string;
  name: string;
  description?: string;
}

interface CategoryTile {
  id: string;
  name: string;
  itemCount: number;
  icon: string;
  link: string;
}

const CATEGORY_ICONS: Record<string, string> = {
  cricket: "🏏",
  football: "⚽",
  badminton: "🏸",
  "gym & fitness": "🏋️",
  gym: "🏋️",
  fitness: "🏋️",
  running: "👟",
  "sports wear": "🎽",
  apparel: "🎽",
  basketball: "🏀",
  volleyball: "🏐",
  tennis: "🎾",
  cycling: "🚴",
};

function buildCategoryTiles(catData: DbCategory[], prods: any[]): CategoryTile[] {
  return catData
    .map((cat: DbCategory) => {
      const count = prods.filter((p) => {
        if (!isProductInStock(p)) return false;
        const pCat = typeof p.category === "object" ? p.category?.name : p.category;
        return pCat?.toLowerCase() === cat.name?.toLowerCase();
      }).length;

      if (count <= 0) return null;

      const iconKey = cat.name?.toLowerCase() || "";
      const icon = CATEGORY_ICONS[iconKey] || "🏆";

      return {
        id: cat._id,
        name: cat.name,
        itemCount: count,
        icon,
        link: `/products?category=${encodeURIComponent(cat.name)}`,
      };
    })
    .filter((tile): tile is CategoryTile => tile !== null);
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

  // Repeat tiles into 2 identical half-tracks so -50% translate3d loops seamlessly right-to-left on wide screens
  const singleHalf = categories.length < 6 ? [...categories, ...categories] : categories;
  const marqueeItems = [...singleHalf, ...singleHalf];

  return (
    <section aria-labelledby="categories-heading" className="w-full py-1 cv-auto">
      <div className="flex items-center justify-between mb-2.5 gap-3">
        <div className="flex items-baseline gap-2.5 flex-wrap">
          <h2 id="categories-heading" className="sk-section-title text-lg sm:text-xl text-[#0F172A] dark:text-[#F8FAFC]">
            Shop by Sport Category
          </h2>
          <span className="hidden sm:inline text-xs text-[#64748B] dark:text-slate-400">
            In-stock gear across all sports
          </span>
        </div>

        <Link
          href="/categories"
          className="text-xs sm:text-sm font-bold text-[#F97316] hover:underline flex items-center gap-0.5 shrink-0 min-h-[36px]"
        >
          <span>All Categories</span>
          <ChevronRight size={15} />
        </Link>
      </div>

      {/* Single Compact Horizontal Row Moving Right-to-Left (Pauses on Hover/Focus) */}
      <div className="group/explorer relative overflow-hidden py-1">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 left-0 w-6 bg-gradient-to-r from-[#FAFAF9] dark:from-[#0F172A] to-transparent z-10"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 right-0 w-6 bg-gradient-to-l from-[#FAFAF9] dark:from-[#0F172A] to-transparent z-10"
        />

        <div className="animate-marquee-rtl-sports flex items-center gap-2.5 sm:gap-3">
          {marqueeItems.map((cat, index) => {
            const isDuplicate = index >= singleHalf.length;
            return (
              <Link
                key={`${cat.id}-${index}`}
                href={cat.link}
                aria-hidden={isDuplicate ? "true" : undefined}
                tabIndex={isDuplicate ? -1 : undefined}
                className="group shrink-0 bg-white dark:bg-[#1E293B] rounded-[12px] px-3 py-2 min-h-[46px] border border-slate-200 dark:border-slate-700 shadow-xs hover:shadow-md hover:border-[#F97316] transition flex items-center gap-2 cursor-pointer whitespace-nowrap"
              >
                <span
                  aria-hidden="true"
                  className="w-7 h-7 rounded-lg bg-[#F5E9D3] dark:bg-slate-800 flex items-center justify-center text-sm shrink-0"
                >
                  {cat.icon}
                </span>
                <span className="text-xs sm:text-[13px] font-bold text-[#0F172A] dark:text-[#F8FAFC] group-hover:text-[#F97316] transition-colors">
                  {cat.name}
                </span>
                <span className="text-[11px] font-semibold px-1.5 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-[#64748B] dark:text-slate-300">
                  {cat.itemCount}
                </span>
              </Link>
            );
          })}
        </div>
      </div>
    </section>
  );
}
