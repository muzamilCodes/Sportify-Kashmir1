"use client";

import { Clock, Edit, Flame, Megaphone, Search, Tag, Timer } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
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

function formatCountdown(iso?: string | null, nowMs = Date.now()): { label: string; expired: boolean } {
  if (!iso) return { label: "No end time limit", expired: false };
  const diff = new Date(iso).getTime() - nowMs;
  if (!Number.isFinite(diff) || diff <= 0) return { label: "Expired", expired: true };
  const totalSecs = Math.floor(diff / 1000);
  const days = Math.floor(totalSecs / 86400);
  const hrs = Math.floor((totalSecs % 86400) / 3600);
  const mins = Math.floor((totalSecs % 3600) / 60);
  const secs = totalSecs % 60;
  if (days > 0) {
    return {
      label: `${days}d ${String(hrs).padStart(2, "0")}h ${String(mins).padStart(2, "0")}m ${String(secs).padStart(2, "0")}s left`,
      expired: false,
    };
  }
  return {
    label: `${String(hrs).padStart(2, "0")}:${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")} left`,
    expired: false,
  };
}

export default function AdminSalePage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [filteredProducts, setFilteredProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("all");
  const [onlyActiveDeals, setOnlyActiveDeals] = useState(false);
  const [categories, setCategories] = useState<{ _id: string; name: string }[]>([]);
  const [savingId, setSavingId] = useState<string | null>(null);

  // Unified Global Flash Deal Timer state (applies to ALL active Flash Deal products)
  const [durationHours, setDurationHours] = useState<string>("");
  const [endingDateLocal, setEndingDateLocal] = useState<string>("");
  const [activeEndsAt, setActiveEndsAt] = useState<string | null>(null);
  const [savingSchedule, setSavingSchedule] = useState(false);
  const [sendingAlert, setSendingAlert] = useState(false);
  const [notifyUsersOnSave, setNotifyUsersOnSave] = useState(true);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  const API_URL = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000").replace(/\/$/, "");

  const fetchFlashSchedule = useCallback(async () => {
    try {
      const token = localStorage.getItem("token");
      const res = await fetch(`${API_URL}/admin/settings`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      const json = await res.json();
      if (json.success && json.data) {
        const endIso = json.data.flashSaleEndsAt || null;
        const durHrs = json.data.flashSaleDurationHours;
        setActiveEndsAt(endIso);
        setEndingDateLocal(toDatetimeLocalValue(endIso));
        setDurationHours(durHrs ? String(durHrs) : "");
      }
    } catch (error) {
      console.error("Failed to fetch Flash Deal schedule:", error);
    }
  }, [API_URL]);

  const fetchProducts = useCallback(async () => {
    try {
      setLoading(true);
      const res = await productApi.getAll();
      const allProducts: Product[] = Array.isArray(res.data) ? res.data : res.data?.items || [];
      const activeProducts = allProducts.filter((p) => !p.isArchived);
      setProducts(activeProducts);
    } catch (error) {
      console.error("Error fetching products:", error);
      toast.error("Failed to load products");
    } finally {
      setLoading(false);
    }
  }, []);

  const fetchCategories = useCallback(async () => {
    try {
      const res = await fetch(`${API_URL}/category/all`);
      const data = await res.json();
      if (data.success) {
        setCategories(data.data);
      }
    } catch (error) {
      console.error("Error fetching categories:", error);
    }
  }, [API_URL]);

  useEffect(() => {
    fetchProducts();
    fetchCategories();
    fetchFlashSchedule();
  }, [fetchProducts, fetchCategories, fetchFlashSchedule]);

  // Live 1s countdown & auto-sync when global timer finishes
  useEffect(() => {
    const id = setInterval(() => {
      const now = Date.now();
      setNowMs(now);
      if (activeEndsAt && new Date(activeEndsAt).getTime() <= now) {
        setActiveEndsAt(null);
        setEndingDateLocal("");
        setDurationHours("");
        void fetchProducts();
      }
    }, 1000);
    return () => clearInterval(id);
  }, [activeEndsAt, fetchProducts]);

  useEffect(() => {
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
  }, [searchTerm, selectedCategory, onlyActiveDeals, products]);

  const handleDurationChange = (hrsStr: string) => {
    setDurationHours(hrsStr);
    const hrs = Number(hrsStr);
    if (hrsStr && Number.isFinite(hrs) && hrs > 0) {
      const endDate = new Date(Date.now() + hrs * 3600000);
      setEndingDateLocal(toDatetimeLocalValue(endDate.toISOString()));
    } else if (!hrsStr) {
      setEndingDateLocal("");
    }
  };

  const handleEndingDateChange = (localVal: string) => {
    setEndingDateLocal(localVal);
    if (!localVal) {
      setDurationHours("");
      return;
    }
    const msDiff = new Date(localVal).getTime() - Date.now();
    if (Number.isFinite(msDiff) && msDiff > 0) {
      const hrs = Math.round((msDiff / 3600000) * 10) / 10;
      setDurationHours(String(hrs));
    } else {
      setDurationHours("0");
    }
  };

  const saveGlobalSchedule = async (overrideHours?: number, clear = false) => {
    setSavingSchedule(true);
    try {
      const token = localStorage.getItem("token");
      let nextEndIso: string | null = null;
      let nextDuration: number | null = null;

      if (!clear) {
        if (overrideHours !== undefined) {
          nextDuration = overrideHours;
          nextEndIso = new Date(Date.now() + overrideHours * 3600000).toISOString();
        } else if (endingDateLocal) {
          const parsed = new Date(endingDateLocal);
          if (Number.isNaN(parsed.getTime()) || parsed.getTime() <= Date.now()) {
            toast.error("Ending date & time must be in the future");
            setSavingSchedule(false);
            return;
          }
          nextEndIso = parsed.toISOString();
          nextDuration = durationHours ? Math.max(0, Number(durationHours) || 0) : null;
        } else if (durationHours && Number(durationHours) > 0) {
          nextDuration = Number(durationHours);
          nextEndIso = new Date(Date.now() + nextDuration * 3600000).toISOString();
        }
      }

      const res = await fetch(`${API_URL}/admin/settings`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          flashSaleEndsAt: nextEndIso,
          flashSaleDurationHours: nextDuration,
          notifyUsers: notifyUsersOnSave,
        }),
      });
      const json = await res.json();

      if (res.ok && json.success) {
        clearCachedJson();
        const savedEnd = json.data?.flashSaleEndsAt || nextEndIso || null;
        const savedDur = json.data?.flashSaleDurationHours ?? nextDuration;
        setActiveEndsAt(savedEnd);
        setEndingDateLocal(toDatetimeLocalValue(savedEnd));
        setDurationHours(savedDur ? String(savedDur) : "");
        toast.success(
          clear
            ? "Global Flash Deal timer cleared"
            : json.notifiedAllUsers
            ? "Timer applied & Flash Sale alert sent to all users!"
            : "Flash Deal duration & ending time applied to all Flash Deals"
        );
        void fetchProducts();
      } else {
        toast.error(json.message || "Failed to save timer");
      }
    } catch (error) {
      console.error("Save global schedule error:", error);
      toast.error("Failed to save Flash Deal timer");
    } finally {
      setSavingSchedule(false);
    }
  };

  const handleNotifyAllUsers = async () => {
    setSendingAlert(true);
    try {
      const token = localStorage.getItem("token");
      const res = await fetch(`${API_URL}/admin/flash-sale/notify`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });
      const json = await res.json();
      if (res.ok && json.success) {
        toast.success(json.message || "Flash Sale notification sent to all users!");
      } else {
        toast.error(json.message || "Failed to notify users");
      }
    } catch (error) {
      console.error("Notify all users error:", error);
      toast.error("Failed to notify users");
    } finally {
      setSendingAlert(false);
    }
  };

  const handleToggleSale = async (productId: string, currentStatus: boolean) => {
    setSavingId(productId);
    try {
      const nextOnSale = !currentStatus;
      const res = await productApi.update(productId, {
        onSale: nextOnSale,
        saleEndsAt: nextOnSale ? activeEndsAt : null,
      });

      if (res.success) {
        clearCachedJson();
        toast.success(
          nextOnSale
            ? "Added to Flash Deals (uses global timer)"
            : "Removed from Flash Deals"
        );
        setProducts((prev) =>
          prev.map((p) =>
            p._id === productId
              ? { ...p, onSale: nextOnSale, saleEndsAt: nextOnSale ? activeEndsAt : null }
              : p
          )
        );
      } else {
        toast.error(res.message || "Failed to update Flash Deal");
      }
    } catch (error) {
      console.error("Error toggling Flash Deal:", error);
      toast.error("Failed to update Flash Deal");
    } finally {
      setSavingId(null);
    }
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
  const globalStatus = formatCountdown(activeEndsAt, nowMs);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white tracking-tight flex items-center gap-2">
            <Flame className="w-6 h-6 text-orange-500" />
            Flash Deals &amp; Global Timer
          </h1>
          <p className="text-slate-500 dark:text-slate-400 text-sm mt-1">
            Set one shared Duration &amp; Ending Date below — it applies automatically to all products turned ON in Flash Deals.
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

      {/* Single Shared Global Flash Deal Schedule Card */}
      <div className="bg-white dark:bg-slate-800 rounded-2xl border border-orange-200/80 dark:border-orange-500/25 p-5 shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-100 dark:border-slate-700/70">
          <div className="flex items-center gap-2">
            <div className="w-9 h-9 rounded-xl bg-orange-500/10 text-orange-500 flex items-center justify-center">
              <Timer className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                Global Flash Deal Schedule (Applies to All Active Deals)
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                When this timer ends, all active Flash Deals automatically turn off and disappear from homepage.
              </p>
            </div>
          </div>

          <div
            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold self-start sm:self-auto ${
              activeEndsAt && !globalStatus.expired
                ? "bg-orange-500/15 text-orange-600 dark:text-orange-400 border border-orange-500/30"
                : "bg-slate-100 dark:bg-slate-900 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700"
            }`}
          >
            <Clock size={13} />
            <span>{globalStatus.label}</span>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-end">
          {/* Duration (During Time) */}
          <div className="md:col-span-4 space-y-1.5">
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
              During Time (Duration in Hours)
            </label>
            <input
              type="number"
              min="0.5"
              step="0.5"
              value={durationHours}
              onChange={(e) => handleDurationChange(e.target.value)}
              placeholder="e.g. 24"
              className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-semibold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-orange-500/40"
            />
          </div>

          {/* Ending Date & Time */}
          <div className="md:col-span-4 space-y-1.5">
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
              Ending Date &amp; Time
            </label>
            <input
              type="datetime-local"
              value={endingDateLocal}
              onChange={(e) => handleEndingDateChange(e.target.value)}
              className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-semibold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-orange-500/40"
            />
          </div>

          {/* Apply / Clear Buttons */}
          <div className="md:col-span-4 flex items-center gap-2">
            <button
              type="button"
              disabled={savingSchedule}
              onClick={() => void saveGlobalSchedule(undefined, false)}
              className="flex-1 px-4 py-2.5 rounded-xl bg-orange-500 hover:bg-orange-600 text-white text-xs sm:text-sm font-bold shadow-sm transition cursor-pointer disabled:opacity-50"
            >
              {savingSchedule ? "Applying..." : "Apply to All Deals"}
            </button>
            {activeEndsAt && (
              <button
                type="button"
                disabled={savingSchedule}
                onClick={() => void saveGlobalSchedule(undefined, true)}
                className="px-3.5 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-700 hover:bg-red-500/15 hover:text-red-500 text-slate-700 dark:text-slate-200 text-xs font-bold transition cursor-pointer disabled:opacity-50"
              >
                Clear
              </button>
            )}
          </div>
        </div>

        {/* Quick Duration Presets + Broadcast Alert */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              Quick Set Duration:
            </span>
            {[
              { label: "2 Hours", hrs: 2 },
              { label: "6 Hours", hrs: 6 },
              { label: "12 Hours", hrs: 12 },
              { label: "24 Hours", hrs: 24 },
              { label: "3 Days", hrs: 72 },
              { label: "7 Days", hrs: 168 },
            ].map((preset) => (
              <button
                key={preset.label}
                type="button"
                disabled={savingSchedule}
                onClick={() => void saveGlobalSchedule(preset.hrs, false)}
                className="px-3 py-1 rounded-lg bg-slate-100 dark:bg-slate-700/80 hover:bg-orange-500 hover:text-white text-xs font-semibold text-slate-700 dark:text-slate-200 transition cursor-pointer disabled:opacity-50"
              >
                {preset.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-600 dark:text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={notifyUsersOnSave}
                onChange={(e) => setNotifyUsersOnSave(e.target.checked)}
                className="w-4 h-4 accent-orange-500 rounded"
              />
              <span>Message all users when applied</span>
            </label>

            <button
              type="button"
              disabled={sendingAlert || activeCount === 0}
              onClick={() => void handleNotifyAllUsers()}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-slate-900 dark:bg-slate-700 hover:bg-slate-800 dark:hover:bg-slate-600 text-white text-xs font-bold transition cursor-pointer disabled:opacity-40"
            >
              <Megaphone size={13} className="text-orange-400" />
              <span>{sendingAlert ? "Sending..." : "Notify All Users Now"}</span>
            </button>
          </div>
        </div>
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
                  <th className="p-4">Category</th>
                  <th className="p-4">Price &amp; Stock</th>
                  <th className="p-4">Flash Deal</th>
                  <th className="p-4 text-right">Edit</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-700/60">
                {filteredProducts.map((product) => {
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
                            <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-1">
                              {getBrandName(product.brand)}
                            </p>
                          </div>
                        </div>
                      </td>

                      <td className="p-4 text-slate-600 dark:text-slate-300">
                        {getCategoryName(product.category)}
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
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void handleToggleSale(product._id, product.onSale)}
                          className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition cursor-pointer disabled:opacity-50 ${
                            product.onSale
                              ? "bg-orange-500 text-white hover:bg-orange-600 shadow-xs"
                              : "bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-200 hover:bg-orange-500/15 hover:text-orange-600 dark:hover:text-orange-400"
                          }`}
                        >
                          {product.onSale ? "Active • Turn Off" : "Add to Flash Deals"}
                        </button>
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
