"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Check, MessageCircle, Package, ShoppingCart } from "lucide-react";
import toast from "react-hot-toast";
import ProductImage from "@/components/ProductImage";
import { cachedJson } from "@/lib/clientCache";
import { buildWhatsAppUrl, calculateProductPricing, formatInr, isProductInStock } from "@/lib/storeConfig";

const ACCESSORY_ADDONS = [
  { id: "grip", name: "Extra Rubber Chevron Grip", price: 149 },
  { id: "ball", name: "Season Leather / Heavy Tennis Ball", price: 299 },
  { id: "toeguard", name: "Heavy-Duty Rubber Toe Guard + Scuff Sheet", price: 199 },
];

export default function BundlesPage() {
  const router = useRouter();
  const [bats, setBats] = useState<any[]>([]);
  const [catalogProducts, setCatalogProducts] = useState<any[]>([]);
  const [selectedBatId, setSelectedBatId] = useState<string>("");
  const [selectedExtras, setSelectedExtras] = useState<string[]>(["grip", "ball", "toeguard"]);
  const [loading, setLoading] = useState(true);
  const [adding, setAdding] = useState(false);

  const API_URL = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000").replace(/\/$/, "");

  useEffect(() => {
    cachedJson<any>(`${API_URL}/product/getAll`)
      .then((res) => {
        const raw = Array.isArray(res?.data) ? res.data : res?.data?.items || [];
        const available = raw.filter((p: any) => isProductInStock(p));
        setCatalogProducts(available);
        const cricketFirst = available.filter((p: any) => {
          const cat = (typeof p.category === "object" ? p.category?.name : p.category) || "";
          return `${cat} ${p.name}`.toLowerCase().includes("cricket") || p.name.toLowerCase().includes("bat");
        });
        const list = cricketFirst.length > 0 ? cricketFirst : available;
        setBats(list.slice(0, 8));
        if (list[0]?._id) setSelectedBatId(list[0]._id);
      })
      .finally(() => setLoading(false));
  }, [API_URL]);

  const selectedBat = bats.find((b) => b._id === selectedBatId) || bats[0];
  const batPrice = selectedBat
    ? calculateProductPricing(selectedBat.price, selectedBat.discount).finalPrice
    : 0;
  const extrasTotal = ACCESSORY_ADDONS.filter((a) => selectedExtras.includes(a.id)).reduce(
    (s, a) => s + a.price,
    0
  );
  const fullBundleCount = selectedExtras.length === ACCESSORY_ADDONS.length;
  const comboDiscount = fullBundleCount ? Math.round((batPrice + extrasTotal) * 0.1) : 0;
  const comboFinalTotal = Math.max(0, batPrice + extrasTotal - comboDiscount);

  const toggleExtra = (id: string) => {
    setSelectedExtras((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handleOrderBundleWhatsApp = () => {
    if (!selectedBat) return;
    const chosen = ACCESSORY_ADDONS.filter((a) => selectedExtras.includes(a.id))
      .map((a) => a.name)
      .join(" + ");
    const msg = `Assalamu Alaikum Sportify Kashmir! I want to order a Combo Bundle:\n• Bat: ${selectedBat.name}\n• Included Kit: ${chosen || "Bat only"}\n• Combo Total: ${formatInr(comboFinalTotal)}${fullBundleCount ? " (10% Combo Discount)" : ""}\nPlease confirm preparation & delivery!`;
    window.open(buildWhatsAppUrl(msg), "_blank");
  };

  const handleAddBatWithComboNote = async () => {
    if (!selectedBat) return;
    const token = localStorage.getItem("token");
    if (!token) {
      toast.error("Please login first to add bundle to cart");
      router.push("/login");
      return;
    }
    setAdding(true);
    try {
      const selectedAddonKeywords: Array<{ id: string; re: RegExp }> = [
        { id: "grip", re: /\bgrip\b/i },
        { id: "ball", re: /\bball\b/i },
        { id: "toeguard", re: /toe\s*guard|scuff/i },
      ];
      const matchingCatalogAddons = selectedAddonKeywords
        .filter((k) => selectedExtras.includes(k.id))
        .map((k) =>
          catalogProducts.find(
            (p) => p._id !== selectedBat._id && k.re.test(`${p.name || ""} ${p.subcategory || ""}`)
          )
        )
        .filter(Boolean);

      const res = await fetch(`${API_URL}/cart/addtoCart/${selectedBat._id}`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          quantity: 1,
          customName: fullBundleCount ? "COMBO: Grip+Ball+Toe" : "",
        }),
      });
      const json = await res.json();
      if (!json?.success) throw new Error(json?.message || "Failed to add bundle");

      for (const addon of matchingCatalogAddons) {
        await fetch(`${API_URL}/cart/addtoCart/${addon._id}`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ quantity: 1 }),
        }).catch(() => {});
      }

      window.dispatchEvent(new Event("cartUpdated"));
      toast.success(
        matchingCatalogAddons.length > 0
          ? `Added bat + ${matchingCatalogAddons.length} matching kit item(s) to cart!`
          : "Added starter bat to cart! Book complete accessory bundle via WhatsApp if needed."
      );
      router.push("/cart");
    } catch (err: any) {
      toast.error(err.message || "Unable to add bundle");
    } finally {
      setAdding(false);
    }
  };

  return (
    <div className="min-h-screen bg-white dark:bg-[#0F172A] py-8 sm:py-12 px-4">
      <div className="max-w-5xl mx-auto space-y-8">
        <div className="rounded-2xl bg-[#F5F4F5] dark:bg-[#131C2E] text-[#0F172A] dark:text-white p-6 sm:p-10 border border-slate-200 dark:border-slate-800">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 dark:bg-[#16A34A]/25 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-transparent text-xs font-bold mb-3">
            <Package size={14} />
            10% Combo Savings on Complete Match Kit
          </span>
          <h1 className="font-display text-2xl sm:text-4xl font-extrabold">
            Match Kit Bundles (Bat + Grip + Ball + Toe Guard)
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300 mt-2 max-w-2xl">
            Combine your Kashmir Willow cricket bat with chevron grip, match ball, and protective toe guard to unlock 10% combo savings.
          </p>
        </div>

        {loading ? (
          <div className="rounded-2xl bg-white dark:bg-[#1E293B] p-8 text-center text-sm text-[#64748B]">
            Loading available cricket bats...
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-7 space-y-5 bg-white dark:bg-[#1E293B] p-6 rounded-2xl border border-slate-200 dark:border-slate-700">
              <div>
                <h2 className="text-base font-bold text-[#0F172A] dark:text-white mb-3">
                  1. Select Your Cricket Bat
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {bats.map((b) => {
                    const price = calculateProductPricing(b.price, b.discount).finalPrice;
                    const active = selectedBat?._id === b._id;
                    return (
                      <button
                        key={b._id}
                        type="button"
                        onClick={() => setSelectedBatId(b._id)}
                        className={`flex items-center gap-3 p-3 rounded-xl border text-left transition cursor-pointer ${
                          active
                            ? "border-[#F97316] bg-[#F5E9D3]/45 dark:bg-slate-800"
                            : "border-slate-200 dark:border-slate-700 hover:border-[#F97316]"
                        }`}
                      >
                        <div className="w-14 h-14 shrink-0">
                          <ProductImage product={b} alt={b.name} width={56} height={56} />
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="text-xs sm:text-sm font-bold text-[#0F172A] dark:text-white line-clamp-2">
                            {b.name}
                          </p>
                          <p className="text-xs font-extrabold text-[#F97316] mt-0.5">
                            {formatInr(price)}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <h2 className="text-base font-bold text-[#0F172A] dark:text-white mb-3">
                  2. Add Protection &amp; Match Essentials (Select all 3 for 10% OFF Combo)
                </h2>
                <div className="space-y-2.5">
                  {ACCESSORY_ADDONS.map((extra) => {
                    const checked = selectedExtras.includes(extra.id);
                    return (
                      <button
                        key={extra.id}
                        type="button"
                        onClick={() => toggleExtra(extra.id)}
                        className={`w-full flex items-center justify-between p-3.5 min-h-[44px] rounded-xl border transition cursor-pointer ${
                          checked
                            ? "border-[#16A34A] bg-emerald-50/70 dark:bg-emerald-950/30"
                            : "border-slate-200 dark:border-slate-700"
                        }`}
                      >
                        <div className="flex items-center gap-2.5">
                          <span
                            className={`w-5 h-5 rounded-md flex items-center justify-center border ${
                              checked
                                ? "bg-[#15803D] border-[#16A34A] text-white"
                                : "border-slate-300 dark:border-slate-600"
                            }`}
                          >
                            {checked && <Check size={13} />}
                          </span>
                          <span className="text-xs sm:text-sm font-semibold text-[#0F172A] dark:text-white">
                            {extra.name}
                          </span>
                        </div>
                        <span className="text-xs sm:text-sm font-bold text-[#15803D] dark:text-emerald-400">
                          +{formatInr(extra.price)}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="lg:col-span-5">
              <div className="bg-white dark:bg-[#1E293B] p-6 rounded-2xl border border-slate-200 dark:border-slate-700 sticky top-24 space-y-4">
                <h2 className="text-lg font-bold text-[#0F172A] dark:text-white">
                  Combo Summary
                </h2>
                {selectedBat && (
                  <p className="text-xs text-[#64748B] dark:text-slate-400">
                    Selected Bat: <strong className="text-[#0F172A] dark:text-white">{selectedBat.name}</strong>
                  </p>
                )}
                <div className="space-y-2 text-sm border-y border-slate-100 dark:border-slate-700 py-3">
                  <div className="flex justify-between">
                    <span className="text-[#64748B] dark:text-slate-400">Bat Price</span>
                    <span className="font-bold text-[#0F172A] dark:text-white">{formatInr(batPrice)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#64748B] dark:text-slate-400">Bundle Kit Add-ons</span>
                    <span className="font-bold text-[#0F172A] dark:text-white">{formatInr(extrasTotal)}</span>
                  </div>
                  {comboDiscount > 0 && (
                    <div className="flex justify-between text-[#15803D] dark:text-emerald-400 font-bold">
                      <span>10% Full Combo Savings</span>
                      <span>-{formatInr(comboDiscount)}</span>
                    </div>
                  )}
                  <div className="flex justify-between text-lg font-extrabold pt-2 border-t border-slate-100 dark:border-slate-700">
                    <span className="text-[#0F172A] dark:text-white">Bundle Total</span>
                    <span className="text-[#F97316]">{formatInr(comboFinalTotal)}</span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleOrderBundleWhatsApp}
                  className="sk-btn-cart w-full py-3 px-4 text-sm flex items-center justify-center gap-2 cursor-pointer"
                >
                  <MessageCircle size={17} />
                  <span>Book Bundle on WhatsApp</span>
                </button>
                <button
                  type="button"
                  disabled={adding || !selectedBat}
                  onClick={handleAddBatWithComboNote}
                  className="sk-btn-primary w-full py-3 px-4 text-sm flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  <ShoppingCart size={16} />
                  <span>{adding ? "Adding..." : "Add Starter Kit to Cart"}</span>
                </button>
                <Link
                  href="/products?category=Cricket"
                  className="block text-center text-xs font-semibold text-[#F97316] hover:underline"
                >
                  Browse Individual Cricket Items
                </Link>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
