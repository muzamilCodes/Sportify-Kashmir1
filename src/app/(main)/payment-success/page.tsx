"use client";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { CheckCircle, Package, ShoppingBag, Truck } from "lucide-react";
import LiveOrderTracker, { LiveOrder } from "@/components/LiveOrderTracker";

function PaymentSuccessContent() {
  const searchParams = useSearchParams();
  const orderId = searchParams.get("order_id") || "";
  const [order, setOrder] = useState<LiveOrder | null>(null);
  const API_URL = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000").replace(/\/$/, "");

  useEffect(() => {
    if (!orderId || typeof window === "undefined") return;
    try {
      const cached = sessionStorage.getItem(`sportify_recent_order_${orderId}`);
      if (cached) setOrder(JSON.parse(cached));
    } catch {
      // Ignore cache parse error
    }

    const token = localStorage.getItem("token");
    if (!token) return;
    fetch(`${API_URL}/orders/fetchOrderById/${orderId}`, {
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
    })
      .then((r) => r.json())
      .then((json) => {
        if (json?.success && json.data) setOrder(json.data);
      })
      .catch(() => {});
  }, [orderId, API_URL]);

  return (
    <div className="sk-page-shell min-h-screen py-10 px-4">
      <div className="max-w-4xl mx-auto space-y-6">
        <div className="bg-white dark:bg-zinc-900 rounded-3xl shadow-md border border-zinc-200 dark:border-zinc-800 overflow-hidden">
          <div className="bg-emerald-600 px-6 py-4 flex items-center justify-center gap-2 text-white">
            <CheckCircle className="w-5 h-5" />
            <span className="font-bold text-sm">Payment Confirmed</span>
          </div>

          <div className="p-6 sm:p-8 text-center">
            <h1 className="font-display text-3xl font-extrabold text-zinc-900 dark:text-white mb-2">
              Order Confirmed! Live Tracking Ready
            </h1>
            <p className="text-zinc-600 dark:text-zinc-300 text-sm sm:text-base mb-5">
              Thank you for shopping with Sportify Kashmir.
              {orderId ? ` Order #${orderId.slice(-8)}` : ""}
            </p>

            <div className="flex flex-wrap justify-center gap-3">
              <Link
                href={orderId ? `/orders/${orderId}` : "/orders"}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-orange-600 hover:bg-orange-700 text-white font-bold text-sm transition"
              >
                <Truck className="w-4 h-4" /> Track Live Order
              </Link>
              <Link
                href="/orders"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-zinc-100 dark:bg-zinc-800 text-zinc-900 dark:text-white font-bold text-sm transition"
              >
                <Package className="w-4 h-4" /> My Orders
              </Link>
              <Link
                href="/products"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl border border-zinc-300 dark:border-zinc-700 text-zinc-800 dark:text-zinc-200 font-bold text-sm transition"
              >
                <ShoppingBag className="w-4 h-4" /> Continue Shopping
              </Link>
            </div>
          </div>
        </div>

        {orderId && <LiveOrderTracker orderId={orderId} initialOrder={order} showProducts showHistory />}

        <p className="text-center text-xs text-zinc-600 dark:text-zinc-400">
          Need help? Email <a href="mailto:sportifykashmir68@gmail.com" className="text-orange-600 font-semibold hover:underline">sportifykashmir68@gmail.com</a> or call +91 9682645127.
        </p>
      </div>
    </div>
  );
}

export default function PaymentSuccessPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center">
          <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-orange-500" />
        </div>
      }
    >
      <PaymentSuccessContent />
    </Suspense>
  );
}
