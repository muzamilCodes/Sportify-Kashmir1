"use client";

import { useEffect, useState } from "react";
import { AlertTriangle, KeyRound, Loader2, RotateCcw, ShieldCheck, X } from "lucide-react";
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
 * Two-step 4-digit email OTP verification modal for customer order cancellations
 * (used for delivered orders and orders already in transit).
 */
export default function CancelOrderOtpModal({
  isOpen,
  onClose,
  order,
  onSuccess,
}: CancelOrderOtpModalProps) {
  const [reason, setReason] = useState(CANCEL_REASONS[0]);
  const [customReason, setCustomReason] = useState("");
  const [otpSent, setOtpSent] = useState(false);
  const [otpCode, setOtpCode] = useState("");
  const [maskedEmail, setMaskedEmail] = useState("");
  const [emailDelivered, setEmailDelivered] = useState(true);
  const [timerRemaining, setTimerRemaining] = useState(300);
  const [sendingOtp, setSendingOtp] = useState(false);
  const [verifyingOtp, setVerifyingOtp] = useState(false);

  const API_URL = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000").replace(/\/$/, "");

  useEffect(() => {
    if (isOpen && order) {
      setReason(CANCEL_REASONS[0]);
      setCustomReason("");
      setOtpSent(false);
      setOtpCode("");
      setMaskedEmail("");
      setEmailDelivered(true);
      setTimerRemaining(300);
    }
  }, [isOpen, order]);

  useEffect(() => {
    if (!isOpen || !otpSent || timerRemaining <= 0) return;
    const interval = setInterval(() => {
      setTimerRemaining((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => clearInterval(interval);
  }, [isOpen, otpSent, timerRemaining]);

  if (!isOpen || !order) return null;

  const isPostDelivery = normalizeOrderStatus(order.orderStatus) === "delivered";
  const resolvedReason =
    reason === "Other reason" ? customReason.trim() || "Customer requested cancellation" : reason;

  const handleSendOtp = async () => {
    const token = typeof window !== "undefined" ? localStorage.getItem("token") : null;
    if (!token) {
      toast.error("Please sign in to request a cancellation OTP.");
      return;
    }

    setSendingOtp(true);
    try {
      const res = await fetch(`${API_URL}/orders/delivery-rejection/send-otp/${order._id}`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ reason: resolvedReason }),
      });
      const json = await res.json();
      if (!res.ok || !json?.success) {
        throw new Error(json?.message || "Failed to send 4-digit OTP");
      }

      setOtpSent(true);
      setOtpCode("");
      setMaskedEmail(json.maskedEmail || "your email");
      setEmailDelivered(json.emailDelivered !== false);
      setTimerRemaining(300);
      toast.success(json.message || "4-digit cancellation OTP sent to your email!");
    } catch (err: any) {
      toast.error(err?.message || "Unable to send OTP");
    } finally {
      setSendingOtp(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanOtp = otpCode.trim();
    if (cleanOtp.length !== 4) {
      toast.error("Please enter the 4-digit OTP.");
      return;
    }

    const token = typeof window !== "undefined" ? localStorage.getItem("token") : null;
    if (!token) {
      toast.error("Please sign in to verify your OTP.");
      return;
    }

    setVerifyingOtp(true);
    try {
      const res = await fetch(`${API_URL}/orders/delivery-rejection/verify-otp/${order._id}`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          otp: cleanOtp,
          rejectionReason: resolvedReason,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json?.success) {
        throw new Error(json?.message || "Invalid 4-digit OTP");
      }

      toast.success(json.message || "Order cancelled successfully with 4-digit OTP!");
      onSuccess?.();
      onClose();
    } catch (err: any) {
      toast.error(err?.message || "OTP verification failed");
    } finally {
      setVerifyingOtp(false);
    }
  };

  const minutes = Math.floor(timerRemaining / 60);
  const seconds = String(timerRemaining % 60).padStart(2, "0");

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
          <div className="flex items-center gap-2.5">
            <KeyRound className="w-5 h-5" />
            <div>
              <h2 className="font-bold text-base">
                {isPostDelivery ? "Cancel Delivered Order (OTP)" : "Cancel Order (OTP Required)"}
              </h2>
              <p className="text-xs text-rose-100">
                Order #{order.orderId || order._id.slice(-8)} • ₹
                {Number(order.orderValue || 0).toFixed(2)}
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

        <div className="p-5 space-y-4">
          {!otpSent ? (
            <>
              <div className="rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 p-3 flex items-start gap-2.5 text-xs text-amber-800 dark:text-amber-200">
                <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <span>
                  {isPostDelivery
                    ? "To cancel this delivered order, a 4-digit OTP will be sent to your email. You must enter that OTP to confirm cancellation."
                    : "Since this order is already shipped / out for delivery, a 4-digit OTP will be sent to your email to verify cancellation."}
                </span>
              </div>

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
                  className="flex-1 py-2.5 rounded-xl border border-zinc-300 dark:border-zinc-700 text-xs font-bold text-zinc-700 dark:text-zinc-200 cursor-pointer"
                >
                  Keep Order
                </button>
                <button
                  type="button"
                  onClick={handleSendOtp}
                  disabled={sendingOtp}
                  className="flex-1 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold disabled:opacity-50 cursor-pointer inline-flex items-center justify-center gap-1.5"
                >
                  {sendingOtp ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Sending OTP...</span>
                    </>
                  ) : (
                    <>
                      <KeyRound className="w-4 h-4" />
                      <span>Send 4-Digit OTP</span>
                    </>
                  )}
                </button>
              </div>
            </>
          ) : (
            <form onSubmit={handleVerifyOtp} className="space-y-4">
              <div className="rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 p-3 flex items-start gap-2.5 text-xs text-emerald-800 dark:text-emerald-200">
                <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                <div>
                  <p className="font-bold">4-digit OTP sent to {maskedEmail}</p>
                  <p className="mt-0.5">
                    {timerRemaining > 0
                      ? `Expires in ${minutes}:${seconds}`
                      : "OTP expired — click Resend OTP to generate a new code."}
                  </p>
                </div>
              </div>

              {!emailDelivered && (
                <div className="rounded-xl bg-amber-50 border border-amber-200 px-3 py-2 text-xs text-amber-800">
                  Email delivery could not be confirmed. Check your spam folder or click Resend OTP.
                </div>
              )}

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-zinc-600 dark:text-zinc-300 mb-1.5 text-center">
                  Enter 4-Digit OTP
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={4}
                  autoFocus
                  value={otpCode}
                  onChange={(e) => setOtpCode(e.target.value.replace(/[^0-9]/g, ""))}
                  placeholder="• • • •"
                  className="w-full text-center text-3xl font-mono font-bold tracking-[0.5em] py-3 rounded-xl border-2 border-rose-300 focus:border-rose-500 focus:ring-2 focus:ring-rose-500/20 outline-none bg-white dark:bg-zinc-800 text-zinc-900 dark:text-white"
                />
              </div>

              <div className="flex items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={handleSendOtp}
                  disabled={sendingOtp}
                  className="px-3.5 py-2.5 rounded-xl border border-zinc-300 dark:border-zinc-700 text-xs font-bold text-zinc-700 dark:text-zinc-200 inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <RotateCcw className={`w-3.5 h-3.5 ${sendingOtp ? "animate-spin" : ""}`} />
                  <span>Resend</span>
                </button>
                <button
                  type="submit"
                  disabled={verifyingOtp || otpCode.length !== 4}
                  className="flex-1 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold disabled:opacity-50 cursor-pointer inline-flex items-center justify-center gap-1.5"
                >
                  {verifyingOtp ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Verifying...</span>
                    </>
                  ) : (
                    <span>Verify OTP &amp; Cancel Order</span>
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
