"use client";

import { useEffect, useState } from "react";
import { Clock, Loader2, RefreshCw, ShieldCheck, X } from "lucide-react";
import toast from "react-hot-toast";
import { getOrderReturnPolicy } from "@/lib/returnPolicy";

interface OrderProductItem {
  productId?:
    | {
        _id?: string;
        name?: string;
        price?: number;
        discount?: number;
      }
    | string;
  quantity?: number;
  price?: number;
}

export interface RefundModalOrder {
  _id: string;
  orderId?: string;
  orderValue?: number;
  orderStatus?: string;
  deliveredAt?: string;
  updatedAt?: string;
  createdAt?: string;
  statusHistory?: Array<{ status?: string; changedAt?: string }>;
  products?: OrderProductItem[];
}

interface RefundReturnModalProps {
  isOpen: boolean;
  onClose: () => void;
  order: RefundModalOrder | null;
  onSuccess?: () => void;
}

const RETURN_REASONS = [
  "Damaged or defective product received",
  "Wrong item / size / color delivered",
  "Product quality not as described",
  "Missing item or accessories",
  "Size or weight does not fit my requirement",
  "Other reason",
];

export default function RefundReturnModal({
  isOpen,
  onClose,
  order,
  onSuccess,
}: RefundReturnModalProps) {
  const [requestType, setRequestType] = useState<"refund" | "replacement">("refund");
  const [selectedProductId, setSelectedProductId] = useState("");
  const [quantity, setQuantity] = useState(1);
  const [reason, setReason] = useState(RETURN_REASONS[0]);
  const [description, setDescription] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const API_URL = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000").replace(/\/$/, "");

  const items = order?.products || [];
  const policy = getOrderReturnPolicy(order);

  useEffect(() => {
    if (isOpen && order) {
      const first = order.products?.[0];
      const firstId =
        typeof first?.productId === "object"
          ? first?.productId?._id || ""
          : String(first?.productId || "");
      setSelectedProductId(firstId);
      setQuantity(Math.max(1, Number(first?.quantity || 1)));
      setRequestType("refund");
      setReason(RETURN_REASONS[0]);
      setDescription("");
    }
  }, [isOpen, order]);

  if (!isOpen || !order) return null;

  const selectedItem = items.find((item) => {
    const pid =
      typeof item.productId === "object" ? item.productId?._id || "" : String(item.productId || "");
    return pid === selectedProductId;
  });
  const maxQty = Math.max(1, Number(selectedItem?.quantity || 1));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!policy.isEligible) {
      toast.error("7-day return & refund policy has expired for this order.");
      return;
    }
    if (!selectedProductId) {
      toast.error("Please select a product for your request.");
      return;
    }

    const token = typeof window !== "undefined" ? localStorage.getItem("token") : null;
    if (!token) {
      toast.error("Please sign in to submit a refund request.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch(`${API_URL}/returns/request`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          orderId: order._id,
          productId: selectedProductId,
          type: requestType,
          quantity: Math.min(maxQty, Math.max(1, quantity)),
          reason,
          description: description.trim(),
        }),
      });
      const json = await res.json();
      if (!res.ok || !json?.success) {
        throw new Error(json?.message || "Failed to submit refund request");
      }

      toast.success(
        json.message ||
          (requestType === "refund"
            ? "Refund request submitted! Eligible refunds are credited to your account in 5–7 working days (check your email)."
            : "Replacement request submitted successfully!")
      );
      onSuccess?.();
      onClose();
    } catch (err: any) {
      toast.error(err?.message || "Unable to submit request");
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
        <div className="bg-gradient-to-r from-orange-500 to-red-500 px-5 py-4 text-white flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <RefreshCw className="w-5 h-5" />
            <div>
              <h2 className="font-bold text-base">7-Day Return or Replacement</h2>
              <p className="text-xs text-orange-100">
                Order #{order.orderId || order._id.slice(-8)}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-1.5 rounded-lg hover:bg-white/15 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          {policy.isEligible ? (
            <div className="rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 p-3 flex items-start gap-2.5 text-xs text-emerald-800 dark:text-emerald-200">
              <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
              <div>
                <p className="font-bold">
                  7-Day Return Policy Active • {policy.remainingDays}{" "}
                  {policy.remainingDays === 1 ? "day" : "days"} left
                </p>
                {policy.deadlineAt && (
                  <p className="mt-0.5 text-emerald-700 dark:text-emerald-300">
                    Eligible until{" "}
                    {policy.deadlineAt.toLocaleDateString("en-IN", {
                      day: "numeric",
                      month: "short",
                      year: "numeric",
                    })}
                  </p>
                )}
              </div>
            </div>
          ) : (
            <div className="rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 p-3 flex items-start gap-2.5 text-xs text-rose-800 dark:text-rose-200">
              <Clock className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
              <div>
                <p className="font-bold">7-Day Return Policy Expired</p>
                <p className="mt-0.5">Refunds and returns are only applicable within 7 days of delivery.</p>
              </div>
            </div>
          )}

          {/* Request Type */}
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-zinc-600 dark:text-zinc-300 mb-1.5">
              Request Type
            </label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setRequestType("refund")}
                className={`py-2.5 px-3 rounded-xl text-xs font-bold border transition cursor-pointer ${
                  requestType === "refund"
                    ? "bg-orange-500 text-white border-orange-500"
                    : "bg-zinc-50 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-200 border-zinc-200 dark:border-zinc-700"
                }`}
              >
                Return &amp; Refund
              </button>
              <button
                type="button"
                onClick={() => setRequestType("replacement")}
                className={`py-2.5 px-3 rounded-xl text-xs font-bold border transition cursor-pointer ${
                  requestType === "replacement"
                    ? "bg-orange-500 text-white border-orange-500"
                    : "bg-zinc-50 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-200 border-zinc-200 dark:border-zinc-700"
                }`}
              >
                7-Day Replacement
              </button>
            </div>
          </div>

          {/* Product Selection */}
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-zinc-600 dark:text-zinc-300 mb-1.5">
              Select Item
            </label>
            <select
              value={selectedProductId}
              onChange={(e) => {
                setSelectedProductId(e.target.value);
                const item = items.find((i) => {
                  const id = typeof i.productId === "object" ? i.productId?._id : i.productId;
                  return String(id) === e.target.value;
                });
                setQuantity(Math.max(1, Number(item?.quantity || 1)));
              }}
              className="w-full rounded-xl border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 px-3 py-2.5 text-sm text-zinc-900 dark:text-white"
            >
              {items.map((item, idx) => {
                const pid =
                  typeof item.productId === "object"
                    ? item.productId?._id || ""
                    : String(item.productId || "");
                const name =
                  typeof item.productId === "object"
                    ? item.productId?.name || "Sports Product"
                    : "Sports Product";
                return (
                  <option key={`${pid}-${idx}`} value={pid}>
                    {name} (Qty: {item.quantity || 1})
                  </option>
                );
              })}
            </select>
          </div>

          {maxQty > 1 && (
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-zinc-600 dark:text-zinc-300 mb-1.5">
                Quantity to {requestType === "refund" ? "Refund" : "Replace"}
              </label>
              <input
                type="number"
                min={1}
                max={maxQty}
                value={quantity}
                onChange={(e) =>
                  setQuantity(Math.min(maxQty, Math.max(1, Number(e.target.value) || 1)))
                }
                className="w-full rounded-xl border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 px-3 py-2 text-sm text-zinc-900 dark:text-white"
              />
            </div>
          )}

          {/* Reason */}
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-zinc-600 dark:text-zinc-300 mb-1.5">
              Reason
            </label>
            <select
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              className="w-full rounded-xl border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 px-3 py-2.5 text-sm text-zinc-900 dark:text-white"
            >
              {RETURN_REASONS.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
          </div>

          {/* Description */}
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-zinc-600 dark:text-zinc-300 mb-1.5">
              Additional Details (Optional)
            </label>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Explain the issue (e.g., damaged grip, wrong bat weight, etc.)..."
              className="w-full rounded-xl border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 px-3 py-2 text-sm text-zinc-900 dark:text-white"
            />
          </div>

          {requestType === "refund" ? (
            <div className="rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 px-3.5 py-2.5 text-xs text-amber-800 dark:text-amber-200 space-y-1">
              <div className="flex items-start gap-2">
                <Clock className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <span>
                  <strong>Return Flow:</strong> Return Requested → Return Approved → Product Received → Refund Processing → Refund Completed.
                </span>
              </div>
              <p className="pl-6">
                Approved refunds are credited to your original payment method in <strong>5–7 working days</strong> (Wallet orders refund instantly).
              </p>
            </div>
          ) : (
            <div className="rounded-xl bg-indigo-50 dark:bg-indigo-950/30 border border-indigo-200 dark:border-indigo-800 px-3.5 py-2.5 text-xs text-indigo-800 dark:text-indigo-200 space-y-1">
              <div className="flex items-start gap-2">
                <RefreshCw className="w-4 h-4 text-indigo-600 shrink-0 mt-0.5" />
                <span>
                  <strong>Replacement Flow:</strong> Replacement Requested → Approved → Old Product Received → New Product Shipped → Delivered.
                </span>
              </div>
              <p className="pl-6">
                Note: Once a replacement is approved, refunds are not issued for this order.
              </p>
            </div>
          )}

          <div className="flex items-center gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 py-2.5 rounded-xl border border-zinc-300 dark:border-zinc-700 text-xs font-bold text-zinc-700 dark:text-zinc-200 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting || !policy.isEligible}
              className="flex-1 py-2.5 rounded-xl bg-orange-600 hover:bg-orange-700 text-white text-xs font-bold disabled:opacity-50 cursor-pointer inline-flex items-center justify-center gap-1.5"
            >
              {submitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Submitting...</span>
                </>
              ) : (
                <span>
                  Submit {requestType === "refund" ? "Return & Refund" : "Replacement"} Request
                </span>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
