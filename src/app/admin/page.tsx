"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import {
  Package,
  ShoppingBag,
  Users,
  DollarSign,
  TrendingUp,
  Clock,
  CheckCircle,
  Truck,
  XCircle,
  AlertTriangle,
  Plus,
  RefreshCw,
  ArrowUpRight,
  Layers,
  Flame,
  BarChart3,
  Mail,
} from "lucide-react";
import toast from "react-hot-toast";

interface LowStockItem {
  _id: string;
  name: string;
  stock: number;
  price: number;
}

interface RecentOrder {
  _id: string;
  orderId: string;
  customerName: string;
  amount: number;
  status: string;
  paymentMethod?: string;
  createdAt: string;
}

interface DashboardStats {
  totalRevenue: number;
  netSales: number;
  totalOrders: number;
  totalProducts: number;
  totalUsers: number;
  lowStockCount: number;
  outOfStockCount: number;
  lowStockProducts: LowStockItem[];
  todayOrders: number;
  todayRevenue: number;
  pendingOrders: number;
  confirmedOrders: number;
  shippedOrders: number;
  outForDeliveryOrders: number;
  deliveredOrders: number;
  cancelledOrders: number;
  rejectedOrders: number;
  productsGrowth: number;
  ordersGrowth: number;
  usersGrowth: number;
  revenueGrowth: number;
  recentOrders: RecentOrder[];
}

interface RevenueChartItem {
  id: string;
  date: string;
  revenue: number;
  orders: number;
}

const API_URL = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000").replace(/\/$/, "");

