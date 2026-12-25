"use client";

import { useState, useEffect } from "react";
import { usePathname } from "next/navigation";
import { ArrowUp } from "lucide-react";

/**
 * ScrollToTop
 * Floating button that appears after scrolling 300px.
 * Hidden on checkout/cart so it never overlaps action buttons on mobile.
 */
export default function ScrollToTop() {
  const pathname = usePathname() || "";
  const [isVisible, setIsVisible] = useState(false);

  const hideOnRoute = pathname.startsWith("/checkout") || pathname.startsWith("/cart");

  useEffect(() => {
    const handleScroll = () => {
      setIsVisible(window.scrollY > 300);
    };

    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  if (!isVisible || hideOnRoute) return null;

  return (
    <button
      onClick={scrollToTop}
      className="fixed bottom-36 md:bottom-22 right-3 sm:right-4 z-30 w-10 h-10 sm:w-11 sm:h-11 bg-gradient-to-br from-orange-500 to-red-500 text-white rounded-full shadow-xl hover:shadow-2xl flex items-center justify-center transition-all duration-300 hover:scale-110 active:scale-95 cursor-pointer border border-white/20"
      aria-label="Scroll to top"
    >
      <ArrowUp size={16} />
    </button>
  );
}
