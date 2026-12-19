"use client";

import { useEffect, useState } from "react";
import { Check, EyeOff, Globe, Loader2, Package, ShieldCheck, Star, Trash2 } from "lucide-react";
import toast from "react-hot-toast";

interface AdminReviewItem {
  _id: string;
  rating: number;
  title?: string;
  comment: string;
  images?: string[];
  experienceTag?: string;
  isVerifiedPurchase?: boolean;
  isVerifiedCustomer?: boolean;
  isApproved: boolean;
  createdAt: string;
  user?: { username?: string; email?: string };
  product?: { _id?: string; name?: string };
}

export default function AdminReviewsPage() {
  const [reviewScope, setReviewScope] = useState<"product" | "website">("product");
  const [reviews, setReviews] = useState<AdminReviewItem[]>([]);
  const [statusFilter, setStatusFilter] = useState<"all" | "approved" | "pending">("all");
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);

  const API_URL = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000").replace(/\/$/, "");

  const fetchReviews = async () => {
    try {
      setLoading(true);
      const token = localStorage.getItem("token");
      const query = statusFilter === "all" ? "" : `?status=${statusFilter}`;
      const endpoint =
        reviewScope === "website"
          ? `${API_URL}/reviews/website/admin/all${query}`
          : `${API_URL}/reviews/admin/all${query}`;
      const res = await fetch(endpoint, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const json = await res.json();
      if (json.success) {
        setReviews(json.data || []);
      } else {
        toast.error(json.message || "Failed to load reviews");
      }
    } catch {
      toast.error("Failed to fetch reviews");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void fetchReviews();
  }, [statusFilter, reviewScope]);

  const toggleApproval = async (review: AdminReviewItem) => {
    setBusyId(review._id);
    try {
      const token = localStorage.getItem("token");
      const endpoint =
        reviewScope === "website"
          ? `${API_URL}/reviews/website/admin/${review._id}/approval`
          : `${API_URL}/reviews/admin/${review._id}/approval`;
      const res = await fetch(endpoint, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ isApproved: !review.isApproved }),
      });
      const json = await res.json();
      if (json.success) {
        setReviews((prev) =>
          prev.map((r) => (r._id === review._id ? { ...r, isApproved: !review.isApproved } : r))
        );
        toast.success(json.message || "Review updated");
      } else {
        toast.error(json.message || "Failed to update review");
      }
    } catch {
      toast.error("Failed to update review");
    } finally {
      setBusyId(null);
    }
  };

  const deleteReview = async (id: string) => {
    if (!confirm("Delete this customer review permanently?")) return;
    setBusyId(id);
    try {
      const token = localStorage.getItem("token");
      const endpoint =
        reviewScope === "website"
          ? `${API_URL}/reviews/website/admin/${id}`
          : `${API_URL}/reviews/admin/${id}`;
      const res = await fetch(endpoint, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
      });
      const json = await res.json();
      if (json.success) {
        setReviews((prev) => prev.filter((r) => r._id !== id));
        toast.success("Review deleted");
      } else {
        toast.error(json.message || "Failed to delete review");
      }
    } catch {
      toast.error("Failed to delete review");
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-gray-900 dark:text-white">
            Customer Review Moderation
          </h1>
          <p className="text-xs sm:text-sm text-gray-500 dark:text-gray-400">
            Approve, hide, or remove customer product reviews and website reviews.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 p-1 text-xs font-bold">
            <button
              type="button"
              onClick={() => setReviewScope("product")}
              className={`px-3.5 py-1.5 rounded-lg inline-flex items-center gap-1.5 cursor-pointer transition ${
                reviewScope === "product"
                  ? "bg-orange-500 text-white"
                  : "text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700"
              }`}
            >
              <Package size={13} />
              <span>Product Reviews</span>
            </button>
            <button
              type="button"
              onClick={() => setReviewScope("website")}
              className={`px-3.5 py-1.5 rounded-lg inline-flex items-center gap-1.5 cursor-pointer transition ${
                reviewScope === "website"
                  ? "bg-orange-500 text-white"
                  : "text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700"
              }`}
            >
              <Globe size={13} />
              <span>Website Reviews</span>
            </button>
          </div>

          <div className="inline-flex rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 p-1 text-xs font-bold">
            {(["all", "approved", "pending"] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setStatusFilter(tab)}
                className={`px-3.5 py-1.5 rounded-lg capitalize cursor-pointer transition ${
                  statusFilter === tab
                    ? "bg-slate-900 dark:bg-orange-500 text-white"
                    : "text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700"
                }`}
              >
                {tab}
              </button>
            ))}
          </div>
        </div>
      </div>

      {loading ? (
        <div className="flex items-center justify-center min-h-[40vh]">
          <Loader2 className="w-8 h-8 animate-spin text-orange-500" />
        </div>
      ) : reviews.length === 0 ? (
        <div className="bg-white dark:bg-gray-800 rounded-2xl border border-gray-200 dark:border-gray-700 p-10 text-center text-sm text-gray-500">
          No {reviewScope === "website" ? "website" : "product"} reviews match this filter yet.
        </div>
      ) : (
        <div className="space-y-4">
          {reviews.map((rev) => (
            <div
              key={rev._id}
              className="bg-white dark:bg-gray-800 rounded-2xl border border-gray-200 dark:border-gray-700 p-5 flex flex-col md:flex-row justify-between gap-4 shadow-xs"
            >
              <div className="space-y-2 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-bold text-sm text-gray-900 dark:text-white">
                    {rev.user?.username || "Customer"}
                  </span>
                  <span className="text-xs text-gray-400">{rev.user?.email}</span>
                  {(rev.isVerifiedPurchase || rev.isVerifiedCustomer) && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-emerald-100 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300">
                      <ShieldCheck size={12} /> {reviewScope === "website" ? "Verified Customer" : "Verified Buyer"}
                    </span>
                  )}
                  <span
                    className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${
                      rev.isApproved
                        ? "bg-blue-100 text-blue-700 dark:bg-blue-950/50 dark:text-blue-300"
                        : "bg-amber-100 text-amber-700 dark:bg-amber-950/50 dark:text-amber-300"
                    }`}
                  >
                    {rev.isApproved ? "Visible" : "Hidden"}
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <div className="flex items-center text-amber-400">
                    {[...Array(5)].map((_, idx) => (
                      <Star
                        key={idx}
                        size={14}
                        className={idx < rev.rating ? "fill-amber-400" : "text-gray-300"}
                      />
                    ))}
                  </div>
                  <span className="text-xs font-semibold text-orange-600 dark:text-orange-400">
                    {reviewScope === "website"
                      ? rev.experienceTag || "Sportify Kashmir Website"
                      : rev.product?.name || "Product"}
                  </span>
                </div>

                {rev.title && (
                  <p className="font-semibold text-sm text-gray-900 dark:text-white">{rev.title}</p>
                )}
                <p className="text-xs sm:text-sm text-gray-600 dark:text-gray-300">{rev.comment}</p>

                {Array.isArray(rev.images) && rev.images.length > 0 && (
                  <div className="flex flex-wrap gap-2 pt-1">
                    {rev.images.map((img, i) => (
                      <img
                        key={i}
                        src={img.startsWith("/uploads/") ? `${API_URL}${img}` : img}
                        alt={`Review photo ${i + 1}`}
                        className="w-16 h-16 rounded-xl object-cover border border-gray-200 dark:border-gray-700"
                      />
                    ))}
                  </div>
                )}
              </div>

              <div className="flex md:flex-col items-center md:items-end justify-end gap-2 shrink-0">
                <button
                  type="button"
                  disabled={busyId === rev._id}
                  onClick={() => toggleApproval(rev)}
                  className={`px-3.5 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition ${
                    rev.isApproved
                      ? "bg-amber-50 text-amber-700 border border-amber-200 hover:bg-amber-100"
                      : "bg-emerald-600 text-white hover:bg-emerald-700"
                  }`}
                >
                  {rev.isApproved ? <EyeOff size={14} /> : <Check size={14} />}
                  <span>{rev.isApproved ? "Hide" : "Approve"}</span>
                </button>
                <button
                  type="button"
                  disabled={busyId === rev._id}
                  onClick={() => deleteReview(rev._id)}
                  className="px-3.5 py-2 rounded-xl text-xs font-bold bg-red-50 text-red-600 border border-red-200 hover:bg-red-600 hover:text-white inline-flex items-center gap-1.5 cursor-pointer transition"
                >
                  <Trash2 size={14} />
                  <span>Delete</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
