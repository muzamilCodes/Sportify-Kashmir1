"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Package, Loader2, Calendar, IndianRupee, Truck, Clock, CheckCircle, XCircle, ChevronRight, Download, Trash2, RotateCcw, Star, ShieldCheck, KeyRound, RefreshCw, AlertCircle } from "lucide-react";
import toast from "react-hot-toast";
import { generateAndDownloadInvoice } from "@/lib/invoice";
import { resolveProductImage } from "@/lib/imageHelper";
import ProductImage from "@/components/ProductImage";
import { cachedJson } from "@/lib/clientCache";
import { getCancellationInfo, getOrderReturnPolicy, isProductReturnable, orderHasReturnableItems } from "@/lib/returnPolicy";
import RefundReturnModal from "@/components/RefundReturnModal";
import CancelOrderOtpModal from "@/components/CancelOrderOtpModal";

interface Order {
  _id: string;
  orderId?: string;
  invoiceNumber?: string;
  trackingId?: string;
  trackingLocation?: string;
  courierPartner?: string;
  products: Array<{
    productId?: any;
    quantity: number;
    price?: number;
    size?: string;
    color?: string;
    customName?: string;
    customizationFee?: number;
  }>;
  orderValue: number;
  subtotal?: number;
  discount?: number;
  couponCode?: string;
  shippingCharge?: number;
  codFee?: number;
  tax?: number;
  totalAmount?: number;
  orderStatus: string;
  paymentMethod?: string;
  paymentStatus?: string;
  refundStatus?: string;
  refundAmount?: number;
  deliveredAt?: string;
  statusHistory?: Array<{ status?: string; changedAt?: string; changedByRole?: string; note?: string }>;
  rejectionDetails?: {
    isRejected?: boolean;
    reason?: string;
    rejectedAt?: string;
    rejectedByRole?: string;
  };
  shippingAddress?: any;
  guestAddress?: any;
  createdAt: string;
  updatedAt?: string;
}

interface MyReturnSummary {
  _id: string;
  orderId?: { _id?: string } | string;
  type: string;
  status: string;
  refundAmount?: number;
  productName?: string;
}

