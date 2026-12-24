"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  Check,
  CheckCircle2,
  Clock,
  Crown,
  Loader2,
  Percent,
  PhoneCall,
  RefreshCw,
  ShieldCheck,
  Ticket,
  Truck,
  X,
  Zap,
} from "lucide-react";
import toast from "react-hot-toast";

declare global {
  interface Window {
    Razorpay: any;
  }
}

interface PrimeMembershipModalProps {
  isOpen: boolean;
  onClose: () => void;
}

interface MembershipRules {
  freeDeliveryEnabled: boolean;
  freeDeliveryMinOrder: number;
  memberDiscountEnabled: boolean;
  earlyAccessEnabled: boolean;
  earlyAccessHours: number;
  memberCouponsEnabled: boolean;
  monthlyPrice: number;
  quarterlyPrice: number;
  annualPrice: number;
}

export interface PrimeData {
  isActive: boolean;
  isExpired?: boolean;
  plan: "monthly" | "quarterly" | "annual" | "trial" | "none";
  planName: string;
  memberId: string | null;
  memberName: string;
  startDate: string;
  validUntil: string;
  remainingLabel?: string;
  paymentId?: string | null;
}

const DEFAULT_RULES: MembershipRules = {
  freeDeliveryEnabled: true,
  freeDeliveryMinOrder: 0,
  memberDiscountEnabled: true,
  earlyAccessEnabled: false,
  earlyAccessHours: 24,
  memberCouponsEnabled: true,
  monthlyPrice: 99,
  quarterlyPrice: 299,
  annualPrice: 999,
};

