"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import {
  Eye,
  Search,
  Package,
  Truck,
  CheckCircle,
  XCircle,
  Clock,
  Loader2,
  RefreshCw,
  IndianRupee,
  User,
  Calendar,
  MapPin,
  Phone,
  Mail,
  ShoppingBag,
  ShieldAlert,
  Lock,
  FileText,
  Download,
  ExternalLink,
  Printer,
} from "lucide-react";
import toast from "react-hot-toast";
import ProductImage from "@/components/ProductImage";
import { generateAndDownloadInvoice } from "@/lib/invoice";
import { getCancellationInfo } from "@/lib/returnPolicy";
import { getApiUrl } from "@/lib/api";

interface Order {
  _id: string;
  orderId: string;
  invoiceNumber?: string;
  trackingId?: string;
  courierPartner?: string;
  shiprocket?: {
    orderId?: string;
    shipmentId?: string;
    awbCode?: string;
    courierCompanyId?: number;
    courierName?: string;
    labelUrl?: string;
    manifestUrl?: string;
    trackingUrl?: string;
    pickupScheduledAt?: string;
    pickupStatus?: string;
    lastStatus?: string;
    lastSyncedAt?: string;
  };
  userId?: {
    _id: string;
    username?: string;
    email?: string;
    mobile?: string;
  };
  products: Array<{
    productId?: {
      _id: string;
      name: string;
      price: number;
      discount?: number;
      productImgUrls: string[];
    };
    quantity: number;
    price: number;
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
  paymentMethod: "cod" | "razorpay" | "upi" | "stripe" | string;
  paymentStatus: "pending" | "paid" | "failed" | "refunded";
  orderStatus: "pending" | "processing" | "confirmed" | "shipped" | "out_for_delivery" | "delivered" | "cancelled";
  refundStatus?: string;
  refundAmount?: number;
  deliveredAt?: string;
  shippingAddress?: {
    _id: string;
    firstName: string;
    lastName: string;
    street: string;
    city: string;
    state: string;
    pincode: string;
    mobile: string;
    email?: string;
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
  createdAt: string;
  updatedAt: string;
  rejectionDetails?: {
    isRejected?: boolean;
    rejectedAt?: string;
    reason?: string;
    rejectedWithOtp?: boolean;
    rejectedByRole?: string;
  };
  rejectionOtp?: {
    code?: string;
    expiresAt?: string;
    attempts?: number;
    isUsed?: boolean;
    reason?: string;
  };
  statusHistory?: Array<{
    status: string;
    changedAt?: string;
    changedByRole?: string;
    changedByUser?: string;
    note?: string;
  }>;
}

export default function AdminOrdersPage() {
  const [requestedOrderId, setRequestedOrderId] = useState<string | null>(null);
  const [orders, setOrders] = useState<Order[]>([]);
  const [filteredOrders, setFilteredOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [todayOnlyFilter, setTodayOnlyFilter] = useState(false);
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [showDetailModal, setShowDetailModal] = useState(false);
  const [updatingStatus, setUpdatingStatus] = useState<string | null>(null);
  const [shippingAction, setShippingAction] = useState<string | null>(null);

  const patchOrderInState = (orderId: string, updater: (prev: Order) => Order) => {
    setOrders((prev) => prev.map((o) => (o._id === orderId ? updater(o) : o)));
    setSelectedOrder((prev) => (prev && prev._id === orderId ? updater(prev) : prev));
  };

  const handleCreateShiprocketShipment = async (order: Order) => {
    try {
      setShippingAction("create");
      const token = localStorage.getItem("token");
      const res = await fetch(`${getApiUrl()}/shipping/admin/create-shipment/${order._id}`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({}),
      });
      const json = await res.json();
      if (!res.ok || !json?.success) {
        toast.error(json?.message || "Failed to create Shiprocket shipment");
        return;
      }
      patchOrderInState(order._id, (prev) => ({
        ...prev,
        orderStatus: json.data?.orderStatus || prev.orderStatus,
        trackingId: json.data?.trackingId || prev.trackingId,
        courierPartner: json.data?.courierPartner || prev.courierPartner,
        shiprocket: json.data?.shiprocket || prev.shiprocket,
      }));
      toast.success(json.message || "Shiprocket shipment created!");
      if (Array.isArray(json.warnings) && json.warnings.length > 0) {
        toast(json.warnings.join(" • "), { icon: "⚠️" });
      }
      window.dispatchEvent(new Event("adminNotificationsUpdated"));
    } catch {
      toast.error("Network error while creating Shiprocket shipment");
    } finally {
      setShippingAction(null);
    }
  };

  const handleShiprocketPickup = async (order: Order) => {
    try {
      setShippingAction("pickup");
      const token = localStorage.getItem("token");
      const res = await fetch(`${getApiUrl()}/shipping/admin/pickup/${order._id}`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
      });
      const json = await res.json();
      if (!res.ok || !json?.success) {
        toast.error(json?.message || "Failed to schedule pickup");
        return;
      }
      patchOrderInState(order._id, (prev) => ({
        ...prev,
        shiprocket: json.data || prev.shiprocket,
      }));
      toast.success(json.message || "Courier pickup scheduled!");
    } catch {
      toast.error("Network error while scheduling pickup");
    } finally {
      setShippingAction(null);
    }
  };

  const handleShiprocketLabel = async (order: Order) => {
    try {
      setShippingAction("label");
      const token = localStorage.getItem("token");
      const res = await fetch(`${getApiUrl()}/shipping/admin/label/${order._id}`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
      });
      const json = await res.json();
      if (!res.ok || !json?.success) {
        toast.error(json?.message || "Failed to generate label");
        return;
      }
      patchOrderInState(order._id, (prev) => ({
        ...prev,
        shiprocket: json.data?.shiprocket || prev.shiprocket,
      }));
      if (json.data?.labelUrl) {
        window.open(json.data.labelUrl, "_blank", "noopener,noreferrer");
        toast.success("Shipping label opened!");
      } else {
        toast(json.message || "Label generation requested.");
      }
    } catch {
      toast.error("Network error while generating label");
    } finally {
      setShippingAction(null);
    }
  };

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const orderIdParam = params.get("orderId");
    const statusParam = params.get("status");
    const filterParam = params.get("filter");

