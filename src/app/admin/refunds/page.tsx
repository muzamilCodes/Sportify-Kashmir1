"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  CheckCircle2,
  Loader2,
  Package,
  RefreshCw,
  Search,
  ShieldCheck,
  XCircle,
} from "lucide-react";
import toast from "react-hot-toast";

interface ReturnPolicyMeta {
  isDelivered?: boolean;
  deliveredAt?: string;
  returnDeadline?: string;
  isWithinReturnWindow?: boolean;
  remainingDays?: number;
}

interface RefundItem {
  _id: string;
  orderId?: {
    _id: string;
    orderId?: string;
    orderValue?: number;
    orderStatus?: string;
    paymentMethod?: string;
    razorpayPaymentId?: string;
    transactionId?: string;
  };
  orderNumber?: string;
  refundMethod?: "razorpay" | "wallet" | "manual";
  gatewayRefundId?: string;
  paymentId?: {
    amount: number;
    currency: string;
    status: string;
    method: string;
  };
  userId?: {
    username?: string;
    email?: string;
    mobile?: string;
  };
  returnId?: {
    _id?: string;
    type?: string;
    status?: string;
    productName?: string;
    quantity?: number;
  };
  amount: number;
  currency: string;
  reason: string;
  notes?: string;
  status: "requested" | "processing" | "processed" | "failed" | "cancelled";
  returnPolicy?: ReturnPolicyMeta | null;
  createdAt: string;
  updatedAt: string;
}

interface ReturnItem {
  _id: string;
  orderId?: {
    _id: string;
    orderId?: string;
    orderValue?: number;
    orderStatus?: string;
    paymentMethod?: string;
    razorpayPaymentId?: string;
    transactionId?: string;
  };
  orderNumber?: string;
  refundMethod?: "razorpay" | "wallet" | "manual";
  gatewayRefundId?: string;
  userId?: {
    username?: string;
    email?: string;
    mobile?: string;
  };
  productId?: {
    _id?: string;
    name?: string;
    price?: number;
  };
  productName?: string;
  quantity?: number;
  type: "return" | "replacement" | "refund";
  reason: string;
  description?: string;
  status: "requested" | "approved" | "rejected" | "picked_up" | "received" | "refunded" | "replaced";
  refundAmount?: number;
  adminNote?: string;
  returnPolicy?: ReturnPolicyMeta | null;
  createdAt: string;
}

const statusLabels: Record<RefundItem["status"], string> = {
  requested: "Requested",
  processing: "Processing",
  processed: "Processed",
  failed: "Failed",
  cancelled: "Cancelled",
};

const statusStyles: Record<RefundItem["status"], string> = {
  requested: "bg-yellow-100 dark:bg-yellow-900/40 text-yellow-800 dark:text-yellow-300",
  processing: "bg-blue-100 dark:bg-blue-900/40 text-blue-800 dark:text-blue-300",
  processed: "bg-green-100 dark:bg-green-900/40 text-green-800 dark:text-green-300",
  failed: "bg-red-100 dark:bg-red-900/40 text-red-800 dark:text-red-300",
  cancelled: "bg-gray-100 dark:bg-slate-800 text-gray-800 dark:text-slate-200",
};

const returnStatusStyles: Record<string, string> = {
  requested: "bg-yellow-100 dark:bg-yellow-900/40 text-yellow-800 dark:text-yellow-300",
  approved: "bg-blue-100 dark:bg-blue-900/40 text-blue-800 dark:text-blue-300",
  picked_up: "bg-indigo-100 dark:bg-indigo-900/40 text-indigo-800 dark:text-indigo-300",
  received: "bg-purple-100 dark:bg-purple-900/40 text-purple-800 dark:text-purple-300",
  refunded: "bg-green-100 dark:bg-green-900/40 text-green-800 dark:text-green-300",
  replaced: "bg-emerald-100 dark:bg-emerald-900/40 text-emerald-800 dark:text-emerald-300",
  rejected: "bg-red-100 dark:bg-red-900/40 text-red-800 dark:text-red-300",
};

const statusOptions = ["all", "requested", "processing", "processed", "failed", "cancelled"];
const returnStatusOptions = ["all", "requested", "approved", "refunded", "replaced", "rejected"];

