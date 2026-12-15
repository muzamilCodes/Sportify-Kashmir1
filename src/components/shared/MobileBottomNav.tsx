"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Home, Grid, ShoppingCart, User } from "lucide-react";
import { useCartCount } from "@/components/providers/CartCountProvider";

/**
 * MobileBottomNav
 * Clean 4-tab cricket-themed mobile navigation bar (< 768px):
 * Home | Categories | Cart | Account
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

  const tabs = [
    { href: "/", label: "Home", active: isHome, Icon: Home, badge: 0 },
    { href: "/categories", label: "Categories", active: isCategories, Icon: Grid, badge: 0 },
    { href: "/cart", label: "Cart", active: isCart, Icon: ShoppingCart, badge: cartCount },
    { href: "/profile", label: "Account", active: isAccount, Icon: User, badge: 0 },
  ];

  return (
    <nav
      aria-label="Mobile Bottom Navigation"
      className="fixed bottom-0 left-0 right-0 z-50 md:hidden safe-bottom select-none"
    >
      <div className="bg-white dark:bg-[#0F172A] border-t border-slate-200 dark:border-slate-800 shadow-[0_-4px_20px_rgba(15,23,42,0.08)]">
        <div className="grid grid-cols-4 px-2 py-1 max-w-md mx-auto">
          {tabs.map(({ href, label, active, Icon, badge }) => (
            <Link
              key={href}
              href={href}
              className={`relative flex flex-col items-center justify-center min-h-[48px] py-1.5 rounded-xl transition-colors ${
                active
                  ? "text-[#F97316] font-bold"
                  : "text-[#0F172A]/75 dark:text-slate-300 hover:text-[#F97316]"
              }`}
            >
              {active && (
                <span className="absolute top-0 w-8 h-1 bg-[#F97316] rounded-b-full" />
              )}
              <div className="relative">
                <Icon size={20} strokeWidth={active ? 2.4 : 1.9} />
                {badge > 0 && (
                  <span className={`absolute -top-1.5 -right-2.5 bg-[#F97316] text-[#0F172A] text-[10px] font-bold rounded-full min-w-[18px] h-[18px] flex items-center justify-center px-1 ${cartBump ? "animate-cart-bounce" : ""}`}>
                    {badge > 99 ? "99+" : badge}
                  </span>
                )}
              </div>
              <span className="text-[11px] mt-0.5 tracking-tight">{label}</span>
            </Link>
          ))}
        </div>
      </div>
    </nav>
  );
}
