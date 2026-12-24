"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import {
  CheckCircle2,
  Clock,
  Copy,
  Crown,
  Loader2,
  Percent,
  ShieldCheck,
  Ticket,
  Truck,
  XCircle,
  Zap,
} from "lucide-react";
import toast from "react-hot-toast";
import ProductImage from "@/components/ProductImage";

const PrimeMembershipModal = dynamic(() => import("@/components/shared/PrimeMembershipModal"), {
  ssr: false,
});

interface MembershipPayload {
  isActive: boolean;
  isExpired: boolean;
  memberId: string | null;
  plan: string;
  planName: string;
  startedAt: string | null;
  expiresAt: string | null;
  remaining: { label: string; expired: boolean; totalDays: number };
  rules: {
    freeDeliveryEnabled: boolean;
    freeDeliveryMinOrder: number;
    memberDiscountEnabled: boolean;
    earlyAccessEnabled: boolean;
    earlyAccessHours: number;
    memberCouponsEnabled: boolean;
    monthlyPrice: number;
    quarterlyPrice: number;
    annualPrice: number;
  };
  earlyAccess: {
    isUpcomingForPublic: boolean;
    isInMemberEarlyAccess: boolean;
    memberEarlyAccessLive: boolean;
    publicStartAt: string | null;
    memberStartAt: string | null;
    earlyAccessHours: number;
  };
  memberCoupons: Array<{
    _id: string;
    code: string;
    discountType: string;
    discountValue: number;
    minOrderValue: number;
    expiryDate: string;
  }>;
  memberDiscountProducts: Array<{
    _id: string;
    name: string;
    price: number;
    discount?: number;
    memberDiscountPercent?: number;
    productImgUrls?: string[];
  }>;
}

