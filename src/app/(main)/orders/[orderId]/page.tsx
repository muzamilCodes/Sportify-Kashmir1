"use client";

import { useParams, useRouter } from "next/navigation";
import { useState, useEffect } from "react";
import Link from "next/link";
import {
  CheckCircle,
  Package,
  Truck,
  Calendar,
  MapPin,
  Phone,
  Share2,
  Download,
  Home,
  Clock,
  Shield,
  ChevronRight,
  Loader2,
  XCircle,
  AlertCircle,
  Trash2,
  RotateCcw,
  RefreshCw,
  ShieldCheck,
  Star,
  KeyRound,
  ExternalLink,
} from "lucide-react";
import toast from "react-hot-toast";
import { generateAndDownloadInvoice } from "@/lib/invoice";
import { resolveProductImage } from "@/lib/imageHelper";
import ProductImage from "@/components/ProductImage";
import LiveOrderTracker, { LiveOrder } from "@/components/LiveOrderTracker";
import { cachedJson } from "@/lib/clientCache";
import { getCancellationInfo, getOrderReturnPolicy, isProductReturnable, orderHasReturnableItems } from "@/lib/returnPolicy";
import RefundReturnModal from "@/components/RefundReturnModal";
import CancelOrderOtpModal from "@/components/CancelOrderOtpModal";

interface Order {
  _id: string;
  orderId?: string;
  invoiceNumber?: string;
  trackingId?: string;
  courierPartner?: string;
  trackingLocation?: string;
  shiprocket?: {
    awbCode?: string;
    courierName?: string;
    trackingUrl?: string;
    lastStatus?: string;
  };
  estimatedDeliveryAt?: string;
  deliveredAt?: string;
  orderValue: number;
  subtotal?: number;
  discount?: number;
  couponCode?: string;
  shippingCharge?: number;
  codFee?: number;
  tax?: number;
  totalAmount?: number;
  paymentMethod: string;
  paymentStatus?: string;
  refundStatus?: string;
  refundAmount?: number;
  orderStatus: string;
  createdAt: string;
  updatedAt?: string;
  estimatedDelivery?: string;
  statusHistory?: Array<{
    status: string;
    changedAt?: string;
    changedByRole?: string;
    note?: string;
  }>;
  shippingAddress?: {
    firstName: string;
    lastName: string;
    street: string;
    city: string;
    state: string;
    pincode: string;
    mobile: string;
  };
  guestAddress?: {
    fullName: string;
    mobileNumber: string;
    email: string;
    street: string;
    city: string;
    state: string;
    postalCode: string;
  };
  rejectionDetails?: {
    isRejected?: boolean;
    rejectedAt?: string;
    reason?: string;
    rejectedWithOtp?: boolean;
    rejectedByRole?: string;
  };
  products: Array<{
    productId?: {
      _id?: string;
      name: string;
      price: number;
      discount?: number;
      productImgUrls: string[];
      returnPolicy?: string;
    };
    quantity: number;
    price?: number;
    size?: string;
    color?: string;
    customName?: string;
    customizationFee?: number;
  }>;
}

interface OrderReturnEntry {
  _id: string;
  type: string;
  status: string;
  productName?: string;
  reason?: string;
  refundAmount?: number;
  adminNote?: string;
  createdAt?: string;
}

