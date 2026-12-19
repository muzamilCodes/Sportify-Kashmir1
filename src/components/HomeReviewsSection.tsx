"use client";

import { useState } from "react";
import Link from "next/link";
import { CheckCircle2, Globe, MessageSquare, PenLine, Star } from "lucide-react";
import WebsiteReviewModal, { type WebsiteReviewItem } from "@/components/WebsiteReviewModal";

export interface PublicReview {
  _id: string;
  rating: number;
  title?: string;
  comment: string;
  images?: string[];
  createdAt?: string;
  isVerifiedPurchase?: boolean;
  user?: {
    username?: string;
    name?: string;
  };
  product?: {
    _id?: string;
    name?: string;
  };
}

export interface WebsiteReviewSummary {
  count: number;
  average: number;
}

export default function HomeReviewsSection({
  initialReviews = [],
  initialWebsiteReviews = [],
  initialWebsiteSummary = { count: 0, average: 0 },
}: {
  initialReviews?: PublicReview[];
  initialWebsiteReviews?: WebsiteReviewItem[];
  initialWebsiteSummary?: WebsiteReviewSummary;
}) {
  const [websiteReviews, setWebsiteReviews] = useState<WebsiteReviewItem[]>(initialWebsiteReviews);
  const [websiteSummary, setWebsiteSummary] = useState<WebsiteReviewSummary>(initialWebsiteSummary);
  const [isModalOpen, setIsModalOpen] = useState(false);

  const apiUrl = (
    process.env.NEXT_PUBLIC_API_URL ||
    (process.env.NODE_ENV === "production"
      ? "https://sportify-kashmir1.onrender.com"
      : "http://localhost:4000")
  ).replace(/\/$/, "");

  const refreshWebsiteReviews = async () => {
    try {
      const res = await fetch(`${apiUrl}/reviews/website?limit=4`, { cache: "no-store" });
      const json = await res.json();
      if (json?.success) {
        setWebsiteReviews(Array.isArray(json.data) ? json.data : []);
        if (json.summary) {
          setWebsiteSummary({
            count: Number(json.summary.count || 0),
            average: Number(json.summary.average || 0),
          });
        }
      }
    } catch {
      // Ignore refresh failures
    }
  };

  return (
    <section aria-labelledby="reviews-heading" className="cv-auto space-y-10">
      {/* 1. Website / Store Reviews Block */}
      <div>
        <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#F97316] mb-1">
              <Globe size={13} />
              <span>Sportify Kashmir Store Experience</span>
            </div>
            <h2
              id="reviews-heading"
              className="sk-section-title text-xl sm:text-2xl text-[#0F172A] dark:text-[#F8FAFC] flex items-center gap-3 flex-wrap"
            >
              <span>Website &amp; Customer Reviews</span>
              {websiteSummary.count > 0 && (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800">
                  <Star size={12} className="fill-amber-400 text-amber-400" />
                  {websiteSummary.average} ({websiteSummary.count})
                </span>
              )}
            </h2>
          </div>

          <div className="flex items-center gap-3 flex-wrap">
            <button
              type="button"
              onClick={() => setIsModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#F97316] hover:bg-orange-600 text-white text-xs sm:text-sm font-bold shadow-xs transition cursor-pointer"
            >
              <PenLine size={14} />
              <span>Write Website Review</span>
            </button>
            <Link
              href="/reviews"
              className="text-xs sm:text-sm font-semibold text-[#F97316] hover:underline shrink-0"
            >
              View All Website Reviews
            </Link>
          </div>
        </div>

        {websiteReviews.length === 0 ? (
          <div className="rounded-2xl bg-white dark:bg-[#131C2E] border border-slate-200 dark:border-slate-800 p-7 sm:p-9 text-center">
            <Globe className="w-8 h-8 text-[#F97316] mx-auto mb-3" />
            <h3 className="text-base font-bold text-[#0F172A] dark:text-white">
              Be the first to review Sportify Kashmir
            </h3>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto mt-1.5 mb-5">
              Share your experience about our website, product authenticity, delivery speed, and support.
            </p>
            <button
              type="button"
              onClick={() => setIsModalOpen(true)}
              className="sk-btn-primary inline-flex items-center justify-center gap-1.5 px-6 py-2.5 text-xs sm:text-sm cursor-pointer"
            >
              <PenLine size={14} />
              <span>Rate Our Website</span>
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
            {websiteReviews.map((rev) => {
              const reviewer = rev.user?.username || rev.user?.name || "Customer";
              const stars = Math.min(5, Math.max(1, Math.round(Number(rev.rating || 5))));
              return (
                <article
                  key={rev._id}
                  className="rounded-2xl bg-white dark:bg-[#131C2E] border border-slate-200 dark:border-slate-800 p-5 flex flex-col justify-between gap-4"
                >
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-0.5 text-[#F97316]" aria-label={`${stars} out of 5 stars`}>
                        {[1, 2, 3, 4, 5].map((s) => (
                          <Star
                            key={s}
                            size={14}
                            className={s <= stars ? "fill-[#F97316] text-[#F97316]" : "text-slate-300 dark:text-slate-700"}
                          />
                        ))}
                      </div>
                      {rev.isVerifiedCustomer && (
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
                          <CheckCircle2 size={12} />
                          Verified Buyer
                        </span>
                      )}
                    </div>

                    {rev.experienceTag && (
                      <span className="inline-block text-[10px] font-bold uppercase tracking-wide px-2 py-0.5 rounded-md bg-orange-50 dark:bg-orange-950/50 text-[#F97316]">
                        {rev.experienceTag}
                      </span>
                    )}

                    {rev.title && (
                      <h3 className="text-sm font-bold text-[#0F172A] dark:text-white line-clamp-1">
                        {rev.title}
                      </h3>
                    )}

                    <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 line-clamp-3 leading-relaxed">
                      {rev.comment}
                    </p>
                  </div>

                  <div className="pt-3 border-t border-slate-100 dark:border-slate-800 text-xs flex items-center justify-between gap-2">
                    <span className="font-semibold text-[#0F172A] dark:text-slate-200 truncate">
                      {reviewer}
                    </span>
                    <span className="text-slate-400">
                      {rev.createdAt ? new Date(rev.createdAt).toLocaleDateString("en-IN") : ""}
                    </span>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>

      {/* 2. Recent Product Reviews Block */}
      <div>
        <div className="flex items-end justify-between gap-4 mb-6">
          <h3 className="sk-section-title text-lg sm:text-xl text-[#0F172A] dark:text-[#F8FAFC]">
            Recent Product Reviews
          </h3>
          <Link
            href="/products"
            className="text-xs sm:text-sm font-semibold text-[#F97316] hover:underline shrink-0"
          >
            Review Any Product
          </Link>
        </div>

        {initialReviews.length === 0 ? (
          <div className="rounded-2xl bg-white dark:bg-[#131C2E] border border-slate-200 dark:border-slate-800 p-8 sm:p-10 text-center">
            <MessageSquare className="w-8 h-8 text-[#F97316] mx-auto mb-3" />
            <h4 className="text-base font-bold text-[#0F172A] dark:text-white">
              No product reviews yet
            </h4>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto mt-1.5 mb-5">
              Open any product page to share your rating and photo review.
            </p>
            <Link
              href="/products"
              className="sk-btn-primary inline-flex items-center justify-center px-6 py-2.5 text-xs sm:text-sm"
            >
              Browse Products
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
            {initialReviews.map((rev) => {
              const reviewer = rev.user?.username || rev.user?.name || "Customer";
              const stars = Math.min(5, Math.max(1, Math.round(Number(rev.rating || 5))));
              return (
                <article
                  key={rev._id}
                  className="rounded-2xl bg-white dark:bg-[#131C2E] border border-slate-200 dark:border-slate-800 p-5 flex flex-col justify-between gap-4"
                >
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-0.5 text-[#F97316]" aria-label={`${stars} out of 5 stars`}>
                        {[1, 2, 3, 4, 5].map((s) => (
                          <Star
                            key={s}
                            size={14}
                            className={s <= stars ? "fill-[#F97316] text-[#F97316]" : "text-slate-300 dark:text-slate-700"}
                          />
                        ))}
                      </div>
                      {rev.isVerifiedPurchase === true && (
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
                          <CheckCircle2 size={12} />
                          Verified
                        </span>
                      )}
                    </div>

                    {rev.title && (
                      <h4 className="text-sm font-bold text-[#0F172A] dark:text-white line-clamp-1">
                        {rev.title}
                      </h4>
                    )}

                    <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 line-clamp-3 leading-relaxed">
                      {rev.comment}
                    </p>

                    {Array.isArray(rev.images) && rev.images.length > 0 && (
                      <div className="flex gap-2 pt-1">
                        {rev.images.slice(0, 3).map((imgUrl, idx) => (
                          <img
                            key={idx}
                            src={imgUrl.startsWith("/uploads/") ? `${apiUrl}${imgUrl}` : imgUrl}
                            alt={`Customer review photo ${idx + 1}`}
                            width={56}
                            height={56}
                            loading="lazy"
                            className="w-14 h-14 rounded-lg object-cover border border-slate-200 dark:border-slate-700"
                          />
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="pt-3 border-t border-slate-100 dark:border-slate-800 text-xs flex items-center justify-between gap-2">
                    <span className="font-semibold text-[#0F172A] dark:text-slate-200 truncate">
                      {reviewer}
                    </span>
                    {rev.product?._id && rev.product?.name && (
                      <Link
                        href={`/product/${rev.product._id}#product-reviews`}
                        className="text-[#F97316] font-medium hover:underline truncate max-w-[130px]"
                      >
                        {rev.product.name}
                      </Link>
                    )}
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
          void refreshWebsiteReviews();
        }}
      />
    </section>
  );
}
