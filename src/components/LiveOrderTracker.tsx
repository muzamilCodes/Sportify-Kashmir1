"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  Check,
  CheckCircle2,
  Clock,
  Copy,
  MapPin,
  Package,
  Radio,
  RefreshCw,
  Truck,
  XCircle,
} from "lucide-react";
import toast from "react-hot-toast";
import ProductImage from "@/components/ProductImage";

export interface LiveOrderProduct {
  productId?: {
    _id?: string;
    name?: string;
    price?: number;
    discount?: number;
    productImgUrls?: string[];
  } | string;
  quantity: number;
  price?: number;
  size?: string;
  color?: string;
}

export interface LiveOrderStatusEntry {
  status: string;
  changedAt?: string;
  changedByRole?: string;
  note?: string;
}

export interface LiveOrder {
  _id: string;
  orderId?: string;
  trackingId?: string;
  courierPartner?: string;
  trackingLocation?: string;
  estimatedDeliveryAt?: string;
  orderValue: number;
  orderStatus: string;
  paymentMethod?: string;
  paymentStatus?: string;
  createdAt: string;
  statusHistory?: LiveOrderStatusEntry[];
  rejectionDetails?: {
    isRejected?: boolean;
    reason?: string;
    rejectedAt?: string;
  };
  products: LiveOrderProduct[];
}

interface LiveOrderTrackerProps {
  orderId: string;
  initialOrder?: LiveOrder | null;
  onOrderUpdate?: (updated: LiveOrder) => void;
  showProducts?: boolean;
  showHistory?: boolean;
}

const STEPS = [
  { key: "pending", label: "Order Placed", sub: "Received", icon: Clock },
  { key: "confirmed", label: "Confirmed", sub: "Packed at Hub", icon: Package },
  { key: "shipped", label: "Shipped", sub: "In Transit", icon: Truck },
  { key: "out_for_delivery", label: "Out for Delivery", sub: "Rider Assigned", icon: MapPin },
  { key: "delivered", label: "Delivered", sub: "Completed", icon: CheckCircle2 },
];

export function normalizeTrackingStatus(status?: string) {
  if (!status) return "pending";
  if (status === "processing") return "confirmed";
  return status.replace(/-/g, "_").toLowerCase();
}

