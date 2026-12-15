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

  return (
    <section aria-labelledby="categories-heading" className="w-full cv-auto">
      <div className="flex items-center justify-between mb-5 gap-4">
        <h2 id="categories-heading" className="sk-section-title text-xl sm:text-2xl text-[#0F172A] dark:text-[#F8FAFC]">
          Shop by Sport
        </h2>

        <Link
          href="/categories"
          className="text-xs sm:text-sm font-semibold text-[#F97316] hover:underline flex items-center gap-1 shrink-0"
        >
          <span>All Categories</span>
          <ChevronRight size={15} />
        </Link>
      </div>

      {/* Calm, Scannable Category Row (Zero continuous motion clutter) */}
      <div className="flex items-center gap-3 overflow-x-auto scrollbar-none snap-x pb-1">
        {categories.map((cat) => (
          <Link
            key={cat.id}
            href={cat.link}
            className="group snap-start shrink-0 bg-white dark:bg-[#131C2E] rounded-xl px-4 py-3 min-h-[48px] border border-slate-200 dark:border-slate-800 hover:border-[#F97316] transition flex items-center gap-3 cursor-pointer whitespace-nowrap"
          >
            <span className="text-xs sm:text-sm font-semibold text-[#0F172A] dark:text-[#F8FAFC] group-hover:text-[#F97316] transition-colors">
              {cat.name}
            </span>
            <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
              {cat.itemCount}
            </span>
          </Link>
        ))}
      </div>
    </section>
  );
}
