"use client";

import Link from "next/link";
import { X, User, ChevronRight, Goal, Dumbbell, Shirt, Activity } from "lucide-react";
import { STORE_CONFIG } from "@/lib/storeConfig";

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
  onOpenPlusModal: () => void;
  onLogout: () => void;
}

export default function HeaderSideDrawer({
  isOpen,
  onClose,
  isLoggedIn,
  user,
  populatedCatText,
  onOpenPlusModal,
  onLogout,
}: HeaderSideDrawerProps) {
  if (!isOpen) return null;

  const hasPopulatedCategory = (keyword: string) => {
    if (!populatedCatText) return true;
    return populatedCatText.includes(keyword.toLowerCase());
  };

  const visibleDetailedCategories = DETAILED_SPORTS_CATEGORIES.filter((cat) => {
    const key = cat.id.split("-")[0];
    return hasPopulatedCategory(key);
  });

  return (
    <div className="fixed inset-0 z-50 flex">
      <div className="fixed inset-0 bg-black/60 backdrop-blur-xs transition-opacity" onClick={onClose} />

      <div className="relative w-[85vw] sm:w-[380px] max-w-md bg-white dark:bg-zinc-900 text-gray-900 dark:text-white h-full shadow-2xl z-10 flex flex-col animate-in slide-in-from-left duration-200">
        <div className="bg-[#0F172A] text-white px-5 py-4 flex items-center justify-between sticky top-0 z-20 shadow-sm">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-full bg-white/20 flex items-center justify-center text-white">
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
            className="p-1 rounded text-white/80 hover:text-white hover:bg-white/10 transition cursor-pointer"
            aria-label="Close menu"
          >
            <X size={20} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto py-2 divide-y divide-gray-200 dark:divide-zinc-800 text-sm">
          {isLoggedIn && user?.isAdmin && (
            <div className="py-2">
              <div className="px-5 py-1 text-xs font-black text-orange-600 dark:text-orange-400 uppercase tracking-wider">
                Admin Tools
              </div>
              <Link href="/admin" onClick={onClose} className="flex items-center justify-between px-5 py-2.5 text-gray-800 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-zinc-800 font-bold transition">
                <span>Admin Dashboard</span>
                <ChevronRight size={16} className="text-gray-400" />
              </Link>
              <Link href="/admin/orders" onClick={onClose} className="flex items-center justify-between px-5 py-2.5 text-gray-800 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-zinc-800 transition">
                <span>Manage Orders</span>
                <ChevronRight size={16} className="text-gray-400" />
              </Link>
              <Link href="/admin/products" onClick={onClose} className="flex items-center justify-between px-5 py-2.5 text-gray-800 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-zinc-800 transition">
                <span>Manage Products</span>
                <ChevronRight size={16} className="text-gray-400" />
              </Link>
            </div>
          )}

          <div className="py-2">
            <div className="px-5 py-1 text-xs font-black text-gray-900 dark:text-white uppercase tracking-wider">
              Trending in Kashmir
            </div>
            <Link href="/products?search=kashmir+willow" onClick={onClose} className="flex items-center justify-between px-5 py-2.5 text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-zinc-800 hover:text-orange-600 transition">
              <span>Kashmir Willow Cricket Bats</span>
              <ChevronRight size={16} className="text-gray-400" />
            </Link>
            <Link href="/bat-finder" onClick={onClose} className="flex items-center justify-between px-5 py-2.5 text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-zinc-800 hover:text-orange-600 transition">
              <span>Bat Finder Quiz</span>
              <ChevronRight size={16} className="text-gray-400" />
            </Link>
            <Link href="/bundles" onClick={onClose} className="flex items-center justify-between px-5 py-2.5 text-emerald-700 dark:text-emerald-400 font-bold hover:bg-gray-100 dark:hover:bg-zinc-800 transition">
              <span>Match Kit Combo Bundles</span>
              <ChevronRight size={16} className="text-emerald-500" />
            </Link>
            <Link href="/products" onClick={onClose} className="flex items-center justify-between px-5 py-2.5 text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-zinc-800 transition">
              <span>{STORE_CONFIG.shippingPromiseShort}</span>
              <ChevronRight size={16} className="text-gray-400" />
            </Link>
            <Link href="/sale" onClick={onClose} className="flex items-center justify-between px-5 py-2.5 text-red-600 dark:text-red-400 font-bold hover:bg-gray-100 dark:hover:bg-zinc-800 transition">
              <span>Season Deals &amp; Offers</span>
              <ChevronRight size={16} className="text-red-400" />
            </Link>
            <Link href="/wholesale" onClick={onClose} className="flex items-center justify-between px-5 py-2.5 text-orange-600 dark:text-orange-400 font-bold hover:bg-gray-100 dark:hover:bg-zinc-800 transition">
              <span>Academy &amp; School Wholesale</span>
              <ChevronRight size={16} className="text-orange-400" />
            </Link>
          </div>

          <div className="py-2">
            <div className="px-5 py-1 text-xs font-black text-gray-900 dark:text-white uppercase tracking-wider">
              Shop by Sport
            </div>
            {visibleDetailedCategories.map((cat) => (
              <Link key={cat.id} href={cat.href} onClick={onClose} className="flex items-center justify-between px-5 py-2.5 text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-zinc-800 hover:text-orange-600 font-medium transition">
                <span className="flex items-center gap-2.5">{cat.icon}<span>{cat.name}</span></span>
                <ChevronRight size={16} className="text-gray-400 shrink-0" />
              </Link>
            ))}
          </div>

          <div className="py-2">
            <div className="px-5 py-1 text-xs font-black text-gray-900 dark:text-white uppercase tracking-wider">
              Programs &amp; Workshop
            </div>
            <Link href="/about" onClick={onClose} className="flex items-center justify-between px-5 py-2.5 text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-zinc-800 transition">
              <span>Our Sangam Workshop Story</span>
              <ChevronRight size={16} className="text-gray-400" />
            </Link>
            <Link href="/profile?tab=wallet" onClick={onClose} className="flex items-center justify-between px-5 py-2.5 text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-zinc-800 transition">
              <span>Sportify Wallet</span>
              <ChevronRight size={16} className="text-gray-400" />
            </Link>
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenPlusModal();
              }}
              className="w-full flex items-center justify-between px-5 py-2.5 text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-zinc-800 transition text-left cursor-pointer"
            >
              <span>Sportify Plus Membership</span>
              <span className="text-[10px] bg-orange-500 text-white font-bold px-1.5 py-0.5 rounded-xs">Plus</span>
            </button>
            <Link href="/blog" onClick={onClose} className="flex items-center justify-between px-5 py-2.5 text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-zinc-800 transition">
              <span>Sports Blog &amp; Guides</span>
              <ChevronRight size={16} className="text-gray-400" />
            </Link>
            <Link href="/contact" onClick={onClose} className="flex items-center justify-between px-5 py-2.5 text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-zinc-800 transition">
              <span>Customer Support</span>
              <ChevronRight size={16} className="text-gray-400" />
            </Link>
          </div>

          <div className="py-2">
            <div className="px-5 py-1 text-xs font-black text-gray-900 dark:text-white uppercase tracking-wider">
              Help &amp; Settings
            </div>
            <Link href="/profile" onClick={onClose} className="flex items-center justify-between px-5 py-2.5 text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-zinc-800 transition">
              <span>My Account</span>
              <ChevronRight size={16} className="text-gray-400" />
            </Link>
            <Link href="/orders" onClick={onClose} className="flex items-center justify-between px-5 py-2.5 text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-zinc-800 transition">
              <span>My Orders</span>
              <ChevronRight size={16} className="text-gray-400" />
            </Link>
            {isLoggedIn ? (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onLogout();
                }}
                className="w-full text-left px-5 py-2.5 text-red-600 dark:text-red-400 font-bold hover:bg-gray-100 dark:hover:bg-zinc-800 transition cursor-pointer"
              >
                Sign Out
              </button>
            ) : (
              <Link href="/login" onClick={onClose} className="block px-5 py-2.5 text-orange-600 font-bold hover:bg-gray-100 dark:hover:bg-zinc-800 transition">
                Sign In
              </Link>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
