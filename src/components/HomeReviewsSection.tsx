"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { CheckCircle2, MessageSquare, Star } from "lucide-react";
import { cachedJson } from "@/lib/clientCache";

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

export default function HomeReviewsSection({
  initialReviews,
}: {
  initialReviews?: PublicReview[];
}) {
  const [reviews, setReviews] = useState<PublicReview[]>(initialReviews || []);
  const API_URL = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000").replace(/\/$/, "");

  useEffect(() => {
    if (initialReviews !== undefined) return;
    let mounted = true;
    cachedJson<{ success: boolean; data?: PublicReview[] }>(`${API_URL}/reviews/public/recent?limit=4`)
      .then((res) => {
        if (mounted && res?.success && Array.isArray(res.data)) {
          setReviews(res.data);
        }
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, [API_URL, initialReviews]);

  return (
    <section aria-labelledby="reviews-heading" className="py-4">
      <div className="flex items-end justify-between gap-3 mb-5">
        <div>
          <h2
            id="reviews-heading"
            className="sk-section-title text-xl sm:text-2xl text-[#0F172A] dark:text-[#F8FAFC]"
          >
            Verified Buyer Reviews
          </h2>
          <p className="text-xs sm:text-sm text-[#64748B] dark:text-slate-400 mt-0.5">
            Real feedback posted only by customers who purchased the product
          </p>
        </div>
        <Link
          href="/products"
          className="text-xs sm:text-sm font-bold text-[#F97316] hover:underline shrink-0"
        >
          Browse Gear
        </Link>
      </div>

      {reviews.length === 0 ? (
        <div className="rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 p-6 sm:p-8 text-center">
          <MessageSquare className="w-8 h-8 text-[#F97316] mx-auto mb-2.5" />
          <h3 className="text-base font-bold text-[#0F172A] dark:text-white">
            No customer reviews yet
          </h3>
          <p className="text-xs sm:text-sm text-[#64748B] dark:text-slate-400 max-w-md mx-auto mt-1 mb-4">
            We do not publish synthetic ratings. Only verified buyers can submit photo reviews after purchasing a product.
          </p>
          <Link
            href="/products"
            className="inline-flex items-center justify-center px-5 py-2.5 min-h-[44px] rounded-xl bg-[#F97316] hover:bg-orange-600 text-white text-xs sm:text-sm font-bold transition"
          >
            Shop Products
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {reviews.map((rev) => {
            const reviewer = rev.user?.username || rev.user?.name || "Verified Buyer";
            const stars = Math.min(5, Math.max(1, Math.round(Number(rev.rating || 5))));
            return (
              <article
                key={rev._id}
                className="rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 p-4 flex flex-col justify-between gap-3 shadow-xs"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-0.5 text-amber-500" aria-label={`${stars} out of 5 stars`}>
                      {[1, 2, 3, 4, 5].map((s) => (
                        <Star
                          key={s}
                          size={14}
                          className={s <= stars ? "fill-amber-500 text-amber-500" : "text-zinc-300 dark:text-zinc-700"}
                        />
                      ))}
                    </div>
                    {rev.isVerifiedPurchase !== false && (
                      <span className="inline-flex items-center gap-1 text-[10px] font-bold text-[#16A34A]">
                        <CheckCircle2 size={12} />
                        Verified Buyer
                      </span>
                    )}
                  </div>

                  {rev.title && (
                    <h3 className="text-sm font-bold text-[#0F172A] dark:text-white line-clamp-1">
                      {rev.title}
                    </h3>
                  )}

                  <p className="text-xs text-zinc-700 dark:text-slate-300 line-clamp-3 leading-relaxed">
                    {rev.comment}
                  </p>

                  {Array.isArray(rev.images) && rev.images.length > 0 && (
                    <div className="flex gap-2 pt-1">
                      {rev.images.slice(0, 3).map((imgUrl, idx) => (
                        <img
                          key={idx}
                          src={imgUrl.startsWith("/uploads/") ? `${API_URL}${imgUrl}` : imgUrl}
                          alt={`Customer review photo ${idx + 1}`}
                          width={56}
                          height={56}
                          loading="lazy"
                          className="w-14 h-14 rounded-lg object-cover border border-zinc-200 dark:border-zinc-700"
                        />
                      ))}
                    </div>
                  )}
                </div>

                <div className="pt-2 border-t border-zinc-100 dark:border-zinc-800 text-[11px] flex items-center justify-between gap-2">
                  <span className="font-bold text-[#0F172A] dark:text-slate-200 truncate">
                    {reviewer}
                  </span>
                  {rev.product?._id && rev.product?.name && (
                    <Link
                      href={`/product/${rev.product._id}`}
                      className="text-[#F97316] font-semibold hover:underline truncate max-w-[130px]"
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
    </section>
  );
}