export default function OrderDetailPage() {
  const { orderId } = useParams();
  const router = useRouter();
  const [order, setOrder] = useState<Order | null>(null);
  const [orderReturns, setOrderReturns] = useState<OrderReturnEntry[]>([]);
  const [showRefundModal, setShowRefundModal] = useState(false);
  const [showCancelOtpModal, setShowCancelOtpModal] = useState(false);
  const [loading, setLoading] = useState(true);
  const [cancelling, setCancelling] = useState(false);
  const [removing, setRemoving] = useState(false);
  const [reordering, setReordering] = useState(false);
  const [recommendedProducts, setRecommendedProducts] = useState<any[]>([]);

  const handleReorder = async () => {
    if (!order?.products?.length) return;
    const token = localStorage.getItem("token");
    if (!token) {
      toast.error("Please login to reorder");
      router.push("/login");
      return;
    }
    setReordering(true);
    let added = 0;
    try {
      for (const item of order.products) {
        const pid = typeof item.productId === "object" ? (item.productId as any)?._id : item.productId;
        if (!pid) continue;
        const res = await fetch(`${API_URL}/cart/addtoCart/${pid}`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ quantity: Math.max(1, Number(item.quantity || 1)) }),
        });
        const json = await res.json().catch(() => null);
        if (res.ok && json?.success) added++;
      }
      window.dispatchEvent(new Event("cartUpdated"));
      if (added > 0) {
        toast.success(`Added ${added} item(s) to cart for reorder`);
        router.push("/cart");
      } else {
        toast.error("Items from this order are currently unavailable");
      }
    } catch {
      toast.error("Could not reorder items right now");
    } finally {
      setReordering(false);
    }
  };

  const API_URL = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000").replace(/\/$/, "");

  const fetchOrder = async () => {
    try {
      const token = localStorage.getItem("token");
      if (!token) {
        router.push("/login");
        return;
      }
      const [res, returnsRes] = await Promise.all([
        fetch(`${API_URL}/orders/fetchOrderById/${orderId}`, {
          headers: { Authorization: `Bearer ${token}` },
        }),
        fetch(`${API_URL}/returns/my-returns`, {
          headers: { Authorization: `Bearer ${token}` },
        }).catch(() => null),
      ]);
      const data = await res.json();
      if (returnsRes && returnsRes.ok) {
        const returnsJson = await returnsRes.json().catch(() => null);
        if (returnsJson?.success && Array.isArray(returnsJson.data) && data?.data?._id) {
          const matching = returnsJson.data.filter((item: any) => {
            const oid = typeof item.orderId === "object" ? item.orderId?._id : item.orderId;
            return String(oid) === String(data.data._id);
          });
          setOrderReturns(matching);
        }
      }
      if (data.success && data.data) {
        let orderData = data.data;

        // Check if any product in order is unpopulated
        if (
          Array.isArray(orderData.products) &&
          orderData.products.some(
            (p: any) =>
              typeof p.productId === "string" ||
              !p.productId?.name ||
              (!p.productId?.productImgUrls && !p.productId?.images)
          )
        ) {
          try {
            const prodData = await cachedJson<any>(`${API_URL}/product/getAll`);
            const allProds = Array.isArray(prodData?.data)
              ? prodData.data
              : prodData?.data?.items || [];
            const prodMap = new Map(allProds.map((pr: any) => [String(pr._id), pr]));

            const updatedProds = orderData.products.map((p: any) => {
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
            orderData = { ...orderData, products: updatedProds };
          } catch (e) {
            console.error("Failed to populate products in order details:", e);
          }
        }

        const orderDate = new Date(orderData.createdAt);
        const deliveryDate = new Date(orderDate);
        deliveryDate.setDate(orderDate.getDate() + 4);
        setOrder({
          ...orderData,
          estimatedDelivery: deliveryDate.toLocaleDateString("en-IN", {
            weekday: "long",
            year: "numeric",
            month: "long",
            day: "numeric",
          }),
        });
      } else {
        toast.error("Order not found");
      }
    } catch (error) {
      console.error("Error fetching order:", error);
      toast.error("Failed to load order");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (typeof window !== "undefined" && orderId) {
      try {
        const cached = sessionStorage.getItem(`sportify_recent_order_${String(orderId)}`);
        if (cached) {
          setOrder(JSON.parse(cached));
          setLoading(false);
        }
      } catch {
        // Ignore stale cache
      }
    }

    void fetchOrder();

    void cachedJson<any>(`${API_URL}/product/getAll`)
      .then((data) => {
        if (data?.success && data.data) {
          const list = Array.isArray(data.data) ? data.data : data.data.items || [];
          setRecommendedProducts(list.slice(0, 4));
        }
      })
      .catch(console.error);
  }, [orderId]);

  const cancelOrder = async () => {
    if (!confirm("Are you sure you want to cancel this order?")) return;
    setCancelling(true);
    try {
      const token = localStorage.getItem("token");
      const res = await fetch(
        `${API_URL}/orders/cancelled/${orderId}`,
        { method: "PUT", headers: { Authorization: `Bearer ${token}` } }
      );
      const data = await res.json();
      if (data.success) {
        toast.success("Order cancelled successfully!");
        fetchOrder();
      } else {
        toast.error(data.message || "Failed to cancel order");
      }
    } catch (error) {
      toast.error("Something went wrong");
    } finally {
      setCancelling(false);
    }
  };

  const handleRemoveOrder = async () => {
    if (!confirm("Are you sure you want to permanently remove/delete this order from your history?")) return;
    setRemoving(true);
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
        router.push("/orders");
      } else {
        toast.error(data.message || "Failed to remove order", { id: toastId });
      }
    } catch (error) {
      toast.error("Failed to remove order", { id: toastId });
    } finally {
      setRemoving(false);
    }
  };

  const downloadInvoice = () => {
    if (!order) return;
    generateAndDownloadInvoice(order as any);
    toast.success("Invoice opened — select Save as PDF to download");
  };

  const shareOrder = () => {
    if (navigator.share) {
      navigator.share({
        title: "Order Details - Sportify Kashmir",
        text: `Order #${order?._id?.slice(-8)} | Total: ₹${order?.orderValue?.toFixed(2)}`,
        url: window.location.href,
      });
    } else {
      navigator.clipboard.writeText(window.location.href);
      toast.success("Link copied!");
    }
  };

  const getCustomerName = (order: Order | null) => {
    if (!order) return "Customer";
    if (order.shippingAddress?.firstName)
      return `${order.shippingAddress.firstName} ${order.shippingAddress.lastName || ""}`.trim();
    if (order.guestAddress?.fullName) return order.guestAddress.fullName;
    return "Guest User";
  };

  const getCustomerPhone = (order: Order | null) => {
    if (!order) return "";
    if (order.shippingAddress?.mobile) return order.shippingAddress.mobile;
    if (order.guestAddress?.mobileNumber) return order.guestAddress.mobileNumber;
    return "";
  };

  const getAddress = (order: Order | null) => {
    if (!order) return { street: "", city: "", state: "", pincode: "" };
    if (order.shippingAddress) {
      return {
        street: order.shippingAddress.street,
        city: order.shippingAddress.city,
        state: order.shippingAddress.state,
        pincode: order.shippingAddress.pincode,
      };
    }
    if (order.guestAddress) {
      return {
        street: order.guestAddress.street,
        city: order.guestAddress.city,
        state: order.guestAddress.state,
        pincode: order.guestAddress.postalCode,
      };
    }
    return { street: "", city: "", state: "", pincode: "" };
  };

  const normalizeStatus = (status?: string) => {
    if (!status) return "pending";
    if (status === "processing") return "confirmed";
    return status.replace(/-/g, "_");
  };

  const getStatusLabel = (status?: string) => {
    const normalized = normalizeStatus(status);
    if (normalized === "out_for_delivery") return "Out for Delivery";
    return normalized.replace(/_/g, " ");
  };

  const canCancel = () => {
    const status = normalizeStatus(order?.orderStatus);
    return status === "pending" || status === "confirmed";
  };

  const canCancelWithOtp = () => {
    const status = normalizeStatus(order?.orderStatus);
    if (order?.rejectionDetails?.isRejected || status === "cancelled" || status === "delivered") {
      return false;
    }
    return status === "shipped" || status === "out_for_delivery";
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="w-12 h-12 animate-spin text-orange-500" />
      </div>
    );
  }

  if (!order) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center">
        <AlertCircle className="w-16 h-16 text-red-400 mb-4" />
        <h2 className="text-2xl font-bold text-gray-700">Order Not Found</h2>
        <Link href="/orders" className="mt-4 text-orange-500 hover:underline">
          ← Back to My Orders
        </Link>
      </div>
    );
  }

  const statusSteps = ["pending", "confirmed", "shipped", "out_for_delivery", "delivered"];
  const currentStep = statusSteps.indexOf(normalizeStatus(order.orderStatus));
  const progressStep = currentStep < 0 ? 0 : currentStep;
  const returnPolicy = getOrderReturnPolicy(order);
  const hasReturnableItems = orderHasReturnableItems(order.products);
  const hasActiveReturnOrRefund = orderReturns.some((r) => r.status !== "rejected");

  return (
    <div className="min-h-screen bg-gradient-to-b from-gray-50 to-white py-8 px-4">
      <div className="max-w-5xl mx-auto">
        {/* Header with back button */}
        <div className="flex justify-between items-center mb-6">
          <Link
            href="/orders"
            className="inline-flex items-center text-gray-600 hover:text-gray-900 font-medium text-sm"
          >
            ← Back to Orders
          </Link>
          <div className="flex flex-wrap gap-2">
            <a
              href={`https://wa.me/919682645127?text=${encodeURIComponent(`Assalamu Alaikum Sportify Kashmir! Please send tracking & SMS/WhatsApp delivery updates for Order #${order.orderId || order._id.slice(-8)} (Status: ${getStatusLabel(order.orderStatus)}${order.trackingId ? `, Tracking ID: ${order.trackingId}` : ""}).`)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#15803D] hover:bg-green-700 text-white text-xs font-semibold transition"
            >
              WhatsApp Tracking Updates
            </a>
            <button
              onClick={downloadInvoice}
              className="flex items-center gap-1 px-3 py-1.5 rounded-lg border border-orange-200 bg-orange-50 text-orange-600 hover:bg-orange-100 text-xs font-semibold transition cursor-pointer"
              title="Download Tax Invoice"
            >
              <Download className="w-4 h-4" /> Download Invoice
            </button>
            <button
              onClick={shareOrder}
              className="p-2 text-gray-500 hover:text-gray-700 rounded-lg border cursor-pointer"
              title="Share Order"
            >
              <Share2 className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Main Card */}
        <div className="bg-white rounded-2xl shadow-sm border overflow-hidden">
          {/* Order Header */}
          <div className="p-6 border-b bg-gradient-to-r from-orange-50 to-white">
            <div className="flex flex-wrap justify-between items-start gap-4">
              <div>
                <h1 className="text-2xl font-bold text-gray-800">
                  Order #{order._id.slice(-8)}
                </h1>
                <p className="text-gray-500 text-sm mt-1 flex items-center gap-1">
                  <Calendar className="w-4 h-4" /> Placed on{" "}
                  {new Date(order.createdAt).toLocaleDateString("en-IN", {
                    day: "numeric",
                    month: "short",
                    year: "numeric",
                  })}
                </p>
              </div>
              <div className="text-right">
                <div
                  className={`px-3 py-1.5 rounded-full text-sm font-medium capitalize inline-flex items-center gap-1 ${
                    normalizeStatus(order.orderStatus) === "delivered"
                      ? "bg-green-100 text-green-700"
                      : normalizeStatus(order.orderStatus) === "cancelled"
                      ? "bg-red-100 text-red-700"
                      : normalizeStatus(order.orderStatus) === "shipped"
                      ? "bg-purple-100 text-purple-700"
                      : normalizeStatus(order.orderStatus) === "confirmed"
                      ? "bg-blue-100 text-blue-700"
                      : normalizeStatus(order.orderStatus) === "out_for_delivery"
                      ? "bg-indigo-100 text-indigo-700"
                      : "bg-yellow-100 text-yellow-700"
                  }`}
                >
                  {normalizeStatus(order.orderStatus) === "delivered" && <CheckCircle className="w-4 h-4" />}
                  {normalizeStatus(order.orderStatus) === "shipped" && <Truck className="w-4 h-4" />}
                  {normalizeStatus(order.orderStatus) === "confirmed" && <CheckCircle className="w-4 h-4" />}
                  {normalizeStatus(order.orderStatus) === "pending" && <Clock className="w-4 h-4" />}
                  {normalizeStatus(order.orderStatus) === "out_for_delivery" && <Truck className="w-4 h-4" />}
                  {normalizeStatus(order.orderStatus) === "cancelled" && <XCircle className="w-4 h-4" />}
                  {getStatusLabel(order.orderStatus)}
                </div>
                <div className="mt-2 text-xl font-bold text-orange-600">
                  ₹{order.orderValue?.toFixed(2)}
                </div>
              </div>
            </div>
          </div>

          {/* Cancellation Banner (distinct Customer vs Admin; no OTP kept or displayed) */}
          {(() => {
            const cancelInfo = getCancellationInfo(order);
            if (!cancelInfo.isCancelled) return null;
            const isCustomer = cancelInfo.actor === "customer";
            const isAdmin = cancelInfo.actor === "admin";
            return (
              <div
                className={`m-6 p-4 rounded-xl border flex items-start gap-3 ${
                  isAdmin
                    ? "bg-amber-50 border-amber-200"
                    : "bg-red-50 border-red-200"
                }`}
              >
                <AlertCircle
                  className={`w-5 h-5 mt-0.5 shrink-0 ${
                    isAdmin ? "text-amber-700" : "text-red-600"
                  }`}
                />
                <div className="text-sm">
                  <p
                    className={`font-bold ${
                      isAdmin ? "text-amber-900" : "text-red-900"
                    }`}
                  >
                    {cancelInfo.label}
                  </p>
                  <p
                    className={`mt-1 ${
                      isAdmin ? "text-amber-800" : "text-red-700"
                    }`}
                  >
                    {isCustomer
                      ? "You cancelled this order."
                      : isAdmin
                      ? "This order was cancelled by the admin."
                      : "This order has been cancelled."}
                  </p>
                  {cancelInfo.reason && (
                    <p
                      className={`text-xs mt-1 ${
                        isAdmin ? "text-amber-800" : "text-red-800"
                      }`}
                    >
                      <strong>Reason:</strong> {cancelInfo.reason}
                    </p>
                  )}
                  {cancelInfo.cancelledAt && (
                    <p
                      className={`text-xs mt-0.5 ${
                        isAdmin ? "text-amber-600" : "text-red-500"
                      }`}
                    >
                      Date: {new Date(cancelInfo.cancelledAt).toLocaleString()}
                    </p>
                  )}

                  {order.paymentMethod !== "cod" &&
                    (order.paymentStatus === "paid" ||
                      order.paymentStatus === "refunded" ||
                      (order.refundStatus && order.refundStatus !== "none")) && (
                      <div className="mt-3 pt-3 border-t border-black/10 space-y-2">
                        <p className="text-xs font-bold uppercase tracking-wider text-gray-800">
                          Cancellation Refund Status
                        </p>
                        <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-bold">
                          <span className="px-2.5 py-1 rounded-full bg-rose-600 text-white">
                            1. Cancelled
                          </span>
                          <span className="text-gray-400">→</span>
                          <span
                            className={`px-2.5 py-1 rounded-full ${
                              order.refundStatus === "refunded" || order.paymentStatus === "refunded"
                                ? "bg-emerald-600 text-white"
                                : order.refundStatus === "failed"
                                ? "bg-red-600 text-white"
                                : "bg-blue-600 text-white"
                            }`}
                          >
                            {order.refundStatus === "failed"
                              ? "2. Refund Failed"
                              : "2. Refund Processing"}
                          </span>
                          <span className="text-gray-400">→</span>
                          <span
                            className={`px-2.5 py-1 rounded-full ${
                              order.refundStatus === "refunded" || order.paymentStatus === "refunded"
                                ? "bg-emerald-600 text-white"
                                : "bg-gray-200 text-gray-600"
                            }`}
                          >
                            3. Refund Completed
                          </span>
                        </div>
                        <p className="text-xs text-gray-700">
                          {order.refundStatus === "refunded" || order.paymentStatus === "refunded"
                            ? "Refund completed via original payment method (Razorpay: 5–7 working days; Sportify Pay Wallet: instant)."
                            : order.refundStatus === "failed"
                            ? "Refund initiation encountered an issue. Our team is retrying — contact +91 9682645127 if needed."
                            : order.refundStatus === "processing"
                            ? "Your cancellation refund is processing and will reach your original payment account in 5–7 working days."
                            : "Your cancellation refund is awaiting admin approval. Once approved, Razorpay refunds credit in 5–7 working days."}
                        </p>
                      </div>
                    )}
                </div>
              </div>
            );
          })()}

          {/* Live Real-Time Product & Order Tracker (SSE + Fallback) */}
          <div className="p-6 border-b space-y-3">
            <LiveOrderTracker
              orderId={String(order._id || orderId)}
              initialOrder={order as any}
              onOrderUpdate={(updated: LiveOrder) =>
                setOrder((prev) => (prev ? { ...prev, ...updated } : (updated as any)))
              }
              showProducts
              showHistory
            />
            {(order.shiprocket?.awbCode || order.shiprocket?.trackingUrl) && (
              <div className="rounded-xl bg-orange-50 border border-orange-200 p-3.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="text-gray-800">
                  <span className="font-bold">
                    {order.shiprocket?.courierName || order.courierPartner || "Shiprocket Courier"}
                  </span>
                  {order.shiprocket?.awbCode && (
                    <span className="ml-2 font-mono text-gray-600">
                      AWB: {order.shiprocket.awbCode}
                    </span>
                  )}
                </div>
                <a
                  href={
                    order.shiprocket?.trackingUrl ||
                    `https://shiprocket.co/tracking/${encodeURIComponent(order.shiprocket?.awbCode || "")}`
                  }
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-orange-600 hover:bg-orange-700 text-white font-bold"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>Track Live</span>
                </a>
              </div>
            )}
          </div>

          {/* Two column info */}
          <div className="p-6 grid md:grid-cols-2 gap-6 border-b">
            <div className="bg-gray-50 p-4 rounded-xl">
              <h3 className="font-semibold flex items-center gap-2 text-gray-700 mb-2">
                <MapPin className="w-4 h-4 text-orange-500" /> Shipping Address
              </h3>
              <div className="text-gray-600 text-sm space-y-1">
                <p className="font-medium">{getCustomerName(order)}</p>
                <p>{getAddress(order).street}</p>
                <p>
                  {getAddress(order).city}, {getAddress(order).state} - {getAddress(order).pincode}
                </p>
                <p className="flex items-center gap-1">
                  <Phone className="w-3 h-3" /> {getCustomerPhone(order)}
                </p>
              </div>
            </div>
            <div className="bg-gray-50 p-4 rounded-xl">
              <h3 className="font-semibold flex items-center gap-2 text-gray-700 mb-2">
                <Shield className="w-4 h-4 text-orange-500" /> Payment Information
              </h3>
              <p className="text-gray-600 text-sm">
                Method: {order.paymentMethod === "cod" ? "Cash on Delivery" : "Online Payment"}
              </p>
              <p className="text-gray-600 text-sm">
                Status:{" "}
                <span className="font-medium text-green-600">
                  {order.paymentStatus === "refunded"
                    ? "Refunded"
                    : order.paymentMethod === "cod"
                    ? order.paymentStatus === "paid"
                      ? "Paid"
                      : "Pending"
                    : "Paid"}
                </span>
              </p>
              {order.refundStatus && order.refundStatus !== "none" && (
                <p className="text-gray-600 text-sm mt-1">
                  Refund Status:{" "}
                  <span className="font-semibold capitalize text-orange-600">
                    {order.refundStatus}
                    {order.refundAmount ? ` (₹${Number(order.refundAmount).toLocaleString("en-IN")})` : ""}
                  </span>
                </p>
              )}
            </div>
          </div>

          {/* 7-Day Return & Refund Policy + Product Reviews Section */}
          {(returnPolicy.isDelivered || orderReturns.length > 0) && (
            <div className="p-6 border-b space-y-4 bg-white">
              {returnPolicy.isEligible && hasReturnableItems && !hasActiveReturnOrRefund && (
                <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <ShieldCheck className="w-5 h-5 text-emerald-600 mt-0.5 shrink-0" />
                    <div className="text-sm">
                      <p className="font-bold text-emerald-900">
                        7-Day Return &amp; Refund Policy Active ({returnPolicy.remainingDays}{" "}
                        {returnPolicy.remainingDays === 1 ? "day" : "days"} left)
                      </p>
                      <p className="text-xs text-emerald-700 mt-0.5">
                        Delivered on{" "}
                        {returnPolicy.deliveredAt?.toLocaleDateString("en-IN", {
                          day: "numeric",
                          month: "short",
                          year: "numeric",
                        })}
                        {returnPolicy.deadlineAt
                          ? ` • Eligible until ${returnPolicy.deadlineAt.toLocaleDateString("en-IN", {
                              day: "numeric",
                              month: "short",
                              year: "numeric",
                            })}`
                          : ""}
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setShowRefundModal(true)}
                      className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-xs transition cursor-pointer"
                    >
                      <RefreshCw className="w-4 h-4" />
                      <span>Return / Replacement</span>
                    </button>
                  </div>
                </div>
              )}

              {returnPolicy.isDelivered && !hasReturnableItems && orderReturns.length === 0 && (
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 flex items-start gap-3">
                  <AlertCircle className="w-5 h-5 text-slate-500 mt-0.5 shrink-0" />
                  <div className="text-sm">
                    <p className="font-semibold text-slate-800">Not Return Policy</p>
                    <p className="text-xs text-slate-600 mt-0.5">
                      Items in this order are marked as Non-Returnable and are not eligible for return or refund.
                    </p>
                  </div>
                </div>
              )}

              {returnPolicy.isExpired && hasReturnableItems && orderReturns.length === 0 && (
                <div className="rounded-xl border border-gray-200 bg-gray-50 p-4 flex items-start gap-3">
                  <Clock className="w-5 h-5 text-gray-500 mt-0.5 shrink-0" />
                  <div className="text-sm">
                    <p className="font-semibold text-gray-800">
                      7-Day Return &amp; Refund Window Closed
                    </p>
                    <p className="text-xs text-gray-600 mt-0.5">
                      Your 7-day return policy ended on{" "}
                      {returnPolicy.deadlineAt
                        ? returnPolicy.deadlineAt.toLocaleDateString("en-IN", {
                            day: "numeric",
                            month: "short",
                            year: "numeric",
                          })
                        : "an earlier date"}
                      . Refunds are no longer applicable for this order.
                    </p>
                  </div>
                </div>
              )}

              {orderReturns.length > 0 && (
                <div className="space-y-3">
                  <h3 className="text-sm font-bold text-gray-900 flex items-center gap-1.5">
                    <RefreshCw className="w-4 h-4 text-orange-500" />
                    Return &amp; Replacement Requests
                  </h3>
                  {orderReturns.map((ret) => {
                    const isRep = ret.type === "replacement";
                    const pipeline = isRep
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
                    const effectiveKey = ret.status === "picked_up" ? "approved" : ret.status;
                    const activeIdx = pipeline.findIndex((s) => s.key === effectiveKey);
                    const isRejected = ret.status === "rejected";
                    const replacementApproved =
                      isRep &&
                      ["approved", "received", "replacement_shipped", "replaced"].includes(ret.status);

                    return (
                      <div
                        key={ret._id}
                        className="rounded-xl border border-orange-200 bg-orange-50/50 p-4 space-y-3 text-xs"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div>
                            <p className="font-bold text-gray-900 capitalize">
                              {isRep ? "Replacement" : "Return & Refund"} • {ret.productName || "Ordered Item"}
                            </p>
                            {ret.reason && <p className="text-gray-600 mt-0.5">Reason: {ret.reason}</p>}
                            {ret.adminNote && (
                              <p className="text-gray-700 mt-0.5 font-medium">Admin Note: {ret.adminNote}</p>
                            )}
                          </div>
                          <div className="text-right">
                            <span
                              className={`inline-block px-2.5 py-1 rounded-full font-bold capitalize border ${
                                isRejected
                                  ? "bg-rose-50 border-rose-200 text-rose-700"
                                  : ret.status === "refunded" || ret.status === "replaced"
                                  ? "bg-emerald-50 border-emerald-200 text-emerald-700"
                                  : "bg-white border-orange-200 text-orange-700"
                              }`}
                            >
                              {isRep && ret.status === "replaced"
                                ? "Delivered"
                                : ret.status.replace(/_/g, " ")}
                            </span>
                            {!isRep && Number(ret.refundAmount || 0) > 0 && (
                              <p className="font-bold text-gray-800 mt-1">
                                ₹{Number(ret.refundAmount).toLocaleString("en-IN")}
                              </p>
                            )}
                          </div>
                        </div>

                        {!isRejected && (
                          <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-bold">
                            {pipeline.map((step, i) => (
                              <span key={step.key} className="inline-flex items-center gap-1.5">
                                <span
                                  className={`px-2.5 py-1 rounded-full ${
                                    i < activeIdx ||
                                    (i === activeIdx && activeIdx === pipeline.length - 1)
                                      ? "bg-emerald-600 text-white"
                                      : i === activeIdx
                                      ? isRep
                                        ? "bg-indigo-600 text-white"
                                        : "bg-blue-600 text-white"
                                      : "bg-white border border-gray-200 text-gray-500"
                                  }`}
                                >
                                  {i + 1}. {step.label}
                                </span>
                                {i < pipeline.length - 1 && <span className="text-gray-400">→</span>}
                              </span>
                            ))}
                          </div>
                        )}

                        {replacementApproved && (
                          <p className="text-indigo-700 font-semibold">
                            Replacement approved — refunds are not issued once a replacement is approved.
                          </p>
                        )}

                        {!isRep &&
                          ["requested", "approved", "picked_up", "received", "refund_processing"].includes(
                            ret.status
                          ) && (
                            <p className="text-amber-700 font-semibold">
                              {ret.status === "refund_processing"
                                ? "Refund processing — Razorpay credits eligible refunds within 5–7 working days (Wallet refunds are instant)."
                                : "Once the returned product is received and verified, we will initiate your refund (5–7 working days via Razorpay; instant for Wallet)."}
                            </p>
                          )}
                      </div>
                    );
                  })}
                </div>
              )}

              {returnPolicy.isDelivered && Array.isArray(order.products) && order.products.length > 0 && (
                <div className="pt-2 border-t border-gray-100">
                  <p className="text-xs font-bold text-gray-700 mb-2 flex items-center gap-1.5">
                    <Star className="w-4 h-4 text-amber-500 fill-amber-400" />
                    Share Your Product Review
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {order.products.map((item, idx) => {
                      const pid =
                        typeof item.productId === "object"
                          ? (item.productId as any)?._id
                          : item.productId;
                      const pname =
                        typeof item.productId === "object"
                          ? item.productId?.name || "Product"
                          : "Product";
                      if (!pid) return null;
                      return (
                        <Link
                          key={`${pid}-${idx}`}
                          href={`/product/${pid}#product-reviews`}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-amber-200 bg-amber-50 hover:bg-amber-100 text-amber-800 text-xs font-semibold transition"
                        >
                          <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-500" />
                          <span>Review {pname}</span>
                        </Link>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Cancel, Remove & Shopping Actions */}
          <div className="p-6 bg-gray-50 dark:bg-gray-800/60 flex flex-wrap gap-3 justify-between items-center border-t border-gray-100 dark:border-gray-700">
            <div className="flex flex-wrap items-center gap-3">
              {canCancel() && (
                <button
                  type="button"
                  onClick={cancelOrder}
                  disabled={cancelling}
                  className="flex items-center gap-2 px-5 py-2.5 bg-amber-500 hover:bg-amber-600 text-white rounded-xl font-bold text-xs transition disabled:opacity-50 cursor-pointer shadow-xs"
                >
                  {cancelling ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <XCircle className="w-4 h-4" />
                  )}
                  <span>Cancel Order</span>
                </button>
              )}

              {canCancelWithOtp() && (
                <button
                  type="button"
                  onClick={() => setShowCancelOtpModal(true)}
                  className="flex items-center gap-2 px-5 py-2.5 bg-rose-600 hover:bg-rose-700 text-white rounded-xl font-bold text-xs transition cursor-pointer shadow-xs"
                >
                  <KeyRound className="w-4 h-4" />
                  <span>Cancel Order</span>
                </button>
              )}

              {/* Remove / Delete Order Button */}
              <button
                type="button"
                onClick={handleRemoveOrder}
                disabled={removing}
                className="flex items-center gap-2 px-5 py-2.5 bg-red-50 dark:bg-red-950/30 hover:bg-red-600 text-red-600 hover:text-white border border-red-200 dark:border-red-800 rounded-xl font-bold text-xs transition-all disabled:opacity-50 cursor-pointer shadow-xs"
              >
                {removing ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Trash2 className="w-4 h-4" />
                )}
                <span>Remove Order</span>
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={handleReorder}
                disabled={reordering}
                className="flex items-center gap-2 px-5 py-2.5 bg-[#16A34A] hover:bg-[#15803D] text-white rounded-xl font-bold text-xs transition disabled:opacity-50 cursor-pointer shadow-xs"
              >
                {reordering ? <Loader2 className="w-4 h-4 animate-spin" /> : <RotateCcw className="w-4 h-4" />}
                <span>Reorder Items</span>
              </button>

              <Link href="/products">
                <button className="flex items-center gap-2 px-5 py-2.5 bg-gradient-to-r from-orange-500 to-red-500 hover:from-orange-600 hover:to-red-600 text-white rounded-xl font-bold text-xs shadow-md transition cursor-pointer">
                  <Home className="w-4 h-4" />
                  <span>Continue Shopping</span>
                </button>
              </Link>
            </div>
          </div>
        </div>

        {/* Recommended Products Section */}
        {recommendedProducts.length > 0 && (
          <div className="mt-12">
            <div className="flex justify-between items-end mb-6">
              <div>
                <h2 className="text-2xl font-bold text-gray-900 dark:text-white">
                  You May Also Like
                </h2>
                <p className="text-sm text-gray-500">Popular sports gear curated for you</p>
              </div>
              <Link href="/products" className="group text-orange-600 hover:text-orange-700 flex items-center gap-1 font-bold text-sm">
                View All <ChevronRight size={16} />
              </Link>
            </div>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              {recommendedProducts.map((product) => {
                const rawImg = product.productImgUrls?.[0] || product.images?.[0];
                const imgUrl = rawImg?.startsWith("http")
                  ? rawImg
                  : rawImg
                  ? `${API_URL}/uploads/${rawImg}`
                  : "/placeholder.jpg";
                const discountedPrice = product.discount 
                  ? product.price - (product.price * product.discount) / 100 
                  : product.price;

                return (
                  <Link key={product._id} href={`/product/${product._id}`} className="group h-full">
                    <div className="bg-white rounded-xl border p-3 hover:shadow-lg transition-all flex flex-col h-full">
                      <div className="relative aspect-square bg-gray-50 rounded-lg overflow-hidden mb-2">
                        <img
                          src={imgUrl}
                          alt={product.name}
                          className="w-full h-full object-contain group-hover:scale-105 transition-transform"
                        />
                        {product.discount > 0 && (
                          <div className="absolute top-2 left-2 bg-red-500 text-white text-[10px] font-bold px-1.5 py-0.5 rounded">
                            {product.discount}% OFF
                          </div>
                        )}
                      </div>
                      <h3 className="font-semibold text-gray-900 text-xs sm:text-sm line-clamp-2 mb-1 group-hover:text-orange-600">
                        {product.name}
                      </h3>
                      <div className="mt-auto flex items-center gap-1.5">
                        <span className="text-sm sm:text-base font-bold text-orange-600">
                          ₹{Math.round(discountedPrice).toLocaleString("en-IN")}
                        </span>
                        {product.discount > 0 && (
                          <span className="text-[11px] text-gray-400 line-through">₹{product.price}</span>
                        )}
                      </div>
                    </div>
                  </Link>
                );
              })}
            </div>
          </div>
        )}
      </div>

      <RefundReturnModal
        isOpen={showRefundModal}
        onClose={() => setShowRefundModal(false)}
        order={{
          ...order,
          products: (order.products || []).filter((item) =>
            isProductReturnable(item?.productId)
          ),
        }}
        onSuccess={() => {
          void fetchOrder();
        }}
      />

      <CancelOrderOtpModal
        isOpen={showCancelOtpModal}
        onClose={() => setShowCancelOtpModal(false)}
        order={order}
        onSuccess={() => {
          void fetchOrder();
        }}
      />
    </div>
  );
}