export default function OrdersPage() {
  const router = useRouter();
  const [orders, setOrders] = useState<Order[]>([]);
  const [returnsByOrder, setReturnsByOrder] = useState<Record<string, MyReturnSummary[]>>({});
  const [refundOrder, setRefundOrder] = useState<Order | null>(null);
  const [cancelOtpOrder, setCancelOtpOrder] = useState<Order | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [currentUser, setCurrentUser] = useState<{ email?: string; username?: string; isAdmin?: boolean } | null>(null);

  const API_URL = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000").replace(/\/$/, "");

  const fetchOrders = async () => {
    const token = localStorage.getItem("token");
    if (!token) {
      router.push("/login");
      return;
    }
    try {
      const rawUser = localStorage.getItem("user");
      if (rawUser) {
        setCurrentUser(JSON.parse(rawUser));
      }
    } catch {
      // ignore malformed user JSON
    }
    setLoadError(null);
    setLoading(true);
    try {
      const [res, returnsRes] = await Promise.all([
        fetch(`${API_URL}/orders/user-orders`, {
          headers: { Authorization: `Bearer ${token}` },
        }),
        fetch(`${API_URL}/returns/my-returns`, {
          headers: { Authorization: `Bearer ${token}` },
        }).catch(() => null),
      ]);
      if (res.status === 401) {
        localStorage.removeItem("token");
        localStorage.removeItem("user");
        window.dispatchEvent(new Event("authUpdated"));
        toast.error("Session expired. Please sign in again to view your orders.");
        router.push("/login");
        return;
      }
      const data = await res.json().catch(() => null);
      if (!res.ok || !data) {
        setLoadError(data?.message || `Unable to load orders (HTTP ${res.status}).`);
        return;
      }
      if (returnsRes && returnsRes.ok) {
        const returnsJson = await returnsRes.json().catch(() => null);
        if (returnsJson?.success && Array.isArray(returnsJson.data)) {
          const grouped: Record<string, MyReturnSummary[]> = {};
          returnsJson.data.forEach((item: MyReturnSummary) => {
            const oid = typeof item.orderId === "object" ? item.orderId?._id : item.orderId;
            if (!oid) return;
            const key = String(oid);
            if (!grouped[key]) grouped[key] = [];
            grouped[key].push(item);
          });
          setReturnsByOrder(grouped);
        }
      }
      if (data.success && Array.isArray(data.data)) {
        let rawOrders = data.data;

        // Check if any order has unpopulated product
        const needsPopulation = rawOrders.some((ord: any) =>
          Array.isArray(ord.products) &&
          ord.products.some(
            (p: any) =>
              typeof p.productId === "string" ||
              !p.productId?.name ||
              (!p.productId?.productImgUrls && !p.productId?.images)
          )
        );

        if (needsPopulation) {
          try {
            const prodData = await cachedJson<any>(`${API_URL}/product/getAll`);
            const allProds = Array.isArray(prodData?.data)
              ? prodData.data
              : prodData?.data?.items || [];
            const prodMap = new Map(allProds.map((pr: any) => [String(pr._id), pr]));

            rawOrders = rawOrders.map((ord: any) => {
              if (Array.isArray(ord.products)) {
                const updatedProds = ord.products.map((p: any) => {
                  const prodId =
                    typeof p.productId === "string"
                      ? p.productId
                      : p.productId?._id
                      ? String(p.productId._id)
                      : "";
                  if (prodId && prodMap.has(prodId)) {
                    return { ...p, productId: prodMap.get(prodId) };
                  }
                  return p;
                });
                return { ...ord, products: updatedProds };
              }
              return ord;
            });
          } catch (e) {
            console.error("Failed to populate products in orders:", e);
          }
        }

        setOrders(rawOrders);
      } else {
        setLoadError(data?.message || "Could not load your orders.");
      }
    } catch (err) {
      setLoadError("Cannot reach the server right now. Please try again.");
      toast.error("Failed to load orders");
    } finally {
      setLoading(false);
    }
  };

  const [deletingId, setDeletingId] = useState<string | null>(null);

  const handleDeleteOrder = async (orderId: string, e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!confirm("Are you sure you want to permanently remove/delete this order from your account history?")) {
      return;
    }
    setDeletingId(orderId);
    const toastId = toast.loading("Removing order...");
    try {
      const token = localStorage.getItem("token");
      const res = await fetch(`${API_URL}/orders/delete/${orderId}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (data.success) {
        toast.success("Order removed successfully!", { id: toastId });
        setOrders((prev) => prev.filter((o) => o._id !== orderId));
      } else {
        toast.error(data.message || "Failed to remove order", { id: toastId });
      }
    } catch {
      toast.error("Failed to remove order", { id: toastId });
    } finally {
      setDeletingId(null);
    }
  };

  useEffect(() => {
    void fetchOrders();

    if (typeof window === "undefined") return;
    const token = localStorage.getItem("token");
    if (!token) return;

    let source: EventSource | null = null;
    try {
      source = new EventSource(`${API_URL}/orders/user-orders/stream?token=${encodeURIComponent(token)}`);
      source.addEventListener("order", (evt: MessageEvent) => {
        try {
          const updatedOrder = JSON.parse(evt.data) as Order;
          if (!updatedOrder?._id) return;
          setOrders((prev) => {
            const exists = prev.some((o) => o._id === updatedOrder._id);
            if (!exists) return [updatedOrder, ...prev];
            return prev.map((o) => (o._id === updatedOrder._id ? { ...o, ...updatedOrder } : o));
          });
        } catch {
          // Ignore malformed stream payload
        }
      });
    } catch {
      // Ignore SSE errors on unsupported clients
    }

    return () => {
      if (source) source.close();
    };
  }, [API_URL]);

  const normalizeStatus = (status: string) => {
    if (!status) return "pending";
    if (status === "processing") return "confirmed";
    return status.replace(/-/g, "_");
  };

  const getStatusIcon = (status: string) => {
    switch (normalizeStatus(status)) {
      case "pending": return <Clock className="w-4 h-4 text-yellow-500" />;
      case "confirmed": return <CheckCircle className="w-4 h-4 text-blue-500" />;
      case "shipped": return <Truck className="w-4 h-4 text-purple-500" />;
      case "out_for_delivery": return <Truck className="w-4 h-4 text-indigo-500" />;
      case "delivered": return <CheckCircle className="w-4 h-4 text-green-500" />;
      case "cancelled": return <XCircle className="w-4 h-4 text-red-500" />;
      default: return <Package className="w-4 h-4 text-gray-500" />;
    }
  };

  const getStatusColor = (status: string) => {
    switch (normalizeStatus(status)) {
      case "delivered": return "bg-green-100 text-green-700";
      case "cancelled": return "bg-red-100 text-red-700";
      case "shipped": return "bg-purple-100 text-purple-700";
      case "confirmed": return "bg-blue-100 text-blue-700";
      case "out_for_delivery": return "bg-indigo-100 text-indigo-700";
      default: return "bg-yellow-100 text-yellow-700";
    }
  };

  const getSafePrice = (val: any) => {
    const num = Number(val);
    return isNaN(num) ? 0 : num;
  };

  if (loading) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <Loader2 className="w-10 h-10 animate-spin text-orange-500" />
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="min-h-[60vh] flex flex-col items-center justify-center px-4 text-center">
        <div className="w-20 h-20 bg-rose-50 rounded-full flex items-center justify-center mb-4">
          <AlertCircle className="w-10 h-10 text-rose-500" />
        </div>
        <h2 className="text-2xl font-semibold text-gray-800">Could not load your orders</h2>
        <p className="text-gray-500 mt-2 max-w-md">{loadError}</p>
        <div className="flex flex-wrap items-center justify-center gap-3 mt-6">
          <button
            type="button"
            onClick={() => void fetchOrders()}
            className="inline-flex items-center gap-2 bg-orange-500 hover:bg-orange-600 text-white px-6 py-2.5 rounded-xl font-medium transition shadow-md cursor-pointer"
          >
            <RefreshCw className="w-4 h-4" /> Retry
          </button>
          <Link href="/login" className="border border-gray-300 text-gray-700 hover:bg-gray-50 px-5 py-2.5 rounded-xl font-medium transition">
            Sign In Again
          </Link>
        </div>
      </div>
    );
  }

  if (orders.length === 0) {
    return (
      <div className="min-h-[60vh] flex flex-col items-center justify-center px-4 text-center">
        <div className="w-24 h-24 bg-gray-100 rounded-full flex items-center justify-center mb-4">
          <Package className="w-12 h-12 text-gray-400" />
        </div>
        <h2 className="text-2xl font-semibold text-gray-700">No orders yet</h2>
        <p className="text-gray-500 mt-2">
          Looks like you haven&apos;t placed any order
          {currentUser?.email ? (
            <>
              {" "}under <strong className="text-gray-700">{currentUser.email}</strong>
            </>
          ) : null}
          .
        </p>
        {currentUser?.isAdmin && (
          <p className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2 mt-3 max-w-md">
            You are signed in with the <strong>Admin</strong> account. Customer orders appear under Admin Orders (or sign in with the customer account that placed the order).
          </p>
        )}
        <div className="flex flex-wrap items-center justify-center gap-3 mt-6">
          <Link href="/products" className="bg-orange-500 hover:bg-orange-600 text-white px-6 py-2.5 rounded-xl font-medium transition shadow-md">
            Start Shopping
          </Link>
          {currentUser?.isAdmin && (
            <Link href="/admin/orders" className="bg-gray-900 hover:bg-gray-800 text-white px-5 py-2.5 rounded-xl font-medium transition">
              Open Admin Orders
            </Link>
          )}
          <button
            type="button"
            onClick={() => void fetchOrders()}
            className="inline-flex items-center gap-1.5 border border-gray-300 text-gray-700 hover:bg-gray-50 px-4 py-2.5 rounded-xl font-medium transition cursor-pointer"
          >
            <RefreshCw className="w-4 h-4" /> Refresh
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100 py-6 sm:py-10 pb-24 md:pb-10 px-3 sm:px-6">
      <div className="max-w-5xl mx-auto">
        <div className="mb-6 sm:mb-8 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl sm:text-3xl md:text-4xl font-bold text-gray-800 flex items-center gap-2">
              📦 My Orders
            </h1>
            <p className="text-gray-500 mt-1">
              Track and manage all your orders &amp; download tax invoices
              {currentUser?.email ? ` • ${currentUser.email}` : ""}
            </p>
          </div>
          <button
            type="button"
            onClick={() => void fetchOrders()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-gray-200 bg-white hover:bg-gray-50 px-3.5 py-2 text-xs font-semibold text-gray-700 shadow-xs cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" /> Refresh
          </button>
        </div>

        <div className="space-y-5">
          {orders.map((order) => {
            const orderIdShort = order._id?.slice(-8) || "unknown";
            const orderDate = order.createdAt ? new Date(order.createdAt).toLocaleDateString("en-IN") : "N/A";
            const totalValue = getSafePrice(order.orderValue).toFixed(2);
            const firstProduct = order.products?.[0];
            const productObj = firstProduct?.productId;
            const productImage = resolveProductImage(productObj);
            const productName = typeof productObj === "object" ? productObj?.name || "Product" : "Product";
            const firstProductId = typeof productObj === "object" ? productObj?._id : typeof productObj === "string" ? productObj : "";
            const returnPolicy = getOrderReturnPolicy(order);
            const hasReturnableItems = orderHasReturnableItems(order.products);
            const orderReturns = returnsByOrder[order._id] || [];
            const activeReturn = orderReturns.find((r) => r.status !== "rejected") || orderReturns[0];
            const canRequestRefund =
              returnPolicy.isEligible &&
              hasReturnableItems &&
              !orderReturns.some((r) => r.status !== "rejected");
            const normalizedOrderStatus = normalizeStatus(order.orderStatus);
            // Simple rule: Before delivery = Cancel; after delivery = Return or Replacement (no Cancel)
            const canCancelOrderPreDelivery =
              !order.rejectionDetails?.isRejected &&
              normalizedOrderStatus !== "cancelled" &&
              normalizedOrderStatus !== "delivered" &&
              (normalizedOrderStatus === "pending" ||
                normalizedOrderStatus === "confirmed" ||
                normalizedOrderStatus === "processing" ||
                normalizedOrderStatus === "shipped" ||
                normalizedOrderStatus === "out_for_delivery");
            const isCancelledPrepaid =
              normalizedOrderStatus === "cancelled" &&
              order.paymentMethod !== "cod" &&
              (order.paymentStatus === "paid" ||
                order.paymentStatus === "refunded" ||
                (order.refundStatus && order.refundStatus !== "none"));
            const cancelRefundStage =
              order.refundStatus === "refunded" || order.paymentStatus === "refunded"
                ? 3
                : order.refundStatus === "processing" || order.refundStatus === "requested"
                ? 2
                : order.refundStatus === "failed"
                ? -1
                : 1;

            return (
              <div key={order._id} className="group bg-white rounded-2xl shadow-sm hover:shadow-lg transition-all duration-300 border border-gray-100 overflow-hidden">
                <div className="p-5 md:p-6">
                  {/* Header row */}
                  <div className="flex flex-wrap justify-between items-start gap-3 pb-4 border-b border-gray-100">
                    <div>
                      <div className="flex items-center gap-2 text-sm text-gray-500">
                        <span className="font-mono bg-gray-100 px-2 py-0.5 rounded">#{orderIdShort}</span>
                        <span className="flex items-center gap-1">
                          <Calendar className="w-3.5 h-3.5" /> {orderDate}
                        </span>
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="flex items-center gap-2 justify-end">
                        <IndianRupee className="w-4 h-4 text-orange-500" />
                        <span className="text-2xl font-bold text-orange-600">₹{totalValue}</span>
                      </div>
                      <div className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium mt-1 ${getStatusColor(order.orderStatus)}`}>
                        {getStatusIcon(order.orderStatus)}
                        <span className="capitalize">
                          {normalizeStatus(order.orderStatus) === "out_for_delivery"
                            ? "Out for Delivery"
                            : normalizeStatus(order.orderStatus) === "cancelled"
                            ? getCancellationInfo(order).label
                            : normalizeStatus(order.orderStatus)}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Product preview & Actions */}
                  {isCancelledPrepaid && (
                    <div className="mt-3 flex flex-wrap items-center gap-1.5 text-[11px] font-bold">
                      <span className="px-2 py-0.5 rounded-full bg-rose-600 text-white">
                        Cancelled
                      </span>
                      <span className="text-gray-400">→</span>
                      <span
                        className={`px-2 py-0.5 rounded-full ${
                          cancelRefundStage === 3
                            ? "bg-emerald-600 text-white"
                            : cancelRefundStage === -1
                            ? "bg-red-600 text-white"
                            : "bg-blue-600 text-white"
                        }`}
                      >
                        {cancelRefundStage === -1 ? "Refund Failed" : "Refund Processing"}
                      </span>
                      <span className="text-gray-400">→</span>
                      <span
                        className={`px-2 py-0.5 rounded-full ${
                          cancelRefundStage === 3
                            ? "bg-emerald-600 text-white"
                            : "bg-gray-100 text-gray-500"
                        }`}
                      >
                        Refund Completed
                      </span>
                    </div>
                  )}
                  {activeReturn && activeReturn.status !== "rejected" && (() => {
                    const isRep = activeReturn.type === "replacement";
                    const steps = isRep
                      ? [
                          { key: "requested", label: "Replacement Requested" },
                          { key: "approved", label: "Approved" },
                          { key: "received", label: "Old Product Received" },
                          { key: "replacement_shipped", label: "New Product Shipped" },
                          { key: "replaced", label: "Delivered" },
                        ]
                      : [
                          { key: "requested", label: "Return Requested" },
                          { key: "approved", label: "Return Approved" },
                          { key: "received", label: "Product Received" },
                          { key: "refund_processing", label: "Refund Processing" },
                          { key: "refunded", label: "Refund Completed" },
                        ];
                    const effectiveKey =
                      activeReturn.status === "picked_up" ? "approved" : activeReturn.status;
                    const activeIdx = Math.max(
                      0,
                      steps.findIndex((s) => s.key === effectiveKey)
                    );
                    return (
                      <div className="mt-3 flex flex-wrap items-center gap-1 text-[10px] font-bold">
                        {steps.map((step, i) => (
                          <span key={step.key} className="inline-flex items-center gap-1">
                            <span
                              className={`px-2 py-0.5 rounded-full ${
                                i < activeIdx || (i === activeIdx && activeIdx === steps.length - 1)
                                  ? "bg-emerald-600 text-white"
                                  : i === activeIdx
                                  ? isRep
                                    ? "bg-indigo-600 text-white"
                                    : "bg-blue-600 text-white"
                                  : "bg-gray-100 text-gray-500"
                              }`}
                            >
                              {step.label}
                            </span>
                            {i < steps.length - 1 && <span className="text-gray-400">→</span>}
                          </span>
                        ))}
                      </div>
                    );
                  })()}
                  <div className="flex items-center gap-4 mt-4 flex-wrap">
                    <div className="relative w-16 h-16 rounded-xl overflow-hidden bg-gray-100 dark:bg-gray-800 flex-shrink-0 border border-gray-200 dark:border-gray-700 flex items-center justify-center">
                      <ProductImage 
                        product={productObj} 
                        alt={productName} 
                        fill
                        className="w-full h-full object-contain p-1"
                      />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-medium text-gray-800 truncate">{productName}</p>
                      <p className="text-sm text-gray-500">{order.products?.length || 1} item(s)</p>
                      {(order.trackingId || order.trackingLocation) && (
                        <p className="text-xs text-orange-600 font-medium mt-0.5 truncate">
                          {order.trackingId ? `${order.trackingId} • ` : ""}
                          {order.trackingLocation || ""}
                        </p>
                      )}
                    </div>
                    <div className="flex items-center gap-2 w-full sm:w-auto justify-end pt-2 sm:pt-0 border-t sm:border-t-0 border-gray-100 flex-wrap">
                      {activeReturn ? (
                        <span
                          className={`inline-flex items-center gap-1 text-xs font-semibold px-3 py-1.5 rounded-full border ${
                            activeReturn.status === "refunded" || activeReturn.status === "replaced"
                              ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                              : activeReturn.status === "rejected"
                              ? "bg-rose-50 text-rose-700 border-rose-200"
                              : "bg-amber-50 text-amber-700 border-amber-200"
                          }`}
                        >
                          <RotateCcw className="w-3 h-3" />
                          <span className="capitalize">
                            {activeReturn.type}: {activeReturn.status.replace(/_/g, " ")}
                          </span>
                        </span>
                      ) : canRequestRefund ? (
                        <button
                          type="button"
                          onClick={() => setRefundOrder(order)}
                          className="flex items-center gap-1 text-xs font-semibold bg-emerald-50 hover:bg-emerald-600 text-emerald-700 hover:text-white px-3 py-2 rounded-full transition border border-emerald-200 cursor-pointer"
                          title={`7-Day Return Policy Active (${returnPolicy.remainingDays} days left)`}
                        >
                          <ShieldCheck className="w-3.5 h-3.5" />
                          <span>Return / Replacement ({returnPolicy.remainingDays}d left)</span>
                        </button>
                      ) : returnPolicy.isDelivered && !hasReturnableItems ? (
                        <span
                          className="inline-flex items-center gap-1 text-xs font-semibold px-3 py-1.5 rounded-full border bg-slate-100 text-slate-600 border-slate-200"
                          title="Items in this order are marked Not Returnable"
                        >
                          <span>Not Returnable</span>
                        </span>
                      ) : null}

                      {canCancelOrderPreDelivery && (
                        <button
                          type="button"
                          onClick={() => setCancelOtpOrder(order)}
                          className="flex items-center gap-1 text-xs font-semibold bg-rose-50 hover:bg-rose-600 text-rose-700 hover:text-white px-3 py-2 rounded-full transition border border-rose-200 cursor-pointer"
                          title="Cancel order"
                        >
                          <XCircle className="w-3.5 h-3.5" />
                          <span>Cancel Order</span>
                        </button>
                      )}

                      {normalizeStatus(order.orderStatus) === "delivered" && firstProductId && (
                        <Link
                          href={`/product/${firstProductId}#product-reviews`}
                          className="flex items-center gap-1 text-xs font-semibold bg-amber-50 hover:bg-amber-500 text-amber-700 hover:text-white px-3 py-2 rounded-full transition border border-amber-200"
                          title="Write a review for this product"
                        >
                          <Star className="w-3.5 h-3.5" />
                          <span>Review</span>
                        </Link>
                      )}

                      <button
                        type="button"
                        onClick={(e) => handleDeleteOrder(order._id, e)}
                        disabled={deletingId === order._id}
                        className="flex items-center gap-1 text-xs font-semibold bg-red-50 hover:bg-red-600 text-red-600 hover:text-white px-3 py-2 rounded-full transition border border-red-200 cursor-pointer disabled:opacity-50"
                        title="Remove/Delete order from history"
                      >
                        {deletingId === order._id ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Trash2 className="w-3.5 h-3.5" />
                        )}
                        <span>Remove</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => generateAndDownloadInvoice(order as any)}
                        className="flex items-center gap-1 text-xs font-semibold bg-orange-50 hover:bg-orange-100 text-orange-600 px-3.5 py-2 rounded-full transition border border-orange-200 cursor-pointer"
                        title="Download Tax Invoice Receipt"
                      >
                        <Download className="w-3.5 h-3.5" /> Invoice
                      </button>
                      <Link href={`/orders/${order._id}`}>
                        <button className="flex items-center gap-1 text-xs sm:text-sm bg-orange-600 hover:bg-orange-700 text-white px-4 py-2 rounded-full transition font-bold cursor-pointer shadow-xs">
                          <Truck className="w-3.5 h-3.5" /> Track Live <ChevronRight className="w-4 h-4" />
                        </button>
                      </Link>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <RefundReturnModal
        isOpen={Boolean(refundOrder)}
        onClose={() => setRefundOrder(null)}
        order={
          refundOrder
            ? {
                ...refundOrder,
                products: (refundOrder.products || []).filter((item) =>
                  isProductReturnable(item?.productId)
                ),
              }
            : null
        }
        onSuccess={() => {
          void fetchOrders();
        }}
      />

      <CancelOrderOtpModal
        isOpen={Boolean(cancelOtpOrder)}
        onClose={() => setCancelOtpOrder(null)}
        order={cancelOtpOrder}
        onSuccess={() => {
          void fetchOrders();
        }}
      />
    </div>
  );
}
