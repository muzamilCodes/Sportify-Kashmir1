"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { X, User, ChevronRight, ChevronDown, Goal, Dumbbell, Shirt, Activity, Globe, MapPin, Sun, Moon, Sparkles } from "lucide-react";
import { STORE_CONFIG } from "@/lib/storeConfig";
import { LANGUAGES, useLanguage } from "@/context/LanguageContext";
import { useTheme } from "@/components/providers/ThemeProvider";

const Cricket = ({ size = 18 }: { size?: number }) => (
  <svg xmlns="http://www.w3.org/2000/svg" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <path d="M11.5 12.5 6 18c-2.5-1.5-5-.5-7 2 2.5 1.5 5 .5 7-2l5.5-5.5Z" />
    <path d="m12 12 5.5-5.5c2.5 1.5 5 .5 7-2-2.5-1.5-5-.5-7 2L12 12Z" />
    <circle cx="12" cy="12" r="2" />
  </svg>
);

const DETAILED_SPORTS_CATEGORIES = [
  { id: "cricket", name: "Cricket Willow & Gear", href: "/products?search=cricket", icon: <Cricket size={18} /> },
  { id: "football", name: "Football & Team Sports", href: "/products?search=football", icon: <Goal size={18} /> },
  { id: "badminton", name: "Badminton & Racket Sports", href: "/products?search=badminton", icon: <Activity size={18} /> },
  { id: "gym-fitness", name: "Gym & Fitness Training", href: "/products?search=gym", icon: <Dumbbell size={18} /> },
  { id: "sports-wear", name: "Sports Wear & Team Apparel", href: "/products?search=wear", icon: <Shirt size={18} /> },
  { id: "tennis-tt", name: "Tennis & Table Tennis", href: "/products?search=tennis", icon: <Activity size={18} /> },
  { id: "basketball-volleyball", name: "Basketball & Volleyball", href: "/products?search=basketball", icon: <Activity size={18} /> },
];

interface HeaderSideDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  isLoggedIn: boolean;
  user: any;
  populatedCatText: string;
  storeCategories?: Array<{ _id: string; name: string; subcategories?: string[] }>;
  onOpenPlusModal: () => void;
  onOpenPincodeModal: () => void;
  onOpenAssistant?: () => void;
  onLogout: () => void;
}