export default function AdminDashboard() {
  const [stats, setStats] = useState<DashboardStats>({
    totalRevenue: 0,
    netSales: 0,
    totalOrders: 0,
    totalProducts: 0,
    totalUsers: 0,
    lowStockCount: 0,
    outOfStockCount: 0,
    lowStockProducts: [],
    todayOrders: 0,
    todayRevenue: 0,
    pendingOrders: 0,
    confirmedOrders: 0,
    shippedOrders: 0,
    outForDeliveryOrders: 0,
    deliveredOrders: 0,
    cancelledOrders: 0,
    rejectedOrders: 0,
    productsGrowth: 0,
    ordersGrowth: 0,
    usersGrowth: 0,
    revenueGrowth: 0,
    recentOrders: [],
  });
  const [revenueChart, setRevenueChart] = useState<RevenueChartItem[]>([]);
  const [chartDays, setChartDays] = useState<number>(7);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const fetchRevenueChart = useCallback(async (days: number) => {
    try {
      const token = localStorage.getItem("token");
      const res = await fetch(`${API_URL}/admin/revenue-chart?days=${days}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const result = await res.json();
      if (result.success && Array.isArray(result.data)) {
        const mapped: RevenueChartItem[] = result.data.map((d: any) => ({
          id: String(d._id || d.date || ""),
          date: String(d.date || d._id || ""),
          revenue: Number(d.revenue ?? d.total ?? 0),
          orders: Number(d.orders ?? d.count ?? 0),
        }));
        setRevenueChart(mapped);
      }
    } catch (error) {
      console.error("Failed to load revenue chart:", error);
    }
  }, []);

  const fetchDashboardData = useCallback(async (showSpinner = false) => {
    try {
      if (showSpinner) setRefreshing(true);
      const token = localStorage.getItem("token");
      const response = await fetch(`${API_URL}/admin/dashboard`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const result = await response.json();

      if (result.success && result.data) {
        const payload = result.data;
        const s = payload.stats || payload;
        const rawOrders = Array.isArray(payload.recentOrders) ? payload.recentOrders : [];
        const rawLowStock = Array.isArray(payload.lowStockProducts) ? payload.lowStockProducts : [];

        setStats({
          totalRevenue: Number(s.totalRevenue ?? 0),
          netSales: Number(s.netSales ?? s.totalRevenue ?? 0),
          totalOrders: Number(s.totalOrders ?? 0),
          totalProducts: Number(s.totalProducts ?? 0),
          totalUsers: Number(s.totalUsers ?? 0),
          lowStockCount: Number(s.lowStockCount ?? 0),
          outOfStockCount: Number(s.outOfStockCount ?? 0),
          todayOrders: Number(s.todayOrders ?? 0),
          todayRevenue: Number(s.todayRevenue ?? 0),
          pendingOrders: Number(s.pendingOrders ?? 0),
          confirmedOrders: Number(s.confirmedOrders ?? 0),
          shippedOrders: Number(s.shippedOrders ?? 0),
          outForDeliveryOrders: Number(s.outForDeliveryOrders ?? 0),
          deliveredOrders: Number(s.deliveredOrders ?? 0),
          cancelledOrders: Number(s.cancelledOrders ?? 0),
          rejectedOrders: Number(s.rejectedOrders ?? 0),
          productsGrowth: Number(s.productsGrowth ?? 0),
          ordersGrowth: Number(s.ordersGrowth ?? 0),
          usersGrowth: Number(s.usersGrowth ?? 0),
          revenueGrowth: Number(s.revenueGrowth ?? 0),
          lowStockProducts: rawLowStock.map((item: any) => ({
            _id: String(item._id),
            name: String(item.name || "Unnamed Product"),
            stock: Number(item.stock ?? 0),
            price: Number(item.price ?? 0),
          })),
          recentOrders: rawOrders.map((order: any) => ({
            _id: String(order._id),
            orderId: String(order.orderId || String(order._id || "").slice(-8)),
            customerName: String(
              order.customerName || order.userId?.username || order.userId?.name || "Guest User"
            ),
            amount: Number(order.amount ?? order.orderValue ?? 0),
            status: String(order.status || order.orderStatus || "pending"),
            paymentMethod: order.paymentMethod ? String(order.paymentMethod) : undefined,
            createdAt: String(order.createdAt || new Date().toISOString()),
          })),
        });
      } else {
        toast.error(result.message || "Failed to load dashboard statistics");
      }
    } catch (error) {
      console.error("Error fetching dashboard data:", error);
      toast.error("Failed to load dashboard statistics");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchDashboardData(false);
    fetchRevenueChart(chartDays);
  }, [fetchDashboardData, fetchRevenueChart, chartDays]);

  const formatINR = (amount: number) =>
    new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: "INR",
      maximumFractionDigits: 0,
    }).format(amount || 0);

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "pending":
        return "bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-300";
      case "confirmed":
      case "processing":
        return "bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300";
      case "shipped":
        return "bg-purple-100 text-purple-800 dark:bg-purple-900/30 dark:text-purple-300";
      case "out_for_delivery":
        return "bg-indigo-100 text-indigo-800 dark:bg-indigo-900/30 dark:text-indigo-300";
      case "delivered":
        return "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-300";
      case "cancelled":
      case "rejected":
        return "bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300";
      default:
        return "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300";
    }
  };

  if (loading) {
    return (
      <div className="flex justify-center items-center h-[60vh]">
        <div className="text-center">
          <div className="animate-spin rounded-full h-11 w-11 border-b-2 border-orange-500 mx-auto" />
          <p className="mt-3 text-sm font-medium text-slate-500 dark:text-slate-400">
            Loading store telemetry...
          </p>
        </div>
      </div>
    );
  }

  const statCards = [
    {
      title: "Total Revenue",
      value: formatINR(stats.totalRevenue),
      subtext: `Today: ${formatINR(stats.todayRevenue)} • Net: ${formatINR(stats.netSales)}`,
      growth: stats.revenueGrowth,
      icon: <DollarSign className="w-5 h-5" />,
      accent: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20",
      href: "/admin/reports",
    },
    {
      title: "Total Orders",
      value: String(stats.totalOrders),
      subtext: `Today: ${stats.todayOrders} new • Pending: ${stats.pendingOrders}`,
      growth: stats.ordersGrowth,
      icon: <ShoppingBag className="w-5 h-5" />,
      accent: "bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/20",
      href: "/admin/orders",
    },
    {
      title: "Active Catalog",
      value: String(stats.totalProducts),
      subtext:
        stats.lowStockCount + stats.outOfStockCount > 0
          ? `${stats.lowStockCount} low • ${stats.outOfStockCount} out of stock`
          : "All products in stock",
      growth: stats.productsGrowth,
      icon: <Package className="w-5 h-5" />,
      accent: "bg-orange-500/10 text-orange-600 dark:text-orange-400 border-orange-500/20",
      href: "/admin/products",
    },
    {
      title: "Customers",
      value: String(stats.totalUsers),
      subtext: `${stats.deliveredOrders} orders delivered`,
      growth: stats.usersGrowth,
      icon: <Users className="w-5 h-5" />,
      accent: "bg-purple-500/10 text-purple-600 dark:text-purple-400 border-purple-500/20",
      href: "/admin/users",
    },
  ];

  const orderStatusCards = [
    {
      label: "Pending",
      value: stats.pendingOrders,
      href: "/admin/orders?status=pending",
      icon: <Clock className="w-4 h-4" />,
      color: "text-amber-600 dark:text-amber-400 bg-amber-500/10 border-amber-500/20",
    },
    {
      label: "Confirmed",
      value: stats.confirmedOrders,
      href: "/admin/orders?status=confirmed",
      icon: <CheckCircle className="w-4 h-4" />,
      color: "text-blue-600 dark:text-blue-400 bg-blue-500/10 border-blue-500/20",
    },
    {
      label: "Shipped",
      value: stats.shippedOrders,
      href: "/admin/orders?status=shipped",
      icon: <Package className="w-4 h-4" />,
      color: "text-purple-600 dark:text-purple-400 bg-purple-500/10 border-purple-500/20",
    },
    {
      label: "Out for Delivery",
      value: stats.outForDeliveryOrders,
      href: "/admin/orders?status=out_for_delivery",
      icon: <Truck className="w-4 h-4" />,
      color: "text-indigo-600 dark:text-indigo-400 bg-indigo-500/10 border-indigo-500/20",
    },
    {
      label: "Delivered",
      value: stats.deliveredOrders,
      href: "/admin/orders?status=delivered",
      icon: <CheckCircle className="w-4 h-4" />,
      color: "text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 border-emerald-500/20",
    },
    {
      label: "Cancelled",
      value: stats.cancelledOrders + stats.rejectedOrders,
      href: "/admin/orders?status=cancelled",
      icon: <XCircle className="w-4 h-4" />,
      color: "text-red-600 dark:text-red-400 bg-red-500/10 border-red-500/20",
    },
  ];

  const maxChartRevenue = Math.max(...revenueChart.map((d) => d.revenue), 1);

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="rounded-2xl bg-[#0F172A] text-white p-5 sm:p-6 border border-slate-800 shadow-lg flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full bg-orange-500/15 border border-orange-500/30 text-orange-400 text-[11px] font-bold uppercase tracking-wider mb-2">
            <TrendingUp className="w-3.5 h-3.5" />
            Command Center
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
            Sportify Kashmir Dashboard
          </h1>
          <p className="text-xs sm:text-sm text-slate-400 mt-1">
            Monitor store revenue, order fulfillment, stock alerts, and customer inquiries.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            onClick={() => {
              fetchDashboardData(true);
              fetchRevenueChart(chartDays);
            }}
            disabled={refreshing}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-xs sm:text-sm font-semibold transition cursor-pointer"
          >
            <RefreshCw className={`w-4 h-4 ${refreshing ? "animate-spin" : ""}`} />
            Refresh
          </button>
          <Link
            href="/admin/products/new"
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-orange-500 hover:bg-orange-600 text-white text-xs sm:text-sm font-semibold shadow-md shadow-orange-500/20 transition"
          >
            <Plus className="w-4 h-4" />
            Add Product
          </Link>
        </div>
      </div>

      {/* KPI Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {statCards.map((card) => (
          <Link
            key={card.title}
            href={card.href}
            className="group bg-white dark:bg-slate-800 rounded-2xl border border-slate-200/80 dark:border-slate-700/80 p-5 shadow-sm hover:shadow-md hover:border-orange-500/40 transition-all"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  {card.title}
                </p>
                <div className="flex items-baseline gap-2 mt-1.5">
                  <p className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white">
                    {card.value}
                  </p>
                  {card.growth !== 0 && (
                    <span
                      className={`text-[11px] font-bold px-1.5 py-0.5 rounded-md ${
                        card.growth > 0
                          ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
                          : "bg-red-500/10 text-red-600 dark:text-red-400"
                      }`}
                    >
                      {card.growth > 0 ? `+${card.growth}%` : `${card.growth}%`}
                    </span>
                  )}
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5 font-medium truncate">
                  {card.subtext}
                </p>
              </div>
              <div className={`w-11 h-11 rounded-xl border flex items-center justify-center shrink-0 ${card.accent}`}>
                {card.icon}
              </div>
            </div>
          </Link>
        ))}
      </div>

      {/* Order Lifecycle Pipeline */}
      <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200/80 dark:border-slate-700/80 p-5 shadow-sm">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white">
            Order Fulfillment Pipeline
          </h2>
          <Link
            href="/admin/orders"
            className="text-xs font-semibold text-orange-500 hover:text-orange-600 inline-flex items-center gap-1"
          >
            Manage Orders
            <ArrowUpRight className="w-3.5 h-3.5" />
          </Link>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          {orderStatusCards.map((item) => (
            <Link
              key={item.label}
              href={item.href}
              className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-700/80 hover:border-orange-500/40 transition flex flex-col justify-between"
            >
              <div className="flex items-center justify-between gap-2">
                <div className={`w-8 h-8 rounded-lg border flex items-center justify-center ${item.color}`}>
                  {item.icon}
                </div>
                <span className="text-xl font-extrabold text-slate-900 dark:text-white">
                  {item.value}
                </span>
              </div>
              <p className="text-xs font-semibold text-slate-600 dark:text-slate-300 mt-2.5 truncate">
                {item.label}
              </p>
            </Link>
          ))}
        </div>
      </div>

      {/* Revenue Chart & Low Stock Alerts */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-white dark:bg-slate-800 rounded-2xl border border-slate-200/80 dark:border-slate-700/80 p-5 shadow-sm">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
            <div>
              <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <BarChart3 className="w-5 h-5 text-orange-500" />
                Revenue Trend
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Daily gross order value ({chartDays}-day window)
              </p>
            </div>
            <div className="inline-flex bg-slate-100 dark:bg-slate-900 rounded-xl p-1 self-start sm:self-auto">
              {[7, 14, 30].map((d) => (
                <button
                  key={d}
                  onClick={() => setChartDays(d)}
                  className={`px-3 py-1 rounded-lg text-xs font-bold transition cursor-pointer ${
                    chartDays === d
                      ? "bg-white dark:bg-slate-800 text-orange-600 dark:text-orange-400 shadow-xs"
                      : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                  }`}
                >
                  {d}D
                </button>
              ))}
            </div>
          </div>

          {revenueChart.length === 0 ? (
            <div className="h-52 flex items-center justify-center text-sm text-slate-400 border border-dashed border-slate-200 dark:border-slate-700 rounded-xl">
              No revenue data recorded for this period yet.
            </div>
          ) : (
            <div className="h-56 flex items-end gap-1.5 sm:gap-2 pt-4 overflow-x-auto">
              {revenueChart.map((day) => {
                const heightPercent = Math.max((day.revenue / maxChartRevenue) * 100, day.revenue > 0 ? 8 : 3);
                const parsedDate = new Date(day.date);
                const dateLabel = Number.isNaN(parsedDate.getTime())
                  ? day.date
                  : parsedDate.toLocaleDateString("en-IN", { day: "numeric", month: "short" });
                return (
                  <div
                    key={day.id || day.date}
                    className="flex-1 min-w-[24px] flex flex-col items-center group h-full justify-end"
                  >
                    <div className="text-[10px] font-bold text-slate-700 dark:text-slate-200 opacity-0 group-hover:opacity-100 transition mb-1 whitespace-nowrap">
                      {formatINR(day.revenue)}
                    </div>
                    <div className="w-full flex items-end justify-center h-[78%]">
                      <div
                        style={{ height: `${heightPercent}%` }}
                        className={`w-full max-w-[34px] rounded-t-lg transition-all ${
                          day.revenue > 0
                            ? "bg-gradient-to-t from-orange-600 to-orange-400 group-hover:from-orange-500 group-hover:to-amber-400"
                            : "bg-slate-200 dark:bg-slate-700/60"
                        }`}
                        title={`${dateLabel}: ${formatINR(day.revenue)} (${day.orders} orders)`}
                      />
                    </div>
                    <span className="text-[10px] text-slate-500 dark:text-slate-400 mt-1.5 truncate max-w-full">
                      {dateLabel}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Low Stock Alerts */}
        <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200/80 dark:border-slate-700/80 p-5 shadow-sm flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <AlertTriangle className="w-5 h-5 text-amber-500" />
              Low Stock Alerts
            </h2>
            <Link
              href="/admin/inventory"
              className="text-xs font-semibold text-orange-500 hover:text-orange-600"
            >
              Update Stock
            </Link>
          </div>

          <div className="flex-1 space-y-2.5 overflow-y-auto max-h-60 pr-1">
            {stats.lowStockProducts.length === 0 ? (
              <div className="h-44 flex flex-col items-center justify-center text-center text-slate-400">
                <CheckCircle className="w-8 h-8 text-emerald-500 mb-2" />
                <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                  All products well stocked
                </p>
                <p className="text-xs text-slate-400 mt-0.5">No items below threshold.</p>
              </div>
            ) : (
              stats.lowStockProducts.map((item) => (
                <Link
                  key={item._id}
                  href={`/admin/products/edit/${item._id}`}
                  className="flex items-center justify-between p-3 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200/70 dark:border-slate-700/70 hover:border-orange-500/40 transition gap-3"
                >
                  <div className="min-w-0">
                    <p className="text-xs sm:text-sm font-semibold text-slate-900 dark:text-white truncate">
                      {item.name}
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      {formatINR(item.price)}
                    </p>
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[11px] font-bold shrink-0 ${
                      item.stock <= 0
                        ? "bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-300"
                        : "bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300"
                    }`}
                  >
                    {item.stock <= 0 ? "Out of stock" : `${item.stock} left`}
                  </span>
                </Link>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Quick Actions */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        {[
          { label: "Add Product", href: "/admin/products/new", icon: <Plus className="w-4 h-4" />, primary: true },
          { label: "View Orders", href: "/admin/orders", icon: <ShoppingBag className="w-4 h-4" /> },
          { label: "Inventory", href: "/admin/inventory", icon: <Layers className="w-4 h-4" /> },
          { label: "Flash Deals", href: "/admin/sale", icon: <Flame className="w-4 h-4" /> },
          { label: "Sales Reports", href: "/admin/reports", icon: <BarChart3 className="w-4 h-4" /> },
          { label: "Messages", href: "/admin/contacts", icon: <Mail className="w-4 h-4" /> },
        ].map((action) => (
          <Link
            key={action.label}
            href={action.href}
            className={`flex items-center justify-center gap-2 px-3.5 py-3 rounded-xl text-xs sm:text-sm font-semibold transition border ${
              action.primary
                ? "bg-orange-500 hover:bg-orange-600 text-white border-orange-500 shadow-sm shadow-orange-500/20"
                : "bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700/70 text-slate-800 dark:text-slate-100 border-slate-200 dark:border-slate-700"
            }`}
          >
            {action.icon}
            <span className="truncate">{action.label}</span>
          </Link>
        ))}
      </div>

      {/* Recent Orders */}
      <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200/80 dark:border-slate-700/80 shadow-sm overflow-hidden">
        <div className="p-5 border-b border-slate-200/80 dark:border-slate-700/80 flex items-center justify-between">
          <div>
            <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white">
              Recent Orders
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Latest customer purchases across Sportify Kashmir
            </p>
          </div>
          <Link
            href="/admin/orders"
            className="text-xs font-semibold text-orange-500 hover:text-orange-600 inline-flex items-center gap-1"
          >
            All Orders
            <ArrowUpRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        {stats.recentOrders.length === 0 ? (
          <div className="py-12 text-center text-sm text-slate-400">
            No orders placed yet.
          </div>
        ) : (
          <>
            {/* Desktop Table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 dark:bg-slate-900/60 border-b border-slate-200 dark:border-slate-700">
                  <tr className="text-left text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    <th className="p-4">Order ID</th>
                    <th className="p-4">Customer</th>
                    <th className="p-4">Status</th>
                    <th className="p-4">Total</th>
                    <th className="p-4">Date</th>
                    <th className="p-4 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-700/60">
                  {stats.recentOrders.map((order) => (
                    <tr
                      key={order._id}
                      className="hover:bg-slate-50/80 dark:hover:bg-slate-700/30 transition"
                    >
                      <td className="p-4 font-mono text-xs font-bold text-slate-900 dark:text-white">
                        #{order.orderId || order._id.slice(-8)}
                      </td>
                      <td className="p-4">
                        <p className="font-semibold text-slate-900 dark:text-white">
                          {order.customerName}
                        </p>
                        {order.paymentMethod && (
                          <p className="text-[11px] uppercase text-slate-500 dark:text-slate-400">
                            {order.paymentMethod}
                          </p>
                        )}
                      </td>
                      <td className="p-4">
                        <span
                          className={`inline-flex px-2.5 py-0.5 rounded-full text-xs font-semibold capitalize ${getStatusBadge(
                            order.status
                          )}`}
                        >
                          {order.status.replace(/_/g, " ")}
                        </span>
                      </td>
                      <td className="p-4 font-bold text-slate-900 dark:text-white">
                        {formatINR(order.amount)}
                      </td>
                      <td className="p-4 text-slate-500 dark:text-slate-400 text-xs">
                        {new Date(order.createdAt).toLocaleDateString("en-IN", {
                          day: "numeric",
                          month: "short",
                          year: "numeric",
                        })}
                      </td>
                      <td className="p-4 text-right">
                        <Link
                          href={`/admin/orders?orderId=${order._id}`}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-700 hover:bg-orange-500 hover:text-white text-slate-700 dark:text-slate-200 text-xs font-semibold transition"
                        >
                          Inspect
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Mobile Cards */}
            <div className="md:hidden divide-y divide-slate-100 dark:divide-slate-700/60">
              {stats.recentOrders.map((order) => (
                <Link
                  key={order._id}
                  href={`/admin/orders?orderId=${order._id}`}
                  className="block p-4 hover:bg-slate-50 dark:hover:bg-slate-700/30 transition"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs font-bold text-slate-900 dark:text-white">
                      #{order.orderId || order._id.slice(-8)}
                    </span>
                    <span
                      className={`inline-flex px-2 py-0.5 rounded-full text-[11px] font-semibold capitalize ${getStatusBadge(
                        order.status
                      )}`}
                    >
                      {order.status.replace(/_/g, " ")}
                    </span>
                  </div>
                  <div className="flex items-center justify-between mt-2">
                    <span className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                      {order.customerName}
                    </span>
                    <span className="text-sm font-extrabold text-slate-900 dark:text-white">
                      {formatINR(order.amount)}
                    </span>
                  </div>
                </Link>
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