    if (orderIdParam) setRequestedOrderId(orderIdParam);
    if (statusParam) setStatusFilter(statusParam);
    if (filterParam === "today") setTodayOnlyFilter(true);
    fetchOrders();
  }, []);

  const fetchOrders = async () => {
    try {
      setLoading(true);
      const token = localStorage.getItem("token");
      const response = await fetch(`${getApiUrl()}/orders/fetchAllOrders`, {
        headers: { Authorization: `Bearer ${token}` },
      });

      const result = await response.json();
      if (result.success && result.data) {
        setOrders(result.data);
        setFilteredOrders(result.data);
      } else {
        setOrders([]);
        setFilteredOrders([]);
      }
    } catch (error) {
      console.error("Error fetching orders:", error);
      toast.error("Failed to load orders");
    } finally {
      setLoading(false);
    }
  };

  const updateOrderStatus = async (orderId: string, newStatus: string) => {
    if (newStatus === "cancelled") {
      const confirmed = window.confirm("Are you sure you want to cancel this order?");
      if (!confirmed) return false;
    }

    setUpdatingStatus(orderId);
    try {
      const token = localStorage.getItem("token");
      const response = await fetch(`${getApiUrl()}/orders/${newStatus}/${orderId}`, {
        method: "PUT",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body:
          newStatus === "cancelled"
            ? JSON.stringify({ note: "Cancelled by admin" })
            : undefined,
      });

      const result = await response.json();
      if (result.success) {
        toast.success(
          newStatus === "cancelled"
            ? "Order cancelled by admin."
            : `Order ${newStatus} successfully!`
        );
        if (selectedOrder && selectedOrder._id === orderId) {
          setSelectedOrder(result.order || { ...selectedOrder, orderStatus: newStatus as any });
        }
        if (typeof window !== "undefined") {
          window.dispatchEvent(new Event("adminNotificationsUpdated"));
          window.setTimeout(() => window.dispatchEvent(new Event("adminNotificationsUpdated")), 2000);
        }
        fetchOrders();
        return true;
      } else {
        toast.error(result.message || "Failed to update status");
        return false;
      }
    } catch (error) {
      console.error("Error updating order:", error);
      toast.error("Failed to update order status");
      return false;
    } finally {
      setUpdatingStatus(null);
    }
  };

  useEffect(() => {
    if (!requestedOrderId || loading) return;

    const order = orders.find((item) => item._id === requestedOrderId);
    if (order) {
      setSelectedOrder(order);
      setShowDetailModal(true);
    } else {
      toast.error("Order not found");
    }
  }, [requestedOrderId, loading, orders]);

  const normalizeStatus = (status: string) => {
    if (!status) return "pending";
    if (status === "processing") return "confirmed";
    return status.replace(/-/g, "_");
  };

  const getStatusBadge = (orderOrStatus: Order | string) => {
    const isOrderObj = typeof orderOrStatus === "object" && orderOrStatus !== null;
    const order = isOrderObj ? (orderOrStatus as Order) : null;
    const status = order ? order.orderStatus : (orderOrStatus as string);
    const cancelInfo = order ? getCancellationInfo(order) : null;

    if (cancelInfo?.isCancelled || normalizeStatus(status) === "cancelled") {
      if (cancelInfo?.actor === "customer") {
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-red-100 text-red-800 border border-red-200">
            <XCircle className="w-3.5 h-3.5 text-red-600" /> {cancelInfo.label}
          </span>
        );
      }
      if (cancelInfo?.actor === "admin") {
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-amber-100 text-amber-900 border border-amber-200">
            <ShieldAlert className="w-3.5 h-3.5 text-amber-700" /> {cancelInfo.label}
          </span>
        );
      }
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-red-100 text-red-800 border border-red-200">
          <XCircle className="w-3.5 h-3.5" /> Cancelled
        </span>
      );
    }

    switch (normalizeStatus(status)) {
      case "pending":
        return <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium bg-yellow-100 text-yellow-800"><Clock className="w-3 h-3" /> Pending</span>;
      case "confirmed":
        return <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium bg-blue-100 text-blue-800"><CheckCircle className="w-3 h-3" /> Confirmed</span>;
      case "shipped":
        return <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium bg-purple-100 text-purple-800"><Truck className="w-3 h-3" /> Shipped</span>;
      case "out_for_delivery":
        return <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium bg-indigo-100 text-indigo-800"><Truck className="w-3 h-3" /> Out for Delivery</span>;
      case "delivered":
        return <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium bg-green-100 text-green-800"><CheckCircle className="w-3 h-3" /> Delivered</span>;
      default:
        return <span className="px-2.5 py-1 rounded-full text-xs font-medium bg-gray-100 text-gray-800">{status}</span>;
    }
  };

  const handleAdminInvoice = (order: Order) => {
    const result = generateAndDownloadInvoice(order as any);
    if (result === "opened") {
      toast.success("Invoice opened — print or Save as PDF");
    } else {
      toast.success("Invoice downloaded");
    }
  };

  const getPaymentBadge = (method: string, status: string) => {
    if (status === "refunded") {
      return <span className="text-xs text-purple-600 font-medium">Refunded</span>;
    }
    if (method === "cod") {
      return <span className="text-xs text-orange-600 font-medium">Cash on Delivery</span>;
    }
    if (status === "paid") {
      const label =
        method === "upi"
          ? "Paid (UPI)"
          : method === "stripe"
          ? "Paid (Card)"
          : "Paid (Online)";
      return <span className="text-xs text-green-600 font-medium">{label}</span>;
    }
    return <span className="text-xs text-yellow-600 font-medium">Pending Payment</span>;
  };

  const getCustomerName = (order: Order) => {
    if (order.shippingAddress?.firstName) {
      return `${order.shippingAddress.firstName} ${order.shippingAddress.lastName || ""}`.trim();
    }
    if (order.guestAddress?.fullName) return order.guestAddress.fullName;
    if (order.userId?.username) return order.userId.username;
    return "Guest User";
  };

  const getCustomerPhone = (order: Order) => {
    if (order.shippingAddress?.mobile) return order.shippingAddress.mobile;
    if (order.guestAddress?.mobileNumber && order.guestAddress.mobileNumber !== "") return order.guestAddress.mobileNumber;
    if (order.userId?.mobile) return order.userId.mobile;
    return "N/A";
  };

  const getCustomerEmail = (order: Order) => {
    if (order.shippingAddress?.email) return order.shippingAddress.email;
    if (order.guestAddress?.email && order.guestAddress.email !== "") return order.guestAddress.email;
    if (order.userId?.email) return order.userId.email;
    return "N/A";
  };

  const getCustomerAddress = (order: Order) => {
    if (order.shippingAddress) {
      const addr = order.shippingAddress;
      const parts = [addr.street, addr.city, addr.state].filter(Boolean);
      const postal = addr.pincode || "";
      return `${parts.join(", ")} ${postal ? `- ${postal}` : ""}`.trim() || "N/A";
    }
    if (order.guestAddress) {
      const addr = order.guestAddress;
      const parts = [addr.street, addr.city, addr.state].filter(Boolean);
      const postal = addr.postalCode || "";
      return `${parts.join(", ")} ${postal ? `- ${postal}` : ""}`.trim() || "N/A";
    }
    return "N/A";
  };

  const getProductPrice = (item: any) => {
    if (item.price && typeof item.price === "number" && !isNaN(item.price)) return item.price;
    if (item.productId?.price && typeof item.productId.price === "number" && !isNaN(item.productId.price)) return item.productId.price;
    if (item.price && typeof item.price === "string") {
      const num = parseFloat(item.price);
      if (!isNaN(num)) return num;
    }
    if (item.productId?.price && typeof item.productId.price === "string") {
      const num = parseFloat(item.productId.price);
      if (!isNaN(num)) return num;
    }
    return 0;
  };

  const getProductName = (item: any) => {
    if (item.productId?.name) return item.productId.name;
    return "Product";
  };

  const getProductImage = (item: any) => {
    if (item.productId?.productImgUrls?.[0]) return item.productId.productImgUrls[0];
    return "";
  };

  // ✅ FIXED: Total revenue - sirf delivered orders ka sum
  const getTotalRevenue = () => {
    let total = 0;
    for (let i = 0; i < orders.length; i++) {
      const order = orders[i];
      if (order.orderStatus === "delivered") {
        let val = 0;
        if (typeof order.orderValue === "number") val = order.orderValue;
        else if (typeof order.orderValue === "string") val = parseFloat(order.orderValue);
        else val = Number(order.orderValue) || 0;
        if (!isNaN(val)) total = total + val;
      }
    }
    return total;
  };

  const getTotalOrders = () => orders.length;
  const getPendingOrders = () => orders.filter(o => normalizeStatus(o.orderStatus) === "pending").length;
  const getConfirmedOrders = () => orders.filter(o => normalizeStatus(o.orderStatus) === "confirmed").length;
  const getShippedOrders = () => orders.filter(o => normalizeStatus(o.orderStatus) === "shipped").length;
  const getOutForDeliveryOrders = () => orders.filter(o => normalizeStatus(o.orderStatus) === "out_for_delivery").length;
  const getDeliveredOrders = () => orders.filter(o => normalizeStatus(o.orderStatus) === "delivered").length;
  const getCancelledOrders = () => orders.filter(o => normalizeStatus(o.orderStatus) === "cancelled").length;

  useEffect(() => {
    let filtered = [...orders];
    if (todayOnlyFilter) {
      const todayStart = new Date();
      todayStart.setHours(0, 0, 0, 0);
      filtered = filtered.filter((o) => new Date(o.createdAt) >= todayStart);
    }
    if (searchTerm) {
      filtered = filtered.filter(
        (order) =>
          order.orderId?.toLowerCase().includes(searchTerm.toLowerCase()) ||
          order._id.toLowerCase().includes(searchTerm.toLowerCase()) ||
          getCustomerName(order).toLowerCase().includes(searchTerm.toLowerCase()) ||
          getCustomerPhone(order).includes(searchTerm) ||
          getCustomerEmail(order).toLowerCase().includes(searchTerm.toLowerCase())
      );
    }
    if (statusFilter !== "all") {
      filtered = filtered.filter((order) => normalizeStatus(order.orderStatus) === statusFilter);
    }
    setFilteredOrders(filtered);
  }, [searchTerm, statusFilter, todayOnlyFilter, orders]);

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="text-center">
          <Loader2 className="w-12 h-12 animate-spin text-orange-500 mx-auto" />
          <p className="mt-4 text-gray-600">Loading orders...</p>
        </div>
      </div>
    );
  }

  return (
    <div>
      {/* Header */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-8 gap-4">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Orders Management</h1>
          <p className="text-gray-600 mt-1">View, track, and filter customer orders across all lifecycle states</p>
        </div>
        <div className="flex items-center gap-2">
          {todayOnlyFilter && (
            <button
              onClick={() => setTodayOnlyFilter(false)}
              className="flex items-center gap-1.5 px-3 py-2 bg-blue-50 text-blue-700 border border-blue-200 rounded-lg text-xs font-semibold hover:bg-blue-100 transition"
            >
              📅 Showing Today Only ✕
            </button>
          )}
          {statusFilter !== "all" && (
            <button
              onClick={() => setStatusFilter("all")}
              className="flex items-center gap-1.5 px-3 py-2 bg-orange-50 text-orange-700 border border-orange-200 rounded-lg text-xs font-semibold hover:bg-orange-100 transition"
            >
              Filter: {statusFilter.replace(/_/g, " ")} ✕
            </button>
          )}
          <button
            onClick={fetchOrders}
            className="flex items-center gap-2 px-4 py-2 bg-gray-100 rounded-lg hover:bg-gray-200 transition text-sm font-medium"
          >
            <RefreshCw className="w-4 h-4" />
            Refresh
          </button>
        </div>
      </div>

      {/* Clickable Status Cards Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-7 gap-3 mb-6">
        {/* Total Orders */}
        <button
          type="button"
          onClick={() => {
            setStatusFilter("all");
            setTodayOnlyFilter(false);
          }}
          className={`p-4 rounded-xl border text-left transition-all duration-200 cursor-pointer ${
            statusFilter === "all" && !todayOnlyFilter
              ? "bg-orange-50 border-orange-400 ring-2 ring-orange-500 shadow-md scale-[1.02]"
              : "bg-white border-gray-200 hover:border-orange-300 hover:shadow-sm"
          }`}
        >
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs text-gray-500 font-medium">All Orders</p>
              <p className="text-xl font-extrabold text-gray-900 mt-1">{getTotalOrders()}</p>
            </div>
            <div className="w-8 h-8 bg-gray-100 rounded-lg flex items-center justify-center text-gray-700">
              <Package className="w-4 h-4" />
            </div>
          </div>
        </button>

        {/* Pending */}
        <button
          type="button"
          onClick={() => {
            setStatusFilter(statusFilter === "pending" ? "all" : "pending");
            setTodayOnlyFilter(false);
          }}
          className={`p-4 rounded-xl border text-left transition-all duration-200 cursor-pointer ${
            statusFilter === "pending"
              ? "bg-yellow-50 border-yellow-400 ring-2 ring-yellow-500 shadow-md scale-[1.02]"
              : "bg-white border-gray-200 hover:border-yellow-300 hover:shadow-sm"
          }`}
        >
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs text-gray-500 font-medium">Pending</p>
              <p className="text-xl font-extrabold text-yellow-600 mt-1">{getPendingOrders()}</p>
            </div>
            <div className="w-8 h-8 bg-yellow-100 rounded-lg flex items-center justify-center text-yellow-700">
              <Clock className="w-4 h-4" />
            </div>
          </div>
        </button>

        {/* Confirmed */}
        <button
          type="button"
          onClick={() => {
            setStatusFilter(statusFilter === "confirmed" ? "all" : "confirmed");
            setTodayOnlyFilter(false);
          }}
          className={`p-4 rounded-xl border text-left transition-all duration-200 cursor-pointer ${
            statusFilter === "confirmed"
              ? "bg-blue-50 border-blue-400 ring-2 ring-blue-500 shadow-md scale-[1.02]"
              : "bg-white border-gray-200 hover:border-blue-300 hover:shadow-sm"
          }`}
        >
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs text-gray-500 font-medium">Confirmed</p>
              <p className="text-xl font-extrabold text-blue-600 mt-1">{getConfirmedOrders()}</p>
            </div>
            <div className="w-8 h-8 bg-blue-100 rounded-lg flex items-center justify-center text-blue-700">
              <CheckCircle className="w-4 h-4" />
            </div>
          </div>
        </button>

        {/* Shipped */}
        <button
          type="button"
          onClick={() => {
            setStatusFilter(statusFilter === "shipped" ? "all" : "shipped");
            setTodayOnlyFilter(false);
          }}
          className={`p-4 rounded-xl border text-left transition-all duration-200 cursor-pointer ${
            statusFilter === "shipped"
              ? "bg-purple-50 border-purple-400 ring-2 ring-purple-500 shadow-md scale-[1.02]"
              : "bg-white border-gray-200 hover:border-purple-300 hover:shadow-sm"
          }`}
        >
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs text-gray-500 font-medium">Shipped</p>
              <p className="text-xl font-extrabold text-purple-600 mt-1">{getShippedOrders()}</p>
            </div>
            <div className="w-8 h-8 bg-purple-100 rounded-lg flex items-center justify-center text-purple-700">
              <Truck className="w-4 h-4" />
            </div>
          </div>
        </button>

        {/* Out for Delivery */}
        <button
          type="button"
          onClick={() => {
            setStatusFilter(statusFilter === "out_for_delivery" ? "all" : "out_for_delivery");
            setTodayOnlyFilter(false);
          }}
          className={`p-4 rounded-xl border text-left transition-all duration-200 cursor-pointer ${
            statusFilter === "out_for_delivery"
              ? "bg-indigo-50 border-indigo-400 ring-2 ring-indigo-500 shadow-md scale-[1.02]"
              : "bg-white border-gray-200 hover:border-indigo-300 hover:shadow-sm"
          }`}
        >
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs text-gray-500 font-medium">Out for Delivery</p>
              <p className="text-xl font-extrabold text-indigo-600 mt-1">{getOutForDeliveryOrders()}</p>
            </div>
            <div className="w-8 h-8 bg-indigo-100 rounded-lg flex items-center justify-center text-indigo-700">
              <Truck className="w-4 h-4" />
            </div>
          </div>
        </button>

        {/* Delivered */}
        <button
          type="button"
          onClick={() => {
            setStatusFilter(statusFilter === "delivered" ? "all" : "delivered");
            setTodayOnlyFilter(false);
          }}
          className={`p-4 rounded-xl border text-left transition-all duration-200 cursor-pointer ${
            statusFilter === "delivered"
              ? "bg-green-50 border-green-400 ring-2 ring-green-500 shadow-md scale-[1.02]"
              : "bg-white border-gray-200 hover:border-green-300 hover:shadow-sm"
          }`}
        >
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs text-gray-500 font-medium">Delivered</p>
              <p className="text-xl font-extrabold text-green-600 mt-1">{getDeliveredOrders()}</p>
            </div>
            <div className="w-8 h-8 bg-green-100 rounded-lg flex items-center justify-center text-green-700">
              <CheckCircle className="w-4 h-4" />
            </div>
          </div>
        </button>

        {/* Cancelled */}
        <button
          type="button"
          onClick={() => {
            setStatusFilter(statusFilter === "cancelled" ? "all" : "cancelled");
            setTodayOnlyFilter(false);
          }}
          className={`p-4 rounded-xl border text-left transition-all duration-200 cursor-pointer ${
            statusFilter === "cancelled"
              ? "bg-red-50 border-red-400 ring-2 ring-red-500 shadow-md scale-[1.02]"
              : "bg-white border-gray-200 hover:border-red-300 hover:shadow-sm"
          }`}
        >
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs text-gray-500 font-medium">Cancelled</p>
              <p className="text-xl font-extrabold text-red-600 mt-1">{getCancelledOrders()}</p>
            </div>
            <div className="w-8 h-8 bg-red-100 rounded-lg flex items-center justify-center text-red-700">
              <XCircle className="w-4 h-4" />
            </div>
          </div>
        </button>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-xl shadow-sm border p-4 mb-6">
        <div className="flex flex-col md:flex-row gap-4">
          <div className="flex-1 relative">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" size={20} />
            <input
              type="text"
              placeholder="Search by Order ID, Customer Name, Phone, Email..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-10 pr-4 py-2 border rounded-lg focus:ring-2 focus:ring-orange-500"
            />
          </div>
          <div className="w-48">
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="w-full p-2 border rounded-lg focus:ring-2 focus:ring-orange-500"
            >
              <option value="all">All Status</option>
              <option value="pending">📋 Pending</option>
              <option value="confirmed">✅ Confirmed</option>
              <option value="shipped">🚚 Shipped</option>
              <option value="out_for_delivery">📦 Out for Delivery</option>
              <option value="delivered">✅ Delivered</option>
              <option value="cancelled">❌ Cancelled</option>
            </select>
          </div>
        </div>
      </div>

      {/* Orders Table */}
      <div className="bg-white rounded-xl shadow-sm border overflow-hidden">
        {filteredOrders.length === 0 ? (
          <div className="text-center py-12">
            <ShoppingBag className="w-16 h-16 text-gray-300 mx-auto mb-4" />
            <h3 className="text-xl font-semibold text-gray-900 mb-2">No orders found</h3>
            <p className="text-gray-600">No orders match the current filter or search criteria</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-gray-50">
                <tr className="text-left text-gray-500">
                  <th className="p-4">Order ID</th>
                  <th className="p-4">Customer Name</th>
                  <th className="p-4">Phone Number</th>
                  <th className="p-4">Amount</th>
                  <th className="p-4">Payment</th>
                  <th className="p-4">Status</th>
                  <th className="p-4">Date</th>
                  <th className="p-4">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredOrders.map((order) => {
                  const isFinalStatus =
                    normalizeStatus(order.orderStatus) === "delivered" ||
                    normalizeStatus(order.orderStatus) === "cancelled";

                  return (
                    <tr key={order._id} className="border-t hover:bg-gray-50 transition">
                      <td className="p-4">
                        <span className="font-mono text-sm font-medium text-gray-900">
                          #{order.orderId || order._id.slice(-8)}
                        </span>
                      </td>
                      <td className="p-4">
                        <div className="flex items-center gap-2">
                          <User className="w-4 h-4 text-gray-400" />
                          <span className="font-medium text-gray-900">{getCustomerName(order)}</span>
                        </div>
                      </td>
                      <td className="p-4">
                        <div className="flex items-center gap-2">
                          <Phone className="w-4 h-4 text-gray-400" />
                          <span className="text-gray-700">{getCustomerPhone(order)}</span>
                        </div>
                      </td>
                      <td className="p-4">
                        <span className="font-bold text-orange-600">₹{(order.orderValue || 0).toFixed(2)}</span>
                      </td>
                      <td className="p-4">
                        {getPaymentBadge(order.paymentMethod, order.paymentStatus)}
                      </td>
                      <td className="p-4">
                        {isFinalStatus ? (
                          /* 🔒 Permanently Locked Status for Delivered & Cancelled Orders */
                          <div
                            className="inline-flex items-center gap-1.5 select-none"
                            title="Status is permanently locked and cannot be changed"
                          >
                            <Lock className="w-3 h-3 text-gray-400 shrink-0" />
                            {getStatusBadge(order)}
                          </div>
                        ) : (
                          <div className="relative">
                            {updatingStatus === order._id ? (
                              <Loader2 className="w-4 h-4 animate-spin text-orange-500" />
                            ) : (
                              <select
                                value={normalizeStatus(order.orderStatus)}
                                onChange={(e) => updateOrderStatus(order._id, e.target.value)}
                                className="text-sm border rounded-lg px-2 py-1 bg-white focus:ring-2 focus:ring-orange-500 cursor-pointer shadow-sm"
                              >
                                <option value="pending">📋 Pending</option>
                                <option value="confirmed">✅ Confirmed</option>
                                <option value="shipped">🚚 Shipped</option>
                                <option value="out_for_delivery">📦 Out for Delivery</option>
                                <option value="delivered">✅ Delivered</option>
                                <option value="cancelled">❌ Cancel Order</option>
                              </select>
                            )}
                          </div>
                        )}
                      </td>
                      <td className="p-4">
                        <p className="text-sm text-gray-600">
                          {new Date(order.createdAt).toLocaleDateString()}
                        </p>
                      </td>
                      <td className="p-4">
                        <div className="flex items-center gap-1.5">
                          <button
                            onClick={() => {
                              setSelectedOrder(order);
                              setShowDetailModal(true);
                            }}
                            className="p-2 text-blue-600 hover:bg-blue-50 rounded-lg transition cursor-pointer"
                            title="View Details"
                          >
                            <Eye size={18} />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleAdminInvoice(order)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-orange-700 bg-orange-50 hover:bg-orange-100 border border-orange-200 rounded-lg transition cursor-pointer"
                            title="Download / Print Tax Invoice"
                          >
                            <FileText size={14} />
                            <span>Invoice</span>
                          </button>
                          {!isFinalStatus && (
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedOrder(order);
                                setShowDetailModal(true);
                              }}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-bold text-white bg-orange-600 hover:bg-orange-700 rounded-lg transition cursor-pointer"
                              title="Ship via Shiprocket"
                            >
                              <Truck size={14} />
                              <span>{order.shiprocket?.awbCode ? "AWB" : "Ship"}</span>
                            </button>
                          )}
                        {!isFinalStatus && (
                            <button
                              type="button"
                              disabled={updatingStatus === order._id}
                              onClick={() => updateOrderStatus(order._id, "cancelled")}
                              className="p-2 text-rose-600 hover:bg-rose-50 rounded-lg transition cursor-pointer disabled:opacity-50"
                              title="Cancel Order"
                            >
                              <XCircle size={18} />
                            </button>
                          )}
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

      {/* Order Detail Modal */}
      {showDetailModal && selectedOrder && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl max-w-3xl w-full max-h-[90vh] overflow-y-auto">
            <div className="sticky top-0 bg-white border-b p-4 flex justify-between items-center z-10 gap-3">
              <div>
                <h2 className="text-xl font-bold text-gray-900">
                  Order #{selectedOrder.orderId || selectedOrder._id.slice(-8)}
                </h2>
                <p className="text-sm text-gray-500">Placed on {new Date(selectedOrder.createdAt).toLocaleString()}</p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleAdminInvoice(selectedOrder)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-orange-50 hover:bg-orange-100 text-orange-700 border border-orange-200 text-xs font-bold transition cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  <span>Invoice</span>
                </button>
                <button
                  onClick={() => setShowDetailModal(false)}
                  className="p-2 hover:bg-gray-100 rounded-lg cursor-pointer"
                >
                  ✕
                </button>
              </div>
            </div>

            <div className="p-6 space-y-6">
              {/* Shiprocket Live Courier Panel (at the top so it's always immediately visible) */}
              {!["cancelled", "rejected"].includes(normalizeStatus(selectedOrder.orderStatus)) && (
                <div className="border rounded-xl p-4 bg-orange-50/70 border-orange-200 space-y-3">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div className="flex items-center gap-2">
                      <Truck className="w-4 h-4 text-orange-600" />
                      <h4 className="font-bold text-sm text-gray-900">Shiprocket Live Courier</h4>
                    </div>
                    {selectedOrder.shiprocket?.awbCode ? (
                      <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700">
                        AWB: {selectedOrder.shiprocket.awbCode}
                      </span>
                    ) : selectedOrder.shiprocket?.shipmentId ? (
                      <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-800">
                        Shipment ID: {selectedOrder.shiprocket.shipmentId}
                      </span>
                    ) : normalizeStatus(selectedOrder.orderStatus) === "delivered" ? (
                      <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-gray-100 text-gray-600">
                        Delivered (No Shipment Needed)
                      </span>
                    ) : null}
                  </div>

                  {(selectedOrder.shiprocket?.courierName || selectedOrder.shiprocket?.pickupStatus || selectedOrder.shiprocket?.lastStatus) && (
                    <div className="text-xs text-gray-700 flex flex-wrap gap-x-4 gap-y-1">
                      {selectedOrder.shiprocket?.courierName && (
                        <span>
                          Courier: <strong>{selectedOrder.shiprocket.courierName}</strong>
                        </span>
                      )}
                      {selectedOrder.shiprocket?.pickupStatus && (
                        <span>
                          Pickup: <strong>{String(selectedOrder.shiprocket.pickupStatus)}</strong>
                        </span>
                      )}
                      {selectedOrder.shiprocket?.lastStatus && (
                        <span>
                          Status: <strong>{selectedOrder.shiprocket.lastStatus}</strong>
                        </span>
                      )}
                    </div>
                  )}

                  <div className="flex flex-wrap gap-2">
                    {!selectedOrder.shiprocket?.awbCode && normalizeStatus(selectedOrder.orderStatus) !== "delivered" && (
                      <button
                        type="button"
                        onClick={() => handleCreateShiprocketShipment(selectedOrder)}
                        disabled={shippingAction !== null}
                        className="px-3.5 py-2 bg-orange-600 hover:bg-orange-700 text-white text-xs font-bold rounded-lg inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                      >
                        {shippingAction === "create" ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Truck className="w-3.5 h-3.5" />
                        )}
                        <span>
                          {selectedOrder.shiprocket?.shipmentId ? "Assign AWB & Label" : "Create Shiprocket Shipment"}
                        </span>
                      </button>
                    )}

                    {selectedOrder.shiprocket?.shipmentId && !selectedOrder.shiprocket?.awbCode && (
                      <p className="w-full text-[11px] font-medium text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1.5">
                        AWB is not assigned yet (check Shiprocket wallet balance). Once AWB is assigned, <strong>Print Label PDF</strong> and <strong>Request Pickup</strong> will unlock.
                      </p>
                    )}

                    {selectedOrder.shiprocket?.shipmentId && selectedOrder.shiprocket?.awbCode && (
                      <>
                        {selectedOrder.shiprocket?.labelUrl ? (
                          <a
                            href={selectedOrder.shiprocket.labelUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="px-3 py-2 bg-white hover:bg-gray-50 border border-gray-300 text-gray-800 text-xs font-semibold rounded-lg inline-flex items-center gap-1.5"
                          >
                            <Printer className="w-3.5 h-3.5" />
                            <span>Print Label PDF</span>
                          </a>
                        ) : (
                          <button
                            type="button"
                            onClick={() => handleShiprocketLabel(selectedOrder)}
                            disabled={shippingAction !== null}
                            className="px-3 py-2 bg-white hover:bg-gray-50 border border-gray-300 text-gray-800 text-xs font-semibold rounded-lg inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                          >
                            {shippingAction === "label" ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              <Printer className="w-3.5 h-3.5" />
                            )}
                            <span>Generate Label</span>
                          </button>
                        )}

                        {normalizeStatus(selectedOrder.orderStatus) !== "delivered" && (
                          <button
                            type="button"
                            onClick={() => handleShiprocketPickup(selectedOrder)}
                            disabled={shippingAction !== null}
                            className="px-3 py-2 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold rounded-lg inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                          >
                            {shippingAction === "pickup" ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              <Package className="w-3.5 h-3.5" />
                            )}
                            <span>Request Pickup</span>
                          </button>
                        )}
                      </>
                    )}

                    {(selectedOrder.shiprocket?.trackingUrl || selectedOrder.shiprocket?.awbCode) && (
                      <a
                        href={
                          selectedOrder.shiprocket?.trackingUrl ||
                          `https://shiprocket.co/tracking/${encodeURIComponent(selectedOrder.shiprocket?.awbCode || "")}`
                        }
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-3 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold rounded-lg inline-flex items-center gap-1.5"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        <span>Live Track</span>
                      </a>
                    )}
                  </div>
                </div>
              )}

              {/* Cancellation Banner (distinct Customer vs Admin; no OTP kept or displayed) */}
              {(() => {
                const cancelInfo = getCancellationInfo(selectedOrder);
                if (!cancelInfo.isCancelled) return null;
                const isCustomer = cancelInfo.actor === "customer";
                const isAdmin = cancelInfo.actor === "admin";
                return (
                  <div
                    className={`rounded-xl p-4 flex items-start gap-3 border ${
                      isAdmin
                        ? "bg-amber-50 border-amber-200"
                        : "bg-red-50 border-red-200"
                    }`}
                  >
                    <ShieldAlert
                      className={`w-6 h-6 mt-0.5 shrink-0 ${
                        isAdmin ? "text-amber-700" : "text-red-600"
                      }`}
                    />
                    <div className="flex-1">
                      <h4
                        className={`font-bold ${
                          isAdmin ? "text-amber-900" : "text-red-900"
                        }`}
                      >
                        {cancelInfo.label}
                      </h4>
                      <p
                        className={`text-sm mt-0.5 ${
                          isAdmin ? "text-amber-800" : "text-red-700"
                        }`}
                      >
                        {isCustomer
                          ? "This order was cancelled by the customer."
                          : isAdmin
                          ? "This order was cancelled by the admin."
                          : "This order has been cancelled."}
                      </p>
                      {selectedOrder.paymentMethod !== "cod" &&
                        (selectedOrder.paymentStatus === "paid" ||
                          selectedOrder.paymentStatus === "refunded" ||
                          (selectedOrder.refundStatus && selectedOrder.refundStatus !== "none")) && (
                          <div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
                            <span className="font-bold px-2.5 py-0.5 rounded-full bg-white/90 text-gray-800 border border-gray-200">
                              Cancellation Refund:{" "}
                              {selectedOrder.refundStatus === "refunded" || selectedOrder.paymentStatus === "refunded"
                                ? "Completed ✅"
                                : selectedOrder.refundStatus === "processing"
                                ? "Refund Processing"
                                : selectedOrder.refundStatus === "failed"
                                ? "Refund Failed"
                                : "Pending Admin Approval"}
                            </span>
                            {selectedOrder.refundStatus !== "refunded" && selectedOrder.paymentStatus !== "refunded" && (
                              <a
                                href="/admin/refunds"
                                className="font-bold text-indigo-700 hover:underline"
                              >
                                Approve Refund →
                              </a>
                            )}
                          </div>
                        )}
                      {cancelInfo.reason && (
                        <p
                          className={`text-sm mt-1 ${
                            isAdmin ? "text-amber-800" : "text-red-700"
                          }`}
                        >
                          <strong>Reason:</strong> {cancelInfo.reason}
                        </p>
                      )}
                      {cancelInfo.cancelledAt && (
                        <p
                          className={`text-xs mt-1 ${
                            isAdmin ? "text-amber-600" : "text-red-500"
                          }`}
                        >
                          Cancelled on: {new Date(cancelInfo.cancelledAt).toLocaleString()}
                        </p>
                      )}
                    </div>
                  </div>
                );
              })()}

              {/* Order Status Timeline */}
              <div className="bg-gray-50 rounded-xl p-4">
                <h3 className="font-semibold text-gray-900 mb-3">Order Status</h3>
                <div className="flex items-center justify-between">
                  {["pending", "confirmed", "shipped", "out_for_delivery", "delivered"].map((status, idx) => (
                    <div key={status} className="flex-1 text-center">
                      <div
                        className={`w-8 h-8 rounded-full flex items-center justify-center mx-auto mb-2 ${
                          ["pending", "confirmed", "shipped", "out_for_delivery", "delivered"].indexOf(normalizeStatus(selectedOrder.orderStatus)) >= idx
                            ? "bg-green-500 text-white"
                            : "bg-gray-200 text-gray-400"
                        }`}
                      >
                        {status === "pending" && <Clock className="w-4 h-4" />}
                        {status === "confirmed" && <CheckCircle className="w-4 h-4" />}
                        {status === "shipped" && <Truck className="w-4 h-4" />}
                        {status === "out_for_delivery" && <Truck className="w-4 h-4" />}
                        {status === "delivered" && <CheckCircle className="w-4 h-4" />}
                      </div>
                      <p className="text-xs text-gray-600 capitalize">
                        {status === "out_for_delivery" ? "Out for Delivery" : status}
                      </p>
                    </div>
                  ))}
                </div>
              </div>

              {Array.isArray(selectedOrder.statusHistory) && selectedOrder.statusHistory.length > 0 && (
                <div className="bg-gray-50 rounded-xl p-4">
                  <h3 className="font-semibold text-gray-900 mb-3">Status History</h3>
                  <div className="space-y-3">
                    {selectedOrder.statusHistory.map((entry, index) => (
                      <div key={`${entry.status}-${index}`} className="flex gap-3 p-3 rounded-lg bg-white border border-gray-100">
                        <div className="mt-1 w-3 h-3 rounded-full bg-orange-500 shrink-0"></div>
                        <div className="flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="font-semibold text-gray-900 capitalize">
                              {normalizeStatus(entry.status).replace(/_/g, " ")}
                            </p>
                            <span className="text-xs text-gray-500">
                              {entry.changedByRole ? `by ${entry.changedByRole}` : ""}
                            </span>
                          </div>
                          <p className="text-xs text-gray-500 mt-1">
                            {entry.changedAt ? new Date(entry.changedAt).toLocaleString() : ""}
                          </p>
                          {entry.note ? (
                            <p className="text-sm text-gray-600 mt-1">
                              {entry.note.replace(/\s*\(Verified with 4-digit Customer OTP\)/gi, "").trim()}
                            </p>
                          ) : null}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Customer Information */}
              <div>
                <h3 className="font-semibold text-gray-900 mb-3">Customer Information</h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 bg-gray-50 rounded-xl p-4">
                  <div className="flex items-center gap-2">
                    <User className="w-4 h-4 text-gray-400" />
                    <div>
                      <p className="text-xs text-gray-500">Customer Name</p>
                      <p className="font-medium text-gray-900">{getCustomerName(selectedOrder)}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Phone className="w-4 h-4 text-gray-400" />
                    <div>
                      <p className="text-xs text-gray-500">Phone Number</p>
                      <p className="font-medium text-gray-900">{getCustomerPhone(selectedOrder)}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Mail className="w-4 h-4 text-gray-400" />
                    <div>
                      <p className="text-xs text-gray-500">Email Address</p>
                      <p className="font-medium text-gray-900">{getCustomerEmail(selectedOrder)}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Calendar className="w-4 h-4 text-gray-400" />
                    <div>
                      <p className="text-xs text-gray-500">Order Date</p>
                      <p className="font-medium text-gray-900">{new Date(selectedOrder.createdAt).toLocaleString()}</p>
                    </div>
                  </div>
                </div>
              </div>

              {/* Shipping Address */}
              <div>
                <h3 className="font-semibold text-gray-900 mb-3">Shipping Address</h3>
                <div className="bg-gray-50 rounded-xl p-4">
                  <div className="flex items-start gap-2">
                    <MapPin className="w-4 h-4 text-gray-400 mt-0.5" />
                    <div>
                      <p className="text-xs text-gray-500">Recipient</p>
                      <p className="font-medium text-gray-900">{getCustomerName(selectedOrder)}</p>
                      <p className="text-xs text-gray-500 mt-3">Address</p>
                      <p className="text-gray-600 text-sm">{getCustomerAddress(selectedOrder)}</p>
                      <p className="text-xs text-gray-500 mt-3">Phone</p>
                      <p className="text-gray-600 text-sm">📞 {getCustomerPhone(selectedOrder)}</p>
                      <p className="text-xs text-gray-500 mt-3">Email</p>
                      <p className="text-gray-600 text-sm">✉️ {getCustomerEmail(selectedOrder)}</p>
                    </div>
                  </div>
                </div>
              </div>

              {/* Order Items */}
              <div>
                <h3 className="font-semibold text-gray-900 mb-3">Order Items</h3>
                <div className="space-y-3">
                  {selectedOrder.products.map((item, idx) => {
                    const productPrice = getProductPrice(item);
                    const productName = getProductName(item);
                    const itemTotal = productPrice * (item.quantity || 1);

                    return (
                      <div key={idx} className="flex gap-4 py-3 border-b last:border-0">
                        <div className="relative w-16 h-16 bg-gray-100 rounded-lg overflow-hidden flex-shrink-0 border">
                          <ProductImage
                            product={item}
                            alt={productName}
                            fill
                            className="w-full h-full object-contain"
                          />
                        </div>
                        <div className="flex-1">
                          <p className="font-medium text-gray-900">{productName}</p>
                          <div className="flex gap-4 mt-1">
                            <p className="text-sm text-gray-500">Quantity: {item.quantity || 1}</p>
                            <p className="text-sm text-gray-500">Price: ₹{productPrice.toFixed(2)}</p>
                          </div>
                        </div>
                        <div className="text-right">
                          <p className="font-bold text-gray-900">₹{itemTotal.toFixed(2)}</p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Order Summary */}
              <div className="border-t pt-4">
                <div className="flex justify-between items-center py-2">
                  <span className="text-gray-600">Subtotal</span>
                  <span className="text-gray-900">₹{Number(selectedOrder.subtotal ?? selectedOrder.orderValue ?? 0).toFixed(2)}</span>
                </div>
                {Number(selectedOrder.discount || 0) > 0 && (
                  <div className="flex justify-between items-center py-2">
                    <span className="text-green-600">
                      Discount{selectedOrder.couponCode ? ` (${selectedOrder.couponCode})` : ""}
                    </span>
                    <span className="text-green-600 font-medium">-₹{Number(selectedOrder.discount || 0).toFixed(2)}</span>
                  </div>
                )}
                <div className="flex justify-between items-center py-2">
                  <span className="text-gray-600">Shipping</span>
                  <span className={Number(selectedOrder.shippingCharge || 0) > 0 ? "text-gray-900" : "text-green-600"}>
                    {Number(selectedOrder.shippingCharge || 0) > 0
                      ? `₹${Number(selectedOrder.shippingCharge).toFixed(2)}`
                      : "Free"}
                  </span>
                </div>
                {Number(selectedOrder.codFee || 0) > 0 && (
                  <div className="flex justify-between items-center py-2">
                    <span className="text-gray-600">COD Fee</span>
                    <span className="text-gray-900">₹{Number(selectedOrder.codFee).toFixed(2)}</span>
                  </div>
                )}
                <div className="flex justify-between items-center py-2 border-t mt-2 pt-2">
                  <span className="text-lg font-semibold text-gray-900">Total Amount</span>
                  <span className="text-xl font-bold text-orange-600">₹{(selectedOrder.orderValue || 0).toFixed(2)}</span>
                </div>
                <div className="flex justify-between items-center py-2">
                  <span className="text-gray-600">Payment Method</span>
                  <span className="text-gray-900 dark:text-white">
                    {selectedOrder.paymentMethod === "cod"
                      ? "Cash on Delivery"
                      : selectedOrder.paymentMethod === "upi"
                      ? "UPI Payment"
                      : selectedOrder.paymentMethod === "stripe"
                      ? "Card Payment"
                      : "Online Payment (Razorpay)"}
                  </span>
                </div>
                <div className="flex justify-between items-center py-2">
                  <span className="text-gray-600">Payment Status</span>
                  <span className={`font-medium ${selectedOrder.paymentStatus === "paid" ? "text-green-600" : selectedOrder.paymentStatus === "refunded" ? "text-purple-600" : "text-yellow-600"}`}>
                    {selectedOrder.paymentStatus === "paid" ? "Paid" : selectedOrder.paymentStatus === "refunded" ? "Refunded" : "Pending"}
                  </span>
                </div>
              </div>
            </div>

            <div className="sticky bottom-0 bg-white border-t p-4 flex flex-wrap items-center gap-3">
              {normalizeStatus(selectedOrder.orderStatus) === "cancelled" ? (
                <div className="flex-1 py-2.5 px-3.5 bg-gray-100 dark:bg-gray-700/50 border border-gray-200 dark:border-gray-600 text-gray-700 dark:text-gray-300 text-xs rounded-xl flex items-center gap-2 font-medium">
                  <Lock className="w-4 h-4 text-gray-500 shrink-0" />
                  <span>
                    Status is permanently locked as{" "}
                    <strong className="capitalize font-bold text-gray-900 dark:text-white">
                      {normalizeStatus(selectedOrder.orderStatus).replace(/_/g, " ")}
                    </strong>{" "}
                    (cannot be modified).
                  </span>
                </div>
              ) : normalizeStatus(selectedOrder.orderStatus) === "delivered" ? (
                <div className="flex-1 py-2.5 px-3.5 bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs rounded-xl flex items-center justify-between gap-2 font-medium flex-wrap">
                  <span className="inline-flex items-center gap-2">
                    <Lock className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span>
                      Delivered order is permanently locked — cannot be cancelled. Manage post-delivery requests via{" "}
                      <Link href="/admin/returns" className="underline font-bold">Returns</Link> or{" "}
                      <Link href="/admin/replacements" className="underline font-bold">Replacements</Link>.
                    </span>
                  </span>
                </div>
              ) : (
                <>
                  <select
                    value={normalizeStatus(selectedOrder.orderStatus)}
                    onChange={(e) => updateOrderStatus(selectedOrder._id, e.target.value)}
                    disabled={updatingStatus === selectedOrder._id}
                    className="flex-1 px-4 py-2 border rounded-lg focus:ring-2 focus:ring-orange-500 text-sm font-medium disabled:opacity-50"
                  >
                    <option value="pending">📋 Pending</option>
                    <option value="confirmed">✅ Confirmed</option>
                    <option value="shipped">🚚 Shipped</option>
                    <option value="out_for_delivery">📦 Out for Delivery</option>
                    <option value="delivered">✅ Delivered</option>
                    <option value="cancelled">❌ Cancel Order</option>
                  </select>

                  <button
                    type="button"
                    disabled={updatingStatus === selectedOrder._id}
                    onClick={() => updateOrderStatus(selectedOrder._id, "cancelled")}
                    className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white font-medium rounded-lg flex items-center gap-1.5 transition shadow-sm cursor-pointer disabled:opacity-50"
                  >
                    <XCircle className="w-4 h-4" />
                    Cancel Order
                  </button>
                </>
              )}

              <button
                type="button"
                onClick={() => handleAdminInvoice(selectedOrder)}
                className="px-4 py-2 bg-orange-600 hover:bg-orange-700 text-white font-semibold rounded-lg flex items-center gap-1.5 text-sm transition cursor-pointer"
              >
                <Download className="w-4 h-4" />
                <span>Download Invoice</span>
              </button>

              <button
                onClick={() => setShowDetailModal(false)}
                className="px-6 py-2 border rounded-lg hover:bg-gray-50 font-medium cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
