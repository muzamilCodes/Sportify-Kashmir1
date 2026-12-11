"use client";

import { ArrowLeftRight, CheckCircle, Clock, Loader2, Package, Search, Wallet, XCircle } from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import toast from "react-hot-toast";

type TransactionStatus = "completed" | "pending" | "failed";

interface TransactionEntry {
  id: string;
  orderId?: string;
  type: "credit" | "debit";
  amount: number;
  title: string;
  description: string;
  date: string;
  status: TransactionStatus;
  source: string;
}

export default function TransactionsPage() {
  const [statusFilter, setStatusFilter] = useState<"all" | TransactionStatus>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [transactions, setTransactions] = useState<TransactionEntry[]>([]);
  const [walletBalance, setWalletBalance] = useState(0);
  const [loading, setLoading] = useState(true);
  const [isAuthenticated, setIsAuthenticated] = useState(true);

  const API_URL = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000").replace(/\/$/, "");

  const loadTransactions = async () => {
    const token = typeof window !== "undefined" ? localStorage.getItem("token") : null;
    if (!token) {
      setIsAuthenticated(false);
      setLoading(false);
      return;
    }

    setIsAuthenticated(true);
    setLoading(true);
    try {
      const [payRes, ordersRes] = await Promise.all([
        fetch(`${API_URL}/user/payment-methods`, {
          headers: { Authorization: `Bearer ${token}` },
          cache: "no-store",
        }).catch(() => null),
        fetch(`${API_URL}/orders/user-orders`, {
          headers: { Authorization: `Bearer ${token}` },
          cache: "no-store",
        }).catch(() => null),
      ]);

      const merged: TransactionEntry[] = [];

      if (payRes?.ok) {
        const payJson = await payRes.json();
        if (payJson?.success && payJson.data) {
          setWalletBalance(Number(payJson.data.walletBalance || 0));
          const walletTx = Array.isArray(payJson.data.walletTransactions) ? payJson.data.walletTransactions : [];
          walletTx.forEach((tx: any, idx: number) => {
            const rawStatus = String(tx.status || "completed").toLowerCase();
            const status: TransactionStatus =
              rawStatus === "failed" ? "failed" : rawStatus === "pending" ? "pending" : "completed";
            merged.push({
              id: tx._id || `wallet_${idx}`,
              type: tx.type === "debit" ? "debit" : "credit",
              amount: Number(tx.amount || 0),
              title: tx.title || "Sportify Pay Wallet Transaction",
              description: tx.paymentMethod || "Sportify Pay Wallet",
              date: tx.createdAt
                ? new Date(tx.createdAt).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })
                : tx.date || "Recent",
              status,
              source: "Sportify Wallet",
            });
          });
        }
      }

      if (ordersRes?.ok) {
        const ordersJson = await ordersRes.json();
        const orderList = Array.isArray(ordersJson?.data) ? ordersJson.data : [];
        orderList.forEach((ord: any) => {
          const isCancelled = ord.orderStatus === "cancelled" || ord.orderStatus === "rejected";
          const isPaid = ord.paymentStatus === "paid";
          const isRefunded = ord.refundStatus === "refunded";
          const status: TransactionStatus = isCancelled && !isRefunded ? "failed" : isPaid || isRefunded ? "completed" : "pending";
          const firstProd = ord.products?.[0]?.productId?.name || "Sports Equipment Order";
          merged.push({
            id: ord.transactionId || `ord_${ord._id}`,
            orderId: ord._id,
            type: isRefunded ? "credit" : "debit",
            amount: Number(ord.orderValue || ord.totalAmount || 0),
            title: isRefunded ? `Order Refund #${String(ord._id).slice(-8)}` : `Order #${String(ord._id).slice(-8)}`,
            description: `${firstProd}${ord.products?.length > 1 ? ` +${ord.products.length - 1} more` : ""} (${ord.paymentMethod === "cod" ? "COD" : "Online"})`,
            date: ord.createdAt
              ? new Date(ord.createdAt).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })
              : "Recent",
            status,
            source: ord.paymentMethod === "cod" ? "Cash on Delivery" : "Online Payment",
          });
        });
      }

      setTransactions(merged);
    } catch {
      toast.error("Could not load transactions");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadTransactions();
  }, [API_URL]);

  const filteredTransactions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return transactions.filter((t) => {
      if (statusFilter !== "all" && t.status !== statusFilter) return false;
      if (q && !`${t.title} ${t.description} ${t.source}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [transactions, statusFilter, searchQuery]);

  const totalCredits = useMemo(
    () => transactions.filter((t) => t.type === "credit").reduce((sum, t) => sum + t.amount, 0),
    [transactions]
  );

  const totalDebits = useMemo(
    () => transactions.filter((t) => t.type === "debit").reduce((sum, t) => sum + t.amount, 0),
    [transactions]
  );

  const getStatusBadge = (status: TransactionStatus) => {
    if (status === "completed") return "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300";
    if (status === "pending") return "bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300";
    return "bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300";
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
          <h1 className="text-2xl font-bold text-zinc-900 dark:text-white mb-2">
            Sign in to View Transactions
          </h1>
          <p className="text-sm text-zinc-600 dark:text-zinc-300 mb-6">
            View your real Sportify Wallet activity, order payments, and refund history.
          </p>
          <Link
            href="/login"
            className="inline-flex items-center justify-center w-full bg-orange-600 hover:bg-orange-700 text-white font-bold py-3 rounded-xl text-sm transition"
          >
            Login to Your Account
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
            <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-zinc-900 dark:text-white flex items-center gap-2">
              <ArrowLeftRight className="w-6 h-6 text-orange-500" />
              <span>Transactions &amp; Payment History</span>
            </h1>
            <p className="text-sm text-zinc-600 dark:text-zinc-300 mt-1">
              Live Sportify Pay wallet ledger and order payment records
            </p>
          </div>
          <Link
            href="/efunds"
            className="px-4 py-2 rounded-xl bg-orange-600 hover:bg-orange-700 text-white text-xs sm:text-sm font-bold shadow-xs transition"
          >
            Manage Sportify Wallet
          </Link>
        </div>

        {/* Real Summary Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200 dark:border-zinc-800 p-5">
            <p className="text-xs font-semibold text-zinc-500 dark:text-zinc-400">Current Wallet Balance</p>
            <p className="text-2xl font-black text-zinc-900 dark:text-white mt-1">
              ₹{walletBalance.toLocaleString("en-IN")}
            </p>
          </div>
          <div className="bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200 dark:border-zinc-800 p-5">
            <p className="text-xs font-semibold text-zinc-500 dark:text-zinc-400">Total Credits &amp; Top-ups</p>
            <p className="text-2xl font-black text-emerald-600 mt-1">
              +₹{totalCredits.toLocaleString("en-IN")}
            </p>
          </div>
          <div className="bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200 dark:border-zinc-800 p-5">
            <p className="text-xs font-semibold text-zinc-500 dark:text-zinc-400">Total Order Spend &amp; Debits</p>
            <p className="text-2xl font-black text-orange-600 mt-1">
              ₹{totalDebits.toLocaleString("en-IN")}
            </p>
          </div>
        </div>

        {/* Search & Filter */}
        <div className="bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200 dark:border-zinc-800 p-4 flex flex-wrap gap-3 items-center justify-between">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              aria-label="Search transactions"
              placeholder="Search orders, wallet recharges, or method..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-3 py-2 text-sm rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 text-zinc-900 dark:text-white"
            />
          </div>
          <div className="flex items-center gap-1.5 flex-wrap">
            {(["all", "completed", "pending", "failed"] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold capitalize cursor-pointer transition ${
                  statusFilter === st
                    ? "bg-orange-600 text-white"
                    : "bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300"
                }`}
              >
                {st}
              </button>
            ))}
          </div>
        </div>

        {/* Transaction List */}
        {filteredTransactions.length === 0 ? (
          <div className="bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200 dark:border-zinc-800 p-12 text-center">
            <Package className="w-12 h-12 text-zinc-400 mx-auto mb-3" />
            <h2 className="text-lg font-bold text-zinc-900 dark:text-white">No Transactions Found</h2>
            <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-1 mb-5">
              Orders and wallet recharges will appear here automatically.
            </p>
            <Link
              href="/products"
              className="inline-flex px-5 py-2.5 rounded-xl bg-orange-600 hover:bg-orange-700 text-white text-sm font-bold"
            >
              Browse Products
            </Link>
          </div>
        ) : (
          <div className="bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200 dark:border-zinc-800 divide-y divide-zinc-200 dark:divide-zinc-800">
            {filteredTransactions.map((tx) => (
              <div key={tx.id} className="p-4 sm:p-5 flex items-center justify-between gap-4 flex-wrap">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-sm font-bold text-zinc-900 dark:text-white">{tx.title}</span>
                    <span className={`px-2 py-0.5 rounded-full text-xs font-bold capitalize inline-flex items-center gap-1 ${getStatusBadge(tx.status)}`}>
                      {tx.status === "completed" && <CheckCircle className="w-3 h-3" />}
                      {tx.status === "pending" && <Clock className="w-3 h-3" />}
                      {tx.status === "failed" && <XCircle className="w-3 h-3" />}
                      {tx.status}
                    </span>
                  </div>
                  <p className="text-xs text-zinc-600 dark:text-zinc-300 mt-1 truncate">{tx.description}</p>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                    {tx.date} • {tx.source}
                  </p>
                </div>

                <div className="flex items-center gap-4">
                  <span className={`text-base font-black ${tx.type === "credit" ? "text-emerald-600" : "text-zinc-900 dark:text-white"}`}>
                    {tx.type === "credit" ? "+" : "-"}₹{tx.amount.toLocaleString("en-IN")}
                  </span>
                  {tx.orderId && (
                    <Link
                      href={`/orders/${tx.orderId}`}
                      className="text-xs font-bold text-orange-600 hover:underline whitespace-nowrap"
                    >
                      Track Order →
                    </Link>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
