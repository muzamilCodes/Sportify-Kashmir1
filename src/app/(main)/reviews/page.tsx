"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { CheckCircle2, Globe, Loader2, PenLine, Star } from "lucide-react";
import WebsiteReviewModal, { type WebsiteReviewItem } from "@/components/WebsiteReviewModal";

interface SummaryData {
  count: number;
  average: number;
  distribution: Record<number, number>;
}

export default function WebsiteReviewsPage() {
  const [reviews, setReviews] = useState<WebsiteReviewItem[]>([]);
  const [summary, setSummary] = useState<SummaryData>({
    count: 0,
    average: 0,
    distribution: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 },
  });
  const [ratingFilter, setRatingFilter] = useState<number>(0);
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);

  const API_URL = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000").replace(/\/$/, "");

  const loadWebsiteReviews = async () => {
    try {
      setLoading(true);
      const res = await fetch(`${API_URL}/reviews/website?limit=100`, { cache: "no-store" });
      const json = await res.json();
      if (json?.success) {
        setReviews(Array.isArray(json.data) ? json.data : []);
        if (json.summary) {
          setSummary({
            count: Number(json.summary.count || 0),
            average: Number(json.summary.average || 0),
            distribution: json.summary.distribution || { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 },
          });
        }
      }
    } catch {
      // keep empty fallback
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadWebsiteReviews();
  }, [API_URL]);

  const filteredReviews = useMemo(() => {
    if (!ratingFilter) return reviews;
    return reviews.filter((r) => Math.round(Number(r.rating || 0)) === ratingFilter);
  }, [reviews, ratingFilter]);

  return (
    <div className="sk-page-shell min-h-screen py-10 px-4">
      <div className="container mx-auto max-w-5xl space-y-8">
        <div className="rounded-3xl bg-gradient-to-r from-[#0F172A] to-slate-800 text-white p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-5 shadow-lg">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-orange-400 mb-2">
              <Globe className="w-4 h-4" />
              <span>Sportify Kashmir Community Feedback</span>
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-extrabold">
              Website &amp; Store Reviews
            </h1>
            <p className="text-xs sm:text-sm text-slate-300 mt-1.5 max-w-xl">
              Read genuine feedback about our website, Kashmir willow craftsmanship, delivery speed, and support—or share your own website review.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setIsModalOpen(true)}
            className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-[#F97316] hover:bg-orange-600 text-white text-xs sm:text-sm font-bold shadow-md transition cursor-pointer shrink-0"
          >
            <PenLine className="w-4 h-4" />
            <span>Write Website Review</span>
          </button>
        </div>

        {/* Summary + Distribution */}
        <div className="grid grid-cols-1 md:grid-cols-[240px_1fr] gap-5 bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200 dark:border-zinc-800 p-6">
          <div className="text-center flex flex-col justify-center items-center border-b md:border-b-0 md:border-r border-zinc-200 dark:border-zinc-800 pb-4 md:pb-0 md:pr-6">
            <div className="text-5xl font-black text-[#F97316]">
              {summary.count > 0 ? summary.average : "—"}
            </div>
            <div className="flex items-center gap-1 mt-2">
              {[1, 2, 3, 4, 5].map((s) => (
                <Star
                  key={s}
                  size={18}
                  className={
                    s <= Math.round(summary.average)
                      ? "fill-amber-400 text-amber-400"
                      : "text-zinc-300 dark:text-zinc-700"
                  }
                />
              ))}
            </div>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-2">
              {summary.count} {summary.count === 1 ? "website review" : "website reviews"}
            </p>
          </div>

          <div className="space-y-2 justify-center flex flex-col">
            {[5, 4, 3, 2, 1].map((star) => {
              const cnt = Number(summary.distribution?.[star] || 0);
              const pct = summary.count > 0 ? Math.round((cnt / summary.count) * 100) : 0;
              return (
                <button
                  key={star}
                  type="button"
                  onClick={() => setRatingFilter((prev) => (prev === star ? 0 : star))}
                  className={`flex items-center gap-3 text-xs w-full text-left py-1 px-2 rounded-lg transition cursor-pointer ${
                    ratingFilter === star
                      ? "bg-orange-50 dark:bg-orange-950/40 font-bold"
                      : "hover:bg-zinc-50 dark:hover:bg-zinc-800/60"
                  }`}
                >
                  <span className="w-10 font-bold text-zinc-700 dark:text-zinc-200">{star} ★</span>
                  <div className="flex-1 h-2.5 rounded-full bg-zinc-100 dark:bg-zinc-800 overflow-hidden">
                    <div
                      className="h-full bg-[#F97316] rounded-full transition-all"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <span className="w-10 text-right text-zinc-500 dark:text-zinc-400">{cnt}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Filter Chips */}
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={() => setRatingFilter(0)}
              className={`px-3.5 py-1.5 rounded-full text-xs font-bold cursor-pointer transition ${
                ratingFilter === 0
                  ? "bg-[#0F172A] text-white dark:bg-[#F97316]"
                  : "bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 text-zinc-700 dark:text-zinc-300"
              }`}
            >
              All ({reviews.length})
            </button>
            {[5, 4, 3, 2, 1].map((star) => (
              <button
                key={star}
                type="button"
                onClick={() => setRatingFilter(star)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-bold cursor-pointer transition ${
                  ratingFilter === star
                    ? "bg-[#F97316] text-white"
                    : "bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 text-zinc-700 dark:text-zinc-300"
                }`}
              >
                {star} ★
              </button>
            ))}
          </div>

          <Link href="/products" className="text-xs font-bold text-[#F97316] hover:underline">
            Browse Products to Review →
          </Link>
        </div>

        {/* Reviews Grid */}
        {loading ? (
          <div className="py-16 flex justify-center">
            <Loader2 className="w-9 h-9 animate-spin text-[#F97316]" />
          </div>
        ) : filteredReviews.length === 0 ? (
          <div className="bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200 dark:border-zinc-800 p-10 text-center space-y-3">
            <Globe className="w-10 h-10 text-[#F97316] mx-auto" />
            <h2 className="text-lg font-bold text-zinc-900 dark:text-white">
              {ratingFilter ? `No ${ratingFilter}-star website reviews yet` : "No website reviews yet"}
            </h2>
            <p className="text-xs sm:text-sm text-zinc-500 dark:text-zinc-400">
              Share your experience using Sportify Kashmir!
            </p>
            <button
              type="button"
              onClick={() => setIsModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-[#F97316] hover:bg-orange-600 text-white text-xs font-bold cursor-pointer"
            >
              <PenLine className="w-4 h-4" />
              <span>Write Website Review</span>
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {filteredReviews.map((rev) => {
              const reviewer = rev.user?.username || rev.user?.name || "Customer";
              const stars = Math.min(5, Math.max(1, Math.round(Number(rev.rating || 5))));
              return (
                <article
                  key={rev._id}
                  className="bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200 dark:border-zinc-800 p-5 flex flex-col justify-between gap-3"
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <div className="flex items-center gap-0.5">
                        {[1, 2, 3, 4, 5].map((s) => (
                          <Star
                            key={s}
                            size={15}
                            className={
                              s <= stars
                                ? "fill-[#F97316] text-[#F97316]"
                                : "text-zinc-300 dark:text-zinc-700"
                            }
                          />
                        ))}
                      </div>
                      {rev.isVerifiedCustomer && (
                        <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-600 dark:text-emerald-400">
                          <CheckCircle2 size={12} />
                          Verified Customer
                        </span>
                      )}
                    </div>

                    {rev.experienceTag && (
                      <span className="inline-block text-[10px] font-bold uppercase tracking-wide px-2 py-0.5 rounded-md bg-orange-50 dark:bg-orange-950/50 text-[#F97316]">
                        {rev.experienceTag}
                      </span>
                    )}

                    {rev.title && (
                      <h3 className="text-sm font-bold text-zinc-900 dark:text-white">{rev.title}</h3>
                    )}

                    <p className="text-sm text-zinc-600 dark:text-zinc-300 leading-relaxed">
                      {rev.comment}
                    </p>
                  </div>

                  <div className="pt-3 border-t border-zinc-100 dark:border-zinc-800 flex items-center justify-between text-xs text-zinc-500">
                    <span className="font-semibold text-zinc-900 dark:text-zinc-200">{reviewer}</span>
                    <time>
                      {rev.createdAt ? new Date(rev.createdAt).toLocaleDateString("en-IN") : ""}
                    </time>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>

      <WebsiteReviewModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onSaved={() => {
          void loadWebsiteReviews();
        }}
      />
    </div>
  );
}