export default function LiveOrderTracker({
  orderId,
  initialOrder = null,
  onOrderUpdate,
  showProducts = true,
  showHistory = true,
}: LiveOrderTrackerProps) {
  const [order, setOrder] = useState<LiveOrder | null>(initialOrder);
  const [streamState, setStreamState] = useState<"connecting" | "live" | "polling">("connecting");
  const [refreshing, setRefreshing] = useState(false);
  const lastSignatureRef = useRef<string>("");
  const onUpdateRef = useRef(onOrderUpdate);
  onUpdateRef.current = onOrderUpdate;

  const API_URL = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000").replace(/\/$/, "");

  useEffect(() => {
    if (initialOrder) {
      setOrder(initialOrder);
      lastSignatureRef.current = `${normalizeTrackingStatus(initialOrder.orderStatus)}|${initialOrder.trackingLocation || ""}`;
    }
  }, [initialOrder]);

  const applyIncomingOrder = (incoming: LiveOrder, announceChange: boolean) => {
    if (!incoming?._id) return;
    const nextSig = `${normalizeTrackingStatus(incoming.orderStatus)}|${incoming.trackingLocation || ""}`;
    const changed = Boolean(lastSignatureRef.current && lastSignatureRef.current !== nextSig);
    lastSignatureRef.current = nextSig;
    setOrder(incoming);
    if (typeof window !== "undefined") {
      try {
        sessionStorage.setItem(`sportify_recent_order_${incoming._id}`, JSON.stringify(incoming));
      } catch {
        // Ignore storage quota errors
      }
    }
    if (announceChange && changed) {
      const label = normalizeTrackingStatus(incoming.orderStatus).replace(/_/g, " ");
      toast.success(`Live Order Update: ${label}`, { icon: "🚚" });
    }
    onUpdateRef.current?.(incoming);
  };

  const fetchLatestOnce = async (announce = false) => {
    try {
      setRefreshing(true);
      const token = typeof window !== "undefined" ? localStorage.getItem("token") : null;
      if (!token || !orderId) return;
      const res = await fetch(`${API_URL}/orders/track/${orderId}`, {
        headers: { Authorization: `Bearer ${token}` },
        cache: "no-store",
      });
      if (!res.ok) return;
      const json = await res.json();
      if (json?.success && json.data) {
        applyIncomingOrder(json.data, announce);
      }
    } catch {
      // Silent retry
    } finally {
      setRefreshing(false);
    }
  };

  useEffect(() => {
    if (!orderId || typeof window === "undefined") return;
    const token = localStorage.getItem("token");
    if (!token) return;

    let closed = false;
    let pollTimer: ReturnType<typeof setInterval> | null = null;
    let source: EventSource | null = null;

    const startPollingFallback = () => {
      if (pollTimer || closed) return;
      setStreamState("polling");
      pollTimer = setInterval(() => {
        void fetchLatestOnce(true);
      }, 10000);
    };

    try {
      const streamUrl = `${API_URL}/orders/track/${encodeURIComponent(orderId)}/stream?token=${encodeURIComponent(token)}`;
      source = new EventSource(streamUrl);
      source.addEventListener("order", (evt: MessageEvent) => {
        if (closed) return;
        setStreamState("live");
        try {
          const parsed = JSON.parse(evt.data) as LiveOrder;
          applyIncomingOrder(parsed, true);
        } catch {
          // Ignore malformed event
        }
      });
      source.onopen = () => {
        if (!closed) setStreamState("live");
      };
      source.onerror = () => {
        if (!closed && source?.readyState === EventSource.CLOSED) {
          startPollingFallback();
        }
      };
    } catch {
      startPollingFallback();
    }

    return () => {
      closed = true;
      if (source) source.close();
      if (pollTimer) clearInterval(pollTimer);
    };
  }, [orderId, API_URL]);

  const normalizedStatus = normalizeTrackingStatus(order?.orderStatus);
  const isCancelled = normalizedStatus === "cancelled" || normalizedStatus === "rejected";
  const stepIndex = STEPS.findIndex((s) => s.key === normalizedStatus);
  const activeStepIndex = isCancelled ? -1 : stepIndex < 0 ? 0 : stepIndex;

  const estimatedDeliveryLabel = useMemo(() => {
    const base = order?.estimatedDeliveryAt
      ? new Date(order.estimatedDeliveryAt)
      : order?.createdAt
      ? new Date(new Date(order.createdAt).getTime() + 3 * 24 * 60 * 60 * 1000)
      : null;
    if (!base || Number.isNaN(base.getTime())) return "2-3 Business Days (Express)";
    return base.toLocaleDateString("en-IN", {
      weekday: "short",
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  }, [order?.estimatedDeliveryAt, order?.createdAt]);

  const historyList = useMemo(() => {
    const raw = Array.isArray(order?.statusHistory) ? [...order.statusHistory] : [];
    return raw.reverse();
  }, [order?.statusHistory]);

  const trackingCode = order?.trackingId || (order?._id ? `SKTRK-${order._id.slice(-8).toUpperCase()}` : "SKTRK-LIVE");

  const copyTrackingId = () => {
    if (typeof navigator === "undefined" || !navigator.clipboard) return;
    void navigator.clipboard.writeText(trackingCode);
    toast.success(`Tracking ID ${trackingCode} copied`);
  };

  if (!order) {
    return (
      <div className="bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200 dark:border-zinc-800 p-6 animate-pulse">
        <div className="h-5 w-48 bg-zinc-200 dark:bg-zinc-800 rounded mb-4" />
        <div className="h-24 w-full bg-zinc-100 dark:bg-zinc-800/60 rounded-xl" />
      </div>
    );
  }

  return (
    <div className="bg-white dark:bg-zinc-900 rounded-2xl shadow-sm border border-zinc-200 dark:border-zinc-800 overflow-hidden">
      {/* Live Header Strip */}
      <div className="px-5 py-4 bg-gradient-to-r from-orange-50 via-amber-50/50 to-white dark:from-zinc-800 dark:via-zinc-900 dark:to-zinc-900 border-b border-zinc-200 dark:border-zinc-800 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-extrabold bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
            <Radio className={`w-3.5 h-3.5 ${streamState === "live" ? "animate-pulse text-emerald-600 dark:text-emerald-400" : ""}`} />
            {streamState === "live" ? "LIVE TRACKING" : streamState === "polling" ? "AUTO SYNC" : "CONNECTING LIVE"}
          </span>
          <span className="text-sm font-bold text-zinc-900 dark:text-white">
            Real-Time Product Shipment Tracker
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={copyTrackingId}
            className="inline-flex items-center gap-1.5 text-xs font-mono font-bold px-2.5 py-1 rounded-lg bg-white dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 text-zinc-800 dark:text-zinc-200 hover:border-orange-400 cursor-pointer"
            title="Copy Tracking ID"
          >
            <span>{trackingCode}</span>
            <Copy className="w-3.5 h-3.5 text-zinc-500" />
          </button>
          <button
            type="button"
            onClick={() => void fetchLatestOnce(true)}
            disabled={refreshing}
            className="p-1.5 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300 hover:text-orange-500 cursor-pointer"
            title="Refresh live tracking now"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? "animate-spin text-orange-500" : ""}`} />
          </button>
        </div>
      </div>

      <div className="p-5 sm:p-6 space-y-6">
        {/* Live Courier, Location & ETA Summary */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="p-3.5 rounded-xl bg-zinc-50 dark:bg-zinc-800/70 border border-zinc-200/80 dark:border-zinc-700/60">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-zinc-500 dark:text-zinc-400">
              Current Location / Hub
            </p>
            <p className="text-xs sm:text-sm font-bold text-zinc-900 dark:text-white mt-1 flex items-start gap-1.5">
              <MapPin className="w-4 h-4 text-orange-500 shrink-0 mt-0.5" />
              <span>{order.trackingLocation || "Order Received • Handwara Warehouse, Kashmir"}</span>
            </p>
          </div>
          <div className="p-3.5 rounded-xl bg-zinc-50 dark:bg-zinc-800/70 border border-zinc-200/80 dark:border-zinc-700/60">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-zinc-500 dark:text-zinc-400">
              Delivery Partner
            </p>
            <p className="text-xs sm:text-sm font-bold text-zinc-900 dark:text-white mt-1 flex items-center gap-1.5">
              <Truck className="w-4 h-4 text-orange-500 shrink-0" />
              <span>{order.courierPartner || "Sportify Kashmir Express"}</span>
            </p>
          </div>
          <div className="p-3.5 rounded-xl bg-zinc-50 dark:bg-zinc-800/70 border border-zinc-200/80 dark:border-zinc-700/60">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-zinc-500 dark:text-zinc-400">
              {normalizedStatus === "delivered" ? "Delivered Status" : "Estimated Delivery"}
            </p>
            <p className="text-xs sm:text-sm font-bold text-emerald-700 dark:text-emerald-400 mt-1">
              {normalizedStatus === "delivered" ? "Delivered Successfully" : isCancelled ? "Order Cancelled" : estimatedDeliveryLabel}
            </p>
          </div>
        </div>

        {/* 5-Step Real-Time Progress Stepper */}
        {isCancelled ? (
          <div className="p-4 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800 flex items-start gap-3">
            <XCircle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-bold text-rose-900 dark:text-rose-200 capitalize">
                Order {normalizedStatus.replace(/_/g, " ")}
              </p>
              <p className="text-xs text-rose-700 dark:text-rose-300 mt-0.5">
                {order.rejectionDetails?.reason || "Tracking stopped because this order was cancelled."}
              </p>
            </div>
          </div>
        ) : (
          <div className="relative pt-2 pb-1">
            <div className="hidden sm:block absolute top-6 left-[10%] right-[10%] h-1 bg-zinc-200 dark:bg-zinc-800 rounded-full">
              <div
                className="h-full bg-gradient-to-r from-orange-500 to-emerald-500 rounded-full transition-all duration-500"
                style={{ width: `${(activeStepIndex / (STEPS.length - 1)) * 100}%` }}
              />
            </div>

            <div className="grid grid-cols-5 gap-1 sm:gap-2 relative z-10">
              {STEPS.map((step, idx) => {
                const Icon = step.icon;
                const isDone = idx <= activeStepIndex;
                const isCurrent = idx === activeStepIndex;
                return (
                  <div key={step.key} className="flex flex-col items-center text-center min-w-0">
                    <div
                      className={`w-8 h-8 sm:w-10 sm:h-10 rounded-full flex items-center justify-center border-2 transition-all duration-300 shrink-0 ${
                        isCurrent
                          ? "bg-orange-500 border-orange-500 text-white ring-4 ring-orange-500/20 shadow-md"
                          : isDone
                          ? "bg-emerald-500 border-emerald-500 text-white"
                          : "bg-white dark:bg-zinc-900 border-zinc-300 dark:border-zinc-700 text-zinc-400"
                      }`}
                    >
                      {isDone && !isCurrent ? <Check className="w-3.5 h-3.5 sm:w-4 sm:h-4" /> : <Icon className="w-3.5 h-3.5 sm:w-4 sm:h-4" />}
                    </div>
                    <p className={`text-[10px] sm:text-xs font-bold mt-1.5 sm:mt-2 leading-tight break-words w-full ${isDone ? "text-zinc-900 dark:text-white" : "text-zinc-400 dark:text-zinc-500"}`}>
                      {step.label}
                    </p>
                    <p className="hidden sm:block text-[10px] text-zinc-500 dark:text-zinc-400 mt-0.5">
                      {step.sub}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Purchased Products Being Tracked */}
        {showProducts && Array.isArray(order.products) && order.products.length > 0 && (
          <div className="pt-4 border-t border-zinc-200 dark:border-zinc-800">
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-zinc-500 dark:text-zinc-400 mb-3 flex items-center gap-1.5">
              <Package className="w-3.5 h-3.5 text-orange-500" />
              Items in This Shipment ({order.products.length})
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {order.products.map((item, idx) => {
                const prodObj = typeof item.productId === "object" && item.productId ? item.productId : null;
                const prodId = prodObj?._id || (typeof item.productId === "string" ? item.productId : "");
                const name = prodObj?.name || "Sportify Kashmir Product";
                const qty = Number(item.quantity) || 1;
                const unitPrice =
                  Number(item.price) ||
                  (prodObj?.discount
                    ? Number(prodObj.price || 0) * (1 - Number(prodObj.discount) / 100)
                    : Number(prodObj?.price || 0));

                return (
                  <Link
                    key={`${prodId || idx}-${idx}`}
                    href={prodId ? `/product/${prodId}` : "/products"}
                    className="flex items-center gap-3 p-3 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-800/40 hover:border-orange-400 transition"
                  >
                    <div className="relative w-14 h-14 rounded-lg overflow-hidden bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 shrink-0">
                      <ProductImage
                        product={prodObj || item}
                        alt={name}
                        fill
                        loading="eager"
                        className="object-contain p-1"
                      />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-xs sm:text-sm font-bold text-zinc-900 dark:text-white truncate">
                        {name}
                      </p>
                      <p className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-0.5">
                        Qty: {qty}
                        {item.size ? ` • Size ${item.size}` : ""}
                        {item.color ? ` • ${item.color}` : ""}
                      </p>
                      <p className="text-xs font-extrabold text-orange-600 dark:text-orange-400 mt-0.5">
                        ₹{Math.round(unitPrice * qty).toLocaleString("en-IN")}
                      </p>
                    </div>
                  </Link>
                );
              })}
            </div>
          </div>
        )}

        {/* Live Tracking Timeline Updates */}
        {showHistory && historyList.length > 0 && (
          <div className="pt-4 border-t border-zinc-200 dark:border-zinc-800">
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-zinc-500 dark:text-zinc-400 mb-3 flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-orange-500" />
              Live Tracking Activity Log
            </h3>
            <div className="space-y-2.5">
              {historyList.map((entry, idx) => (
                <div
                  key={`${entry.status}-${entry.changedAt || idx}`}
                  className="flex items-start gap-3 p-3 rounded-xl bg-zinc-50 dark:bg-zinc-800/50 border border-zinc-200/70 dark:border-zinc-800"
                >
                  <span className={`mt-1 w-2.5 h-2.5 rounded-full shrink-0 ${idx === 0 ? "bg-orange-500 ring-4 ring-orange-500/20" : "bg-emerald-500"}`} />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <p className="text-xs font-bold text-zinc-900 dark:text-white capitalize">
                        {normalizeTrackingStatus(entry.status).replace(/_/g, " ")}
                      </p>
                      <span className="text-[11px] text-zinc-500 dark:text-zinc-400">
                        {entry.changedAt ? new Date(entry.changedAt).toLocaleString("en-IN") : ""}
                      </span>
                    </div>
                    {entry.note && (
                      <p className="text-xs text-zinc-600 dark:text-zinc-300 mt-0.5">
                        {entry.note}
                      </p>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
