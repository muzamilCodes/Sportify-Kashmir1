"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Ban,
  CheckCircle2,
  Download,
  ExternalLink,
  Loader2,
  MessageCircle,
  Package,
  Phone,
  RefreshCw,
  Repeat2,
  RotateCcw,
  Search,
  ShieldCheck,
  X,
  XCircle,
} from "lucide-react";
import toast from "react-hot-toast";
import { getCancellationInfo } from "@/lib/returnPolicy";

export type PostOrderTab = "refunds" | "returns" | "replacements" | "cancelled";

interface ReturnPolicyMeta {
  isDelivered?: boolean;
  deliveredAt?: string;
  returnDeadline?: string;
  isWithinReturnWindow?: boolean;
  remainingDays?: number;
}

interface LinkedRefundMeta {
  _id?: string;
  gatewayRefundId?: string;
  status?: string;
  refundMethod?: string;
  gatewayResponse?: { status?: string } | null;
}

interface RefundItem {
  _id: string;
  orderId?: {
    _id: string;
    orderId?: string;
    orderValue?: number;
    orderStatus?: string;
    paymentMethod?: string;
    paymentStatus?: string;
    razorpayPaymentId?: string;
    transactionId?: string;
  };
  orderNumber?: string;
  refundType?: "return_refund" | "cancellation_refund" | "manual";
  refundMethod?: "razorpay" | "wallet" | "manual";
  gatewayRefundId?: string;
  gatewayResponse?: { status?: string } | null;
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
    paymentStatus?: string;
    razorpayPaymentId?: string;
    transactionId?: string;
  };
  orderNumber?: string;
  refundId?: LinkedRefundMeta | string;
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
  status:
    | "requested"
    | "approved"
    | "rejected"
    | "picked_up"
    | "received"
    | "refund_processing"
    | "refunded"
    | "replacement_shipped"
    | "replaced";
  refundAmount?: number;
  adminNote?: string;
  returnPolicy?: ReturnPolicyMeta | null;
  createdAt: string;
  updatedAt?: string;
}

interface CancelledOrderItem {
  _id: string;
  orderId?: string;
  orderValue: number;
  totalAmount?: number;
  orderStatus: string;
  paymentMethod?: string;
  paymentStatus?: string;
  refundStatus?: string;
  refundAmount?: number;
  razorpayPaymentId?: string;
  transactionId?: string;
  trackingLocation?: string;
  userId?: {
    _id?: string;
    username?: string;
    email?: string;
    mobile?: string;
  };
  shippingAddress?: {
    firstName?: string;
    lastName?: string;
    city?: string;
    state?: string;
    pincode?: string;
    email?: string;
    mobile?: string;
  };
  guestAddress?: {
    fullName?: string;
    email?: string;
    mobileNumber?: string;
    city?: string;
    state?: string;
    postalCode?: string;
  };
  products?: Array<{
    productId?: { _id?: string; name?: string; price?: number; sku?: string } | string;
    quantity?: number;
    price?: number;
    size?: string;
    color?: string;
  }>;
  rejectionDetails?: {
    isRejected?: boolean;
    rejectedAt?: string;
    reason?: string;
    rejectedByRole?: string;
  };
  statusHistory?: Array<{
    status?: string;
    changedAt?: string;
    changedByRole?: string;
    note?: string;
  }>;
  createdAt: string;
  updatedAt?: string;
}

interface NoteModalState {
  title: string;
  description: string;
  placeholder: string;
  confirmLabel: string;
  confirmClass: string;
  defaultNote?: string;
  onConfirm: (note: string) => Promise<void>;
}

const refundStatusLabels: Record<RefundItem["status"], string> = {
  requested: "Requested",
  processing: "Refund Processing",
  processed: "Refund Completed",
  failed: "Failed",
  cancelled: "Cancelled",
};

const refundStatusStyles: Record<RefundItem["status"], string> = {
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
  refund_processing: "bg-blue-100 dark:bg-blue-900/40 text-blue-800 dark:text-blue-300",
  refunded: "bg-green-100 dark:bg-green-900/40 text-green-800 dark:text-green-300",
  replacement_shipped: "bg-indigo-100 dark:bg-indigo-900/40 text-indigo-800 dark:text-indigo-300",
  replaced: "bg-emerald-100 dark:bg-emerald-900/40 text-emerald-800 dark:text-emerald-300",
  rejected: "bg-red-100 dark:bg-red-900/40 text-red-800 dark:text-red-300",
};

const TAB_META: Record<PostOrderTab, { title: string; subtitle: string }> = {
  refunds: {
    title: "Refunds Management",
    subtitle: "Review cancellation refunds & return refunds with Razorpay processed verification.",
  },
  returns: {
    title: "Return Requests (Refund)",
    subtitle: "5-step return flow: Return Requested → Approved → Product Received → Refund Processing → Completed.",
  },
  replacements: {
    title: "Replacements",
    subtitle: "Track every user who requested a replacement: Requested → Approved → Old Received → New Shipped → Delivered.",
  },
  cancelled: {
    title: "Cancelled Orders",
    subtitle: "See every user (or admin) who cancelled an order, items, reason, and prepaid refund progress.",
  },
};

const RETURN_STEPS = [
  { key: "requested", label: "Requested" },
  { key: "approved", label: "Approved" },
  { key: "received", label: "Received" },
  { key: "refund_processing", label: "Processing" },
  { key: "refunded", label: "Completed" },
];

const REPLACEMENT_STEPS = [
  { key: "requested", label: "Requested" },
  { key: "approved", label: "Approved" },
  { key: "received", label: "Old Received" },
  { key: "replacement_shipped", label: "New Shipped" },
  { key: "replaced", label: "Delivered" },
];

