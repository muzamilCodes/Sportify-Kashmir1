"use client";

import { useEffect, useState } from "react";
import { AlertTriangle, Loader2, X } from "lucide-react";
import toast from "react-hot-toast";

export interface CancelOtpOrder {
  _id: string;
  orderId?: string;
  orderStatus?: string;
  orderValue?: number;
}

interface CancelOrderOtpModalProps {
  isOpen: boolean;
  onClose: () => void;
  order: CancelOtpOrder | null;
  onSuccess?: () => void;
}

const CANCEL_REASONS = [
  "Product not as expected / damaged",
  "Changed my mind",
  "Wrong size / color / variant received",
  "Ordered by mistake",
  "Found a better alternative",
  "Other reason",
];

function normalizeOrderStatus(status?: string): string {
  return String(status || "")
    .trim()
    .toLowerCase()
    .replace(/-/g, "_");
}

/**
 * Direct one-step order cancellation modal (no OTP required).
 */
export default function CancelOrderOtpModal({
  isOpen,
  onClose,
  order,
  onSuccess,
}: CancelOrderOtpModalProps) {
  const [reason, setReason] = useState(CANCEL_REASONS[0]);
  const [customReason, setCustomReason] = useState("");
  const [cancelling, setCancelling] = useState(false);

  const API_URL = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000").replace(/\/$/, "");

  useEffect(() => {
    if (isOpen && order) {
      setReason(CANCEL_REASONS[0]);
      setCustomReason("");
      setCancelling(false);
    }
  }, [isOpen, order]);

  if (!isOpen || !order) return null;

  const isPostDelivery = normalizeOrderStatus(order.orderStatus) === "delivered";
  const resolvedReason =
    reason === "Other reason" ? customReason.trim() || "Cancelled by customer" : reason;

  const handleDirectCancel = async (e: React.FormEvent) => {
    e.preventDefault();
    const token = typeof window !== "undefined" ? localStorage.getItem("token") : null;
    if (!token) {
      toast.error("Please sign in to cancel this order.");
      return;
    }

    setCancelling(true);
    try {
      const res = await fetch(`${API_URL}/orders/cancelled/${order._id}`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ note: resolvedReason }),
      });
      const json = await res.json();
      if (!res.ok || !json?.success) {
        throw new Error(json?.message || "Failed to cancel order");
      }

      if (typeof window !== "undefined") {
        window.dispatchEvent(new Event("notificationsUpdated"));
        window.dispatchEvent(new Event("adminNotificationsUpdated"));
        window.setTimeout(() => {
          window.dispatchEvent(new Event("notificationsUpdated"));
          window.dispatchEvent(new Event("adminNotificationsUpdated"));
        }, 2000);
      }

      toast.success(json.message || "Order cancelled successfully!");
      onSuccess?.();
      onClose();
    } catch (err: any) {
      toast.error(err?.message || "Unable to cancel order");
    } finally {
      setCancelling(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl max-w-md w-full shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-150"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="bg-gradient-to-r from-rose-600 to-red-600 px-5 py-4 text-white flex items-center justify-between">
          <div>
            <h2 className="font-bold text-base">Cancel Order</h2>
            <p className="text-xs text-rose-100">
              Order #{order.orderId || order._id.slice(-8)} • ₹
              {Number(order.orderValue || 0).toFixed(2)}
            </p>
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

        <form onSubmit={handleDirectCancel} className="p-5 space-y-4">
          {isPostDelivery ? (
            <div className="rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800 p-3 flex items-start gap-2.5 text-xs text-rose-800 dark:text-rose-200">
              <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
              <span>
                Delivered orders cannot be cancelled. Please use <strong>Return</strong> (for a refund) or <strong>Replacement</strong> (for a new product) within 7 days of delivery.
              </span>
            </div>
          ) : (
            <div className="rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 p-3 flex items-start gap-2.5 text-xs text-amber-800 dark:text-amber-200">
              <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              <span>
                Are you sure you want to cancel this order? No OTP is required. Prepaid refunds (if eligible) are credited within <strong>5–7 working days</strong>.
              </span>
            </div>
          )}

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-zinc-600 dark:text-zinc-300 mb-1.5">
              Cancellation Reason
            </label>
            <select
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              className="w-full rounded-xl border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 px-3 py-2.5 text-sm text-zinc-900 dark:text-white"
            >
              {CANCEL_REASONS.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </select>
          </div>

          {reason === "Other reason" && (
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-zinc-600 dark:text-zinc-300 mb-1.5">
                Specify Reason
              </label>
              <textarea
                rows={2}
                value={customReason}
                onChange={(e) => setCustomReason(e.target.value)}
                placeholder="Type why you want to cancel this order..."
                className="w-full rounded-xl border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 px-3 py-2 text-sm text-zinc-900 dark:text-white"
              />
            </div>
          )}

          <div className="flex items-center gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              disabled={cancelling}
              className="flex-1 py-2.5 rounded-xl border border-zinc-300 dark:border-zinc-700 text-xs font-bold text-zinc-700 dark:text-zinc-200 cursor-pointer disabled:opacity-50"
            >
              Keep Order
            </button>
            <button
              type="submit"
              disabled={cancelling || isPostDelivery}
              className="flex-1 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold disabled:opacity-50 cursor-pointer inline-flex items-center justify-center gap-1.5"
            >
              {cancelling ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Cancelling...</span>
                </>
              ) : (
                <span>Cancel Order Now</span>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
