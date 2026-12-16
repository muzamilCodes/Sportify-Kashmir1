"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { ChevronRight, Star, Tag, Truck, Shield, Clock } from "lucide-react";
import { cachedJson } from "@/lib/clientCache";
import ProductImage from "@/components/ProductImage";
import { isProductInStock, STORE_CONFIG } from "@/lib/storeConfig";
import { CategoryCardSkeleton } from "@/components/shared/SkeletonLoaders";

export interface CategoryItem {
  _id: string;
  name: string;
  description?: string;
  image?: string;
  subcategories?: string[];
  slug?: string;
}

const CricketIcon = ({ className }: { className?: string }) => (
  <svg xmlns="http://www.w3.org/2000/svg" width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className={className}>
    <path d="M11.5 12.5 6 18c-2.5-1.5-5-.5-7 2 2.5 1.5 5 .5 7-2l5.5-5.5Z" />
    <path d="m12 12 5.5-5.5c2.5 1.5 5 .5 7-2-2.5-1.5-5-.5-7 2L12 12Z" />
    <circle cx="12" cy="12" r="2" />
  </svg>
);

const FootballIcon = ({ className }: { className?: string }) => (
  <svg xmlns="http://www.w3.org/2000/svg" width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className={className}>
    <circle cx="12" cy="12" r="10" />
    <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" />
    <path d="M2 12a15.3 15.3 0 0 1 10-4 15.3 15.3 0 0 1 10 4 15.3 15.3 0 0 1-10 4 15.3 15.3 0 0 1-10-4z" />
  </svg>
);