function csvCell(val: unknown) {
  const s = String(val ?? "").replace(/"/g, '""');
  return `"${s}"`;
}

function downloadCsv(filename: string, headers: string[], rows: Array<Array<unknown>>) {
  const csv = [headers.map(csvCell).join(","), ...rows.map((r) => r.map(csvCell).join(","))].join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function getWhatsappLink(mobile?: string, message = "") {
  const digits = String(mobile || "").replace(/\D/g, "");
  if (digits.length < 10) return null;
  const full = digits.length === 10 ? `91${digits}` : digits;
  return `https://wa.me/${full}?text=${encodeURIComponent(message)}`;
}

function getReturnLabel(ret: ReturnItem) {
  const isRep = ret.type === "replacement";
  if (isRep) {
    if (ret.status === "requested") return "Replacement Requested";
    if (ret.status === "approved") return "Approved";
    if (ret.status === "received") return "Old Product Received";
    if (ret.status === "replacement_shipped") return "New Product Shipped";
    if (ret.status === "replaced") return "Delivered";
    if (ret.status === "rejected") return "Rejected";
    return ret.status.replace(/_/g, " ");
  }
  if (ret.status === "requested") return "Return Requested";
  if (ret.status === "approved") return "Return Approved";
  if (ret.status === "received") return "Product Received";
  if (ret.status === "refund_processing") return "Refund Processing";
  if (ret.status === "refunded") return "Refund Completed";
  if (ret.status === "rejected") return "Rejected";
  return ret.status.replace(/_/g, " ");
}

function getRefundMethodInfo(refund: RefundItem) {
  const method =
    refund.refundMethod ||
    (refund.orderId?.razorpayPaymentId?.startsWith("pay_")
      ? "razorpay"
      : refund.orderId?.transactionId?.startsWith("WALLET_")
      ? "wallet"
      : "manual");
  if (method === "razorpay") {
    return {
      label: "Razorpay Auto",
      cls: "bg-indigo-50 text-indigo-700 dark:bg-indigo-950/50 dark:text-indigo-300",
    };
  }
  if (method === "wallet") {
    return {
      label: "Wallet Auto",
      cls: "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300",
    };
  }
  return {
    label: "COD / Manual",
    cls: "bg-gray-100 text-gray-600 dark:bg-slate-800 dark:text-slate-300",
  };
}

export default function AdminPostOrderHub({ initialTab = "refunds" }: { initialTab?: PostOrderTab }) {
  const [activeTab, setActiveTab] = useState<PostOrderTab>(initialTab);
  const [refunds, setRefunds] = useState<RefundItem[]>([]);
  const [allReturns, setAllReturns] = useState<ReturnItem[]>([]);
  const [cancelledOrders, setCancelledOrders] = useState<CancelledOrderItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [subFilter, setSubFilter] = useState("all");
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [noteModal, setNoteModal] = useState<NoteModalState | null>(null);
  const [noteDraft, setNoteDraft] = useState("");

  const API_URL = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000").replace(/\/$/, "");

  const fetchAllData = useCallback(async () => {
    try {
      setLoading(true);
      const token = localStorage.getItem("token");
      const headers = { Authorization: `Bearer ${token}` };
      const [refundRes, returnRes, ordersRes] = await Promise.all([
        fetch(`${API_URL}/refund/all`, { headers }),
        fetch(`${API_URL}/returns/admin/all`, { headers }).catch(() => null),
        fetch(`${API_URL}/orders/fetchAllOrders`, { headers }).catch(() => null),
      ]);

      const refundJson = await refundRes.json().catch(() => ({ success: false, data: [] }));
      if (refundJson.success) {
        setRefunds(refundJson.data || []);
      } else {
        toast.error(refundJson.message || "Could not load refunds");
        setRefunds([]);
      }

      if (returnRes && returnRes.ok) {
        const returnJson = await returnRes.json().catch(() => null);
        if (returnJson?.success) {
          setAllReturns(returnJson.data || []);
        }
      }

      if (ordersRes && ordersRes.ok) {
        const ordersJson = await ordersRes.json().catch(() => null);
        const list: CancelledOrderItem[] = Array.isArray(ordersJson?.payload)
          ? ordersJson.payload
          : Array.isArray(ordersJson?.data)
          ? ordersJson.data
          : [];
        const onlyCancelled = list.filter((o) => {
          const st = String(o.orderStatus || "").trim().toLowerCase();
          return st === "cancelled" || o.rejectionDetails?.isRejected === true;
        });
        setCancelledOrders(onlyCancelled);
      }
    } catch (error) {
      console.error("Error fetching post-order admin data:", error);
      toast.error("Failed to load data");
    } finally {
      setLoading(false);
    }
  }, [API_URL]);

  useEffect(() => {
    void fetchAllData();
  }, [fetchAllData]);

  const returnRefundRequests = useMemo(
    () => allReturns.filter((r) => r.type !== "replacement"),
    [allReturns]
  );
  const replacementRequests = useMemo(
    () => allReturns.filter((r) => r.type === "replacement"),
    [allReturns]
  );

  const refundByOrderId = useMemo(() => {
    const map = new Map<string, RefundItem>();
    for (const ref of refunds) {
      const oid = ref.orderId?._id;
      if (oid && !map.has(oid)) {
        map.set(oid, ref);
      }
    }
    return map;
  }, [refunds]);

  const bumpAdminBell = () => {
    if (typeof window === "undefined") return;
    window.dispatchEvent(new Event("adminNotificationsUpdated"));
    window.setTimeout(() => window.dispatchEvent(new Event("adminNotificationsUpdated")), 2000);
  };

  const updateRefundStatus = async (refundId: string, status: RefundItem["status"], notes?: string) => {
    try {
      setUpdatingId(refundId);
      const token = localStorage.getItem("token");
      const response = await fetch(`${API_URL}/refund/update-status/${refundId}`, {
        method: "PUT",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ status, ...(notes ? { notes } : {}) }),
      });
      const result = await response.json();
      if (result.success) {
        toast.success(result.message || "Refund status updated");
        bumpAdminBell();
      } else {
        toast.error(result.message || "Failed to update refund");
      }
      await fetchAllData();
    } catch (error) {
      console.error("Error updating refund status:", error);
      toast.error("Failed to update refund status");
    } finally {
      setUpdatingId(null);
    }
  };

  const syncRefundFromGateway = async (refundId: string) => {
    try {
      setUpdatingId(refundId);
      const token = localStorage.getItem("token");
      const response = await fetch(`${API_URL}/refund/sync/${refundId}`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
      });
      const result = await response.json();
      if (result.success) {
        toast.success(result.message || "Checked Razorpay refund status");
        bumpAdminBell();
      } else {
        toast.error(result.message || "Could not verify refund status");
      }
      await fetchAllData();
    } catch (error) {
      console.error("Error syncing refund status:", error);
      toast.error("Failed to check Razorpay status");
    } finally {
      setUpdatingId(null);
    }
  };

  const updateReturnStatus = async (
    returnId: string,
    status: ReturnItem["status"],
    adminNote?: string
  ) => {
    try {
      setUpdatingId(returnId);
      const token = localStorage.getItem("token");
      const response = await fetch(`${API_URL}/returns/admin/${returnId}/status`, {
        method: "PUT",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ status, ...(adminNote !== undefined ? { adminNote } : {}) }),
      });
      const result = await response.json();
      if (result.success) {
        toast.success(result.message || `Status updated to ${status.replace(/_/g, " ")}`);
        bumpAdminBell();
      } else {
        toast.error(result.message || "Failed to update request");
      }
      await fetchAllData();
    } catch (error) {
      console.error("Error updating return/replacement status:", error);
      toast.error("Failed to update status");
    } finally {
      setUpdatingId(null);
    }
  };

  const openNoteModal = (cfg: NoteModalState) => {
    setNoteDraft(cfg.defaultNote || "");
    setNoteModal(cfg);
  };

  const switchTab = (tab: PostOrderTab) => {
    setActiveTab(tab);
    setStatusFilter("all");
    setSubFilter("all");
  };

  const filteredRefunds = useMemo(() => {
    const q = searchTerm.toLowerCase().trim();
    return refunds.filter((r) => {
      if (statusFilter !== "all" && r.status !== statusFilter) return false;
      if (subFilter !== "all" && (r.refundType || "return_refund") !== subFilter) return false;
      if (!q) return true;
      return (
        r._id.toLowerCase().includes(q) ||
        (r.orderId?.orderId || "").toLowerCase().includes(q) ||
        (r.orderNumber || "").toLowerCase().includes(q) ||
        (r.userId?.username || "").toLowerCase().includes(q) ||
        (r.userId?.email || "").toLowerCase().includes(q) ||
        (r.userId?.mobile || "").toLowerCase().includes(q) ||
        (r.gatewayRefundId || "").toLowerCase().includes(q) ||
        r.reason.toLowerCase().includes(q)
      );
    });
  }, [refunds, searchTerm, statusFilter, subFilter]);

  const filteredReturns = useMemo(() => {
    const q = searchTerm.toLowerCase().trim();
    return returnRefundRequests.filter((ret) => {
      if (statusFilter !== "all" && ret.status !== statusFilter) return false;
      if (!q) return true;
      return (
        ret._id.toLowerCase().includes(q) ||
        (ret.orderId?.orderId || "").toLowerCase().includes(q) ||
        (ret.orderNumber || "").toLowerCase().includes(q) ||
        (ret.productName || ret.productId?.name || "").toLowerCase().includes(q) ||
        (ret.userId?.username || "").toLowerCase().includes(q) ||
        (ret.userId?.email || "").toLowerCase().includes(q) ||
        (ret.userId?.mobile || "").toLowerCase().includes(q) ||
        ret.reason.toLowerCase().includes(q)
      );
    });
  }, [returnRefundRequests, searchTerm, statusFilter]);

  const filteredReplacements = useMemo(() => {
    const q = searchTerm.toLowerCase().trim();
    return replacementRequests.filter((ret) => {
      if (statusFilter !== "all" && ret.status !== statusFilter) return false;
      if (!q) return true;
      return (
        ret._id.toLowerCase().includes(q) ||
        (ret.orderId?.orderId || "").toLowerCase().includes(q) ||
        (ret.orderNumber || "").toLowerCase().includes(q) ||
        (ret.productName || ret.productId?.name || "").toLowerCase().includes(q) ||
        (ret.userId?.username || "").toLowerCase().includes(q) ||
        (ret.userId?.email || "").toLowerCase().includes(q) ||
        (ret.userId?.mobile || "").toLowerCase().includes(q) ||
        ret.reason.toLowerCase().includes(q)
      );
    });
  }, [replacementRequests, searchTerm, statusFilter]);

  const filteredCancelled = useMemo(() => {
    const q = searchTerm.toLowerCase().trim();
    return cancelledOrders.filter((order) => {
      const cancelInfo = getCancellationInfo(order);
      const isPrepaid = order.paymentMethod !== "cod";
      if (statusFilter === "customer" && cancelInfo.actor !== "customer") return false;
      if (statusFilter === "admin" && cancelInfo.actor !== "admin") return false;
      if (subFilter === "prepaid" && !isPrepaid) return false;
      if (subFilter === "cod" && isPrepaid) return false;
      if (!q) return true;
      const productText = (order.products || [])
        .map((p) => (typeof p.productId === "object" ? p.productId?.name || "" : ""))
        .join(" ")
        .toLowerCase();
      const customerName =
        order.userId?.username ||
        order.shippingAddress?.firstName ||
        order.guestAddress?.fullName ||
        "";
      const customerEmail =
        order.userId?.email || order.shippingAddress?.email || order.guestAddress?.email || "";
      const customerMobile =
        order.userId?.mobile ||
        order.shippingAddress?.mobile ||
        order.guestAddress?.mobileNumber ||
        "";
      return (
        order._id.toLowerCase().includes(q) ||
        (order.orderId || "").toLowerCase().includes(q) ||
        customerName.toLowerCase().includes(q) ||
        customerEmail.toLowerCase().includes(q) ||
        customerMobile.toLowerCase().includes(q) ||
        productText.includes(q) ||
        (cancelInfo.reason || "").toLowerCase().includes(q)
      );
    });
  }, [cancelledOrders, searchTerm, statusFilter, subFilter]);

  const formatCurrency = (amount: number, currency = "INR") =>
    new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: currency === "INR" ? "INR" : currency,
      maximumFractionDigits: 2,
    }).format(amount || 0);

  const formatDate = (date?: string) => {
    if (!date) return "—";
    try {
      return new Intl.DateTimeFormat("en-IN", {
        dateStyle: "medium",
        timeStyle: "short",
      }).format(new Date(date));
    } catch {
      return "—";
    }
  };

  const handleExportCsv = () => {
    const stamp = new Date().toISOString().slice(0, 10);
    if (activeTab === "refunds") {
      downloadCsv(
        `sportify-refunds-${stamp}.csv`,
        ["Refund ID", "Type", "Order #", "Customer", "Email", "Mobile", "Amount", "Method", "Status", "Gateway Ref", "Reason", "Date"],
        filteredRefunds.map((r) => [
          r._id,
          r.refundType || "return_refund",
          r.orderId?.orderId || r.orderNumber || r.orderId?._id || "",
          r.userId?.username || "Guest",
          r.userId?.email || "",
          r.userId?.mobile || "",
          r.amount,
          r.refundMethod || "manual",
          r.status,
          r.gatewayRefundId || "",
          r.reason,
          formatDate(r.createdAt),
        ])
      );
    } else if (activeTab === "returns") {
      downloadCsv(
        `sportify-returns-${stamp}.csv`,
        ["Return ID", "Order #", "Product", "Qty", "Customer", "Email", "Mobile", "Refund Amt", "Status", "Reason", "Admin Note", "Date"],
        filteredReturns.map((r) => [
          r._id,
          r.orderId?.orderId || r.orderNumber || r.orderId?._id || "",
          r.productName || r.productId?.name || "",
          r.quantity || 1,
          r.userId?.username || "Customer",
          r.userId?.email || "",
          r.userId?.mobile || "",
          r.refundAmount || 0,
          getReturnLabel(r),
          r.reason,
          r.adminNote || "",
          formatDate(r.createdAt),
        ])
      );
    } else if (activeTab === "replacements") {
      downloadCsv(
        `sportify-replacements-${stamp}.csv`,
        ["Replacement ID", "Order #", "Product", "Qty", "Customer", "Email", "Mobile", "Status", "Reason", "Admin Note", "Requested Date"],
        filteredReplacements.map((r) => [
          r._id,
          r.orderId?.orderId || r.orderNumber || r.orderId?._id || "",
          r.productName || r.productId?.name || "",
          r.quantity || 1,
          r.userId?.username || "Customer",
          r.userId?.email || "",
          r.userId?.mobile || "",
          getReturnLabel(r),
          r.reason,
          r.adminNote || "",
          formatDate(r.createdAt),
        ])
      );
    } else {
      downloadCsv(
        `sportify-cancelled-orders-${stamp}.csv`,
        ["Order #", "Customer", "Email", "Mobile", "Products", "Amount", "Payment", "Cancelled By", "Reason", "Refund Status", "Cancelled At"],
        filteredCancelled.map((o) => {
          const ci = getCancellationInfo(o);
          const products = (o.products || [])
            .map((p) => {
              const nm = typeof p.productId === "object" ? p.productId?.name || "Item" : "Item";
              return `${nm} x${p.quantity || 1}`;
            })
            .join("; ");
          return [
            o.orderId || o._id,
            o.userId?.username || o.shippingAddress?.firstName || o.guestAddress?.fullName || "Guest",
            o.userId?.email || o.shippingAddress?.email || o.guestAddress?.email || "",
            o.userId?.mobile || o.shippingAddress?.mobile || o.guestAddress?.mobileNumber || "",
            products,
            o.orderValue || o.totalAmount || 0,
            o.paymentMethod || "cod",
            ci.actor || "unknown",
            ci.reason || "",
            o.refundStatus || "none",
            formatDate(ci.cancelledAt || o.updatedAt || o.createdAt),
          ];
        })
      );
    }
    toast.success("CSV downloaded!");
  };

  const renderCustomerCell = (
    name?: string,
    email?: string,
    mobile?: string,
    waText = "Assalamu Alaikum! Update from Sportify Kashmir regarding your order."
  ) => {
    const waUrl = getWhatsappLink(mobile, waText);
    return (
      <div className="space-y-0.5 min-w-[160px]">
        <div className="font-semibold text-gray-900 dark:text-white">{name || "Customer"}</div>
        {email && <div className="text-xs text-gray-500 break-all">{email}</div>}
        {mobile && (
          <div className="flex items-center gap-2 pt-0.5">
            <a
              href={`tel:${mobile}`}
              className="inline-flex items-center gap-1 text-[11px] font-medium text-blue-600 dark:text-blue-400 hover:underline"
            >
              <Phone className="w-3 h-3" /> {mobile}
            </a>
            {waUrl && (
              <a
                href={waUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-0.5 rounded bg-emerald-50 dark:bg-emerald-950/40 px-1.5 py-0.5 text-[10px] font-bold text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100"
                title="Message on WhatsApp"
              >
                <MessageCircle className="w-3 h-3" /> WA
              </a>
            )}
          </div>
        )}
      </div>
    );
  };

  const renderPipelineMini = (ret: ReturnItem) => {
    const isRep = ret.type === "replacement";
    const steps = isRep ? REPLACEMENT_STEPS : RETURN_STEPS;
    const effective = ret.status === "picked_up" ? "approved" : ret.status;
    const activeIdx = steps.findIndex((s) => s.key === effective);
    if (ret.status === "rejected") return null;
    return (
      <div className="flex flex-wrap items-center gap-1 mt-1.5 text-[9px] font-bold">
        {steps.map((s, i) => (
          <span key={s.key} className="inline-flex items-center gap-0.5">
            <span
              className={`px-1.5 py-0.5 rounded ${
                i < activeIdx || (i === activeIdx && activeIdx === steps.length - 1)
                  ? "bg-emerald-600 text-white"
                  : i === activeIdx
                  ? isRep
                    ? "bg-indigo-600 text-white"
                    : "bg-blue-600 text-white"
                  : "bg-gray-100 dark:bg-slate-800 text-gray-500"
              }`}
            >
              {s.label}
            </span>
            {i < steps.length - 1 && <span className="text-gray-400">→</span>}
          </span>
        ))}
      </div>
    );
  };

  const kpiCards = useMemo(() => {
    if (activeTab === "replacements") {
      return [
        {
          label: "Total Replacements",
          value: replacementRequests.length,
          cls: "text-indigo-700 dark:text-indigo-400",
        },
        {
          label: "Pending Approval",
          value: replacementRequests.filter((r) => r.status === "requested").length,
          cls: "text-amber-600",
        },
        {
          label: "In Progress",
          value: replacementRequests.filter((r) =>
            ["approved", "received", "replacement_shipped"].includes(r.status)
          ).length,
          cls: "text-blue-600",
        },
        {
          label: "Delivered",
          value: replacementRequests.filter((r) => r.status === "replaced").length,
          cls: "text-emerald-600",
        },
      ];
    }
    if (activeTab === "returns") {
      return [
        {
          label: "Total Returns",
          value: returnRefundRequests.length,
          cls: "text-orange-700 dark:text-orange-400",
        },
        {
          label: "Awaiting Approval",
          value: returnRefundRequests.filter((r) => r.status === "requested").length,
          cls: "text-amber-600",
        },
        {
          label: "In Pipeline / Processing",
          value: returnRefundRequests.filter((r) =>
            ["approved", "picked_up", "received", "refund_processing"].includes(r.status)
          ).length,
          cls: "text-blue-600",
        },
        {
          label: "Refund Completed",
          value: returnRefundRequests.filter((r) => r.status === "refunded").length,
          cls: "text-emerald-600",
        },
      ];
    }
    if (activeTab === "cancelled") {
      const byCustomer = cancelledOrders.filter(
        (o) => getCancellationInfo(o).actor === "customer"
      ).length;
      const byAdmin = cancelledOrders.filter((o) => getCancellationInfo(o).actor === "admin").length;
      const prepaidPending = cancelledOrders.filter(
        (o) =>
          o.paymentMethod !== "cod" &&
          o.paymentStatus === "paid" &&
          o.refundStatus !== "refunded"
      ).length;
      return [
        {
          label: "Total Cancelled",
          value: cancelledOrders.length,
          cls: "text-rose-700 dark:text-rose-400",
        },
        { label: "By Customers", value: byCustomer, cls: "text-orange-600" },
        { label: "By Admin", value: byAdmin, cls: "text-amber-600" },
        { label: "Prepaid Refund Pending", value: prepaidPending, cls: "text-blue-600" },
      ];
    }
    return [
      { label: "Total Refunds", value: refunds.length, cls: "text-blue-700 dark:text-blue-400" },
      {
        label: "Pending Approval",
        value: refunds.filter((r) => r.status === "requested").length,
        cls: "text-amber-600",
      },
      {
        label: "Refund Processing",
        value: refunds.filter((r) => r.status === "processing").length,
        cls: "text-indigo-600",
      },
      {
        label: "Completed",
        value: refunds.filter((r) => r.status === "processed").length,
        cls: "text-emerald-600",
      },
    ];
  }, [activeTab, refunds, returnRefundRequests, replacementRequests, cancelledOrders]);

  const statusFilterOptions = useMemo(() => {
    if (activeTab === "refunds") {
      return [
        { value: "all", label: "All Statuses" },
        { value: "requested", label: "Requested" },
        { value: "processing", label: "Refund Processing" },
        { value: "processed", label: "Refund Completed" },
        { value: "failed", label: "Failed" },
        { value: "cancelled", label: "Cancelled" },
      ];
    }
    if (activeTab === "returns") {
      return [
        { value: "all", label: "All Statuses" },
        { value: "requested", label: "Return Requested" },
        { value: "approved", label: "Return Approved" },
        { value: "received", label: "Product Received" },
        { value: "refund_processing", label: "Refund Processing" },
        { value: "refunded", label: "Refund Completed" },
        { value: "rejected", label: "Rejected" },
      ];
    }
    if (activeTab === "replacements") {
      return [
        { value: "all", label: "All Statuses" },
        { value: "requested", label: "Replacement Requested" },
        { value: "approved", label: "Approved" },
        { value: "received", label: "Old Product Received" },
        { value: "replacement_shipped", label: "New Product Shipped" },
        { value: "replaced", label: "Delivered" },
        { value: "rejected", label: "Rejected" },
      ];
    }
    return [
      { value: "all", label: "All Cancellations" },
      { value: "customer", label: "Cancelled by Customer" },
      { value: "admin", label: "Cancelled by Admin" },
    ];
  }, [activeTab]);

  const renderReturnOrReplacementTable = (rows: ReturnItem[], isRepTab: boolean) => {
    if (rows.length === 0) {
      return (
        <div className="text-center px-6 py-16 text-gray-600 dark:text-gray-300">
          <Package className="w-10 h-10 text-gray-300 mx-auto mb-2" />
          {isRepTab
            ? "No replacement requests found."
            : "No return (refund) requests found."}
        </div>
      );
    }

    return (
      <div className="overflow-x-auto">
        <table className="w-full border-separate border-spacing-0 text-left text-sm">
          <thead className="border-b border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-900 text-gray-600 dark:text-gray-300">
            <tr>
              <th className="px-4 py-4">Product &amp; Order</th>
              <th className="px-4 py-4">Customer</th>
              <th className="px-4 py-4">{isRepTab ? "Policy" : "Refund Amt"}</th>
              <th className="px-4 py-4">Status &amp; 5-Step Pipeline</th>
              <th className="px-4 py-4">Reason &amp; Notes</th>
              <th className="px-4 py-4">Actions</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((ret) => {
              const linkedRefundObj =
                typeof ret.refundId === "object" && ret.refundId ? ret.refundId : null;
              const orderLabel =
                ret.orderId?.orderId || ret.orderNumber || ret.orderId?._id?.slice(-8) || "—";
              return (
                <tr
                  key={ret._id}
                  className="border-b border-gray-100 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-slate-800/40 align-top"
                >
                  <td className="px-4 py-4">
                    <span
                      className={`inline-block px-2 py-0.5 rounded-md text-[10px] font-bold uppercase mb-1 ${
                        isRepTab
                          ? "bg-indigo-100 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300"
                          : "bg-orange-100 text-orange-700 dark:bg-orange-950/60 dark:text-orange-300"
                      }`}
                    >
                      {isRepTab ? "Replacement" : "Return Refund"}
                    </span>
                    <div className="font-semibold text-gray-900 dark:text-white">
                      {ret.productName || ret.productId?.name || "Sports Item"}
                    </div>
                    <div className="text-xs text-gray-500">Qty: {ret.quantity || 1}</div>
                    {ret.orderId?._id ? (
                      <Link
                        href={`/admin/orders?orderId=${ret.orderId._id}`}
                        className="mt-1 inline-flex items-center gap-1 text-xs font-semibold text-orange-600 hover:underline"
                      >
                        #{orderLabel} <ExternalLink className="w-3 h-3" />
                      </Link>
                    ) : (
                      <span className="text-xs text-gray-500">#{orderLabel}</span>
                    )}
                    <div className="text-[11px] text-gray-400 mt-0.5">
                      Req: {formatDate(ret.createdAt)}
                    </div>
                    {ret.returnPolicy?.deliveredAt && (
                      <div className="text-[11px] text-gray-400">
                        Del: {new Date(ret.returnPolicy.deliveredAt).toLocaleDateString("en-IN")}
                      </div>
                    )}
                  </td>

                  <td className="px-4 py-4">
                    {renderCustomerCell(
                      ret.userId?.username,
                      ret.userId?.email,
                      ret.userId?.mobile,
                      `Assalamu Alaikum ${ret.userId?.username || ""}! Update from Sportify Kashmir about your ${
                        isRepTab ? "replacement" : "return"
                      } request for Order #${orderLabel}.`
                    )}
                  </td>

                  <td className="px-4 py-4 font-bold text-gray-900 dark:text-white">
                    {isRepTab ? (
                      <span className="inline-block rounded-lg bg-indigo-50 dark:bg-indigo-950/40 px-2.5 py-1 text-xs font-semibold text-indigo-700 dark:text-indigo-300">
                        New Product<br />
                        <span className="text-[10px] font-normal">(No Refund)</span>
                      </span>
                    ) : (
                      formatCurrency(ret.refundAmount || 0)
                    )}
                  </td>

                  <td className="px-4 py-4 min-w-[230px]">
                    <span
                      className={`inline-flex items-center rounded-full px-3 py-1 text-xs font-semibold ${
                        returnStatusStyles[ret.status] || "bg-gray-100 text-gray-700"
                      }`}
                    >
                      {getReturnLabel(ret)}
                    </span>
                    {renderPipelineMini(ret)}
                    {linkedRefundObj?.gatewayRefundId && (
                      <div className="font-mono text-[10px] text-gray-500 dark:text-gray-400 mt-1">
                        {linkedRefundObj.gatewayRefundId}
                        {ret.status === "refund_processing" &&
                          linkedRefundObj.gatewayResponse?.status && (
                            <span className="ml-1 font-sans font-semibold text-blue-600 dark:text-blue-400">
                              ({linkedRefundObj.gatewayResponse.status})
                            </span>
                          )}
                      </div>
                    )}
                  </td>

                  <td className="px-4 py-4 max-w-[230px]">
                    <p className="text-gray-800 dark:text-gray-200 text-xs font-medium">{ret.reason}</p>
                    {ret.description && (
                      <p className="text-xs text-gray-500 mt-0.5 break-words">{ret.description}</p>
                    )}
                    {ret.adminNote && (
                      <p className="text-[11px] text-blue-700 dark:text-blue-300 bg-blue-50 dark:bg-blue-950/40 rounded px-2 py-1 mt-1 break-words">
                        <strong>Admin:</strong> {ret.adminNote}
                      </p>
                    )}
                  </td>

                  <td className="px-4 py-4 min-w-[170px]">
                    <div className="flex flex-col gap-1.5">
                      {isRepTab ? (
                        <>
                          {ret.status === "requested" && (
                            <button
                              type="button"
                              disabled={!!updatingId}
                              onClick={() => updateReturnStatus(ret._id, "approved")}
                              className="rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-50 cursor-pointer"
                            >
                              Approve Replacement
                            </button>
                          )}
                          {ret.status === "approved" && (
                            <button
                              type="button"
                              disabled={!!updatingId}
                              onClick={() => updateReturnStatus(ret._id, "received")}
                              className="rounded-lg bg-purple-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-purple-700 disabled:opacity-50 cursor-pointer"
                            >
                              Old Product Received
                            </button>
                          )}
                          {ret.status === "received" && (
                            <button
                              type="button"
                              disabled={!!updatingId}
                              onClick={() =>
                                openNoteModal({
                                  title: `Ship New Product (#${orderLabel})`,
                                  description: "Optionally add courier partner / tracking ID for the customer.",
                                  placeholder: "e.g., Shipped via Delhivery • Tracking #123456",
                                  confirmLabel: "Mark New Product Shipped",
                                  confirmClass: "bg-indigo-600 hover:bg-indigo-700",
                                  defaultNote: ret.adminNote || "",
                                  onConfirm: (note) =>
                                    updateReturnStatus(ret._id, "replacement_shipped", note || undefined),
                                })
                              }
                              className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50 cursor-pointer"
                            >
                              New Product Shipped
                            </button>
                          )}
                          {ret.status === "replacement_shipped" && (
                            <button
                              type="button"
                              disabled={!!updatingId}
                              onClick={() => updateReturnStatus(ret._id, "replaced")}
                              className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50 cursor-pointer"
                            >
                              Mark Delivered
                            </button>
                          )}
                          {ret.status === "replaced" && (
                            <div className="inline-flex items-center gap-1.5 rounded-full bg-green-50 dark:bg-emerald-950/40 px-3 py-1.5 text-xs font-medium text-green-700 dark:text-emerald-300">
                              <CheckCircle2 className="h-3.5 w-3.5" /> Delivered
                            </div>
                          )}
                        </>
                      ) : (
                        <>
                          {ret.status === "requested" && (
                            <button
                              type="button"
                              disabled={!!updatingId}
                              onClick={() => updateReturnStatus(ret._id, "approved")}
                              className="rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-50 cursor-pointer"
                            >
                              Approve Return
                            </button>
                          )}
                          {(ret.status === "approved" || ret.status === "picked_up") && (
                            <button
                              type="button"
                              disabled={!!updatingId}
                              onClick={() => updateReturnStatus(ret._id, "received")}
                              className="rounded-lg bg-purple-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-purple-700 disabled:opacity-50 cursor-pointer"
                            >
                              Product Received
                            </button>
                          )}
                          {ret.status === "received" && (
                            <button
                              type="button"
                              disabled={!!updatingId}
                              onClick={() => updateReturnStatus(ret._id, "refund_processing")}
                              className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50 cursor-pointer"
                            >
                              {updatingId === ret._id ? "Initiating..." : "Initiate Refund"}
                            </button>
                          )}
                          {ret.status === "refund_processing" &&
                            (linkedRefundObj?._id &&
                            linkedRefundObj.gatewayRefundId?.startsWith("rfnd_") ? (
                              <button
                                type="button"
                                disabled={!!updatingId}
                                onClick={() => syncRefundFromGateway(linkedRefundObj._id!)}
                                className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50 cursor-pointer"
                              >
                                {updatingId === linkedRefundObj._id
                                  ? "Checking..."
                                  : "Check Razorpay Status"}
                              </button>
                            ) : (
                              <button
                                type="button"
                                disabled={!!updatingId}
                                onClick={() => updateReturnStatus(ret._id, "refunded")}
                                className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50 cursor-pointer"
                              >
                                Confirm Refund Completed
                              </button>
                            ))}
                          {ret.status === "refunded" && (
                            <div className="inline-flex items-center gap-1.5 rounded-full bg-green-50 dark:bg-emerald-950/40 px-3 py-1.5 text-xs font-medium text-green-700 dark:text-emerald-300">
                              <CheckCircle2 className="h-3.5 w-3.5" /> Refund Completed
                            </div>
                          )}
                        </>
                      )}

                      {(ret.status === "requested" ||
                        ret.status === "approved" ||
                        ret.status === "picked_up") && (
                        <button
                          type="button"
                          disabled={!!updatingId}
                          onClick={() =>
                            openNoteModal({
                              title: `Reject ${isRepTab ? "Replacement" : "Return"} (#${orderLabel})`,
                              description: "Add an optional rejection reason shown to the customer.",
                              placeholder: "e.g., Item showed heavy usage / seal broken",
                              confirmLabel: "Reject Request",
                              confirmClass: "bg-red-600 hover:bg-red-700",
                              onConfirm: (note) => updateReturnStatus(ret._id, "rejected", note || undefined),
                            })
                          }
                          className="rounded-lg bg-red-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-700 disabled:opacity-50 cursor-pointer"
                        >
                          Reject
                        </button>
                      )}
                      {ret.status === "rejected" && (
                        <div className="inline-flex items-center gap-1.5 rounded-full bg-gray-100 dark:bg-slate-800 px-3 py-1.5 text-xs font-medium text-gray-700 dark:text-slate-300">
                          <XCircle className="h-3.5 w-3.5" /> Rejected
                        </div>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    );
  };

  const tabList: Array<{
    id: PostOrderTab;
    label: string;
    count: number;
    icon: React.ReactNode;
  }> = [
    { id: "refunds", label: "Refunds", count: refunds.length, icon: <RefreshCw className="w-3.5 h-3.5" /> },
    { id: "returns", label: "Returns", count: returnRefundRequests.length, icon: <RotateCcw className="w-3.5 h-3.5" /> },
    { id: "replacements", label: "Replacements", count: replacementRequests.length, icon: <Repeat2 className="w-3.5 h-3.5" /> },
    { id: "cancelled", label: "Cancelled", count: cancelledOrders.length, icon: <Ban className="w-3.5 h-3.5" /> },
  ];

  const meta = TAB_META[activeTab];

  return (
    <div>
      {/* Header */}
      <div className="flex flex-col xl:flex-row justify-between items-start xl:items-center gap-4 mb-6">
        <div>
          <h1 className="text-3xl font-bold text-gray-900 dark:text-white">{meta.title}</h1>
          <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">{meta.subtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex flex-wrap rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 p-1 text-xs font-bold gap-1">
            {tabList.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => switchTab(tab.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg cursor-pointer transition ${
                  activeTab === tab.id
                    ? "bg-orange-500 text-white shadow-xs"
                    : "text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-slate-700"
                }`}
              >
                {tab.icon}
                <span>{tab.label}</span>
                <span
                  className={`px-1.5 py-0.5 rounded-full text-[10px] ${
                    activeTab === tab.id
                      ? "bg-white/25 text-white"
                      : "bg-gray-100 dark:bg-slate-700 text-gray-700 dark:text-slate-200"
                  }`}
                >
                  {tab.count}
                </span>
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 px-3.5 py-2 text-xs font-semibold text-gray-700 dark:text-gray-200 hover:bg-gray-50 cursor-pointer"
          >
            <Download className="h-4 w-4" />
            Export CSV
          </button>

          <button
            type="button"
            onClick={fetchAllData}
            className="inline-flex items-center gap-1.5 rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 px-3.5 py-2 text-xs font-semibold text-gray-700 dark:text-gray-200 hover:bg-gray-50 cursor-pointer"
          >
            <RefreshCw className="h-4 w-4" />
            Refresh
          </button>
        </div>
      </div>

      {/* KPI Summary Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        {kpiCards.map((card) => (
          <div
            key={card.label}
            className="bg-white dark:bg-gray-800 p-5 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-700"
          >
            <p className="text-xs font-semibold text-gray-500 dark:text-gray-400">{card.label}</p>
            <p className={`mt-2 text-3xl font-bold ${card.cls}`}>{card.value}</p>
          </div>
        ))}
      </div>

      {/* Policy Guard Banner */}
      <div className="mb-5 rounded-2xl border border-blue-100 dark:border-blue-800/40 bg-blue-50/80 dark:bg-blue-950/30 px-4 py-3 flex flex-wrap items-center gap-2 text-xs text-slate-700 dark:text-slate-300">
        <ShieldCheck className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0" />
        <span>
          <strong>Simple Rule:</strong> Delivery se pehle <strong>Cancel</strong> (no OTP; prepaid orders → Cancellation Refund). Delivery ke baad 7-day <strong>Return</strong> ya <strong>Replacement</strong>. Replacement approve hone ke baad refund blocked rehta hai. Razorpay refunds <strong>processed</strong> confirm hone par hi completed mark hote hain (<strong>5–7 working days</strong>).
        </span>
      </div>

      {/* Search & Filters */}
      <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-100 dark:border-gray-700 p-4 mb-6">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
          <div className="relative md:col-span-2">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
            <input
              type="text"
              className="w-full rounded-lg border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-900 px-10 py-2.5 text-sm text-gray-900 dark:text-white focus:border-orange-500 focus:outline-none"
              placeholder="Search order #, customer name, email, mobile, product or reason..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="w-full rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 px-3 py-2.5 text-sm text-gray-900 dark:text-white focus:border-orange-500 focus:outline-none"
          >
            {statusFilterOptions.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>

          {activeTab === "refunds" ? (
            <select
              value={subFilter}
              onChange={(e) => setSubFilter(e.target.value)}
              className="w-full rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 px-3 py-2.5 text-sm text-gray-900 dark:text-white focus:border-orange-500 focus:outline-none"
            >
              <option value="all">All Refund Types</option>
              <option value="cancellation_refund">Cancellation Refunds</option>
              <option value="return_refund">Return Refunds</option>
            </select>
          ) : activeTab === "cancelled" ? (
            <select
              value={subFilter}
              onChange={(e) => setSubFilter(e.target.value)}
              className="w-full rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 px-3 py-2.5 text-sm text-gray-900 dark:text-white focus:border-orange-500 focus:outline-none"
            >
              <option value="all">All Payment Modes</option>
              <option value="prepaid">Prepaid (Razorpay / Wallet)</option>
              <option value="cod">Cash on Delivery (COD)</option>
            </select>
          ) : (
            <button
              type="button"
              onClick={() => {
                setSearchTerm("");
                setStatusFilter("all");
                setSubFilter("all");
              }}
              className="rounded-lg border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-900 px-3 py-2.5 text-xs font-semibold text-gray-700 dark:text-gray-200 hover:bg-gray-100 cursor-pointer"
            >
              Reset Filters
            </button>
          )}
        </div>
      </div>

      {/* Main Content Table */}
      <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-100 dark:border-gray-700 shadow-sm overflow-hidden">
        {loading ? (
          <div className="flex items-center justify-center min-h-[260px] px-6 py-16">
            <Loader2 className="h-10 w-10 animate-spin text-orange-500" />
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
                    <th className="px-4 py-4">Refund &amp; Order</th>
                    <th className="px-4 py-4">Customer</th>
                    <th className="px-4 py-4">Amount</th>
                    <th className="px-4 py-4">Status &amp; Gateway</th>
                    <th className="px-4 py-4">Reason</th>
                    <th className="px-4 py-4">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredRefunds.map((refund) => {
                    const methodInfo = getRefundMethodInfo(refund);
                    const orderLabel =
                      refund.orderId?.orderId ||
                      refund.orderNumber ||
                      refund.orderId?._id?.slice(-8) ||
                      "—";
                    return (
                      <tr
                        key={refund._id}
                        className="border-b border-gray-100 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-slate-800/40 align-top"
                      >
                        <td className="px-4 py-4">
                          <span
                            className={`inline-block px-2 py-0.5 rounded-md text-[10px] font-bold uppercase ${
                              refund.refundType === "cancellation_refund"
                                ? "bg-rose-100 text-rose-700 dark:bg-rose-950/50 dark:text-rose-300"
                                : "bg-orange-100 text-orange-700 dark:bg-orange-950/50 dark:text-orange-300"
                            }`}
                          >
                            {refund.refundType === "cancellation_refund"
                              ? "Cancellation Refund"
                              : "Return Refund"}
                          </span>
                          <div className="mt-1">
                            {refund.orderId?._id ? (
                              <Link
                                href={`/admin/orders?orderId=${refund.orderId._id}`}
                                className="inline-flex items-center gap-1 font-semibold text-orange-600 hover:underline text-xs"
                              >
                                #{orderLabel} <ExternalLink className="w-3 h-3" />
                              </Link>
                            ) : (
                              <span className="text-xs font-semibold">#{orderLabel}</span>
                            )}
                          </div>
                          {refund.returnId?.productName && (
                            <div className="text-xs text-gray-500 mt-0.5 truncate max-w-[160px]">
                              {refund.returnId.productName}
                            </div>
                          )}
                          <div className="text-[11px] text-gray-400 mt-0.5">
                            {formatDate(refund.createdAt)}
                          </div>
                        </td>
                        <td className="px-4 py-4">
                          {renderCustomerCell(
                            refund.userId?.username,
                            refund.userId?.email,
                            refund.userId?.mobile,
                            `Assalamu Alaikum ${refund.userId?.username || ""}! Update about your refund for Order #${orderLabel}.`
                          )}
                        </td>
                        <td className="px-4 py-4 font-bold text-gray-900 dark:text-white">
                          {formatCurrency(refund.amount, refund.currency)}
                        </td>
                        <td className="px-4 py-4">
                          <span
                            className={`inline-flex items-center rounded-full px-3 py-1 text-xs font-semibold ${refundStatusStyles[refund.status]}`}
                          >
                            {refundStatusLabels[refund.status]}
                          </span>
                          <div className="mt-1.5 space-y-0.5">
                            <span className={`inline-block rounded-md px-2 py-0.5 text-[10px] font-bold ${methodInfo.cls}`}>
                              {methodInfo.label}
                            </span>
                            {refund.gatewayRefundId && (
                              <div className="font-mono text-[10px] text-gray-500 dark:text-gray-400">
                                {refund.gatewayRefundId}
                                {refund.status === "processing" && refund.gatewayResponse?.status && (
                                  <span className="ml-1 text-blue-600 dark:text-blue-400 font-sans font-semibold">
                                    ({refund.gatewayResponse.status})
                                  </span>
                                )}
                              </div>
                            )}
                          </div>
                        </td>
                        <td className="px-4 py-4 max-w-[230px]">
                          <p className="text-xs font-medium text-gray-800 dark:text-gray-200">{refund.reason}</p>
                          {refund.notes && (
                            <p className="text-[11px] text-gray-500 mt-0.5 break-words">{refund.notes}</p>
                          )}
                        </td>
                        <td className="px-4 py-4 min-w-[175px]">
                          <div className="flex flex-col gap-1.5">
                            {(refund.status === "requested" || refund.status === "processing") && (
                              <>
                                {refund.status === "processing" &&
                                refund.gatewayRefundId?.startsWith("rfnd_") ? (
                                  <button
                                    type="button"
                                    disabled={!!updatingId}
                                    onClick={() => syncRefundFromGateway(refund._id)}
                                    className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50 cursor-pointer"
                                  >
                                    {updatingId === refund._id ? "Checking..." : "Check Razorpay Status"}
                                  </button>
                                ) : (
                                  <button
                                    type="button"
                                    disabled={!!updatingId}
                                    onClick={() => updateRefundStatus(refund._id, "processed")}
                                    className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50 cursor-pointer"
                                  >
                                    {updatingId === refund._id
                                      ? "Processing..."
                                      : refund.refundType === "cancellation_refund"
                                      ? "Approve & Send Refund"
                                      : "Mark Processed"}
                                  </button>
                                )}
                                <button
                                  type="button"
                                  disabled={!!updatingId}
                                  onClick={() =>
                                    openNoteModal({
                                      title: `Reject Refund (#${orderLabel})`,
                                      description: "Add a reason for rejecting/cancelling this refund.",
                                      placeholder: "Reason for rejection...",
                                      confirmLabel: "Reject Refund",
                                      confirmClass: "bg-red-600 hover:bg-red-700",
                                      onConfirm: (note) =>
                                        updateRefundStatus(refund._id, "cancelled", note || undefined),
                                    })
                                  }
                                  className="rounded-lg bg-red-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-700 disabled:opacity-50 cursor-pointer"
                                >
                                  Reject / Cancel
                                </button>
                              </>
                            )}
                            {refund.status === "failed" && (
                              <>
                                <div className="inline-flex items-center gap-1.5 rounded-full bg-red-50 px-3 py-1 text-xs font-medium text-red-700">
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
                              <div className="inline-flex items-center gap-1.5 rounded-full bg-green-50 dark:bg-emerald-950/40 px-3 py-1.5 text-xs font-medium text-green-700 dark:text-emerald-300">
                                <CheckCircle2 className="h-3.5 w-3.5" /> Completed
                              </div>
                            )}
                            {refund.status === "cancelled" && (
                              <div className="inline-flex items-center gap-1.5 rounded-full bg-gray-100 dark:bg-slate-800 px-3 py-1.5 text-xs font-medium text-gray-700 dark:text-slate-300">
                                <XCircle className="h-3.5 w-3.5" /> Cancelled
                              </div>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )
        ) : activeTab === "returns" ? (
          renderReturnOrReplacementTable(filteredReturns, false)
        ) : activeTab === "replacements" ? (
          renderReturnOrReplacementTable(filteredReplacements, true)
        ) : filteredCancelled.length === 0 ? (
          <div className="text-center px-6 py-16 text-gray-600 dark:text-gray-300">
            <Ban className="w-10 h-10 text-gray-300 mx-auto mb-2" />
            No cancelled orders found.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-separate border-spacing-0 text-left text-sm">
              <thead className="border-b border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-900 text-gray-600 dark:text-gray-300">
                <tr>
                  <th className="px-4 py-4">Order &amp; Cancelled By</th>
                  <th className="px-4 py-4">Customer</th>
                  <th className="px-4 py-4">Products &amp; Value</th>
                  <th className="px-4 py-4">Reason &amp; Date</th>
                  <th className="px-4 py-4">Payment &amp; Refund Status</th>
                  <th className="px-4 py-4">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredCancelled.map((order) => {
                  const cancelInfo = getCancellationInfo(order);
                  const orderLabel = order.orderId || order._id.slice(-8);
                  const customerName =
                    order.userId?.username ||
                    [order.shippingAddress?.firstName, order.shippingAddress?.lastName]
                      .filter(Boolean)
                      .join(" ") ||
                    order.guestAddress?.fullName ||
                    "Guest";
                  const customerEmail =
                    order.userId?.email ||
                    order.shippingAddress?.email ||
                    order.guestAddress?.email ||
                    "";
                  const customerMobile =
                    order.userId?.mobile ||
                    order.shippingAddress?.mobile ||
                    order.guestAddress?.mobileNumber ||
                    "";
                  const linkedRefund = refundByOrderId.get(order._id);
                  const isPrepaid = order.paymentMethod !== "cod";
                  const isPaidRefundable =
                    isPrepaid &&
                    (order.paymentStatus === "paid" ||
                      order.paymentStatus === "refunded" ||
                      Boolean(linkedRefund));
                  const cancelStage =
                    order.refundStatus === "refunded" ||
                    order.paymentStatus === "refunded" ||
                    linkedRefund?.status === "processed"
                      ? 3
                      : order.refundStatus === "processing" ||
                        linkedRefund?.status === "processing"
                      ? 2
                      : order.refundStatus === "failed" || linkedRefund?.status === "failed"
                      ? -1
                      : 1;

                  return (
                    <tr
                      key={order._id}
                      className="border-b border-gray-100 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-slate-800/40 align-top"
                    >
                      <td className="px-4 py-4">
                        <span
                          className={`inline-block px-2 py-0.5 rounded-md text-[10px] font-bold uppercase mb-1 ${
                            cancelInfo.actor === "admin"
                              ? "bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300"
                              : "bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300"
                          }`}
                        >
                          {cancelInfo.actor === "admin"
                            ? "By Admin"
                            : cancelInfo.actor === "customer"
                            ? "By Customer"
                            : "Cancelled"}
                        </span>
                        <div>
                          <Link
                            href={`/admin/orders?orderId=${order._id}`}
                            className="inline-flex items-center gap-1 font-semibold text-orange-600 hover:underline text-xs"
                          >
                            #{orderLabel} <ExternalLink className="w-3 h-3" />
                          </Link>
                        </div>
                        <div className="text-[11px] text-gray-400 mt-0.5">
                          Ordered: {formatDate(order.createdAt)}
                        </div>
                      </td>

                      <td className="px-4 py-4">
                        {renderCustomerCell(
                          customerName,
                          customerEmail,
                          customerMobile,
                          `Assalamu Alaikum ${customerName}! Regarding your cancelled Order #${orderLabel} on Sportify Kashmir.`
                        )}
                      </td>

                      <td className="px-4 py-4 max-w-[240px]">
                        <div className="space-y-0.5">
                          {(order.products || []).slice(0, 3).map((item, idx) => {
                            const pname =
                              typeof item.productId === "object"
                                ? item.productId?.name || "Sports Item"
                                : "Sports Item";
                            return (
                              <div key={idx} className="text-xs text-gray-800 dark:text-gray-200 truncate">
                                <span className="font-semibold">{pname}</span>{" "}
                                <span className="text-gray-500">×{item.quantity || 1}</span>
                              </div>
                            );
                          })}
                          {(order.products?.length || 0) > 3 && (
                            <div className="text-[11px] text-gray-400">
                              +{(order.products?.length || 0) - 3} more item(s)
                            </div>
                          )}
                        </div>
                        <div className="font-bold text-gray-900 dark:text-white mt-1">
                          {formatCurrency(order.orderValue || order.totalAmount || 0)}
                        </div>
                      </td>

                      <td className="px-4 py-4 max-w-[220px]">
                        <p className="text-xs font-medium text-gray-800 dark:text-gray-200">
                          {cancelInfo.reason || "No reason specified"}
                        </p>
                        <p className="text-[11px] text-gray-400 mt-0.5">
                          {formatDate(cancelInfo.cancelledAt || order.updatedAt)}
                        </p>
                      </td>

                      <td className="px-4 py-4 min-w-[215px]">
                        <span
                          className={`inline-block rounded-md px-2 py-0.5 text-[10px] font-bold uppercase ${
                            isPrepaid
                              ? "bg-indigo-50 text-indigo-700 dark:bg-indigo-950/50 dark:text-indigo-300"
                              : "bg-gray-100 text-gray-700 dark:bg-slate-800 dark:text-slate-300"
                          }`}
                        >
                          {order.transactionId?.startsWith("WALLET_")
                            ? "Sportify Wallet"
                            : isPrepaid
                            ? "Online / Razorpay"
                            : "COD (No Refund Needed)"}
                        </span>

                        {isPaidRefundable && (
                          <div className="mt-2 space-y-1">
                            <div className="flex flex-wrap items-center gap-1 text-[9px] font-bold">
                              <span className="px-1.5 py-0.5 rounded bg-rose-600 text-white">
                                Cancelled
                              </span>
                              <span className="text-gray-400">→</span>
                              <span
                                className={`px-1.5 py-0.5 rounded ${
                                  cancelStage === 3
                                    ? "bg-emerald-600 text-white"
                                    : cancelStage === -1
                                    ? "bg-red-600 text-white"
                                    : "bg-blue-600 text-white"
                                }`}
                              >
                                {cancelStage === -1 ? "Failed" : "Processing"}
                              </span>
                              <span className="text-gray-400">→</span>
                              <span
                                className={`px-1.5 py-0.5 rounded ${
                                  cancelStage === 3
                                    ? "bg-emerald-600 text-white"
                                    : "bg-gray-100 dark:bg-slate-800 text-gray-500"
                                }`}
                              >
                                Completed
                              </span>
                            </div>
                            {linkedRefund?.gatewayRefundId && (
                              <div className="font-mono text-[10px] text-gray-500">
                                {linkedRefund.gatewayRefundId}
                              </div>
                            )}
                          </div>
                        )}
                      </td>

                      <td className="px-4 py-4 min-w-[165px]">
                        <div className="flex flex-col gap-1.5">
                          {linkedRefund &&
                            (linkedRefund.status === "requested" ||
                              linkedRefund.status === "failed") && (
                              <button
                                type="button"
                                disabled={!!updatingId}
                                onClick={() => updateRefundStatus(linkedRefund._id, "processed")}
                                className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50 cursor-pointer"
                              >
                                {linkedRefund.status === "failed"
                                  ? "Retry Auto Refund"
                                  : "Approve & Send Refund"}
                              </button>
                            )}
                          {linkedRefund &&
                            linkedRefund.status === "processing" &&
                            linkedRefund.gatewayRefundId?.startsWith("rfnd_") && (
                              <button
                                type="button"
                                disabled={!!updatingId}
                                onClick={() => syncRefundFromGateway(linkedRefund._id)}
                                className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50 cursor-pointer"
                              >
                                Check Razorpay Status
                              </button>
                            )}
                          {linkedRefund?.status === "processed" && (
                            <div className="inline-flex items-center gap-1.5 rounded-full bg-green-50 dark:bg-emerald-950/40 px-3 py-1 text-xs font-medium text-green-700 dark:text-emerald-300">
                              <CheckCircle2 className="h-3.5 w-3.5" /> Refund Completed
                            </div>
                          )}
                          <Link
                            href={`/admin/orders/${order._id}`}
                            className="inline-flex items-center justify-center gap-1 rounded-lg border border-gray-200 dark:border-gray-700 px-3 py-1.5 text-xs font-semibold text-gray-700 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-slate-700"
                          >
                            View Order
                          </Link>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Optional Admin Note Modal */}
      {noteModal && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setNoteModal(null)}
        >
          <div
            className="bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-700 rounded-2xl max-w-md w-full shadow-2xl p-5 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="text-base font-bold text-gray-900 dark:text-white">{noteModal.title}</h3>
                <p className="text-xs text-gray-500 mt-0.5">{noteModal.description}</p>
              </div>
              <button
                type="button"
                onClick={() => setNoteModal(null)}
                className="p-1 rounded-lg hover:bg-gray-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <textarea
              rows={3}
              value={noteDraft}
              onChange={(e) => setNoteDraft(e.target.value)}
              placeholder={noteModal.placeholder}
              className="w-full rounded-xl border border-gray-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-gray-900 dark:text-white"
            />
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setNoteModal(null)}
                className="flex-1 py-2 rounded-xl border border-gray-300 dark:border-slate-700 text-xs font-bold text-gray-700 dark:text-gray-200 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={!!updatingId}
                onClick={async () => {
                  const fn = noteModal.onConfirm;
                  const note = noteDraft.trim();
                  setNoteModal(null);
                  await fn(note);
                }}
                className={`flex-1 py-2 rounded-xl text-white text-xs font-bold cursor-pointer disabled:opacity-50 ${noteModal.confirmClass}`}
              >
                {noteModal.confirmLabel}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
