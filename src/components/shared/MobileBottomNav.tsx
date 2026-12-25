"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Home, Grid, ShoppingCart, User, Sparkles } from "lucide-react";
import { useCartCount } from "@/components/providers/CartCountProvider";

/**
 * MobileBottomNav
 * Clean 5-tab mobile navigation bar (< 768px):
 * Home | Categories | Assistant | Cart | Account
 */
export default function MobileBottomNav() {
  const pathname = usePathname();
  const { cartCount, cartBump } = useCartCount();

  // Hide on admin, product details (has sticky purchase + WhatsApp bar), and checkout
  const isExcludedPage =
    pathname.startsWith("/admin") ||
    pathname.startsWith("/product/") ||
    pathname.startsWith("/checkout");
  if (isExcludedPage) return null;

  const isHome = pathname === "/";
  const isCategories = pathname.startsWith("/categories") || pathname.startsWith("/products");
  const isCart = pathname.startsWith("/cart");
  const isAccount =
    pathname.startsWith("/profile") ||
    pathname.startsWith("/orders") ||
    pathname.startsWith("/wishlist") ||
    pathname.startsWith("/login");

  const openAssistant = () => {
    if (typeof window !== "undefined") {
      window.dispatchEvent(new Event("openSportifyAssistant"));
    }
  };

  return (
    <nav
      aria-label="Mobile Bottom Navigation"
      className="fixed bottom-0 left-0 right-0 z-50 md:hidden safe-bottom select-none"
    >
      <div className="bg-white dark:bg-[#0F172A] border-t border-slate-200 dark:border-slate-800 shadow-[0_-4px_20px_rgba(15,23,42,0.08)]">
        <div className="grid grid-cols-5 px-1.5 py-1 max-w-md mx-auto items-center">
          {/* Home */}
          <Link
            href="/"
            className={`relative flex flex-col items-center justify-center min-h-[48px] py-1.5 rounded-xl transition-colors ${
              isHome
                ? "text-[#EA580C] font-bold"
                : "text-[#0F172A]/75 dark:text-slate-300 hover:text-[#EA580C]"
            }`}
          >
            {isHome && (
              <span className="absolute top-0 w-7 h-1 bg-[#EA580C] rounded-b-full" />
            )}
            <Home size={20} strokeWidth={isHome ? 2.4 : 1.9} />
            <span className="text-[10px] mt-0.5 tracking-tight whitespace-nowrap">Home</span>
          </Link>

          {/* Categories */}
          <Link
            href="/categories"
            className={`relative flex flex-col items-center justify-center min-h-[48px] py-1.5 rounded-xl transition-colors ${
              isCategories
                ? "text-[#EA580C] font-bold"
                : "text-[#0F172A]/75 dark:text-slate-300 hover:text-[#EA580C]"
            }`}
          >
            {isCategories && (
              <span className="absolute top-0 w-7 h-1 bg-[#EA580C] rounded-b-full" />
            )}
            <Grid size={20} strokeWidth={isCategories ? 2.4 : 1.9} />
            <span className="text-[10px] mt-0.5 tracking-tight whitespace-nowrap">Categories</span>
          </Link>

          {/* Center: Ask Sportify Assistant */}
          <button
            type="button"
            onClick={openAssistant}
            aria-label="Ask Sportify Assistant"
            className="relative flex flex-col items-center justify-center min-h-[48px] py-1 rounded-xl text-[#EA580C] font-bold cursor-pointer active:scale-95 transition-transform"
          >
            <span className="w-8 h-8 rounded-full bg-[#EA580C] text-white flex items-center justify-center shadow-sm -mt-0.5">
              <Sparkles size={16} strokeWidth={2.2} />
            </span>
            <span className="text-[10px] mt-0.5 tracking-tight whitespace-nowrap leading-none">Ask AI</span>
          </button>

          {/* Cart */}
          <Link
            href="/cart"
            className={`relative flex flex-col items-center justify-center min-h-[48px] py-1.5 rounded-xl transition-colors ${
              isCart
                ? "text-[#EA580C] font-bold"
                : "text-[#0F172A]/75 dark:text-slate-300 hover:text-[#EA580C]"
            }`}
          >
            {isCart && (
              <span className="absolute top-0 w-7 h-1 bg-[#EA580C] rounded-b-full" />
            )}
            <div className="relative">
              <ShoppingCart size={20} strokeWidth={isCart ? 2.4 : 1.9} />
              {cartCount > 0 && (
                <span className={`absolute -top-1.5 -right-2.5 bg-[#EA580C] text-white text-[10px] font-bold rounded-full min-w-[17px] h-[17px] flex items-center justify-center px-1 ${cartBump ? "animate-cart-bounce" : ""}`}>
                  {cartCount > 99 ? "99+" : cartCount}
                </span>
              )}
            </div>
            <span className="text-[10px] mt-0.5 tracking-tight whitespace-nowrap">Cart</span>
          </Link>

          {/* Account */}
          <Link
            href="/profile"
            className={`relative flex flex-col items-center justify-center min-h-[48px] py-1.5 rounded-xl transition-colors ${
              isAccount
                ? "text-[#EA580C] font-bold"
                : "text-[#0F172A]/75 dark:text-slate-300 hover:text-[#EA580C]"
            }`}
          >
            {isAccount && (
              <span className="absolute top-0 w-7 h-1 bg-[#EA580C] rounded-b-full" />
            )}
            <User size={20} strokeWidth={isAccount ? 2.4 : 1.9} />
            <span className="text-[10px] mt-0.5 tracking-tight whitespace-nowrap">Account</span>
          </Link>
        </div>
      </div>
    </nav>
  );
}
