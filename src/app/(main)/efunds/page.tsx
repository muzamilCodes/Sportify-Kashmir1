"use client";

import { ArrowRight, CreditCard, History, Loader2, Plus, RefreshCw, ShieldCheck, Wallet } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import { startWalletTopup } from "@/lib/walletTopup";

export default function EFundsPage() {
  const [loading, setLoading] = useState(true);
  const [isAuthenticated, setIsAuthenticated] = useState(true);
  const [walletBalance, setWalletBalance] = useState(0);
  const [savedCardsCount, setSavedCardsCount] = useState(0);
  const [savedUpiCount, setSavedUpiCount] = useState(0);
  const [savedBanksCount, setSavedBanksCount] = useState(0);
  const [transactions, setTransactions] = useState<any[]>([]);
  const [rechargeAmount, setRechargeAmount] = useState("");
  const [recharging, setRecharging] = useState(false);

  const API_URL = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000").replace(/\/$/, "");

  const fetchWalletData = async () => {
    const token = typeof window !== "undefined" ? localStorage.getItem("token") : null;
    if (!token) {
      setIsAuthenticated(false);
      setLoading(false);
      return;
    }

    setIsAuthenticated(true);
    setLoading(true);
    try {
      const res = await fetch(`${API_URL}/user/payment-methods`, {
        headers: { Authorization: `Bearer ${token}` },
        cache: "no-store",
      });
      const json = await res.json();
      if (json?.success && json.data) {
        setWalletBalance(Number(json.data.walletBalance || 0));
        setSavedCardsCount((json.data.savedCards || []).length);
        setSavedUpiCount((json.data.savedUpi || []).length);
        setSavedBanksCount((json.data.savedBankAccounts || []).length);
        setTransactions(Array.isArray(json.data.walletTransactions) ? json.data.walletTransactions : []);
      }
    } catch {
      toast.error("Could not load wallet details");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void fetchWalletData();
  }, [API_URL]);

  const handleRecharge = async (e: React.FormEvent) => {
    e.preventDefault();
    const num = Number(rechargeAmount);
    if (!Number.isFinite(num) || num < 100 || num > 10000) {
      toast.error("Please enter a recharge amount between ₹100 and ₹10,000");
      return;
    }
    const token = localStorage.getItem("token");
    if (!token) {
      toast.error("Please login first");
      return;
    }

    try {
      setRecharging(true);
      const result = await startWalletTopup({
        apiUrl: API_URL,
        token,
        amount: num,
        onSuccess: (data, message) => {
          setWalletBalance(Number(data.walletBalance));
          setTransactions(Array.isArray(data.walletTransactions) ? data.walletTransactions : []);
          if (typeof window !== "undefined") {
            localStorage.setItem("sportify_wallet_balance", String(data.walletBalance));
            localStorage.setItem("sportify_wallet_transactions", JSON.stringify(data.walletTransactions));
          }
          toast.success(message || `Added ₹${num.toLocaleString("en-IN")} to wallet!`);
        },
      });
      if (!result.cancelled) {
        setRechargeAmount("");
      } else {
        toast("Payment cancelled", { icon: "ℹ️" });
      }
    } catch (error: unknown) {
      toast.error(error instanceof Error ? error.message : "Wallet payment could not be completed");
    } finally {
      setRecharging(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50 dark:bg-zinc-950">
        <Loader2 className="h-10 w-10 animate-spin text-orange-500" />
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <div className="sk-page-shell min-h-[70vh] flex items-center justify-center px-4">
        <div className="max-w-md w-full bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200 dark:border-zinc-800 p-8 text-center shadow-sm">
          <Wallet className="w-12 h-12 text-orange-500 mx-auto mb-3" />
          <h1 className="text-2xl font-bold text-zinc-900 dark:text-white mb-2">Sportify Pay Wallet</h1>
          <p className="text-sm text-zinc-600 dark:text-zinc-300 mb-6">
            Sign in to check your live wallet balance, saved payment instruments, and instant top-ups.
          </p>
          <Link
            href="/login"
            className="inline-flex w-full justify-center py-3 rounded-xl bg-orange-600 hover:bg-orange-700 text-white font-bold text-sm transition"
          >
            Login to Continue
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="sk-page-shell min-h-screen py-10 px-4">
      <div className="container mx-auto max-w-5xl space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-zinc-900 dark:text-white">
              Sportify Pay &amp; E-Funds
            </h1>
            <p className="text-sm text-zinc-600 dark:text-zinc-300 mt-1">
              Manage your live Sportify Wallet balance and linked accounts
            </p>
          </div>
          <button
            type="button"
            onClick={() => void fetchWalletData()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs font-bold text-zinc-700 dark:text-zinc-200 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" /> Refresh
          </button>
        </div>

        {/* Hero Balance & Top-Up */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 bg-gradient-to-br from-orange-500 via-orange-600 to-red-600 text-white rounded-3xl p-6 sm:p-8 shadow-lg flex flex-col justify-between">
            <div>
              <div className="flex items-center gap-2 text-orange-100 text-xs font-bold uppercase tracking-wider">
                <ShieldCheck className="w-4 h-4" /> Verified Sportify Pay Wallet
              </div>
              <p className="text-4xl sm:text-5xl font-black mt-3">
                ₹{walletBalance.toLocaleString("en-IN")}
              </p>
              <p className="text-sm text-orange-100 mt-2">
                Available for instant 1-tap checkout across Cricket, Football &amp; Fitness orders.
              </p>
            </div>

            <div className="grid grid-cols-3 gap-2 sm:gap-3 mt-6 pt-5 border-t border-white/20 text-[11px] sm:text-xs">
              <div>
                <p className="text-orange-100">Saved Cards</p>
                <p className="text-lg font-extrabold">{savedCardsCount}</p>
              </div>
              <div>
                <p className="text-orange-100">Linked UPI IDs</p>
                <p className="text-lg font-extrabold">{savedUpiCount}</p>
              </div>
              <div>
                <p className="text-orange-100">Bank Accounts</p>
                <p className="text-lg font-extrabold">{savedBanksCount}</p>
              </div>
            </div>
          </div>

          <form
            onSubmit={handleRecharge}
            className="bg-white dark:bg-zinc-900 rounded-3xl border border-zinc-200 dark:border-zinc-800 p-6 flex flex-col justify-between space-y-4"
          >
            <div>
              <h2 className="text-lg font-bold text-zinc-900 dark:text-white flex items-center gap-2">
                <Plus className="w-5 h-5 text-orange-500" /> Quick Wallet Top-Up
              </h2>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">
                Pay securely through Razorpay; balance appears only after payment verification.
              </p>
              <div className="mt-4">
                <label htmlFor="efunds-recharge" className="block text-xs font-bold text-zinc-700 dark:text-zinc-300 mb-1">
                  Amount (₹100 – ₹10,000)
                </label>
                <input
                  id="efunds-recharge"
                  type="number"
                  min={100}
                  max={10000}
                  placeholder="Min ₹100, Max ₹10,000"
                  value={rechargeAmount}
                  onChange={(e) => setRechargeAmount(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 text-sm font-bold text-zinc-900 dark:text-white"
                />
              </div>
              <div className="flex flex-wrap gap-2 mt-2.5">
                {[100, 500, 1000, 2000, 5000].map((amt) => (
                  <button
                    key={amt}
                    type="button"
                    onClick={() => setRechargeAmount(String(amt))}
                    className="flex-1 py-1.5 rounded-lg text-xs font-bold bg-orange-50 dark:bg-orange-950/50 text-orange-700 dark:text-orange-300 border border-orange-200 dark:border-orange-900 cursor-pointer"
                  >
                    +₹{amt}
                  </button>
                ))}
              </div>
            </div>

            <button
              type="submit"
              disabled={recharging}
              className="w-full py-3 rounded-xl bg-orange-600 hover:bg-orange-700 text-white font-bold text-sm disabled:opacity-50 cursor-pointer transition"
            >
              {recharging ? "Adding Funds..." : "Add Balance Now"}
            </button>
          </form>
        </div>

        {/* Account Links */}
        <div className="flex flex-wrap gap-3">
          <Link
            href="/profile?tab=wallet"
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-xs font-bold text-zinc-800 dark:text-zinc-200 hover:border-orange-400"
          >
            <CreditCard className="w-4 h-4 text-orange-500" />
            Manage ATM Cards, UPI &amp; Banks <ArrowRight className="w-3.5 h-3.5" />
          </Link>
          <Link
            href="/transactions"
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-xs font-bold text-zinc-800 dark:text-zinc-200 hover:border-orange-400"
          >
            <History className="w-4 h-4 text-orange-500" />
            Full Payment Ledger <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        {/* Real Wallet Ledger */}
        <div className="bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200 dark:border-zinc-800 p-5 sm:p-6">
          <h2 className="text-lg font-bold text-zinc-900 dark:text-white mb-4 flex items-center gap-2">
            <History className="w-5 h-5 text-orange-500" /> Wallet Activity
          </h2>
          {transactions.length === 0 ? (
            <p className="text-sm text-zinc-500 dark:text-zinc-400 py-6 text-center">
              No wallet transactions yet. Recharge above or place an order to see ledger updates.
            </p>
          ) : (
            <div className="divide-y divide-zinc-200 dark:divide-zinc-800">
              {transactions.map((tx, idx) => (
                <div key={tx._id || idx} className="py-3 flex items-center justify-between gap-4">
                  <div>
                    <p className="text-sm font-bold text-zinc-900 dark:text-white">{tx.title}</p>
                    <p className="text-xs text-zinc-500 dark:text-zinc-400">
                      {tx.date || ""} • {tx.paymentMethod || "Sportify Pay"}
                    </p>
                  </div>
                  <span className={`text-sm font-black ${tx.type === "debit" ? "text-rose-600" : "text-emerald-600"}`}>
                    {tx.type === "debit" ? "-" : "+"}₹{Number(tx.amount || 0).toLocaleString("en-IN")}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
