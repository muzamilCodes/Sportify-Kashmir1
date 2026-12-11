"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Bell, ShoppingCart, Tag } from "lucide-react";

interface AlertsData {
  abandonedCart?: {
    hasItems: boolean;
    itemCount: number;
  };
  wishlistPriceDrops?: Array<{
    _id: string;
    name: string;
    originalPrice: number;
    finalPrice: number;
    discount: number;
  }>;
  firstOrderEligible?: boolean;
  firstOrderCouponCode?: string | null;
}

export default function ShoppingAlertsCard() {
  const [alerts, setAlerts] = useState<AlertsData | null>(null);
  const API_URL = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000").replace(/\/$/, "");

  useEffect(() => {
    const token = typeof window !== "undefined" ? localStorage.getItem("token") : null;
    if (!token) return;
    fetch(`${API_URL}/user/alerts`, {
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (json?.success && json.data) setAlerts(json.data);
      })
      .catch(() => {});
  }, [API_URL]);

  if (!alerts) return null;
  const hasCart = Boolean(alerts.abandonedCart?.hasItems);
  const drops = alerts.wishlistPriceDrops || [];
  const hasFirstOrder = Boolean(alerts.firstOrderEligible && alerts.firstOrderCouponCode);

  if (!hasCart && drops.length === 0 && !hasFirstOrder) return null;

  return (
    <div className="rounded-2xl bg-[#F5E9D3] dark:bg-[#1E293B] border border-amber-200 dark:border-slate-700 p-4 sm:p-5 space-y-3">
      <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-[#0F172A] dark:text-[#F97316]">
        <Bell size={15} />
        <span>Personalized Shopping Alerts</span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
        {hasCart && (
          <div className="rounded-xl bg-white dark:bg-[#0F172A] p-3.5 border border-amber-200/70 dark:border-slate-700 flex items-center justify-between gap-2">
            <div>
              <p className="font-bold text-[#0F172A] dark:text-white flex items-center gap-1.5">
                <ShoppingCart size={14} className="text-[#F97316]" />
                {alerts.abandonedCart?.itemCount} Item(s) Waiting in Cart
              </p>
              <p className="text-[#64748B] dark:text-slate-400 mt-0.5">
                Complete checkout before stock runs out
              </p>
            </div>
            <Link href="/checkout" className="sk-btn-primary px-3 py-1.5 text-xs shrink-0 flex items-center">
              Checkout
            </Link>
          </div>
        )}

        {drops.length > 0 && (
          <div className="rounded-xl bg-white dark:bg-[#0F172A] p-3.5 border border-amber-200/70 dark:border-slate-700 flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="font-bold text-[#15803D] dark:text-emerald-400 flex items-center gap-1.5">
                <Tag size={14} />
                {drops.length} Wishlist Price Drop(s)
              </p>
              <p className="text-[#64748B] dark:text-slate-400 truncate mt-0.5">
                {drops[0].name} now ₹{drops[0].finalPrice}
              </p>
            </div>
            <Link href="/wishlist" className="sk-btn-cart px-3 py-1.5 text-xs shrink-0 flex items-center">
              View
            </Link>
          </div>
        )}

        {hasFirstOrder && (
          <div className="rounded-xl bg-white dark:bg-[#0F172A] p-3.5 border border-amber-200/70 dark:border-slate-700">
            <p className="font-bold text-[#0F172A] dark:text-white">
              First Order Code: <span className="text-[#F97316] font-mono">FIRST10</span>
            </p>
            <p className="text-[#64748B] dark:text-slate-400 mt-0.5">
              10% OFF (up to ₹500) on orders ₹999+
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
