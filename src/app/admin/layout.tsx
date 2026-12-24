"use client";

import React, { useEffect, useState, useCallback } from "react";
import { useRouter, usePathname } from "next/navigation";
import Link from "next/link";
import {
  LayoutDashboard,
  Package,
  Folder,
  ShoppingBag,
  Users,
  BarChart,
  Settings,
  LogOut,
  Menu,
  X,
  User,
  Home,
  Tag,
  Award,
  FileText,
  Box,
  RefreshCw,
  RotateCcw,
  Repeat2,
  Ban,
  Mail,
  Ticket,
  Image as ImageIcon,
  Star,
  Megaphone,
  Flame,
  Crown,
  ChevronRight,
} from "lucide-react";
import toast from "react-hot-toast";
import AdminNotificationCenter from "@/components/admin/AdminNotificationCenter";
import ProfileAvatar from "@/components/shared/ProfileAvatar";
import ThemeToggle from "@/components/shared/ThemeToggle";
import { getApiUrl } from "@/lib/api";

interface AdminUser {
  id: string;
  username: string;
  email: string;
  profileImg?: string;
  profilePic?: string;
  isAdmin: boolean;
}

interface NavItem {
  href: string;
  label: string;
  icon: React.ReactNode;
  badge?: number;
}

interface NavGroup {
  title: string;
  items: NavItem[];
}

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [adminUser, setAdminUser] = useState<AdminUser | null>(null);
  const [isMobile, setIsMobile] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const [connectionError, setConnectionError] = useState<string | null>(null);
  const [verifyAttempt, setVerifyAttempt] = useState(0);

  const API_URL = getApiUrl();

  const getAvatarUrl = (path?: string) => {
    if (!path) return null;
    if (path.startsWith("http") || path.startsWith("data:")) return path;
    const clean = path.replace(/\\/g, "/");
    if (clean.startsWith("/uploads/")) return `${API_URL}${clean}`;
    if (clean.startsWith("uploads/")) return `${API_URL}/${clean}`;
    return `${API_URL}/uploads/${clean.replace(/^\/+/, "")}`;
  };

  const fetchUnreadCount = useCallback(async (tokenOverride?: string) => {
    try {
      const token = tokenOverride || localStorage.getItem("token");
      if (!token) return;
      const response = await fetch(`${API_URL}/contact/stats`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const result = await response.json();
      if (result.success && result.data) {
        setUnreadCount(result.data.unread || 0);
      }
    } catch {
      // ignore unread poll failure
    }
  }, [API_URL]);

  useEffect(() => {
    const checkMobile = () => {
      const mobile = window.innerWidth < 1024;
      setIsMobile(mobile);
      if (!mobile) setSidebarOpen(false);
    };

    checkMobile();
    window.addEventListener("resize", checkMobile);

    const token = localStorage.getItem("token");
    if (!token) {
      toast.error("Please login to access admin panel");
      router.push("/login");
      return;
    }

    let cancelled = false;

    const verifyAdmin = async () => {
      setConnectionError(null);
      setLoading(true);
      const maxAttempts = 2;

      for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
        try {
          const response = await fetch(`${API_URL}/user/verify/admin`, {
            headers: { Authorization: `Bearer ${token}` },
          });
          if (cancelled) return;

          const data = await response.json();
          const verifiedUser = data.payload || data.user || data.data;
          if (
            response.ok &&
            data.success &&
            verifiedUser &&
            (verifiedUser.isAdmin === true || String(verifiedUser.isAdmin) === "true")
          ) {
            setAdminUser(verifiedUser);
            localStorage.setItem("user", JSON.stringify(verifiedUser));
          } else if (response.status === 401) {
            toast.error("Session expired. Please login again.");
            router.push("/login");
          } else {
            toast.error(data.message || "Admin privileges required");
            router.push("/");
          }
          setLoading(false);
          return;
        } catch (error) {
          if (cancelled) return;
          if (attempt < maxAttempts) {
            await new Promise((resolve) => setTimeout(resolve, 1200));
            if (cancelled) return;
            continue;
          }
          console.warn("Admin verification network error:", error);
          setConnectionError(
            `Unable to reach backend server at ${API_URL}. Please ensure the backend server is running and try again.`
          );
          toast.error("Cannot reach backend server. Please retry.");
          setLoading(false);
          return;
        }
      }
    };

    verifyAdmin();

    const handleAuthUpdated = () => {
      const storedUser = localStorage.getItem("user");
      if (storedUser) {
        try {
          setAdminUser(JSON.parse(storedUser));
        } catch {
          // ignore
        }
      }
    };

    const handleContactUpdated = () => {
      fetchUnreadCount();
    };

    window.addEventListener("authUpdated", handleAuthUpdated);
    window.addEventListener("userUpdated", handleAuthUpdated);
    window.addEventListener("contactUpdated", handleContactUpdated);

    fetchUnreadCount(token);

    return () => {
      cancelled = true;
      window.removeEventListener("authUpdated", handleAuthUpdated);
      window.removeEventListener("userUpdated", handleAuthUpdated);
      window.removeEventListener("contactUpdated", handleContactUpdated);
      window.removeEventListener("resize", checkMobile);
    };
  }, [router, API_URL, fetchUnreadCount, verifyAttempt]);

  useEffect(() => {
    setSidebarOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!isMobile || !sidebarOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setSidebarOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [isMobile, sidebarOpen]);

  const handleLogout = async () => {
    try {
      await fetch(`${API_URL}/user/logout`, { method: "POST" });
    } catch {
      // continue cleanup
    }
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    window.dispatchEvent(new Event("authUpdated"));
    toast.success("Logged out successfully");
    router.push("/login");
  };

  const navGroups: NavGroup[] = [
    {
      title: "Overview",
      items: [
        { href: "/admin", label: "Dashboard", icon: <LayoutDashboard size={17} /> },
        { href: "/admin/reports", label: "Reports & Analytics", icon: <BarChart size={17} /> },
      ],
    },
    {
      title: "Catalog",
      items: [
        { href: "/admin/products", label: "Products", icon: <Package size={17} /> },
        { href: "/admin/inventory", label: "Inventory", icon: <Box size={17} /> },
        { href: "/admin/categories", label: "Categories", icon: <Folder size={17} /> },
        { href: "/admin/brands", label: "Brands", icon: <Award size={17} /> },
      ],
    },
    {
      title: "Sales & Promotions",
      items: [
        { href: "/admin/orders", label: "Orders", icon: <ShoppingBag size={17} /> },
        { href: "/admin/refunds", label: "Refunds", icon: <RefreshCw size={17} /> },
        { href: "/admin/returns", label: "Returns", icon: <RotateCcw size={17} /> },
        { href: "/admin/replacements", label: "Replacements", icon: <Repeat2 size={17} /> },
        { href: "/admin/cancellations", label: "Cancelled Orders", icon: <Ban size={17} /> },
        { href: "/admin/membership", label: "Membership", icon: <Crown size={17} /> },
        { href: "/admin/sale", label: "Flash Deals", icon: <Flame size={17} /> },
        { href: "/admin/coupons", label: "Coupons", icon: <Ticket size={17} /> },
        { href: "/admin/banners", label: "Hero Banners", icon: <ImageIcon size={17} /> },
      ],
    },
    {
      title: "Customers & Content",
      items: [
        { href: "/admin/users", label: "Users", icon: <Users size={17} /> },
        { href: "/admin/reviews", label: "Reviews", icon: <Star size={17} /> },
        { href: "/admin/contacts", label: "Messages", icon: <Mail size={17} />, badge: unreadCount },
        { href: "/admin/posts", label: "Blog Posts", icon: <FileText size={17} /> },
        { href: "/admin/notifications", label: "Broadcasts", icon: <Megaphone size={17} /> },
      ],
    },
    {
      title: "System",
      items: [
        { href: "/admin/settings", label: "Store Settings", icon: <Settings size={17} /> },
        { href: "/admin/profile", label: "Admin Profile", icon: <User size={17} /> },
      ],
    },
  ];

  const allNavItems = navGroups.flatMap((g) => g.items);

  const isNavActive = (href: string) => {
    if (href === "/admin") return pathname === "/admin";
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  const currentNav =
    allNavItems.find((item) => isNavActive(item.href)) || {
      label: "Admin Workspace",
      href: "/admin",
    };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-[#0B1120]">
        <div className="text-center">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-orange-500 to-orange-600 flex items-center justify-center mx-auto mb-3 shadow-lg shadow-orange-500/25">
            <span className="text-white font-black text-xl">S</span>
          </div>
          <div className="animate-spin rounded-full h-7 w-7 border-b-2 border-orange-500 mx-auto" />
          <p className="mt-3 text-sm font-medium text-slate-600 dark:text-slate-400">
            Verifying admin session...
          </p>
        </div>
      </div>
    );
  }

  if (connectionError) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-[#0B1120] p-4">
        <div className="max-w-md w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-lg p-6 text-center space-y-4">
          <div className="w-12 h-12 rounded-2xl bg-orange-100 dark:bg-orange-950/40 text-orange-600 flex items-center justify-center mx-auto">
            <RefreshCw className="w-6 h-6" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">
              Backend Server Unreachable
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
              {connectionError}
            </p>
          </div>
          <div className="flex items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => setVerifyAttempt((prev) => prev + 1)}
              className="px-4 py-2 rounded-xl bg-orange-600 hover:bg-orange-700 text-white text-sm font-semibold cursor-pointer"
            >
              Retry Connection
            </button>
            <Link
              href="/"
              className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-sm font-semibold hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              Go Home
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const avatarUrl = getAvatarUrl(adminUser?.profilePic || adminUser?.profileImg);

  const mobileQuickLinks = [
    { href: "/admin", label: "Home", icon: <LayoutDashboard size={19} /> },
    { href: "/admin/orders", label: "Orders", icon: <ShoppingBag size={19} /> },
    { href: "/admin/products", label: "Products", icon: <Package size={19} /> },
    { href: "/admin/contacts", label: "Inbox", icon: <Mail size={19} />, badge: unreadCount },
  ];

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-[#0B1120] text-slate-900 dark:text-slate-100">
      {/* Mobile Header */}
      <header className="lg:hidden fixed top-0 left-0 right-0 h-14 bg-[#0F172A] text-white z-40 px-3.5 flex items-center justify-between border-b border-slate-800 shadow-md">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={() => setSidebarOpen((prev) => !prev)}
            aria-expanded={sidebarOpen}
            className="min-w-[42px] min-h-[42px] flex items-center justify-center rounded-xl hover:bg-slate-800 text-slate-200 active:scale-95 transition cursor-pointer"
            aria-label={sidebarOpen ? "Close menu" : "Open menu"}
          >
            {sidebarOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
          <Link href="/admin" className="flex items-center gap-2 min-w-0">
            <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-orange-500 to-orange-600 flex items-center justify-center shrink-0">
              <span className="text-white font-black text-sm">S</span>
            </div>
            <span className="font-bold text-sm truncate">{currentNav.label}</span>
          </Link>
        </div>

        <div className="flex items-center gap-1.5">
          <ThemeToggle className="!text-slate-200 hover:!bg-slate-800 [&_svg]:!text-orange-400" />
          <AdminNotificationCenter />
          <Link
            href="/admin/profile"
            className="w-8 h-8 rounded-full overflow-hidden border border-orange-500/60 bg-slate-800 flex items-center justify-center shrink-0"
          >
            <ProfileAvatar
              src={adminUser?.profileImg || avatarUrl}
              alt={adminUser?.username || "Admin"}
              apiUrl={API_URL}
              className="w-full h-full object-cover"
              fallback={
                <span className="text-orange-400 font-bold text-xs">
                  {adminUser?.username?.charAt(0).toUpperCase() || "A"}
                </span>
              }
            />
          </Link>
        </div>
      </header>

      {/* Mobile Bottom Quick Nav */}
      {isMobile && (
        <nav className="lg:hidden fixed bottom-0 left-0 right-0 bg-white/95 dark:bg-[#0F172A]/95 backdrop-blur-md border-t border-slate-200 dark:border-slate-800 z-30 px-2 py-1.5 flex items-center justify-around">
          {mobileQuickLinks.map((item) => {
            const active = isNavActive(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`relative flex flex-col items-center px-3 py-1.5 rounded-xl transition ${
                  active
                    ? "text-orange-500"
                    : "text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                }`}
              >
                {item.icon}
                <span className="text-[10px] font-semibold mt-0.5">{item.label}</span>
                {item.badge && item.badge > 0 ? (
                  <span className="absolute top-1 right-2 bg-red-500 text-white text-[9px] font-bold min-w-[16px] h-4 px-1 rounded-full flex items-center justify-center">
                    {item.badge > 99 ? "99+" : item.badge}
                  </span>
                ) : null}
              </Link>
            );
          })}
          <button
            type="button"
            onClick={() => setSidebarOpen(true)}
            className="flex flex-col items-center px-3 py-1.5 rounded-xl text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white transition"
          >
            <Menu size={19} />
            <span className="text-[10px] font-semibold mt-0.5">More</span>
          </button>
        </nav>
      )}

      {/* Mobile Sidebar Overlay */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-black/60 backdrop-blur-xs z-40 lg:hidden"
          onClick={() => setSidebarOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed top-0 left-0 h-[100dvh] bg-[#0F172A] text-white z-50 transition-transform duration-200 ease-out w-64 max-w-[82vw] flex flex-col border-r border-slate-800/90 ${
          sidebarOpen ? "translate-x-0 shadow-2xl" : "-translate-x-full lg:translate-x-0"
        }`}
      >
        {/* Sidebar Header */}
        <div className="h-16 px-4 flex items-center justify-between border-b border-slate-800 shrink-0">
          <Link href="/admin" className="flex items-center gap-2.5 group">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-orange-500 to-orange-600 flex items-center justify-center shadow-md shadow-orange-500/25">
              <span className="text-white font-black text-lg">S</span>
            </div>
            <div>
              <h2 className="text-base font-extrabold tracking-tight text-white leading-none">
                Sportify<span className="text-orange-400">.admin</span>
              </h2>
              <p className="text-[10px] font-medium text-slate-400 mt-1">
                Kashmir Store Ops
              </p>
            </div>
          </Link>
          {isMobile && (
            <button
              onClick={() => setSidebarOpen(false)}
              className="p-1.5 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 transition"
            >
              <X size={18} />
            </button>
          )}
        </div>

        {/* Navigation Groups */}
        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5 scrollbar-thin">
          {navGroups.map((group) => (
            <div key={group.title}>
              <p className="px-3 mb-1.5 text-[10px] font-bold uppercase tracking-widest text-slate-500">
                {group.title}
              </p>
              <ul className="space-y-0.5">
                {group.items.map((item) => {
                  const active = isNavActive(item.href);
                  return (
                    <li key={item.href}>
                      <Link
                        href={item.href}
                        onClick={() => isMobile && setSidebarOpen(false)}
                        className={`flex items-center justify-between px-3 py-2 rounded-xl text-sm font-medium transition-all ${
                          active
                            ? "bg-orange-500 text-white shadow-md shadow-orange-500/20 font-semibold"
                            : "text-slate-300 hover:text-white hover:bg-slate-800/80"
                        }`}
                      >
                        <span className="flex items-center gap-2.5 min-w-0">
                          <span className={active ? "text-white" : "text-slate-400"}>
                            {item.icon}
                          </span>
                          <span className="truncate">{item.label}</span>
                        </span>
                        {item.badge !== undefined && item.badge > 0 && (
                          <span
                            className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full min-w-[20px] text-center ${
                              active ? "bg-white text-orange-600" : "bg-red-500 text-white"
                            }`}
                          >
                            {item.badge > 99 ? "99+" : item.badge}
                          </span>
                        )}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </nav>

        {/* Sidebar Footer */}
        <div className="p-3 border-t border-slate-800 space-y-2 shrink-0 bg-[#0B1220]">
          <Link
            href="/admin/profile"
            onClick={() => isMobile && setSidebarOpen(false)}
            className="flex items-center justify-between p-2 bg-slate-800/70 hover:bg-slate-800 rounded-xl border border-slate-700/70 transition group"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-full overflow-hidden border border-orange-500/50 bg-slate-900 flex items-center justify-center shrink-0">
                <ProfileAvatar
                  src={adminUser?.profileImg || avatarUrl}
                  alt={adminUser?.username || "Admin"}
                  apiUrl={API_URL}
                  className="w-full h-full object-cover"
                  fallback={
                    <span className="text-orange-400 font-bold text-xs">
                      {adminUser?.username?.charAt(0).toUpperCase() || "A"}
                    </span>
                  }
                />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-semibold text-white truncate">
                  {adminUser?.username || "Administrator"}
                </p>
                <p className="text-[10px] text-slate-400 truncate">
                  {adminUser?.email}
                </p>
              </div>
            </div>
            <ChevronRight size={14} className="text-slate-500 group-hover:text-orange-400 shrink-0" />
          </Link>

          <div className="grid grid-cols-2 gap-2">
            <Link
              href="/"
              className="flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-xl bg-slate-800/80 hover:bg-slate-800 text-slate-200 text-xs font-medium transition"
            >
              <Home size={14} />
              Store
            </Link>
            <button
              onClick={handleLogout}
              className="flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-xl bg-red-500/15 hover:bg-red-500/25 text-red-400 text-xs font-medium transition"
            >
              <LogOut size={14} />
              Logout
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <main
        className={`transition-all duration-300 ${
          isMobile ? "pt-14 pb-20" : "lg:ml-64"
        } min-h-screen flex flex-col`}
      >
        {/* Desktop Top Bar */}
        <header className="hidden lg:flex sticky top-0 z-30 h-16 bg-white/90 dark:bg-[#0F172A]/90 backdrop-blur-md border-b border-slate-200 dark:border-slate-800 px-6 items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
              <span>Admin</span>
              <ChevronRight size={13} />
              <span className="font-semibold text-slate-900 dark:text-white">
                {currentNav.label}
              </span>
            </div>
            <span className="hidden xl:inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-500/20">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
              Live Store
            </span>
          </div>

          <div className="flex items-center gap-2.5">
            <Link
              href="/admin/products/new"
              className="hidden xl:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-orange-500 hover:bg-orange-600 text-white text-xs font-semibold shadow-sm shadow-orange-500/20 transition"
            >
              <Tag size={13} />
              Add Product
            </Link>

            <Link
              href="/"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-semibold transition"
            >
              <Home size={14} />
              Storefront
            </Link>

            <ThemeToggle />

            <AdminNotificationCenter />

            <Link
              href="/admin/profile"
              className="flex items-center gap-2 pl-1.5 pr-3 py-1 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200/70 dark:hover:bg-slate-700 rounded-full border border-slate-200 dark:border-slate-700 transition"
            >
              <div className="w-7 h-7 rounded-full overflow-hidden border border-orange-500/60 bg-white dark:bg-slate-900 flex items-center justify-center">
                <ProfileAvatar
                  src={adminUser?.profileImg || avatarUrl}
                  alt={adminUser?.username || "Admin"}
                  apiUrl={API_URL}
                  className="w-full h-full object-cover"
                  fallback={
                    <span className="text-orange-600 font-bold text-xs">
                      {adminUser?.username?.charAt(0).toUpperCase() || "A"}
                    </span>
                  }
                />
              </div>
              <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                {adminUser?.username || "Admin"}
              </span>
            </Link>
          </div>
        </header>

        <div className="p-4 sm:p-6 lg:p-8 flex-1">{children}</div>
      </main>
    </div>
  );
}
