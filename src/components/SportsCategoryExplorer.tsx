"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { cachedJson } from "@/lib/clientCache";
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
  initialCategories,
  initialProducts,
}: {
  initialCategories?: DbCategory[];
  initialProducts?: any[];
}) {
  const [categories, setCategories] = useState<CategoryTile[]>(() =>
    initialCategories && initialCategories.length > 0
      ? buildCategoryTiles(initialCategories, initialProducts || [])
      : []
  );
  const API_URL = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000").replace(/\/$/, "");

  useEffect(() => {
    if (initialCategories && initialCategories.length > 0 && initialProducts && initialProducts.length > 0) {
      setCategories(buildCategoryTiles(initialCategories, initialProducts));
      return;
    }
    let isMounted = true;
    const fetchCategories = async () => {
      try {
        const [catData, prodData] = await Promise.all([
          cachedJson<any>(`${API_URL}/category/all`),
          cachedJson<any>(`${API_URL}/product/getAll`),
        ]);

        if (isMounted && catData?.success && Array.isArray(catData.data)) {
          const prods: any[] = prodData?.success && Array.isArray(prodData.data) ? prodData.data : [];
          setCategories(buildCategoryTiles(catData.data, prods));
        }
      } catch (err) {
        console.error("Failed to load categories:", err);
      }
    };

    void fetchCategories();
    return () => {
      isMounted = false;
    };
  }, [API_URL, initialCategories, initialProducts]);

  if (categories.length === 0) return null;

  return (
    <section aria-labelledby="categories-heading" className="w-full py-2">
      <div className="flex items-end justify-between mb-4 gap-3">
        <div>
          <h2 id="categories-heading" className="sk-section-title text-xl sm:text-2xl text-[#0F172A] dark:text-[#F8FAFC]">
            Shop by Sport Category
          </h2>
          <p className="text-xs sm:text-sm text-[#64748B] dark:text-slate-400 mt-0.5">
            In-stock equipment across verified store categories
          </p>
        </div>

        <Link
          href="/categories"
          className="text-xs sm:text-sm font-bold text-[#F97316] hover:underline flex items-center gap-1 shrink-0 min-h-[44px]"
        >
          <span>All Categories</span>
          <ChevronRight size={16} />
        </Link>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3 sm:gap-4">
        {categories.map((cat) => (
          <Link
            key={cat.id}
            href={cat.link}
            className="group bg-white dark:bg-zinc-900 rounded-xl px-4 py-3.5 min-h-[68px] border border-zinc-200 dark:border-zinc-800 shadow-xs hover:shadow-md hover:border-[#F97316]/60 transition flex items-center gap-3 cursor-pointer"
          >
            <div className="w-10 h-10 rounded-xl bg-[#F5E9D3] dark:bg-zinc-800 flex items-center justify-center text-xl shrink-0">
              <span aria-hidden="true">{cat.icon}</span>
            </div>
            <div className="min-w-0 flex-1">
              <h3 className="text-xs sm:text-sm font-bold text-[#0F172A] dark:text-[#F8FAFC] group-hover:text-[#F97316] transition-colors truncate">
                {cat.name}
              </h3>
              <span className="text-xs font-medium text-[#64748B] dark:text-slate-400 block">
                {cat.itemCount} {cat.itemCount === 1 ? "Product" : "Products"}
              </span>
            </div>
            <ChevronRight
              size={15}
              className="text-[#64748B] group-hover:text-[#F97316] shrink-0"
            />
          </Link>
        ))}
      </div>
    </section>
  );
}
