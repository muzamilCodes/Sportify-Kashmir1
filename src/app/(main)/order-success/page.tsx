"use client";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import {
  CheckCircle,
  Download,
  Home,
  MapPin,
  Package,
  Share2,
  Shield,
  Truck,
} from "lucide-react";
import toast from "react-hot-toast";
import LiveOrderTracker, { LiveOrder } from "@/components/LiveOrderTracker";
import { generateAndDownloadInvoice } from "@/lib/invoice";

interface OrderDetails extends LiveOrder {
  orderId?: string;
  estimatedDelivery?: string;
  shippingAddress?: {
    firstName: string;
    lastName: string;
    street: string;
    city: string;
    state: string;
    pincode: string;
    mobile: string;
  };
}

function OrderSuccessContent() {
  const searchParams = useSearchParams();
  const orderId = searchParams.get("order_id");
  const [order, setOrder] = useState<OrderDetails | null>(null);
  const [loading, setLoading] = useState(true);

  const API_URL = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000").replace(/\/$/, "");

  useEffect(() => {
    if (typeof window !== "undefined") {
      void import("canvas-confetti").then((confettiModule) => {
        const confetti = confettiModule.default;
        confetti({
          particleCount: 110,
          spread: 70,
          origin: { y: 0.6 },
          colors: ["#10b981", "#f97316", "#3b82f6", "#f59e0b"],
        });
      });

      if (orderId) {
        try {
          const cached = sessionStorage.getItem(`sportify_recent_order_${orderId}`);
          if (cached) {
            setOrder(JSON.parse(cached));
            setLoading(false);
          }
        } catch {
          // Ignore invalid cache
        }
      }
    }

    const fetchOrderDetails = async () => {
      if (!orderId) {
        setLoading(false);
        return;
      }

      try {
        const token = typeof window !== "undefined" ? localStorage.getItem("token") : null;
        const response = await fetch(`${API_URL}/orders/fetchOrderById/${orderId}`, {
          headers: { ...(token && { Authorization: `Bearer ${token}` }) },
          cache: "no-store",
        });

        const result = await response.json();
        if (result.success && result.data) {
          setOrder(result.data);
        }
      } catch (error) {
        console.error("Error fetching order:", error);
      } finally {
        setLoading(false);
      }
    };

    void fetchOrderDetails();
  }, [orderId, API_URL]);

  const downloadInvoice = () => {
    if (order) {
      generateAndDownloadInvoice(order as any);
      toast.success("Invoice opened — select Save as PDF to download");
    }
  };

  const shareOrder = () => {
    if (typeof navigator === "undefined") return;
    if (navigator.share) {
      void navigator.share({
        title: "Live Order Tracking - Sportify Kashmir",
        text: `Tracking Order #${order?._id?.slice(-8)} (${order?.trackingId || ""})`,
        url: window.location.href,
      });
    } else if (navigator.clipboard) {
      void navigator.clipboard.writeText(window.location.href);
      toast.success("Tracking link copied to clipboard!");
    }
  };

  if (loading && !order) {
    return (
      <div className="min-h-screen bg-gray-50 dark:bg-zinc-950 flex items-center justify-center">
        <div className="text-center">
          <div className="inline-block animate-spin rounded-full h-12 w-12 border-b-2 border-orange-500" />
          <p className="mt-4 text-gray-600 dark:text-zinc-300 font-medium">
            Initializing live tracking...
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="sk-page-shell min-h-screen pb-14">
      {/* Compact Celebration Header */}
      <div className="bg-gradient-to-r from-emerald-600 via-teal-600 to-emerald-700 text-white py-8 px-4">
        <div className="container mx-auto max-w-5xl flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-4 text-center sm:text-left flex-col sm:flex-row">
            <div className="w-16 h-16 bg-white/15 backdrop-blur-md rounded-2xl flex items-center justify-center border border-white/25 shrink-0">
              <CheckCircle className="w-10 h-10 text-white" />
            </div>
            <div>
              <h1 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight">
                Order Confirmed! Live Tracking Active
              </h1>
              <p className="text-sm text-emerald-50 mt-1">
                Order #{order?._id?.slice(-8) || orderId?.slice(-8)}
                {order?.trackingId ? ` • Tracking ID: ${order.trackingId}` : ""}
              </p>
            </div>
          </div>

          <div className="bg-white/15 backdrop-blur-md border border-white/20 px-5 py-2.5 rounded-2xl text-center">
            <p className="text-[11px] uppercase tracking-wider text-emerald-100 font-semibold">Total Amount</p>
            <p className="text-xl font-black text-white">
              ₹{Number(order?.orderValue || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </p>
          </div>
        </div>
      </div>

      <div className="container mx-auto px-4 py-6 max-w-5xl space-y-6">
        {/* Quick Actions */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <Link
            href={order?._id || orderId ? `/orders/${order?._id || orderId}` : "/orders"}
            className="flex items-center justify-center gap-2 bg-orange-600 hover:bg-orange-700 text-white rounded-xl p-3 text-sm font-bold shadow-sm transition"
          >
            <Truck className="w-4 h-4" />
            <span>Fullscreen Tracker</span>
          </Link>
          <button
            type="button"
            onClick={downloadInvoice}
            className="flex items-center justify-center gap-2 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl p-3 text-sm font-semibold text-zinc-800 dark:text-zinc-100 hover:border-orange-400 transition cursor-pointer"
          >
            <Download className="w-4 h-4 text-blue-500" />
            <span>Tax Invoice</span>
          </button>
          <button
            type="button"
            onClick={shareOrder}
            className="flex items-center justify-center gap-2 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl p-3 text-sm font-semibold text-zinc-800 dark:text-zinc-100 hover:border-orange-400 transition cursor-pointer"
          >
            <Share2 className="w-4 h-4 text-emerald-500" />
            <span>Share Tracking</span>
          </button>
          <Link
            href="/products"
            className="flex items-center justify-center gap-2 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl p-3 text-sm font-semibold text-zinc-800 dark:text-zinc-100 hover:border-orange-400 transition"
          >
            <Home className="w-4 h-4 text-orange-500" />
            <span>Shop More</span>
          </Link>
        </div>

        {/* Immediate Live Product & Order Tracking */}
        {orderId && (
          <LiveOrderTracker
            orderId={String(order?._id || orderId)}
            initialOrder={order}
            onOrderUpdate={(updated: LiveOrder) =>
              setOrder((prev) => (prev ? { ...prev, ...updated } : (updated as OrderDetails)))
            }
            showProducts
            showHistory
          />
        )}

        {/* Shipping & Payment Details */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {order?.shippingAddress && (
            <div className="bg-white dark:bg-zinc-900 rounded-2xl shadow-sm border border-zinc-200 dark:border-zinc-800 p-5">
              <h2 className="font-bold text-base text-zinc-900 dark:text-white mb-3 flex items-center gap-2">
                <MapPin className="w-4 h-4 text-orange-500" />
                Shipping Address
              </h2>
              <div className="space-y-1 text-sm text-zinc-600 dark:text-zinc-300">
                <p className="font-bold text-zinc-900 dark:text-white">
                  {order.shippingAddress.firstName} {order.shippingAddress.lastName}
                </p>
                <p>{order.shippingAddress.street}</p>
                <p>
                  {order.shippingAddress.city}, {order.shippingAddress.state} - {order.shippingAddress.pincode}
                </p>
                <p>Phone: {order.shippingAddress.mobile}</p>
              </div>
            </div>
          )}

          <div className="bg-white dark:bg-zinc-900 rounded-2xl shadow-sm border border-zinc-200 dark:border-zinc-800 p-5">
            <h2 className="font-bold text-base text-zinc-900 dark:text-white mb-3 flex items-center gap-2">
              <Shield className="w-4 h-4 text-orange-500" />
              Payment &amp; Order Summary
            </h2>
            <div className="space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-zinc-500 dark:text-zinc-400">Payment Method</span>
                <span className="font-semibold text-zinc-900 dark:text-white">
                  {order?.paymentMethod === "cod" ? "Cash on Delivery" : "Online Payment"}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-zinc-500 dark:text-zinc-400">Payment Status</span>
                <span className="text-emerald-600 dark:text-emerald-400 font-bold">
                  {order?.paymentMethod === "cod" ? "Pay on Delivery" : "Paid"}
                </span>
              </div>
              <div className="flex justify-between pt-2 border-t border-zinc-200 dark:border-zinc-800 font-extrabold">
                <span className="text-zinc-900 dark:text-white">Total Paid / Payable</span>
                <span className="text-orange-600">₹{Number(order?.orderValue || 0).toFixed(2)}</span>
              </div>
              <div className="pt-2">
                <Link
                  href="/orders"
                  className="inline-flex items-center gap-1.5 text-xs font-bold text-orange-600 hover:underline"
                >
                  <Package className="w-3.5 h-3.5" />
                  View All My Orders
                </Link>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function OrderSuccessPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-gray-50 flex items-center justify-center">
          <div className="text-center">
            <div className="inline-block animate-spin rounded-full h-12 w-12 border-b-2 border-orange-500" />
            <p className="mt-4 text-gray-600">Loading live tracking...</p>
          </div>
        </div>
      }
    >
      <OrderSuccessContent />
    </Suspense>
  );
}