export default function HeaderSideDrawer({
  isOpen,
  onClose,
  isLoggedIn,
  user,
  populatedCatText,
  storeCategories = [],
  onOpenPlusModal,
  onOpenPincodeModal,
  onOpenAssistant,
  onLogout,
}: HeaderSideDrawerProps) {
  const { language, setLanguage } = useLanguage();
  const { theme, setTheme, systemTheme } = useTheme();
  const pathname = usePathname();
  const currentTheme = theme === "system" ? systemTheme : theme;
  const [expandedCatId, setExpandedCatId] = useState<string | null>(null);

  if (!isOpen) return null;

  const isActive = (href: string) =>
    href === "/" ? pathname === "/" : pathname === href || pathname?.startsWith(`${href.split("?")[0]}/`);

  const hasPopulatedCategory = (keyword: string) => {
    const key = keyword.toLowerCase();
    if (!populatedCatText) return key === "cricket";
    return populatedCatText.includes(key);
  };

  const visibleDetailedCategories = DETAILED_SPORTS_CATEGORIES.filter((cat) => {
    const key = cat.id.split("-")[0];
    return hasPopulatedCategory(key);
  });

  return (
    <div id="mobile-navigation-drawer" className="fixed inset-0 z-[70] flex" role="dialog" aria-modal="true" aria-label="Navigation Menu">
      <div
        className="fixed inset-0 bg-black/60 backdrop-blur-[2px] transition-opacity"
        onClick={onClose}
        aria-hidden="true"
      />

      <div className="relative w-[86vw] max-w-[340px] sm:w-[360px] bg-white dark:bg-[#0F172A] text-[#0F172A] dark:text-white h-[100dvh] shadow-2xl z-10 flex flex-col overflow-x-hidden transition-transform duration-200 ease-out">
        <div className="bg-[#0F172A] text-white px-5 py-4 flex items-center justify-between sticky top-0 z-20 border-b border-slate-800">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-full bg-white/15 flex items-center justify-center text-white">
              <User size={18} />
            </div>
            <div>
              <h3 className="font-extrabold text-sm sm:text-base text-white leading-tight">
                Hello, {isLoggedIn && user ? user.username || "User" : "Sign In"}
              </h3>
              {isLoggedIn && user?.isAdmin && (
                <span className="text-[10px] bg-orange-500 text-white font-bold px-1.5 py-0.5 rounded-xs uppercase">
                  Admin
                </span>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-lg text-white/80 hover:text-white hover:bg-white/10 transition cursor-pointer"
            aria-label="Close menu"
          >
            <X size={20} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto overflow-x-hidden overscroll-contain py-2 divide-y divide-slate-200 dark:divide-slate-800 text-sm">
          {/* Mobile Quick Actions (Assistant, Delivery Pincode, Segmented Theme, Language) */}
          <div className="p-4 space-y-3 bg-[#FAFAFA] dark:bg-[#0B1120]">
            {onOpenAssistant && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenAssistant();
                }}
                className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl bg-[#0F172A] dark:bg-[#F97316] text-white dark:text-[#0F172A] text-xs font-bold flex items-center justify-between cursor-pointer hover:opacity-95 transition"
              >
                <span className="flex items-center gap-2">
                  <Sparkles size={15} className="text-[#F97316] dark:text-[#0F172A]" />
                  <span>Ask Sportify Assistant</span>
                </span>
                <ChevronRight size={15} />
              </button>
            )}

            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenPincodeModal();
                }}
                className="flex-1 min-h-[44px] px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold flex items-center gap-2 text-[#0F172A] dark:text-white cursor-pointer"
              >
                <MapPin size={15} className="text-[#F97316] shrink-0" />
                <span className="truncate">Delivery Pincode</span>
              </button>

              <button
                type="button"
                onClick={() => setTheme(currentTheme === "dark" ? "light" : "dark")}
                aria-label={`Switch to ${currentTheme === "dark" ? "light" : "dark"} mode`}
                className="min-w-[96px] min-h-[44px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 flex items-center justify-center gap-1.5 text-xs font-semibold text-[#0F172A] dark:text-white cursor-pointer"
              >
                {currentTheme === "dark" ? <Sun size={15} className="text-[#F97316]" /> : <Moon size={15} className="text-[#0F172A]" />}
                <span>{currentTheme === "dark" ? "Light" : "Dark"}</span>
              </button>
            </div>

            <div className="flex items-center gap-1.5 flex-wrap">
              <Globe size={14} className="text-[#F97316] shrink-0" />
              <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 mr-1">Language:</span>
              {LANGUAGES.map((lang) => (
                <button
                  key={lang.code}
                  type="button"
                  onClick={() => setLanguage(lang.code)}
                  className={`min-h-[38px] px-3 py-1 rounded-lg text-xs font-bold cursor-pointer transition ${
                    language === lang.code
                      ? "bg-[#F97316] text-[#0F172A]"
                      : "bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700"
                  }`}
                >
                  {lang.code}
                </button>
              ))}
            </div>
          </div>

          {isLoggedIn && user?.isAdmin && (
            <div className="py-2">
              <div className="px-5 py-1 text-xs font-black text-orange-600 dark:text-orange-400 uppercase tracking-wider">
                Admin Tools
              </div>
              <Link href="/admin" onClick={onClose} className="flex items-center justify-between px-5 py-3 text-gray-800 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-slate-800 font-bold transition">
                <span>Admin Dashboard</span>
                <ChevronRight size={16} className="text-gray-400" />
              </Link>
              <Link href="/admin/orders" onClick={onClose} className="flex items-center justify-between px-5 py-3 text-gray-800 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-slate-800 transition">
                <span>Manage Orders</span>
                <ChevronRight size={16} className="text-gray-400" />
              </Link>
              <Link href="/admin/products" onClick={onClose} className="flex items-center justify-between px-5 py-3 text-gray-800 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-slate-800 transition">
                <span>Manage Products</span>
                <ChevronRight size={16} className="text-gray-400" />
              </Link>
            </div>
          )}

          <div className="py-2">
            <div className="px-5 py-1 text-xs font-bold text-[#F97316] uppercase tracking-wider">
              Trending in Kashmir
            </div>
            <Link href="/products?search=kashmir+willow" onClick={onClose} className="flex items-center justify-between px-5 py-3 text-gray-800 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-slate-800 hover:text-[#F97316] transition">
              <span>Kashmir Willow Cricket Bats</span>
              <ChevronRight size={16} className="text-gray-400" />
            </Link>
            <Link href="/bat-finder" onClick={onClose} className="flex items-center justify-between px-5 py-3 text-gray-800 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-slate-800 hover:text-[#F97316] transition">
              <span>Bat Finder Quiz</span>
              <ChevronRight size={16} className="text-gray-400" />
            </Link>
            <Link href="/bundles" onClick={onClose} className="flex items-center justify-between px-5 py-3 text-gray-800 dark:text-gray-200 font-semibold hover:bg-gray-100 dark:hover:bg-slate-800 hover:text-[#F97316] transition">
              <span>Match Kit Combo Bundles</span>
              <ChevronRight size={16} className="text-gray-400" />
            </Link>
            <Link href="/sale" onClick={onClose} className="flex items-center justify-between px-5 py-3 text-[#F97316] font-semibold hover:bg-gray-100 dark:hover:bg-slate-800 transition">
              <span>Season Deals &amp; Offers</span>
              <ChevronRight size={16} className="text-[#F97316]" />
            </Link>
            <Link href="/wholesale" onClick={onClose} className="flex items-center justify-between px-5 py-3 text-gray-800 dark:text-gray-200 font-semibold hover:bg-gray-100 dark:hover:bg-slate-800 hover:text-[#F97316] transition">
              <span>Academy &amp; School Wholesale</span>
              <ChevronRight size={16} className="text-gray-400" />
            </Link>
          </div>

          <div className="py-2">
            <div className="px-5 py-1 flex items-center justify-between">
              <span className="text-xs font-black text-gray-900 dark:text-white uppercase tracking-wider">
                Shop by Sport &amp; All Categories
              </span>
              <Link
                href="/sports"
                onClick={onClose}
                className="text-[11px] font-bold text-[#F97316] hover:underline"
              >
                All Sports →
              </Link>
            </div>
            {storeCategories.length > 0 ? (
              storeCategories.map((cat) => {
                const subs = Array.isArray(cat.subcategories) ? cat.subcategories : [];
                const isExpanded = expandedCatId === cat._id;
                return (
                  <div key={cat._id} className="border-b border-slate-100 dark:border-slate-800/60 last:border-b-0">
                    <div className="flex items-center px-5">
                      <Link
                        href={`/products?category=${encodeURIComponent(cat.name)}`}
                        onClick={onClose}
                        className="flex-1 min-w-0 py-3 text-gray-900 dark:text-white hover:text-[#F97316] font-bold transition truncate"
                      >
                        {cat.name}
                      </Link>
                      {subs.length > 0 ? (
                        <button
                          type="button"
                          onClick={() => setExpandedCatId(isExpanded ? null : cat._id)}
                          aria-expanded={isExpanded}
                          aria-label={`Toggle ${cat.name} subcategories`}
                          className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg text-slate-500 hover:text-[#F97316] hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer shrink-0"
                        >
                          <ChevronDown size={16} className={`transition-transform duration-150 ${isExpanded ? "rotate-180" : ""}`} />
                        </button>
                      ) : (
                        <Link
                          href={`/products?category=${encodeURIComponent(cat.name)}`}
                          onClick={onClose}
                          aria-label={`Open ${cat.name}`}
                          className="min-w-[40px] min-h-[40px] flex items-center justify-center text-gray-400 shrink-0"
                        >
                          <ChevronRight size={16} />
                        </Link>
                      )}
                    </div>
                    {subs.length > 0 && isExpanded && (
                      <div className="px-5 pb-3 flex flex-wrap gap-1.5">
                        {subs.map((sub) => (
                          <Link
                            key={sub}
                            href={`/products?category=${encodeURIComponent(cat.name)}&search=${encodeURIComponent(sub)}`}
                            onClick={onClose}
                            className="text-xs px-3 py-1.5 rounded-full bg-[#F5F4F5] dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-[#F97316] hover:text-white transition"
                          >
                            {sub}
                          </Link>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })
            ) : (
              visibleDetailedCategories.map((cat) => (
                <Link key={cat.id} href={cat.href} onClick={onClose} className="flex items-center justify-between px-5 py-3 text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-slate-800 hover:text-orange-600 font-medium transition">
                  <span className="flex items-center gap-2.5">{cat.icon}<span>{cat.name}</span></span>
                  <ChevronRight size={16} className="text-gray-400 shrink-0" />
                </Link>
              ))
            )}
          </div>

          <div className="py-2">
            <div className="px-5 py-1 text-xs font-black text-gray-900 dark:text-white uppercase tracking-wider">
              Programs &amp; Workshop
            </div>
            <Link href="/about" onClick={onClose} className="flex items-center justify-between px-5 py-3 text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-slate-800 transition">
              <span>Our Handwara Workshop Story</span>
              <ChevronRight size={16} className="text-gray-400" />
            </Link>
            <Link href="/profile?tab=wallet" onClick={onClose} className="flex items-center justify-between px-5 py-3 text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-slate-800 transition">
              <span>Sportify Wallet</span>
              <ChevronRight size={16} className="text-gray-400" />
            </Link>
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenPlusModal();
              }}
              className="w-full flex items-center justify-between px-5 py-3 text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-slate-800 transition text-left cursor-pointer"
            >
              <span>Join Sportify Plus</span>
              <span className="text-[10px] bg-orange-500 text-white font-bold px-1.5 py-0.5 rounded-xs">Plus</span>
            </button>
            <Link href="/blog" onClick={onClose} className="flex items-center justify-between px-5 py-3 text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-slate-800 transition">
              <span>Sports Blog &amp; Care Guides</span>
              <ChevronRight size={16} className="text-gray-400" />
            </Link>
            <Link href="/reviews" onClick={onClose} className="flex items-center justify-between px-5 py-3 text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-slate-800 transition">
              <span>Website Reviews</span>
              <ChevronRight size={16} className="text-gray-400" />
            </Link>
            <Link href="/contact" onClick={onClose} className="flex items-center justify-between px-5 py-3 text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-slate-800 transition">
              <span>Customer Support</span>
              <ChevronRight size={16} className="text-gray-400" />
            </Link>
          </div>

          <div className="py-2 pb-24 safe-bottom">
            <div className="px-5 py-1 text-xs font-black text-gray-900 dark:text-white uppercase tracking-wider">
              Account &amp; Orders
            </div>
            <Link href="/profile" onClick={onClose} className={`flex items-center justify-between px-5 py-3 hover:bg-gray-100 dark:hover:bg-slate-800 transition ${isActive("/profile") ? "text-[#F97316] font-bold bg-orange-50/70 dark:bg-[#F97316]/10" : "text-gray-700 dark:text-gray-300"}`}>
              <span>My Account</span>
              <ChevronRight size={16} className="text-gray-400" />
            </Link>
            <Link href="/orders" onClick={onClose} className={`flex items-center justify-between px-5 py-3 hover:bg-gray-100 dark:hover:bg-slate-800 transition ${isActive("/orders") ? "text-[#F97316] font-bold bg-orange-50/70 dark:bg-[#F97316]/10" : "text-gray-700 dark:text-gray-300"}`}>
              <span>My Orders</span>
              <ChevronRight size={16} className="text-gray-400" />
            </Link>
            <p className="px-5 py-2 text-xs text-slate-500 dark:text-slate-400">{STORE_CONFIG.shippingPromiseShort}</p>
            {isLoggedIn ? (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onLogout();
                }}
                className="w-full text-left px-5 py-3 text-red-600 dark:text-red-400 font-bold hover:bg-gray-100 dark:hover:bg-slate-800 transition cursor-pointer"
              >
                Sign Out
              </button>
            ) : (
              <Link href="/login" onClick={onClose} className="block px-5 py-3 text-orange-600 font-bold hover:bg-gray-100 dark:hover:bg-slate-800 transition">
                Sign In
              </Link>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