export default function AdminRefundsPage() {
  const [activeTab, setActiveTab] = useState<"refunds" | "returns">("refunds");
  const [refunds, setRefunds] = useState<RefundItem[]>([]);
  const [returnsList, setReturnsList] = useState<ReturnItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  const API_URL = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000").replace(/\/$/, "");

  const fetchAllData = async () => {
    try {
      setLoading(true);
      const token = localStorage.getItem("token");
      const [refundRes, returnRes] = await Promise.all([
        fetch(`${API_URL}/refund/all`, {
          headers: { Authorization: `Bearer ${token}` },
        }),
        fetch(`${API_URL}/returns/admin/all`, {
          headers: { Authorization: `Bearer ${token}` },
        }).catch(() => null),
      ]);

      const refundJson = await refundRes.json();
      if (refundJson.success) {
        setRefunds(refundJson.data || []);
      } else {
        toast.error(refundJson.message || "Could not load refunds");
        setRefunds([]);
      }

      if (returnRes && returnRes.ok) {
        const returnJson = await returnRes.json().catch(() => null);
        if (returnJson?.success) {
          setReturnsList(returnJson.data || []);
        }
      }
    } catch (error) {
      console.error("Error fetching refunds:", error);
      toast.error("Failed to load refunds");
      setRefunds([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void fetchAllData();
  }, []);

  const updateRefundStatus = async (refundId: string, status: RefundItem["status"]) => {
    try {
      setUpdatingId(refundId);
      const token = localStorage.getItem("token");
      const response = await fetch(`${API_URL}/refund/update-status/${refundId}`, {
        method: "PUT",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ status }),
      });
      const result = await response.json();

      if (result.success) {
        toast.success(result.message || "Refund status updated");
        void fetchAllData();
      } else {
        toast.error(result.message || "Failed to update refund");
        void fetchAllData();
      }
    } catch (error) {
      console.error("Error updating refund status:", error);
      toast.error("Failed to update refund status");
    } finally {
      setUpdatingId(null);
    }
  };

  const updateReturnStatus = async (returnId: string, status: ReturnItem["status"]) => {
    try {
      setUpdatingId(returnId);
      const token = localStorage.getItem("token");
      const response = await fetch(`${API_URL}/returns/admin/${returnId}/status`, {
        method: "PUT",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ status }),
      });
      const result = await response.json();

      if (result.success) {
        toast.success(result.message || `Return marked as ${status}`);
        void fetchAllData();
      } else {
        toast.error(result.message || "Failed to update return request");
        void fetchAllData();
      }
    } catch (error) {
      console.error("Error updating return status:", error);
      toast.error("Failed to update return status");
    } finally {
      setUpdatingId(null);
    }
  };

  const filteredRefunds = useMemo(() => {
    return refunds.filter((refund) => {
      const matchesStatus = statusFilter === "all" || refund.status === statusFilter;
      const searchLower = searchTerm.toLowerCase();
      const matchesSearch =
        !searchLower ||
        refund._id.toLowerCase().includes(searchLower) ||
        refund.orderId?.orderId?.toLowerCase().includes(searchLower) ||
        refund.orderNumber?.toLowerCase().includes(searchLower) ||
        refund.userId?.username?.toLowerCase().includes(searchLower) ||
        refund.userId?.email?.toLowerCase().includes(searchLower) ||
        refund.reason.toLowerCase().includes(searchLower);

      return matchesStatus && matchesSearch;
    });
  }, [refunds, searchTerm, statusFilter]);

  const filteredReturns = useMemo(() => {
    return returnsList.filter((ret) => {
      const matchesStatus = statusFilter === "all" || ret.status === statusFilter;
      const searchLower = searchTerm.toLowerCase();
      const matchesSearch =
        !searchLower ||
        ret._id.toLowerCase().includes(searchLower) ||
        ret.orderId?.orderId?.toLowerCase().includes(searchLower) ||
        ret.orderNumber?.toLowerCase().includes(searchLower) ||
        (ret.productName || ret.productId?.name || "").toLowerCase().includes(searchLower) ||
        ret.userId?.username?.toLowerCase().includes(searchLower) ||
        ret.userId?.email?.toLowerCase().includes(searchLower) ||
        ret.reason.toLowerCase().includes(searchLower);

      return matchesStatus && matchesSearch;
    });
  }, [returnsList, searchTerm, statusFilter]);

  const formatCurrency = (amount: number, currency = "INR") => {
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: currency === "INR" ? "INR" : currency,
      maximumFractionDigits: 2,
    }).format(amount || 0);
  };

  const formatDate = (date: string) => {
    return new Intl.DateTimeFormat("en-IN", {
      dateStyle: "medium",
      timeStyle: "short",
    }).format(new Date(date));
  };

  return (
    <div>
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-8">
        <div>
          <h1 className="text-3xl font-bold text-gray-900 dark:text-white">Refunds &amp; 7-Day Returns</h1>
          <p className="text-gray-600 dark:text-gray-400">
            Review 7-day eligible refund, return, and replacement requests from customers.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 p-1 text-xs font-bold">
            <button
              type="button"
              onClick={() => {
                setActiveTab("refunds");
                setStatusFilter("all");
              }}
              className={`px-3.5 py-2 rounded-lg cursor-pointer transition ${
                activeTab === "refunds"
                  ? "bg-orange-500 text-white"
                  : "text-gray-600 dark:text-gray-300"
              }`}
            >
              Refunds ({refunds.length})
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveTab("returns");
                setStatusFilter("all");
              }}
              className={`px-3.5 py-2 rounded-lg cursor-pointer transition ${
                activeTab === "returns"
                  ? "bg-orange-500 text-white"
                  : "text-gray-600 dark:text-gray-300"
              }`}
            >
              Returns &amp; Replacements ({returnsList.length})
            </button>
          </div>

          <button
            type="button"
            onClick={fetchAllData}
            className="inline-flex items-center gap-2 rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 px-4 py-2 text-sm font-medium text-gray-700 dark:text-gray-200 hover:bg-gray-50 cursor-pointer"
          >
            <RefreshCw className="h-4 w-4" />
            Refresh
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_280px] gap-6 mb-6">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="bg-white dark:bg-gray-800 p-6 rounded-3xl shadow-sm border border-gray-100 dark:border-gray-700">
            <p className="text-sm text-gray-500 dark:text-gray-400">Total refunds</p>
            <p className="mt-3 text-3xl font-semibold text-blue-700 dark:text-blue-400">{refunds.length}</p>
          </div>
          <div className="bg-white dark:bg-gray-800 p-6 rounded-3xl shadow-sm border border-gray-100 dark:border-gray-700">
            <p className="text-sm text-gray-500 dark:text-gray-400">Pending requests</p>
            <p className="mt-3 text-3xl font-semibold text-orange-600">
              {activeTab === "refunds"
                ? refunds.filter((refund) => refund.status === "requested").length
                : returnsList.filter((ret) => ret.status === "requested").length}
            </p>
          </div>
          <div className="bg-white dark:bg-gray-800 p-6 rounded-3xl shadow-sm border border-gray-100 dark:border-gray-700">
            <p className="text-sm text-gray-500 dark:text-gray-400">Completed</p>
            <p className="mt-3 text-3xl font-semibold text-green-600">
              {activeTab === "refunds"
                ? refunds.filter((refund) => refund.status === "processed").length
                : returnsList.filter((ret) => ret.status === "refunded" || ret.status === "replaced").length}
            </p>
          </div>
        </div>

        <div className="rounded-3xl border border-blue-100 dark:border-blue-800/40 bg-blue-50 dark:bg-blue-950/30 p-6 shadow-sm">
          <div className="flex items-center gap-3 text-blue-700 dark:text-blue-300 text-sm font-semibold uppercase tracking-[0.18em] mb-3">
            <ShieldCheck className="w-4 h-4" />
            7-Day Policy Guard
          </div>
          <h2 className="text-lg font-semibold text-slate-900 dark:text-white mb-2">
            Active 7-Day Window Only
          </h2>
          <p className="text-xs leading-5 text-slate-700 dark:text-slate-300">
            Customers can only open refund or return requests within 7 days of order delivery. Expired orders are automatically blocked.
          </p>
        </div>
      </div>

      <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-100 dark:border-gray-700 p-4 mb-6">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
            <input
              type="text"
              className="w-full rounded-lg border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-900 px-10 py-3 text-sm text-gray-900 dark:text-white focus:border-blue-500 focus:outline-none"
              placeholder="Search refunds, orders, products, users or reason..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>
          <div>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="w-full rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 px-4 py-3 text-sm text-gray-900 dark:text-white focus:border-blue-500 focus:outline-none"
            >
              {(activeTab === "refunds" ? statusOptions : returnStatusOptions).map((option) => (
                <option key={option} value={option}>
                  {option === "all" ? "All statuses" : option.replace(/_/g, " ").toUpperCase()}
                </option>
              ))}
            </select>
          </div>
          <div className="hidden md:flex items-end justify-end">
            <button
              type="button"
              onClick={fetchAllData}
              className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-3 text-sm font-medium text-white hover:bg-blue-700 cursor-pointer"
            >
              <RefreshCw className="h-4 w-4" />
              Reload
            </button>
          </div>
        </div>
      </div>

      <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-100 dark:border-gray-700 shadow-sm overflow-hidden">
        {loading ? (
          <div className="flex items-center justify-center min-h-[260px] px-6 py-16">
            <Loader2 className="h-10 w-10 animate-spin text-blue-600" />
          </div>
        ) : activeTab === "refunds" ? (
          filteredRefunds.length === 0 ? (
            <div className="text-center px-6 py-16 text-gray-600 dark:text-gray-300">
              No refunds found.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-separate border-spacing-0 text-left text-sm">
                <thead className="border-b border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-900 text-gray-600 dark:text-gray-300">
                  <tr>
                    <th className="px-4 py-4">Refund</th>
                    <th className="px-4 py-4">Order &amp; 7-Day Policy</th>
                    <th className="px-4 py-4">Customer</th>
                    <th className="px-4 py-4">Amount</th>
                    <th className="px-4 py-4">Status</th>
                    <th className="px-4 py-4">Reason</th>
                    <th className="px-4 py-4">Requested</th>
                    <th className="px-4 py-4">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredRefunds.map((refund) => (
                    <tr key={refund._id} className="border-b border-gray-100 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-750">
                      <td className="px-4 py-4 font-medium text-gray-900 dark:text-white">
                        <div className="font-mono text-xs">{refund._id.slice(-8)}</div>
                        {refund.returnId?.productName && (
                          <div className="text-xs text-gray-500 mt-0.5 truncate max-w-[140px]">
                            {refund.returnId.productName}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-4 text-gray-600 dark:text-gray-300">
                        {refund.orderId?._id ? (
                          <Link
                            href={`/admin/orders?orderId=${refund.orderId._id}`}
                            className="mb-1 text-sm font-semibold text-orange-600 hover:underline block"
                          >
                            #{refund.orderId?.orderId || refund.orderNumber || refund.orderId._id.slice(-8)}
                          </Link>
                        ) : (
                          <span>#{refund.orderNumber || "—"}</span>
                        )}
                        {refund.returnPolicy?.isDelivered && (
                          <span
                            className={`inline-block text-[11px] font-semibold px-2 py-0.5 rounded-full ${
                              refund.returnPolicy.isWithinReturnWindow
                                ? "bg-emerald-50 text-emerald-700"
                                : "bg-gray-100 text-gray-600"
                            }`}
                          >
                            {refund.returnPolicy.isWithinReturnWindow
                              ? `Within 7d (${refund.returnPolicy.remainingDays}d left)`
                              : "7d Window Ended"}
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-4 text-gray-600 dark:text-gray-300">
                        <div className="font-medium text-gray-900 dark:text-white">
                          {refund.userId?.username || refund.userId?.email || "Guest"}
                        </div>
                        <div className="text-xs text-gray-500">{refund.userId?.email || refund.userId?.mobile || "—"}</div>
                      </td>
                      <td className="px-4 py-4 font-bold text-gray-900 dark:text-white">
                        {formatCurrency(refund.amount, refund.currency)}
                      </td>
                      <td className="px-4 py-4">
                        <span className={`inline-flex items-center rounded-full px-3 py-1 text-xs font-semibold ${statusStyles[refund.status]}`}>
                          {statusLabels[refund.status]}
                        </span>
                        {(() => {
                          const method =
                            refund.refundMethod ||
                            (refund.orderId?.razorpayPaymentId?.startsWith("pay_")
                              ? "razorpay"
                              : refund.orderId?.transactionId?.startsWith("WALLET_")
                              ? "wallet"
                              : "manual");
                          const label =
                            method === "razorpay"
                              ? "Razorpay Auto"
                              : method === "wallet"
                              ? "Wallet Auto"
                              : "COD / Manual";
                          const cls =
                            method === "razorpay"
                              ? "bg-indigo-50 text-indigo-700 dark:bg-indigo-950/50 dark:text-indigo-300"
                              : method === "wallet"
                              ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300"
                              : "bg-gray-100 text-gray-600 dark:bg-slate-800 dark:text-slate-300";
                          return (
                            <div className="mt-1.5 space-y-0.5">
                              <span className={`inline-block rounded-md px-2 py-0.5 text-[10px] font-bold ${cls}`}>
                                {label}
                              </span>
                              {refund.gatewayRefundId && (
                                <div className="font-mono text-[10px] text-gray-500 dark:text-gray-400">
                                  {refund.gatewayRefundId}
                                </div>
                              )}
                            </div>
                          );
                        })()}
                      </td>
                      <td className="px-4 py-4 text-gray-600 dark:text-gray-300 max-w-[220px]">
                        <p className="truncate">{refund.reason}</p>
                        {refund.notes && <p className="text-xs text-gray-400 truncate">{refund.notes}</p>}
                      </td>
                      <td className="px-4 py-4 text-gray-600 dark:text-gray-300 text-xs">{formatDate(refund.createdAt)}</td>
                      <td className="px-4 py-4">
                        <div className="flex flex-col gap-1.5">
                          {(refund.status === "requested" || refund.status === "processing") && (
                            <>
                              {refund.status === "requested" && (
                                <button
                                  type="button"
                                  disabled={!!updatingId}
                                  onClick={() => updateRefundStatus(refund._id, "processing")}
                                  className="rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-50 cursor-pointer"
                                >
                                  {updatingId === refund._id ? "Updating..." : "Mark Processing"}
                                </button>
                              )}
                              <button
                                type="button"
                                disabled={!!updatingId}
                                onClick={() => updateRefundStatus(refund._id, "processed")}
                                className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50 cursor-pointer"
                              >
                                {updatingId === refund._id ? "Updating..." : "Mark Processed"}
                              </button>
                              <button
                                type="button"
                                disabled={!!updatingId}
                                onClick={() => updateRefundStatus(refund._id, "cancelled")}
                                className="rounded-lg bg-red-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-700 disabled:opacity-50 cursor-pointer"
                              >
                                {updatingId === refund._id ? "Updating..." : "Reject / Cancel"}
                              </button>
                            </>
                          )}
                          {refund.status === "failed" && (
                            <>
                              <div className="inline-flex items-center gap-1.5 rounded-full bg-red-50 px-3 py-1.5 text-xs font-medium text-red-700">
                                <XCircle className="h-3.5 w-3.5" /> Failed
                              </div>
                              <button
                                type="button"
                                disabled={!!updatingId}
                                onClick={() => updateRefundStatus(refund._id, "processed")}
                                className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50 cursor-pointer"
                              >
                                {updatingId === refund._id ? "Retrying..." : "Retry Auto Refund"}
                              </button>
                            </>
                          )}
                          {refund.status === "processed" && (
                            <div className="inline-flex items-center gap-1.5 rounded-full bg-green-50 px-3 py-1.5 text-xs font-medium text-green-700">
                              <CheckCircle2 className="h-3.5 w-3.5" /> Completed
                            </div>
                          )}
                          {refund.status === "cancelled" && (
                            <div className="inline-flex items-center gap-1.5 rounded-full bg-gray-100 px-3 py-1.5 text-xs font-medium text-gray-700">
                              <XCircle className="h-3.5 w-3.5" /> Cancelled
                            </div>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        ) : filteredReturns.length === 0 ? (
          <div className="text-center px-6 py-16 text-gray-600 dark:text-gray-300">
            <Package className="w-10 h-10 text-gray-300 mx-auto mb-2" />
            No return or replacement requests found.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-separate border-spacing-0 text-left text-sm">
              <thead className="border-b border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-900 text-gray-600 dark:text-gray-300">
                <tr>
                  <th className="px-4 py-4">Type &amp; Item</th>
                  <th className="px-4 py-4">Order</th>
                  <th className="px-4 py-4">Customer</th>
                  <th className="px-4 py-4">Refund Amt</th>
                  <th className="px-4 py-4">Status</th>
                  <th className="px-4 py-4">Reason</th>
                  <th className="px-4 py-4">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredReturns.map((ret) => (
                  <tr key={ret._id} className="border-b border-gray-100 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-750">
                    <td className="px-4 py-4">
                      <span className="inline-block px-2 py-0.5 rounded-md text-[10px] font-bold uppercase bg-orange-100 text-orange-700 mb-1">
                        {ret.type}
                      </span>
                      <div className="font-semibold text-gray-900 dark:text-white">
                        {ret.productName || ret.productId?.name || "Sports Item"}
                      </div>
                      <div className="text-xs text-gray-500">Qty: {ret.quantity || 1}</div>
                    </td>
                    <td className="px-4 py-4">
                      {ret.orderId?._id ? (
                        <Link
                          href={`/admin/orders?orderId=${ret.orderId._id}`}
                          className="font-semibold text-orange-600 hover:underline block"
                        >
                          #{ret.orderId.orderId || ret.orderNumber || ret.orderId._id.slice(-8)}
                        </Link>
                      ) : (
                        <span>#{ret.orderNumber || "—"}</span>
                      )}
                      {ret.returnPolicy?.deliveredAt && (
                        <span className="text-[11px] text-gray-500 block mt-0.5">
                          Delivered: {new Date(ret.returnPolicy.deliveredAt).toLocaleDateString("en-IN")}
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-4">
                      <div className="font-medium text-gray-900 dark:text-white">
                        {ret.userId?.username || "Customer"}
                      </div>
                      <div className="text-xs text-gray-500">{ret.userId?.email || "—"}</div>
                    </td>
                    <td className="px-4 py-4 font-bold text-gray-900 dark:text-white">
                      {ret.type === "replacement" ? "Replacement" : formatCurrency(ret.refundAmount || 0)}
                    </td>
                    <td className="px-4 py-4">
                      <span className={`inline-flex items-center rounded-full px-3 py-1 text-xs font-semibold capitalize ${returnStatusStyles[ret.status] || "bg-gray-100 text-gray-700"}`}>
                        {ret.status.replace(/_/g, " ")}
                      </span>
                    </td>
                    <td className="px-4 py-4 max-w-[220px]">
                      <p className="text-gray-700 dark:text-gray-300 truncate">{ret.reason}</p>
                      {ret.description && <p className="text-xs text-gray-400 truncate">{ret.description}</p>}
                    </td>
                    <td className="px-4 py-4">
                      <div className="flex flex-col gap-1.5">
                        {ret.status === "requested" && (
                          <button
                            type="button"
                            disabled={!!updatingId}
                            onClick={() => updateReturnStatus(ret._id, "approved")}
                            className="rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-50 cursor-pointer"
                          >
                            Approve
                          </button>
                        )}
                        {(ret.status === "requested" || ret.status === "approved" || ret.status === "received") && (
                          <>
                            {ret.type === "replacement" ? (
                              <button
                                type="button"
                                disabled={!!updatingId}
                                onClick={() => updateReturnStatus(ret._id, "replaced")}
                                className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50 cursor-pointer"
                              >
                                Mark Replaced
                              </button>
                            ) : (
                              <button
                                type="button"
                                disabled={!!updatingId}
                                onClick={() => updateReturnStatus(ret._id, "refunded")}
                                className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50 cursor-pointer"
                              >
                                Mark Refunded
                              </button>
                            )}
                            <button
                              type="button"
                              disabled={!!updatingId}
                              onClick={() => updateReturnStatus(ret._id, "rejected")}
                              className="rounded-lg bg-red-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-700 disabled:opacity-50 cursor-pointer"
                            >
                              Reject
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
