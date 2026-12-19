"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Loader2, Star, Trash2, X } from "lucide-react";
import toast from "react-hot-toast";

export interface WebsiteReviewItem {
  _id: string;
  rating: number;
  title?: string;
  comment: string;
  experienceTag?: string;
  isVerifiedCustomer?: boolean;
  isApproved?: boolean;
  createdAt?: string;
  user?: {
    _id?: string;
    username?: string;
    name?: string;
    profilePic?: string;
  };
}

interface WebsiteReviewModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSaved?: (savedReview: WebsiteReviewItem | null) => void;
}

const EXPERIENCE_TAGS = [
  "Overall Website Experience",
  "Product Quality",
  "Delivery & Packaging",
  "Customer Support",
  "Pricing & Offers",
];

export default function WebsiteReviewModal({
  isOpen,
  onClose,
  onSaved,
}: WebsiteReviewModalProps) {
  const [rating, setRating] = useState(5);
  const [title, setTitle] = useState("");
  const [comment, setComment] = useState("");
  const [experienceTag, setExperienceTag] = useState(EXPERIENCE_TAGS[0]);
  const [hasExisting, setHasExisting] = useState(false);
  const [isSignedIn, setIsSignedIn] = useState(false);
  const [loadingExisting, setLoadingExisting] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const API_URL = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000").replace(/\/$/, "");

  useEffect(() => {
    if (!isOpen) return;
    const token = typeof window !== "undefined" ? localStorage.getItem("token") : null;
    setIsSignedIn(Boolean(token));
    if (!token) return;

    setLoadingExisting(true);
    fetch(`${API_URL}/reviews/website/my`, {
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
    })
      .then((res) => res.json())
      .then((json) => {
        if (json?.success && json.data) {
          setHasExisting(true);
          setRating(Number(json.data.rating || 5));
          setTitle(json.data.title || "");
          setComment(json.data.comment || "");
          setExperienceTag(json.data.experienceTag || EXPERIENCE_TAGS[0]);
        } else {
          setHasExisting(false);
          setRating(5);
          setTitle("");
          setComment("");
          setExperienceTag(EXPERIENCE_TAGS[0]);
        }
      })
      .catch(() => {})
      .finally(() => setLoadingExisting(false));
  }, [isOpen, API_URL]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const token = typeof window !== "undefined" ? localStorage.getItem("token") : null;
    if (!token) {
      toast.error("Please sign in to submit a website review");
      return;
    }
    if (!comment.trim()) {
      toast.error("Please write your review comment");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch(`${API_URL}/reviews/website`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          rating,
          title: title.trim(),
          comment: comment.trim(),
          experienceTag,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json?.success) {
        throw new Error(json?.message || "Failed to save website review");
      }
      toast.success(json.message || "Website review submitted!");
      onSaved?.(json.data || null);
      onClose();
    } catch (err: any) {
      toast.error(err?.message || "Unable to submit website review");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async () => {
    const token = typeof window !== "undefined" ? localStorage.getItem("token") : null;
    if (!token) return;
    if (!confirm("Delete your website review?")) return;

    setSubmitting(true);
    try {
      const res = await fetch(`${API_URL}/reviews/website/my`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
      });
      const json = await res.json();
      if (!res.ok || !json?.success) {
        throw new Error(json?.message || "Failed to delete website review");
      }
      toast.success("Website review deleted");
      setHasExisting(false);
      onSaved?.(null);
      onClose();
    } catch (err: any) {
      toast.error(err?.message || "Unable to delete review");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl max-w-lg w-full shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-150"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="bg-gradient-to-r from-[#0F172A] to-slate-800 px-5 py-4 text-white flex items-center justify-between">
          <div>
            <h2 className="font-bold text-base">
              {hasExisting ? "Update Your Website Review" : "Rate Sportify Kashmir Website"}
            </h2>
            <p className="text-xs text-slate-300">
              Share your experience shopping on our website
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-1.5 rounded-lg hover:bg-white/10 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5">
          {!isSignedIn ? (
            <div className="text-center py-4 space-y-3">
              <p className="text-sm text-slate-600 dark:text-slate-300">
                Please sign in to rate Sportify Kashmir and share your feedback about our website.
              </p>
              <Link
                href="/login"
                onClick={onClose}
                className="inline-flex items-center justify-center px-5 py-2.5 rounded-xl bg-[#F97316] hover:bg-orange-600 text-white text-xs font-bold transition"
              >
                Sign In to Review Website
              </Link>
            </div>
          ) : loadingExisting ? (
            <div className="py-8 flex justify-center">
              <Loader2 className="w-7 h-7 animate-spin text-[#F97316]" />
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-zinc-600 dark:text-zinc-300 mb-1.5">
                  Your Rating
                </label>
                <div className="flex items-center gap-1.5">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      type="button"
                      onClick={() => setRating(star)}
                      aria-label={`${star} stars`}
                      className="cursor-pointer p-0.5"
                    >
                      <Star
                        className={`w-7 h-7 transition ${
                          star <= rating
                            ? "fill-amber-400 text-amber-400"
                            : "text-zinc-300 dark:text-zinc-600"
                        }`}
                      />
                    </button>
                  ))}
                  <span className="ml-2 text-xs font-bold text-zinc-600 dark:text-zinc-300">
                    {rating} / 5
                  </span>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-zinc-600 dark:text-zinc-300 mb-1.5">
                  What are you reviewing?
                </label>
                <select
                  value={experienceTag}
                  onChange={(e) => setExperienceTag(e.target.value)}
                  className="w-full rounded-xl border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 px-3 py-2.5 text-sm text-zinc-900 dark:text-white"
                >
                  {EXPERIENCE_TAGS.map((tag) => (
                    <option key={tag} value={tag}>
                      {tag}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-zinc-600 dark:text-zinc-300 mb-1.5">
                  Headline (Optional)
                </label>
                <input
                  type="text"
                  maxLength={120}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g., Fast Kashmir delivery & genuine bats!"
                  className="w-full rounded-xl border border-zinc-300 dark:border-zinc-700 bg-transparent px-3 py-2 text-sm text-zinc-900 dark:text-white"
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-zinc-600 dark:text-zinc-300 mb-1.5">
                  Your Website Review
                </label>
                <textarea
                  rows={3}
                  required
                  maxLength={2000}
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  placeholder="Tell others how your experience was with ordering, navigation, delivery, and support on Sportify Kashmir..."
                  className="w-full rounded-xl border border-zinc-300 dark:border-zinc-700 bg-transparent px-3 py-2 text-sm text-zinc-900 dark:text-white"
                />
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-1">
                {hasExisting && (
                  <button
                    type="button"
                    onClick={handleDelete}
                    disabled={submitting}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-red-200 bg-red-50 hover:bg-red-100 text-red-600 text-xs font-bold cursor-pointer disabled:opacity-50"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Delete</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2.5 rounded-xl border border-zinc-300 dark:border-zinc-700 text-xs font-bold text-zinc-700 dark:text-zinc-200 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="flex-1 py-2.5 px-4 rounded-xl bg-[#F97316] hover:bg-orange-600 text-white text-xs font-bold disabled:opacity-50 cursor-pointer inline-flex items-center justify-center gap-1.5"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Saving...</span>
                    </>
                  ) : (
                    <span>{hasExisting ? "Update Website Review" : "Publish Website Review"}</span>
                  )}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
