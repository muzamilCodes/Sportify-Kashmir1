"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { ArrowRight, CheckCircle2, Compass, MessageCircle, RotateCcw } from "lucide-react";
import ProductImage from "@/components/ProductImage";
import PriceDisplay from "@/components/shared/PriceDisplay";
import { cachedJson } from "@/lib/clientCache";
import { STORE_CONFIG, buildWhatsAppUrl, isProductInStock } from "@/lib/storeConfig";

type AgeGroup = "under-10" | "11-14" | "15-plus";
type HeightRange = "under-5ft" | "5ft-5ft5" | "5ft6-6ft" | "above-6ft";
type BallPref = "Leather" | "Tennis" | "Both";
type BudgetTier = "budget" | "mid" | "pro";

export default function BatFinderPage() {
  const [age, setAge] = useState<AgeGroup>("15-plus");
  const [height, setHeight] = useState<HeightRange>("5ft6-6ft");
  const [ballType, setBallType] = useState<BallPref>("Leather");
  const [budget, setBudget] = useState<BudgetTier>("mid");
  const [submitted, setSubmitted] = useState(false);
  const [products, setProducts] = useState<any[]>([]);

  const API_URL = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000").replace(/\/$/, "");

  useEffect(() => {
    cachedJson<any>(`${API_URL}/product/getAll`)
      .then((res) => {
        const raw = Array.isArray(res?.data) ? res.data : res?.data?.items || [];
        setProducts(raw.filter((p: any) => isProductInStock(p)));
      })
      .catch(() => {});
  }, [API_URL]);

  const computeRecommendation = () => {
    let batSize = "SH (Short Handle)";
    let handleType = "Short Handle";
    let weightRange = "1160g – 1220g";
    let willowGrade = "Grade 2 Kashmir Willow";

    if (age === "under-10" || height === "under-5ft") {
      batSize = "Size 4 / Size 5 (Youth)";
      handleType = "Short Junior Handle";
      weightRange = "950g – 1060g";
    } else if (age === "11-14" || height === "5ft-5ft5") {
      batSize = "Harrow / Size 6";
      handleType = "Short Handle";
      weightRange = "1080g – 1150g";
    } else if (height === "above-6ft") {
      batSize = "LH (Long Handle)";
      handleType = "Long Handle";
      weightRange = "1180g – 1250g";
    }

    if (ballType === "Tennis") {
      weightRange = height === "under-5ft" ? "900g – 1020g" : "1050g – 1140g (Scooped/Balanced)";
    }

    if (budget === "budget") willowGrade = "Grade 3 Seasoned Willow";
    if (budget === "pro") willowGrade = "Grade 1 Player Edition Kashmir Willow";

    const maxBudget = budget === "budget" ? 1500 : budget === "mid" ? 3500 : 100000;

    return { batSize, handleType, weightRange, willowGrade, maxBudget };
  };

  const rec = computeRecommendation();

  const cricketProducts = products.filter((p) => {
    const cat = (typeof p.category === "object" ? p.category?.name : p.category) || "";
    const text = `${cat} ${p.name} ${p.description || ""}`.toLowerCase();
    return text.includes("cricket") || text.includes("willow") || /\bbat\b/.test(text);
  });

  const matchedBats = (cricketProducts.length > 0 ? cricketProducts : products)
    .filter((p) => {
      const price = p.discount ? p.price * (1 - p.discount / 100) : p.price;
      return price <= rec.maxBudget || budget === "pro";
    })
    .slice(0, 4);

  const fallbackBats = matchedBats.length > 0 ? matchedBats : cricketProducts.slice(0, 4);

  return (
    <div className="min-h-screen bg-white dark:bg-[#0F172A] py-8 sm:py-12 px-4">
      <div className="max-w-4xl mx-auto space-y-6 sm:space-y-8">
        <div className="rounded-2xl bg-[#F5F4F5] dark:bg-[#131C2E] text-[#0F172A] dark:text-white p-5 sm:p-10 border border-slate-200 dark:border-slate-800">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white dark:bg-[#F97316]/20 border border-slate-200 dark:border-transparent text-[#EA580C] dark:text-[#F5E9D3] text-xs font-bold mb-3">
            <Compass size={14} className="text-[#F97316]" />
            <span>Sangam &amp; Handwara Bat Sizing Guide</span>
          </div>
          <h1 className="font-display text-2xl sm:text-4xl font-extrabold tracking-tight">
            Find Your Perfect Cricket Bat
          </h1>
          <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 mt-2 max-w-2xl">
            Answer 4 quick questions to get exact blade size, handle type, weight range, and matching Kashmir willow bats in stock.
          </p>
        </div>

        <div className="rounded-2xl bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 p-4 sm:p-8 space-y-6 shadow-sm">
          {/* Q1 Age */}
          <div>
            <h2 className="text-sm font-bold text-[#0F172A] dark:text-[#F8FAFC] mb-2.5">
              1. Player Age Group
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {[
                { id: "under-10", label: "Under 10 yrs" },
                { id: "11-14", label: "11 – 14 yrs" },
                { id: "15-plus", label: "15+ / Adult" },
              ].map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setAge(opt.id as AgeGroup)}
                  className={`py-3 px-3 min-h-[44px] rounded-xl text-xs sm:text-sm font-bold border transition cursor-pointer ${
                    age === opt.id
                      ? "bg-[#F97316] border-[#F97316] text-[#0F172A]"
                      : "border-slate-200 dark:border-slate-600 text-[#0F172A] dark:text-slate-200 hover:border-[#F97316]"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* Q2 Height */}
          <div>
            <h2 className="text-sm font-bold text-[#0F172A] dark:text-[#F8FAFC] mb-2.5">
              2. Player Height
            </h2>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {[
                { id: "under-5ft", label: "Below 5ft" },
                { id: "5ft-5ft5", label: "5ft – 5ft 5in" },
                { id: "5ft6-6ft", label: "5ft 6in – 6ft" },
                { id: "above-6ft", label: "Over 6ft" },
              ].map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setHeight(opt.id as HeightRange)}
                  className={`py-3 px-3 min-h-[44px] rounded-xl text-xs sm:text-sm font-bold border transition cursor-pointer ${
                    height === opt.id
                      ? "bg-[#F97316] border-[#F97316] text-[#0F172A]"
                      : "border-slate-200 dark:border-slate-600 text-[#0F172A] dark:text-slate-200 hover:border-[#F97316]"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* Q3 Ball Type */}
          <div>
            <h2 className="text-sm font-bold text-[#0F172A] dark:text-[#F8FAFC] mb-2.5">
              3. Preferred Ball Type
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {[
                { id: "Leather", label: "Leather Ball" },
                { id: "Tennis", label: "Heavy Tennis Ball" },
                { id: "Both", label: "Mixed Practice" },
              ].map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setBallType(opt.id as BallPref)}
                  className={`py-3 px-3 min-h-[44px] rounded-xl text-xs sm:text-sm font-bold border transition cursor-pointer ${
                    ballType === opt.id
                      ? "bg-[#15803D] border-[#16A34A] text-white"
                      : "border-slate-200 dark:border-slate-600 text-[#0F172A] dark:text-slate-200 hover:border-[#16A34A]"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* Q4 Budget */}
          <div>
            <h2 className="text-sm font-bold text-[#0F172A] dark:text-[#F8FAFC] mb-2.5">
              4. Budget Range
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {[
                { id: "budget", label: "Under ₹1,500" },
                { id: "mid", label: "₹1,500 – ₹3,500" },
                { id: "pro", label: "₹3,500+" },
              ].map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setBudget(opt.id as BudgetTier)}
                  className={`py-3 px-3 min-h-[44px] rounded-xl text-xs sm:text-sm font-bold border transition cursor-pointer ${
                    budget === opt.id
                      ? "bg-[#F97316] border-[#F97316] text-[#0F172A]"
                      : "border-slate-200 dark:border-slate-600 text-[#0F172A] dark:text-slate-200 hover:border-[#F97316]"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap gap-3 pt-2">
            <button
              type="button"
              onClick={() => setSubmitted(true)}
              className="sk-btn-primary px-6 py-3 text-sm flex items-center gap-2 cursor-pointer"
            >
              <span>See Recommended Specs &amp; Bats</span>
              <ArrowRight size={16} />
            </button>
            {submitted && (
              <button
                type="button"
                onClick={() => setSubmitted(false)}
                className="sk-btn-secondary px-4 py-3 text-sm flex items-center gap-2 cursor-pointer"
              >
                <RotateCcw size={15} />
                <span>Adjust Answers</span>
              </button>
            )}
          </div>
        </div>

        {/* Live Recommendation Output */}
        <div className="rounded-2xl bg-[#F5E9D3] dark:bg-[#1E293B] border border-amber-200 dark:border-slate-700 p-6 sm:p-8 space-y-5">
          <div className="flex items-start justify-between gap-4 flex-wrap">
            <div>
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#15803D] dark:text-emerald-400">
                <CheckCircle2 size={15} />
                Your Ideal Bat Profile
              </span>
              <h2 className="font-display text-xl sm:text-2xl font-extrabold text-[#0F172A] dark:text-white mt-1">
                {rec.batSize} • {rec.handleType}
              </h2>
            </div>
            <a
              href={buildWhatsAppUrl(
                `Assalamu Alaikum Sportify Kashmir! My Bat Finder profile: Size ${rec.batSize}, ${rec.handleType}, ${rec.weightRange}, ${ballType} ball, ${rec.willowGrade}. Please suggest matching clefts!`
              )}
              target="_blank"
              rel="noopener noreferrer"
              className="sk-btn-cart px-4 py-2.5 text-xs sm:text-sm inline-flex items-center gap-2"
            >
              <MessageCircle size={16} />
              <span>Confirm Weight on WhatsApp</span>
            </a>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {[
              { label: "Recommended Size", val: rec.batSize },
              { label: "Target Weight", val: rec.weightRange },
              { label: "Handle Profile", val: rec.handleType },
              { label: "Willow / Ball Match", val: `${rec.willowGrade} (${ballType})` },
            ].map((stat) => (
              <div key={stat.label} className="rounded-xl bg-white/90 dark:bg-slate-900 p-3.5 border border-amber-200/70 dark:border-slate-700">
                <span className="text-[11px] font-semibold text-[#64748B] dark:text-slate-400 block">
                  {stat.label}
                </span>
                <span className="text-xs sm:text-sm font-bold text-[#0F172A] dark:text-white mt-0.5 block">
                  {stat.val}
                </span>
              </div>
            ))}
          </div>

          {fallbackBats.length > 0 && (
            <div>
              <h3 className="text-sm font-bold text-[#0F172A] dark:text-white mb-3">
                Matching In-Stock Cricket Willow Bats
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {fallbackBats.map((prod) => (
                  <Link
                    key={prod._id}
                    href={`/product/${prod._id}`}
                    className="flex items-center gap-3 p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:border-[#F97316] transition"
                  >
                    <div className="w-16 h-16 shrink-0">
                      <ProductImage product={prod} alt={prod.name} width={64} height={64} />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-bold text-[#0F172A] dark:text-white truncate">{prod.name}</p>
                      <PriceDisplay price={prod.price} discount={prod.discount} size="sm" />
                      <span className="text-[11px] text-[#64748B] dark:text-slate-400 block mt-0.5">
                        {STORE_CONFIG.shippingPromiseShort}
                      </span>
                    </div>
                  </Link>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