function loadRazorpayScript(): Promise<boolean> {
  return new Promise((resolve) => {
    if (typeof window === "undefined") return resolve(false);
    if (window.Razorpay) return resolve(true);
    const existing = document.getElementById("razorpay-checkout-script") as HTMLScriptElement | null;
    if (existing) {
      existing.addEventListener("load", () => resolve(Boolean(window.Razorpay)), { once: true });
      existing.addEventListener("error", () => resolve(false), { once: true });
      return;
    }
    const script = document.createElement("script");
    script.id = "razorpay-checkout-script";
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.async = true;
    script.onload = () => resolve(Boolean(window.Razorpay));
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

export default function PrimeMembershipModal({ isOpen, onClose }: PrimeMembershipModalProps) {
  const [primeData, setPrimeData] = useState<PrimeData | null>(null);
  const [rules, setRules] = useState<MembershipRules>(DEFAULT_RULES);
  const [selectedPlan, setSelectedPlan] = useState<"monthly" | "quarterly" | "annual">("annual");
  const [loadingStatus, setLoadingStatus] = useState(false);
  const [isActivating, setIsActivating] = useState(false);
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [activeTab, setActiveTab] = useState<"plans" | "benefits">("plans");

  const API_URL = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000").replace(/\/$/, "");

  const refreshFromServer = async () => {
    const token = typeof window !== "undefined" ? localStorage.getItem("token") : null;
    setIsLoggedIn(Boolean(token));
    setLoadingStatus(true);
    try {
      if (token) {
        const res = await fetch(`${API_URL}/membership/me`, {
          headers: { Authorization: `Bearer ${token}` },
          cache: "no-store",
        });
        const json = await res.json().catch(() => null);
        if (res.ok && json?.success && json.data) {
          const d = json.data;
          if (d.rules) setRules({ ...DEFAULT_RULES, ...d.rules });
          const rawUser = localStorage.getItem("user");
          let userName = "Sportify Member";
          if (rawUser) {
            try {
              const u = JSON.parse(rawUser);
              userName = u.username || u.name || userName;
            } catch {}
          }
          if (d.isActive) {
            const livePrime: PrimeData = {
              isActive: true,
              isExpired: false,
              plan: d.plan || "trial",
              planName: d.planName || "Sportify Membership",
              memberId: d.memberId || null,
              memberName: userName,
              startDate: d.startedAt ? new Date(d.startedAt).toLocaleDateString("en-IN") : "—",
              validUntil: d.expiresAt ? new Date(d.expiresAt).toLocaleDateString("en-IN") : "—",
              remainingLabel: d.remaining?.label || "",
              paymentId: d.paymentId || null,
            };
            localStorage.setItem("sportify_prime_membership", JSON.stringify(livePrime));
            setPrimeData(livePrime);
          } else {
            localStorage.removeItem("sportify_prime_membership");
            setPrimeData(null);
          }
          return;
        }
      }

      // Guest or fallback: load public rules only
      const pubRes = await fetch(`${API_URL}/membership/rules`, { cache: "no-store" });
      const pubJson = await pubRes.json().catch(() => null);
      if (pubJson?.success && pubJson.data?.rules) {
        setRules({ ...DEFAULT_RULES, ...pubJson.data.rules });
      }
      setPrimeData(null);
    } catch {
      setPrimeData(null);
    } finally {
      setLoadingStatus(false);
    }
  };

  useEffect(() => {
    if (!isOpen) return;
    void loadRazorpayScript();
    void refreshFromServer();
  }, [isOpen]);

  if (!isOpen) return null;

  const handleActivatePrime = async () => {
    const token = localStorage.getItem("token");
    if (!token) {
      toast.error("Please sign in first to activate Sportify Membership.");
      return;
    }

    setIsActivating(true);
    try {
      // PAID PLAN (Razorpay server-verified — no free trial)
      const orderRes = await fetch(`${API_URL}/api/payment/prime/create-order`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ plan: selectedPlan }),
      });
      const orderJson = await orderRes.json();
      if (!orderRes.ok || !orderJson?.success || !orderJson.data?.orderId) {
        throw new Error(orderJson?.message || "Could not create Razorpay membership order.");
      }

      const loaded = await loadRazorpayScript();
      if (!loaded || !window.Razorpay) {
        throw new Error("Razorpay checkout failed to load. Please check your internet and try again.");
      }

      const rawUser = localStorage.getItem("user");
      let userEmail = "";
      let userMobile = "";
      let userName = "Sportify Member";
      if (rawUser) {
        try {
          const u = JSON.parse(rawUser);
          userEmail = u.email || "";
          userMobile = u.mobile || "";
          userName = u.username || userName;
        } catch {}
      }

      const { amount, orderId, razorpayKey } = orderJson.data;
      const rzp = new window.Razorpay({
        key: razorpayKey,
        amount: Math.round(Number(amount) * 100),
        currency: "INR",
        name: "Sportify Kashmir",
        description: `Sportify Membership (${
          selectedPlan === "annual" ? "1 Year" : selectedPlan === "quarterly" ? "3 Months" : "1 Month"
        })`,
        image: "/logo.png",
        order_id: orderId,
        prefill: {
          name: userName,
          email: userEmail,
          contact: userMobile,
        },
        theme: { color: "#002f36" },
        handler: async (response: any) => {
          try {
            const verifyRes = await fetch(`${API_URL}/api/payment/prime/verify`, {
              method: "POST",
              headers: {
                "Content-Type": "application/json",
                Authorization: `Bearer ${token}`,
              },
              body: JSON.stringify({
                plan: selectedPlan,
                razorpay_payment_id: response.razorpay_payment_id,
                razorpay_order_id: response.razorpay_order_id,
                razorpay_signature: response.razorpay_signature,
              }),
            });
            const verifyJson = await verifyRes.json();
            if (!verifyRes.ok || !verifyJson?.success) {
              throw new Error(verifyJson?.message || "Payment verification failed.");
            }
            toast.success(verifyJson.message || "Sportify Membership activated!");
            await refreshFromServer();
            window.dispatchEvent(new Event("primeMembershipUpdated"));
          } catch (verifyErr: any) {
            toast.error(verifyErr?.message || "Payment received, verification failed. Contact support.");
          } finally {
            setIsActivating(false);
          }
        },
        modal: {
          ondismiss: () => {
            setIsActivating(false);
            toast("Payment cancelled.", { icon: "ℹ️" });
          },
        },
      });
      rzp.open();
    } catch (err: any) {
      toast.error(err?.message || "Unable to activate membership right now.");
      setIsActivating(false);
    }
  };

  const plans = [
    {
      id: "monthly" as const,
      title: "1 Month Membership",
      price: `₹${rules.monthlyPrice}`,
      period: "1 month validity",
      subtext: "Flexible starter plan",
      badge: "STARTER",
      highlight: false,
    },
    {
      id: "quarterly" as const,
      title: "3 Months Membership",
      price: `₹${rules.quarterlyPrice}`,
      period: "3 months validity",
      subtext: `₹${Math.round(rules.quarterlyPrice / 3)}/month`,
      badge: "POPULAR",
      highlight: false,
    },
    {
      id: "annual" as const,
      title: "1 Year Membership",
      price: `₹${rules.annualPrice}`,
      period: "12 months validity",
      subtext: `Just ₹${Math.round(rules.annualPrice / 12)}/month • Best Savings`,
      badge: "BEST VALUE",
      highlight: true,
    },
  ];

  const activeBenefits = [
    {
      icon: <Truck className="text-emerald-600" size={18} />,
      title: "Automatic Free Delivery",
      enabled: rules.freeDeliveryEnabled,
      desc: rules.freeDeliveryEnabled
        ? rules.freeDeliveryMinOrder > 0
          ? `₹0 shipping on orders above ₹${rules.freeDeliveryMinOrder} at checkout.`
          : "₹0 delivery on every order automatically at checkout."
        : "Currently paused by admin.",
    },
    {
      icon: <Percent className="text-orange-600" size={18} />,
      title: "Extra Member Discount",
      enabled: rules.memberDiscountEnabled,
      desc: rules.memberDiscountEnabled
        ? "Auto-applied on selected products right inside your cart & checkout."
        : "Currently paused by admin.",
    },
    {
      icon: <Zap className="text-amber-500" size={18} />,
      title: "Early Access to Sales",
      enabled: rules.earlyAccessEnabled,
      desc: rules.earlyAccessEnabled
        ? `View & buy flash sale deals ${rules.earlyAccessHours} hours before public launch.`
        : "Standard sale timings apply right now.",
    },
    {
      icon: <Ticket className="text-purple-600" size={18} />,
      title: "Member-Only Coupons",
      enabled: rules.memberCouponsEnabled,
      desc: rules.memberCouponsEnabled
        ? "Unlock exclusive coupons validated automatically for active members."
        : "Currently paused by admin.",
    },
  ];

  const selectedAmount =
    selectedPlan === "annual"
      ? rules.annualPrice
      : selectedPlan === "quarterly"
      ? rules.quarterlyPrice
      : rules.monthlyPrice;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/75 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="bg-white dark:bg-gray-900 rounded-3xl w-full max-w-lg overflow-hidden shadow-2xl border border-gray-200 dark:border-gray-800 relative max-h-[92vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close membership modal"
          className="absolute top-4 right-4 p-2 bg-black/40 hover:bg-black/60 text-white rounded-full transition z-20 cursor-pointer"
        >
          <X size={18} />
        </button>

        {/* HEADER */}
        <div className="bg-gradient-to-br from-[#0c1f24] via-[#003845] to-[#005f73] text-white p-5 sm:p-6 shrink-0">
          <span className="inline-flex items-center gap-1 bg-gradient-to-r from-amber-400 to-amber-500 text-gray-950 text-[10px] font-black tracking-wider uppercase px-2.5 py-0.5 rounded-full mb-2">
            <Crown size={12} className="fill-current" />
            Membership
          </span>
          <h2 className="text-2xl sm:text-3xl font-black tracking-tight text-white">
            Sportify <span className="text-orange-400">Membership</span>
          </h2>
          <p className="text-xs text-cyan-100/90 mt-1">
            Official membership benefits applied automatically at checkout.
          </p>
        </div>

        {/* BODY */}
        <div className="p-4 sm:p-5 overflow-y-auto space-y-4 flex-1">
          {loadingStatus ? (
            <div className="py-12 flex flex-col items-center justify-center gap-2 text-gray-500 text-xs">
              <Loader2 className="w-7 h-7 animate-spin text-orange-500" />
              Loading live membership details...
            </div>
          ) : primeData?.isActive ? (
            <div className="space-y-4">
              {/* ACTIVE PASS */}
              <div className="rounded-2xl bg-gradient-to-tr from-[#0f172a] via-[#1e293b] to-[#091522] border-2 border-amber-400/80 p-5 text-white shadow-xl space-y-3">
                <div className="flex items-start justify-between">
                  <div>
                    <div className="flex items-center gap-1.5 text-amber-300 text-xs font-black uppercase tracking-widest">
                      <Crown size={15} className="fill-amber-400" />
                      Active Pass
                    </div>
                    <h3 className="text-lg font-black mt-0.5">{primeData.planName}</h3>
                  </div>
                  <span className="inline-flex items-center gap-1 bg-emerald-500/20 border border-emerald-400/40 text-emerald-300 text-[10px] font-bold px-2 py-0.5 rounded-full">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                    ACTIVE
                  </span>
                </div>

                <div className="pt-2 border-t border-gray-700/60 grid grid-cols-2 gap-3 text-xs">
                  <div>
                    <span className="text-[10px] text-gray-400 uppercase block">Member</span>
                    <span className="font-bold">{primeData.memberName}</span>
                  </div>
                  <div className="text-right">
                    <span className="text-[10px] text-gray-400 uppercase block">Member ID</span>
                    <span className="font-mono font-bold text-amber-300">{primeData.memberId || "—"}</span>
                  </div>
                  <div>
                    <span className="text-[10px] text-gray-400 uppercase block">Valid Until</span>
                    <span className="font-bold">{primeData.validUntil}</span>
                  </div>
                  <div className="text-right">
                    <span className="text-[10px] text-gray-400 uppercase block">Time Left</span>
                    <span className="font-bold text-emerald-300 inline-flex items-center gap-1 justify-end">
                      <Clock size={12} /> {primeData.remainingLabel || "Active"}
                    </span>
                  </div>
                </div>

                {primeData.paymentId && (
                  <div className="pt-2 border-t border-gray-800 text-[10px] text-gray-400 font-mono">
                    Payment ID: {primeData.paymentId}
                  </div>
                )}
              </div>

              {/* LIVE BENEFITS */}
              <div className="space-y-2">
                <h4 className="text-xs font-bold uppercase tracking-wider text-gray-700 dark:text-gray-300">
                  Live Benefits Status
                </h4>
                {activeBenefits.map((b) => (
                  <div
                    key={b.title}
                    className="flex items-start gap-2.5 p-2.5 rounded-xl bg-gray-50 dark:bg-gray-800/60 border border-gray-200/70 dark:border-gray-700/70 text-xs"
                  >
                    <CheckCircle2
                      size={16}
                      className={b.enabled ? "text-emerald-500 shrink-0 mt-0.5" : "text-gray-300 shrink-0 mt-0.5"}
                    />
                    <div>
                      <p className="font-bold text-gray-900 dark:text-white">{b.title}</p>
                      <p className="text-[11px] text-gray-500 dark:text-gray-400">{b.desc}</p>
                    </div>
                  </div>
                ))}
              </div>

              {/* ACTIONS */}
              <div className="space-y-2 pt-1">
                <Link
                  href="/membership"
                  onClick={onClose}
                  className="w-full py-2.5 bg-orange-600 hover:bg-orange-700 text-white font-bold text-xs rounded-xl flex items-center justify-center gap-2 transition"
                >
                  <ShieldCheck size={14} /> Open My Membership Page (Coupons &amp; Offers)
                </Link>
                <a
                  href="https://wa.me/919682645127?text=Hi%20Sportify%20Kashmir,%20I%20have%20an%20active%20Membership.%20Need%20help."
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-xl flex items-center justify-center gap-2 transition"
                >
                  <PhoneCall size={14} /> Contact WhatsApp Support
                </a>
                <p className="text-[10px] text-center text-gray-400">
                  Benefits expire automatically after {primeData.validUntil}. Contact support or admin to cancel/renew early.
                </p>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              {!isLoggedIn && (
                <div className="rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 p-3 flex items-center justify-between gap-2 text-xs">
                  <span className="text-amber-900 dark:text-amber-200 font-semibold">
                    Sign in required to save membership on your account.
                  </span>
                  <Link
                    href="/login"
                    onClick={onClose}
                    className="px-3 py-1.5 rounded-lg bg-amber-500 text-slate-950 font-extrabold shrink-0"
                  >
                    Sign In
                  </Link>
                </div>
              )}

              <div className="flex bg-gray-100 dark:bg-gray-800 p-1 rounded-xl text-xs font-bold">
                <button
                  type="button"
                  onClick={() => setActiveTab("plans")}
                  className={`flex-1 py-1.5 rounded-lg transition cursor-pointer ${
                    activeTab === "plans"
                      ? "bg-white dark:bg-gray-700 text-orange-600 dark:text-orange-400 shadow-xs"
                      : "text-gray-500"
                  }`}
                >
                  Select Plan
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab("benefits")}
                  className={`flex-1 py-1.5 rounded-lg transition cursor-pointer ${
                    activeTab === "benefits"
                      ? "bg-white dark:bg-gray-700 text-orange-600 dark:text-orange-400 shadow-xs"
                      : "text-gray-500"
                  }`}
                >
                  4 Benefits
                </button>
              </div>

              {activeTab === "plans" ? (
                <>
                  <div className="space-y-2.5">
                    {plans.map((p) => {
                      const isSelected = selectedPlan === p.id;
                      return (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => setSelectedPlan(p.id)}
                          className={`w-full text-left p-3.5 rounded-2xl border-2 transition-all cursor-pointer relative ${
                            isSelected
                              ? "border-orange-500 bg-orange-50/50 dark:bg-orange-950/20 shadow-sm"
                              : "border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-850"
                          }`}
                        >
                          <span
                            className={`absolute top-3 right-3 text-[9px] font-black px-2 py-0.5 rounded-full uppercase ${
                              p.highlight
                                ? "bg-gradient-to-r from-amber-500 to-orange-500 text-white"
                                : "bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300"
                            }`}
                          >
                            {p.badge}
                          </span>

                          <div className="flex items-center gap-3">
                            <div
                              className={`w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 ${
                                isSelected ? "border-orange-500 bg-orange-500 text-white" : "border-gray-300"
                              }`}
                            >
                              {isSelected && <Check size={12} strokeWidth={3} />}
                            </div>
                            <div className="flex-1 min-w-0 pr-16">
                              <h4 className="text-sm font-bold text-gray-900 dark:text-white">{p.title}</h4>
                              <p className="text-[11px] text-gray-500 dark:text-gray-400 mt-0.5">{p.subtext}</p>
                            </div>
                            <div className="text-right shrink-0">
                              <span className="text-lg font-black text-gray-900 dark:text-white">{p.price}</span>
                              <span className="text-[10px] text-gray-400 block -mt-0.5">{p.period}</span>
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  <button
                    type="button"
                    disabled={isActivating || !isLoggedIn}
                    onClick={handleActivatePrime}
                    className="w-full py-3.5 bg-gradient-to-r from-orange-500 via-amber-500 to-red-500 hover:from-orange-600 hover:to-amber-600 text-white font-black text-sm rounded-xl shadow-lg flex items-center justify-center gap-2 transition cursor-pointer disabled:opacity-50"
                  >
                    {isActivating ? <RefreshCw size={18} className="animate-spin" /> : <Crown size={18} />}
                    <span>
                      {isActivating
                        ? "Processing..."
                        : `Pay ₹${selectedAmount} via Razorpay & Activate`}
                    </span>
                  </button>
                  <p className="text-[10px] text-center text-gray-400">
                    Secured by Razorpay • Benefits activate instantly and stop automatically after expiry.
                  </p>
                </>
              ) : (
                <div className="space-y-2.5">
                  {activeBenefits.map((b) => (
                    <div
                      key={b.title}
                      className="flex items-start gap-3 p-3 rounded-2xl bg-gray-50 dark:bg-gray-800/70 border border-gray-200 dark:border-gray-700"
                    >
                      <div className="p-2 rounded-xl bg-white dark:bg-gray-900 shadow-xs shrink-0">
                        {b.icon}
                      </div>
                      <div>
                        <h4 className="text-xs font-bold text-gray-900 dark:text-white">{b.title}</h4>
                        <p className="text-[11px] text-gray-500 dark:text-gray-400 mt-0.5">{b.desc}</p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
