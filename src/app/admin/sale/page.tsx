"use client";

import { Clock, Edit, Flame, Search, Tag } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import { productApi } from "@/lib/api";
import { clearCachedJson } from "@/lib/clientCache";
import ProductImage from "@/components/ProductImage";

interface Product {
  _id: string;
  name: string;
  description: string;
  price: number;
  discount?: number;
  productImgUrls: string[];
  category?: { _id: string; name: string } | string;
  brand?: { _id: string; name: string } | string;
  isAvailable: boolean;
  isArchived: boolean;
  stock: number;
  onSale: boolean;
  saleEndsAt?: string | null;
}

function toDatetimeLocalValue(iso?: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function formatTimeRemaining(iso?: string | null): { text: string; expired: boolean } {
  if (!iso) return { text: "No expiry set", expired: false };
  const diff = new Date(iso).getTime() - Date.now();
  if (!Number.isFinite(diff) || diff <= 0) return { text: "Expired", expired: true };
  const totalMins = Math.floor(diff / 60000);
  const days = Math.floor(totalMins / (60 * 24));
  const hrs = Math.floor((totalMins % (60 * 24)) / 60);
  const mins = totalMins % 60;
  if (days > 0) return { text: `${days}d ${hrs}h left`, expired: false };
  if (hrs > 0) return { text: `${hrs}h ${mins}m left`, expired: false };
  return { text: `${Math.max(1, mins)}m left`, expired: false };
}

export default function AdminSalePage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [filteredProducts, setFilteredProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("all");
  const [onlyActiveDeals, setOnlyActiveDeals] = useState(false);
  const [categories, setCategories] = useState<{ _id: string; name: string }[]>([]);
  const [draftDates, setDraftDates] = useState<Record<string, string>>({});
  const [savingId, setSavingId] = useState<string | null>(null);

  useEffect(() => {
    fetchProducts();
    fetchCategories();
  }, []);

  useEffect(() => {
    filterProducts();
  }, [searchTerm, selectedCategory, onlyActiveDeals, products]);

  const fetchProducts = async () => {
    try {
      setLoading(true);
      const res = await productApi.getAll();
      const allProducts: Product[] = Array.isArray(res.data) ? res.data : res.data?.items || [];
      const activeProducts = allProducts.filter((p) => !p.isArchived);
      setProducts(activeProducts);
      const initialDates: Record<string, string> = {};
      for (const p of activeProducts) {
        initialDates[p._id] = toDatetimeLocalValue(p.saleEndsAt);
      }
      setDraftDates(initialDates);
    } catch (error) {
      console.error("Error fetching products:", error);
      toast.error("Failed to load products");
    } finally {
      setLoading(false);
    }
  };

  const fetchCategories = async () => {
    try {
      const apiUrl = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000").replace(/\/$/, "");
      const res = await fetch(`${apiUrl}/category/all`);
      const data = await res.json();
      if (data.success) {
        setCategories(data.data);
      }
    } catch (error) {
      console.error("Error fetching categories:", error);
    }
  };

  const filterProducts = () => {
    let result = [...products];

    if (searchTerm) {
      const q = searchTerm.toLowerCase();
      result = result.filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          p.description?.toLowerCase().includes(q)
      );
    }

    if (selectedCategory !== "all") {
      result = result.filter((p) => {
        const catId = typeof p.category === "object" ? p.category?._id : p.category;
        return catId === selectedCategory;
      });
    }

    if (onlyActiveDeals) {
      result = result.filter((p) => p.onSale);
    }

    setFilteredProducts(result);
  };

  const saveFlashDealState = async (
    productId: string,
    nextOnSale: boolean,
    localDateStr?: string
  ) => {
    setSavingId(productId);
    try {
      const effectiveLocal = nextOnSale
        ? localDateStr !== undefined
          ? localDateStr
          : draftDates[productId] || ""
        : "";
      const isoEnd =
        effectiveLocal && !Number.isNaN(new Date(effectiveLocal).getTime())
          ? new Date(effectiveLocal).toISOString()
          : null;

      if (nextOnSale && isoEnd && new Date(isoEnd).getTime() <= Date.now()) {
        toast.error("Flash Deal end time must be in the future");
        setSavingId(null);
        return;
      }

      const res = await productApi.update(productId, {
        onSale: nextOnSale,
        saleEndsAt: isoEnd,
      });

      if (res.success) {
        clearCachedJson();
        toast.success(
          nextOnSale
            ? isoEnd
              ? "Flash Deal activated with expiry timer"
              : "Flash Deal activated"
            : "Removed from Flash Deals"
        );
        setProducts((prev) =>
          prev.map((p) =>
            p._id === productId
              ? { ...p, onSale: nextOnSale, saleEndsAt: nextOnSale ? isoEnd : null }
              : p
          )
        );
        if (!nextOnSale) {
          setDraftDates((prev) => ({ ...prev, [productId]: "" }));
        } else if (localDateStr !== undefined) {
          setDraftDates((prev) => ({ ...prev, [productId]: localDateStr }));
        }
      } else {
        toast.error(res.message || "Failed to update Flash Deal");
      }
    } catch (error) {
      console.error("Error updating Flash Deal:", error);
      toast.error("Failed to update Flash Deal");
    } finally {
      setSavingId(null);
    }
  };

  const applyPresetAndEnable = (productId: string, hoursFromNow: number) => {
    const target = new Date(Date.now() + hoursFromNow * 3600 * 1000);
    const localStr = toDatetimeLocalValue(target.toISOString());
    void saveFlashDealState(productId, true, localStr);
  };

  const getCategoryName = (category: Product["category"]) => {
    if (!category) return "Uncategorized";
    if (typeof category === "string") return category;
    return category.name || "Uncategorized";
  };

  const getBrandName = (brand: Product["brand"]) => {
    if (!brand) return "Generic";
    if (typeof brand === "string") return brand;
    return brand.name || "Generic";
  };

  const activeCount = products.filter((p) => p.onSale).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white tracking-tight flex items-center gap-2">
            <Flame className="w-6 h-6 text-orange-500" />
            Flash Deals &amp; Timer Control
          </h1>
          <p className="text-slate-500 dark:text-slate-400 text-sm mt-1">
            Only products switched ON here (before their expiry time) appear in the Homepage Flash Deals strip &amp; Deals page.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setOnlyActiveDeals((prev) => !prev)}
          className={`px-3.5 py-2 rounded-xl text-xs font-bold border transition cursor-pointer shrink-0 ${
            onlyActiveDeals
              ? "bg-orange-500 text-white border-orange-500"
              : "bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:border-orange-500/40"
          }`}
        >
          {onlyActiveDeals ? `Showing Active (${activeCount})` : `Active Flash Deals (${activeCount})`}
        </button>
      </div>

      {/* Filters */}
      <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-sm border border-slate-200/80 dark:border-slate-700/80 p-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="relative">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 w-4 h-4" />
            <input
              type="text"
              placeholder="Search products..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-10 pr-4 py-2.5 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-orange-500/40"
            />
          </div>
          <div>
            <select
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
              className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-orange-500/40"
            >
              <option value="all">All Categories</option>
              {categories.map((cat) => (
                <option key={cat._id} value={cat._id}>
                  {cat.name}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Products Table */}
      <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-sm border border-slate-200/80 dark:border-slate-700/80 overflow-hidden">
        {loading ? (
          <div className="flex items-center justify-center p-12">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-orange-500"></div>
          </div>
        ) : filteredProducts.length === 0 ? (
          <div className="text-center py-12">
            <Tag className="w-12 h-12 text-slate-300 dark:text-slate-600 mx-auto mb-3" />
            <p className="text-slate-500 dark:text-slate-400 font-medium">No products found</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 dark:bg-slate-900/60 text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-700 text-xs uppercase font-semibold tracking-wider">
                <tr>
                  <th className="p-4">Product</th>
                  <th className="p-4">Price &amp; Stock</th>
                  <th className="p-4">Flash Deal Status</th>
                  <th className="p-4">End Date &amp; Time (Auto-Off)</th>
                  <th className="p-4 text-right">Edit</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-700/60">
                {filteredProducts.map((product) => {
                  const expiry = formatTimeRemaining(product.saleEndsAt);
                  const draftVal = draftDates[product._id] ?? "";
                  const busy = savingId === product._id;

                  return (
                    <tr key={product._id} className="hover:bg-slate-50/80 dark:hover:bg-slate-700/30 transition">
                      <td className="p-4">
                        <div className="flex items-center gap-3">
                          <div className="relative w-12 h-12 rounded-xl overflow-hidden bg-slate-100 dark:bg-slate-900 shrink-0 border border-slate-200 dark:border-slate-700">
                            <ProductImage
                              product={product}
                              alt={product.name}
                              fill
                              className="w-full h-full object-contain"
                            />
                          </div>
                          <div className="min-w-0">
                            <p className="font-semibold text-slate-900 dark:text-white line-clamp-1">
                              {product.name}
                            </p>
                            <p className="text-xs text-slate-500 dark:text-slate-400">
                              {getCategoryName(product.category)} • {getBrandName(product.brand)}
                            </p>
                          </div>
                        </div>
                      </td>

                      <td className="p-4">
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-slate-900 dark:text-white">
                            ₹{product.price}
                          </span>
                          {Boolean(product.discount && product.discount > 0) && (
                            <span className="text-[11px] bg-red-100 dark:bg-red-900/30 text-red-600 dark:text-red-300 px-1.5 py-0.5 rounded font-semibold">
                              -{product.discount}%
                            </span>
                          )}
                        </div>
                        <span
                          className={`inline-block mt-1 text-[11px] font-semibold ${
                            product.stock > 0
                              ? "text-emerald-600 dark:text-emerald-400"
                              : "text-red-600 dark:text-red-400"
                          }`}
                        >
                          {product.stock > 0 ? `${product.stock} in stock` : "Out of stock"}
                        </span>
                      </td>

                      <td className="p-4">
                        <div className="flex flex-col items-start gap-1.5">
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => saveFlashDealState(product._id, !product.onSale)}
                            className={`px-3 py-1 rounded-full text-xs font-semibold transition cursor-pointer disabled:opacity-50 ${
                              product.onSale && !expiry.expired
                                ? "bg-orange-500 text-white hover:bg-orange-600 shadow-xs"
                                : "bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-200 hover:bg-orange-500/15 hover:text-orange-600 dark:hover:text-orange-400"
                            }`}
                          >
                            {product.onSale ? (expiry.expired ? "Expired — Re-enable" : "Active • Turn Off") : "Enable Flash Deal"}
                          </button>

                          {product.onSale && (
                            <span
                              className={`inline-flex items-center gap-1 text-[11px] font-medium ${
                                expiry.expired
                                  ? "text-red-500"
                                  : "text-slate-500 dark:text-slate-400"
                              }`}
                            >
                              <Clock size={11} />
                              {expiry.text}
                            </span>
                          )}
                        </div>
                      </td>

                      <td className="p-4">
                        <div className="space-y-1.5 min-w-[235px]">
                          <div className="flex items-center gap-1.5">
                            <input
                              type="datetime-local"
                              value={draftVal}
                              onChange={(e) =>
                                setDraftDates((prev) => ({
                                  ...prev,
                                  [product._id]: e.target.value,
                                }))
                              }
                              className="px-2.5 py-1.5 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-orange-500/40"
                            />
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => saveFlashDealState(product._id, true, draftVal)}
                              className="px-2.5 py-1.5 rounded-lg bg-slate-900 dark:bg-orange-500 hover:bg-slate-800 dark:hover:bg-orange-600 text-white text-xs font-semibold transition cursor-pointer disabled:opacity-50"
                            >
                              Set
                            </button>
                          </div>

                          <div className="flex flex-wrap gap-1">
                            {[
                              { label: "+6h", hrs: 6 },
                              { label: "+24h", hrs: 24 },
                              { label: "+3d", hrs: 72 },
                              { label: "+7d", hrs: 168 },
                            ].map((preset) => (
                              <button
                                key={preset.label}
                                type="button"
                                disabled={busy}
                                onClick={() => applyPresetAndEnable(product._id, preset.hrs)}
                                className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-700/80 hover:bg-orange-500/15 hover:text-orange-600 dark:hover:text-orange-400 text-[10px] font-semibold text-slate-600 dark:text-slate-300 transition cursor-pointer"
                              >
                                {preset.label}
                              </button>
                            ))}
                            {draftVal && (
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => saveFlashDealState(product._id, product.onSale, "")}
                                className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-700/80 hover:bg-red-500/15 hover:text-red-500 text-[10px] font-semibold text-slate-500 dark:text-slate-400 transition cursor-pointer"
                              >
                                Clear Timer
                              </button>
                            )}
                          </div>
                        </div>
                      </td>

                      <td className="p-4 text-right">
                        <Link
                          href={`/admin/products/edit/${product._id}`}
                          className="p-2 text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-900/30 rounded-lg inline-flex items-center"
                          title="Edit Product"
                        >
                          <Edit size={16} />
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