export default function MyMembershipPage() {
  const [data, setData] = useState<MembershipPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);

  const API_URL = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000").replace(/\/$/, "");

  const fetchMembership = useCallback(async () => {
    const token = typeof window !== "undefined" ? localStorage.getItem("token") : null;
    setIsLoggedIn(Boolean(token));
    if (!token) {
      try {
        const pubRes = await fetch(`${API_URL}/membership/rules`, { cache: "no-store" });
        const pubJson = await pubRes.json().catch(() => null);
        if (pubJson?.success && pubJson.data) {
          setData({
            isActive: false,
            isExpired: false,
            memberId: null,
            plan: "none",
            planName: "No Active Plan",
            startedAt: null,
            expiresAt: null,
            remaining: { label: "Not Active", expired: true, totalDays: 0 },
            rules: pubJson.data.rules,
            earlyAccess: pubJson.data.earlyAccess,
            memberCoupons: [],
            memberDiscountProducts: [],
          });
        }
      } catch {}
      setLoading(false);
      return;
    }
    try {
      setLoading(true);
      const res = await fetch(`${API_URL}/membership/me`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const json = await res.json();
      if (json.success && json.data) {
        setData(json.data);
      }
    } catch {
      toast.error("Could not load membership details");
    } finally {
      setLoading(false);
    }
  }, [API_URL]);

  useEffect(() => {
    void fetchMembership();
    const onUpdate = () => void fetchMembership();
    window.addEventListener("primeMembershipUpdated", onUpdate);
    return () => window.removeEventListener("primeMembershipUpdated", onUpdate);
  }, [fetchMembership]);

  const applyCouponForCheckout = (code: string) => {
    try {
      sessionStorage.setItem("sportify_checkout_coupon", code);
      navigator.clipboard?.writeText(code).catch(() => {});
    } catch {}
    toast.success(`Coupon ${code} copied & saved for checkout!`);
  };

  if (loading) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <Loader2 className="w-10 h-10 animate-spin text-orange-500" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-amber-50/40 dark:from-slate-950 dark:via-slate-900 dark:to-slate-950 py-8 px-4">
      <div className="max-w-5xl mx-auto space-y-6">
        {/* Hero Status Card */}
        <div className="rounded-3xl bg-gradient-to-r from-[#0F172A] via-slate-900 to-slate-800 text-white p-6 sm:p-8 shadow-xl border border-slate-700/80 flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-500/20 border border-amber-400/30 text-amber-300 text-xs font-bold">
              <Crown className="w-3.5 h-3.5 fill-amber-400" />
              My Membership
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold">
              {data?.isActive
                ? `${data.planName} Active`
                : data?.isExpired
                ? "Membership Expired"
                : "Unlock Sportify Membership"}
            </h1>
            {data?.isActive ? (
              <div className="text-sm text-slate-300 space-y-1">
                <p>
                  Member ID: <span className="font-mono font-bold text-amber-300">{data.memberId}</span>
                </p>
                <p className="inline-flex items-center gap-2">
                  <Clock className="w-4 h-4 text-emerald-400" />
                  Valid until{" "}
                  <strong>{data.expiresAt ? new Date(data.expiresAt).toLocaleDateString("en-IN") : "—"}</strong>{" "}
                  ({data.remaining.label} left)
                </p>
              </div>
            ) : data?.isExpired ? (
              <p className="text-sm text-rose-300">
                Your membership expired on{" "}
                <strong>{data.expiresAt ? new Date(data.expiresAt).toLocaleDateString("en-IN") : ""}</strong>.
                All member benefits are automatically paused until renewed.
              </p>
            ) : (
              <p className="text-sm text-slate-300 max-w-xl">
                Get free delivery, extra automatic member discounts, early sale access &amp; member-only coupons applied automatically at checkout. Plans: <strong>₹{data?.rules?.monthlyPrice ?? 99} / 1 Month</strong> • <strong>₹{data?.rules?.quarterlyPrice ?? 299} / 3 Months</strong> • <strong>₹{data?.rules?.annualPrice ?? 999} / 1 Year</strong>.
              </p>
            )}
          </div>

          {isLoggedIn ? (
            <button
              type="button"
              onClick={() => setModalOpen(true)}
              className="shrink-0 px-6 py-3 rounded-2xl bg-gradient-to-r from-amber-400 to-orange-500 hover:from-amber-500 hover:to-orange-600 text-slate-950 font-extrabold text-sm shadow-lg cursor-pointer transition"
            >
              {data?.isActive ? "Extend / Renew Membership" : data?.isExpired ? "Renew Membership" : "Activate Membership"}
            </button>
          ) : (
            <Link
              href="/login"
              className="shrink-0 px-6 py-3 rounded-2xl bg-gradient-to-r from-amber-400 to-orange-500 hover:from-amber-500 hover:to-orange-600 text-slate-950 font-extrabold text-sm shadow-lg transition"
            >
              Sign In to Activate Membership
            </Link>
          )}
        </div>

        {/* 4 Live Benefit Cards */}
        {data?.rules && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-gray-200 dark:border-slate-700 p-4 space-y-2">
              <div className="flex items-center justify-between">
                <Truck className="w-5 h-5 text-emerald-600" />
                {data.isActive && data.rules.freeDeliveryEnabled ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                ) : (
                  <XCircle className="w-4 h-4 text-gray-300" />
                )}
              </div>
              <h3 className="font-bold text-sm text-gray-900 dark:text-white">Free Delivery</h3>
              <p className="text-xs text-gray-500">
                {data.rules.freeDeliveryEnabled
                  ? data.rules.freeDeliveryMinOrder > 0
                    ? `₹0 delivery on orders above ₹${data.rules.freeDeliveryMinOrder}`
                    : "₹0 delivery on every order automatically!"
                  : "Currently paused by admin."}
              </p>
            </div>

            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-gray-200 dark:border-slate-700 p-4 space-y-2">
              <div className="flex items-center justify-between">
                <Percent className="w-5 h-5 text-orange-600" />
                {data.isActive && data.rules.memberDiscountEnabled ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                ) : (
                  <XCircle className="w-4 h-4 text-gray-300" />
                )}
              </div>
              <h3 className="font-bold text-sm text-gray-900 dark:text-white">Extra Discount</h3>
              <p className="text-xs text-gray-500">
                {data.rules.memberDiscountEnabled
                  ? "Auto-applied on selected products in cart & checkout."
                  : "Currently paused by admin."}
              </p>
            </div>

            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-gray-200 dark:border-slate-700 p-4 space-y-2">
              <div className="flex items-center justify-between">
                <Zap className="w-5 h-5 text-amber-500" />
                {data.isActive && data.rules.earlyAccessEnabled ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                ) : (
                  <XCircle className="w-4 h-4 text-gray-300" />
                )}
              </div>
              <h3 className="font-bold text-sm text-gray-900 dark:text-white">Early Sale Access</h3>
              <p className="text-xs text-gray-500">
                {data.rules.earlyAccessEnabled
                  ? `Shop sales ${data.rules.earlyAccessHours}h before public launch.`
                  : "Standard sale timing active."}
              </p>
              <Link href="/sale" className="inline-block text-[11px] font-bold text-orange-600 hover:underline">
                View Flash Deals →
              </Link>
            </div>

            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-gray-200 dark:border-slate-700 p-4 space-y-2">
              <div className="flex items-center justify-between">
                <Ticket className="w-5 h-5 text-purple-600" />
                {data.isActive && data.rules.memberCouponsEnabled ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                ) : (
                  <XCircle className="w-4 h-4 text-gray-300" />
                )}
              </div>
              <h3 className="font-bold text-sm text-gray-900 dark:text-white">Member-Only Coupons</h3>
              <p className="text-xs text-gray-500">
                {data.memberCoupons.length} exclusive coupon(s) available.
              </p>
            </div>
          </div>
        )}

        {/* Member-Only Coupons */}
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-gray-200 dark:border-slate-700 p-5 space-y-4">
          <div className="flex items-center gap-2">
            <Ticket className="w-5 h-5 text-purple-600" />
            <h2 className="text-lg font-bold text-gray-900 dark:text-white">Member-Only Coupons</h2>
          </div>
          {!data?.memberCoupons?.length ? (
            <p className="text-sm text-gray-500">No active member-only coupons right now.</p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {data.memberCoupons.map((c) => (
                <div
                  key={c._id}
                  className="rounded-xl border border-dashed border-purple-300 dark:border-purple-700 bg-purple-50/50 dark:bg-purple-950/20 p-4 flex items-center justify-between gap-3"
                >
                  <div>
                    <div className="font-mono font-extrabold text-purple-800 dark:text-purple-300 text-base">
                      {c.code}
                    </div>
                    <p className="text-xs text-gray-700 dark:text-gray-300 mt-0.5">
                      {c.discountType === "Percentage"
                        ? `${c.discountValue}% OFF`
                        : c.discountType === "Free Shipping"
                        ? "Free Shipping"
                        : `₹${c.discountValue} OFF`}
                      {c.minOrderValue > 0 ? ` • Min order ₹${c.minOrderValue}` : ""}
                    </p>
                    <p className="text-[11px] text-gray-500 mt-0.5">
                      Expires {new Date(c.expiryDate).toLocaleDateString("en-IN")}
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={!data.isActive}
                    onClick={() => applyCouponForCheckout(c.code)}
                    className="inline-flex items-center gap-1 px-3 py-2 rounded-lg bg-purple-600 hover:bg-purple-700 text-white text-xs font-bold disabled:opacity-40 cursor-pointer shrink-0"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    {data.isActive ? "Copy & Use" : "Members Only"}
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Products with Extra Member Discount */}
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-gray-200 dark:border-slate-700 p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-orange-600" />
              <h2 className="text-lg font-bold text-gray-900 dark:text-white">Extra Member Discount Offers</h2>
            </div>
            <Link href="/products" className="text-xs font-bold text-orange-600 hover:underline">
              Browse All →
            </Link>
          </div>
          {!data?.memberDiscountProducts?.length ? (
            <p className="text-sm text-gray-500">No products have extra member discounts configured yet.</p>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
              {data.memberDiscountProducts.map((p) => {
                const base = Number(p.price || 0) * (1 - Number(p.discount || 0) / 100);
                const memberPrice = base * (1 - Number(p.memberDiscountPercent || 0) / 100);
                return (
                  <Link
                    key={p._id}
                    href={`/product/${p._id}`}
                    className="rounded-xl border border-gray-200 dark:border-slate-700 p-3 hover:shadow-md transition flex flex-col"
                  >
                    <div className="relative aspect-square bg-gray-50 dark:bg-slate-800 rounded-lg overflow-hidden mb-2">
                      <ProductImage product={p} alt={p.name} fill className="w-full h-full object-contain p-2" />
                      <span className="absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded bg-amber-400 text-slate-950 text-[10px] font-extrabold">
                        +{p.memberDiscountPercent}% MEMBER OFF
                      </span>
                    </div>
                    <p className="text-xs font-semibold text-gray-900 dark:text-white line-clamp-2">{p.name}</p>
                    <div className="mt-auto pt-1.5 flex items-baseline gap-1.5">
                      <span className="text-sm font-extrabold text-emerald-600">₹{Math.round(memberPrice)}</span>
                      <span className="text-[11px] text-gray-400 line-through">₹{Math.round(base)}</span>
                    </div>
                  </Link>
                );
              })}
            </div>
          )}
        </div>
      </div>

      <PrimeMembershipModal isOpen={modalOpen} onClose={() => setModalOpen(false)} />
    </div>
  );
}
