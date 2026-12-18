"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Package, Loader2, Calendar, IndianRupee, Truck, Clock, CheckCircle, XCircle, ChevronRight, Download, Trash2 } from "lucide-react";
import toast from "react-hot-toast";
import { generateAndDownloadInvoice } from "@/lib/invoice";
import { resolveProductImage } from "@/lib/imageHelper";
import ProductImage from "@/components/ProductImage";
import { cachedJson } from "@/lib/clientCache";

interface Order {
  _id: string;
  trackingId?: string;
  trackingLocation?: string;
  courierPartner?: string;
  products: Array<{
    productId?: any;
    quantity: number;
    price?: number;
  }>;
  orderValue: number;
  orderStatus: string;
  paymentMethod?: string;
  shippingAddress?: any;
  guestAddress?: any;
  createdAt: string;
}

export default function OrdersPage() {
  const router = useRouter();
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);

  const API_URL = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000").replace(/\/$/, "");

  const fetchOrders = async () => {
    const token = localStorage.getItem("token");
    if (!token) {
      router.push("/login");
      return;
    }
    try {
      const res = await fetch(`${API_URL}/orders/user-orders`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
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
        setOrders([]);
      }
    } catch (err) {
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

  if (orders.length === 0) {
    return (
      <div className="min-h-[60vh] flex flex-col items-center justify-center px-4">
        <div className="w-24 h-24 bg-gray-100 rounded-full flex items-center justify-center mb-4">
          <Package className="w-12 h-12 text-gray-400" />
        </div>
        <h2 className="text-2xl font-semibold text-gray-700">No orders yet</h2>
        <p className="text-gray-500 mt-2 text-center">Looks like you haven&apos;t placed any order.</p>
        <Link href="/products" className="mt-6 bg-orange-500 hover:bg-orange-600 text-white px-6 py-2.5 rounded-xl font-medium transition shadow-md">
          Start Shopping
        </Link>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100 py-6 sm:py-10 pb-24 md:pb-10 px-3 sm:px-6">
      <div className="max-w-5xl mx-auto">
        <div className="mb-6 sm:mb-8">
          <h1 className="text-2xl sm:text-3xl md:text-4xl font-bold text-gray-800 flex items-center gap-2">
            📦 My Orders
          </h1>
          <p className="text-gray-500 mt-1">Track and manage all your orders & download tax invoices</p>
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
                            : normalizeStatus(order.orderStatus)}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Product preview & Actions */}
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
    </div>
  );
}