export default function CategoriesClient({
  initialCategories = [],
  initialCounts = {},
}: {
  initialCategories?: CategoryItem[];
  initialCounts?: Record<string, number>;
}) {
  const [categories, setCategories] = useState<CategoryItem[]>(initialCategories);
  const [categoryCounts, setCategoryCounts] = useState<Record<string, number>>(initialCounts);
  const [loading, setLoading] = useState<boolean>(initialCategories.length === 0);

  useEffect(() => {
    if (initialCategories.length > 0) return;
    const fetchCategories = async () => {
      try {
        setLoading(true);
        const apiBase = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000").replace(/\/$/, "");
        const [result, prodRes] = await Promise.all([
          cachedJson<{ success: boolean; data: CategoryItem[] }>(`${apiBase}/category/all`),
          cachedJson<{ success: boolean; data: any }>(`${apiBase}/product/getAll`),
        ]);
        if (result?.success && result.data) setCategories(result.data);
        if (prodRes?.success && prodRes.data) {
          const prods = Array.isArray(prodRes.data) ? prodRes.data : prodRes.data?.items || [];
          const counts: Record<string, number> = {};
          prods.forEach((p: any) => {
            if (!isProductInStock(p)) return;
            const catName = (typeof p.category === "object" ? p.category?.name : p.category) || "";
            const key = catName.toLowerCase();
            if (key) counts[key] = (counts[key] || 0) + 1;
          });
          setCategoryCounts(counts);
        }
      } catch (err) {
        console.error("Error fetching categories:", err);
      } finally {
        setLoading(false);
      }
    };
    void fetchCategories();
  }, [initialCategories.length]);

  const getCategoryIcon = (name: string) => {
    const lowerName = name.toLowerCase();
    if (lowerName.includes("cricket")) return <CricketIcon className="w-10 h-10" />;
    if (lowerName.includes("football")) return <FootballIcon className="w-10 h-10" />;
    return <Star className="w-10 h-10" />;
  };

  const getCategoryGradient = (name: string) => {
    const lowerName = name.toLowerCase();
    if (lowerName.includes("cricket")) return "from-green-700 to-emerald-800";
    if (lowerName.includes("football")) return "from-blue-700 to-indigo-800";
    if (lowerName.includes("basketball")) return "from-orange-500 to-red-600";
    if (lowerName.includes("fitness") || lowerName.includes("gym")) return "from-slate-800 to-slate-900";
    return "from-[#0F172A] to-slate-800";
  };

  const getPopularItems = (cat: CategoryItem) => {
    if (cat.subcategories && cat.subcategories.length > 0) return cat.subcategories;
    const lowerName = cat.name.toLowerCase();
    if (lowerName.includes("cricket")) return ["Willow Bats", "Balls", "Pads", "Gloves"];
    if (lowerName.includes("football")) return ["Match Balls", "Boots", "Gloves"];
    return ["Equipment", "Training", "Gear"];
  };

  return (
    <div className="min-h-screen bg-white dark:bg-[#0F172A]">
      <div className="relative overflow-hidden bg-[#F5F4F5] dark:bg-[#0F172A] text-[#0F172A] dark:text-white border-b border-slate-200 dark:border-slate-800">
        <div className="container mx-auto px-4 py-10 relative">
          <div className="text-center max-w-3xl mx-auto">
            <h1 className="font-display text-3xl md:text-4xl font-black mb-2">
              Shop by Sport Category
            </h1>
            <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 mb-2">
              Authentic Handwara &amp; Sangam crafted sports gear • {STORE_CONFIG.shippingPromiseShort}
            </p>
          </div>
        </div>
      </div>

      <div className="container mx-auto px-4 py-10 max-w-6xl">
        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {Array.from({ length: 6 }).map((_, i) => (
              <CategoryCardSkeleton key={i} />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {categories.map((category) => {
              const count = categoryCounts[category.name.toLowerCase()] || 0;
              return (
                <div
                  key={category._id}
                  className="group relative bg-white dark:bg-slate-800 rounded-2xl shadow-sm overflow-hidden hover:shadow-xl transition flex flex-col justify-between border border-slate-200 dark:border-slate-700"
                >
                  <div className="relative h-40 w-full bg-slate-100 dark:bg-slate-900 overflow-hidden">
                    {category.image ? (
                      <ProductImage
                        product={category.image}
                        alt={category.name}
                        fill
                        sizes="(max-width: 768px) 100vw, 33vw"
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                      />
                    ) : (
                      <div className={`w-full h-full bg-gradient-to-br ${getCategoryGradient(category.name)} flex items-center justify-center text-white`}>
                        {getCategoryIcon(category.name)}
                      </div>
                    )}
                    <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/25 to-transparent" />
                    <div className="absolute bottom-3 left-4 right-4 text-white flex items-center justify-between">
                      <h2 className="text-xl font-bold">{category.name}</h2>
                    </div>
                  </div>

                  <div className="p-5 flex flex-col flex-1 justify-between">
                    <div>
                      <p className="text-xs sm:text-sm text-[#64748B] dark:text-slate-300 mb-3 line-clamp-2">
                        {category.description || `Explore ${category.name} equipment crafted and inspected in Kashmir`}
                      </p>
                      <div className="flex flex-wrap gap-1.5 mb-4">
                        {getPopularItems(category).slice(0, 4).map((item) => (
                          <span
                            key={item}
                            className="text-[11px] px-2.5 py-0.5 rounded-md bg-[#F5E9D3]/70 dark:bg-slate-700 text-[#0F172A] dark:text-slate-200 font-semibold"
                          >
                            {item}
                          </span>
                        ))}
                      </div>
                    </div>

                    {count > 0 ? (
                      <Link
                        href={`/categories/${category.name.toLowerCase()}`}
                        className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 font-bold bg-[#F97316] hover:bg-orange-600 text-[#0F172A] py-2.5 rounded-xl transition text-xs sm:text-sm"
                      >
                        Explore {category.name} ({count})
                        <ChevronRight className="w-4 h-4" />
                      </Link>
                    ) : (
                      <Link
                        href={`/categories/${category.name.toLowerCase()}`}
                        className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 font-bold bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 hover:bg-amber-100 py-2.5 rounded-xl transition text-xs sm:text-sm"
                      >
                        Coming Soon • Notify on WhatsApp
                        <ChevronRight className="w-4 h-4" />
                      </Link>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        <div className="mt-12 grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="bg-white dark:bg-slate-800 rounded-xl p-5 text-center border border-slate-200 dark:border-slate-700">
            <Truck className="w-6 h-6 text-[#16A34A] mx-auto mb-2" />
            <h3 className="font-bold text-sm text-[#0F172A] dark:text-white">{STORE_CONFIG.shippingPromiseShort}</h3>
            <p className="text-xs text-[#64748B] dark:text-slate-300 mt-1">{STORE_CONFIG.shippingPromiseDetailed}</p>
          </div>
          <div className="bg-white dark:bg-slate-800 rounded-xl p-5 text-center border border-slate-200 dark:border-slate-700">
            <Shield className="w-6 h-6 text-[#F97316] mx-auto mb-2" />
            <h3 className="font-bold text-sm text-[#0F172A] dark:text-white">{STORE_CONFIG.returnPolicySummary}</h3>
            <p className="text-xs text-[#64748B] dark:text-slate-300 mt-1">Genuine Handwara &amp; Sangam workshop quality</p>
          </div>
          <div className="bg-white dark:bg-slate-800 rounded-xl p-5 text-center border border-slate-200 dark:border-slate-700">
            <Clock className="w-6 h-6 text-[#16A34A] mx-auto mb-2" />
            <h3 className="font-bold text-sm text-[#0F172A] dark:text-white">WhatsApp Support</h3>
            <p className="text-xs text-[#64748B] dark:text-slate-300 mt-1">{STORE_CONFIG.phoneDisplay}</p>
          </div>
        </div>
      </div>
    </div>
  );
}
