import Link from "next/link";
import { CheckCircle2, MessageSquare, Star } from "lucide-react";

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
  initialReviews = [],
}: {
  initialReviews?: PublicReview[];
}) {
  const apiUrl = (
    process.env.NEXT_PUBLIC_API_URL ||
    (process.env.NODE_ENV === "production"
      ? "https://sportify-kashmir1.onrender.com"
      : "http://localhost:4000")
  ).replace(/\/$/, "");

  return (
    <section aria-labelledby="reviews-heading" className="cv-auto">
      <div className="flex items-end justify-between gap-4 mb-6">
        <h2
          id="reviews-heading"
          className="sk-section-title text-xl sm:text-2xl text-[#0F172A] dark:text-[#F8FAFC]"
        >
          Verified Buyer Reviews
        </h2>
        <Link
          href="/products"
          className="text-xs sm:text-sm font-semibold text-[#F97316] hover:underline shrink-0"
        >
          Browse Gear
        </Link>
      </div>

      {initialReviews.length === 0 ? (
        <div className="rounded-2xl bg-white dark:bg-[#131C2E] border border-slate-200 dark:border-slate-800 p-8 sm:p-10 text-center">
          <MessageSquare className="w-8 h-8 text-[#F97316] mx-auto mb-3" />
          <h3 className="text-base font-bold text-[#0F172A] dark:text-white">
            No customer reviews yet
          </h3>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto mt-1.5 mb-5">
            Only verified buyers can submit photo reviews after ordering.
          </p>
          <Link
            href="/products"
            className="sk-btn-primary inline-flex items-center justify-center px-6 py-2.5 text-xs sm:text-sm"
          >
            Shop Products
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
          {initialReviews.map((rev) => {
            const reviewer = rev.user?.username || rev.user?.name || "Verified Buyer";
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
                    {rev.isVerifiedPurchase !== false && (
                      <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                        <CheckCircle2 size={12} className="text-[#F97316]" />
                        Verified
                      </span>
                    )}
                  </div>

                  {rev.title && (
                    <h3 className="text-sm font-bold text-[#0F172A] dark:text-white line-clamp-1">
                      {rev.title}
                    </h3>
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
                      href={`/product/${rev.product._id}`}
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
    </section>
  );
}
