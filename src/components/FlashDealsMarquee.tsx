"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  ChevronLeft,
  ChevronRight,
  Clock,
  Pause,
  Play,
  ShoppingCart,
  Zap,
} from "lucide-react";
import ProductImage from "@/components/ProductImage";
import { isActiveFlashDeal, type HomeProduct } from "@/components/HomeClient";
import { calculateProductPricing } from "@/lib/storeConfig";

interface FlashDealsMarqueeProps {
  products: HomeProduct[];
  flashSaleEndsAt?: string | null;
  handleAddToCart: (productId: string, e: React.MouseEvent) => void;
}

function formatRemaining(msLeft: number | null): string {
  if (msLeft === null || msLeft <= 0) return "--:--:--";
  const totalSec = Math.floor(msLeft / 1000);
  const days = Math.floor(totalSec / 86400);
  const hrs = Math.floor((totalSec % 86400) / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  if (days > 0) {
    return `${days}d ${String(hrs).padStart(2, "0")}h ${String(mins).padStart(2, "0")}m ${String(secs).padStart(2, "0")}s`;
  }
  return `${String(hrs).padStart(2, "0")}:${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

export default function FlashDealsMarquee({
  products,
  flashSaleEndsAt = null,
  handleAddToCart,
}: FlashDealsMarqueeProps) {
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const floatScrollRef = useRef<number>(0);
  const interactionPauseUntilRef = useRef<number>(0);
  const [isHovered, setIsHovered] = useState(false);
  const [isManuallyPaused, setIsManuallyPaused] = useState(false);
  const [nowMs, setNowMs] = useState<number | null>(null);

  useEffect(() => {
    setNowMs(Date.now());
    const interval = setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => clearInterval(interval);
  }, []);

  // Determine the single unified Flash Deal expiry timestamp
  const sharedEndMs = useMemo(() => {
    if (flashSaleEndsAt) {
      const parsed = new Date(flashSaleEndsAt).getTime();
      if (Number.isFinite(parsed)) return parsed;
    }
    const productEnd = products.find((p) => p.saleEndsAt)?.saleEndsAt;
    if (productEnd) {
      const parsed = new Date(productEnd).getTime();
      if (Number.isFinite(parsed)) return parsed;
    }
    return null;
  }, [flashSaleEndsAt, products]);

  // If the single shared Flash Deal timer has ended, ALL Flash Deals vanish immediately
  const isGlobalExpired =
    sharedEndMs !== null && nowMs !== null && sharedEndMs <= nowMs;

  const activeProducts = useMemo(() => {
    if (isGlobalExpired) return [];
    if (nowMs === null) {
      return products.filter((p) => p.onSale === true);
    }
    return products.filter((p) => isActiveFlashDeal(p, nowMs));
  }, [products, nowMs, isGlobalExpired]);

  const shouldLoop = activeProducts.length >= 2;
  const chunkRepeats = shouldLoop ? Math.max(1, Math.ceil(8 / activeProducts.length)) : 1;
  const chunk = shouldLoop
    ? Array.from({ length: chunkRepeats }, () => activeProducts).flat()
    : activeProducts;
  const marqueeItems = shouldLoop ? [...chunk, ...chunk] : activeProducts;

  useEffect(() => {
    if (!shouldLoop) return;
    if (typeof window !== "undefined") {
      const prefersReduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      if (prefersReduced) return;
    }

    let rafId = 0;
    let lastTime = performance.now();
    const speedPxPerSec = 48;

    if (scrollRef.current) {
      floatScrollRef.current = scrollRef.current.scrollLeft;
    }

    const step = (now: number) => {
      const dt = Math.min((now - lastTime) / 1000, 0.08);
      lastTime = now;

      const el = scrollRef.current;
      if (
        el &&
        !isHovered &&
        !isManuallyPaused &&
        Date.now() > interactionPauseUntilRef.current
      ) {
        const halfWidth = el.scrollWidth / 2;
        if (halfWidth > el.clientWidth) {
          if (Math.abs(el.scrollLeft - floatScrollRef.current) > 2) {
            floatScrollRef.current = el.scrollLeft;
          }
          floatScrollRef.current += speedPxPerSec * dt;
          if (floatScrollRef.current >= halfWidth) {
            floatScrollRef.current -= halfWidth;
          }
          el.scrollLeft = floatScrollRef.current;
        }
      }
      rafId = requestAnimationFrame(step);
    };

    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [shouldLoop, isHovered, isManuallyPaused, activeProducts.length]);

  if (activeProducts.length === 0) return null;

  const headerCountdown =
    sharedEndMs !== null && nowMs !== null
      ? formatRemaining(Math.max(0, sharedEndMs - nowMs))
      : null;

  const handleStepScroll = (direction: "left" | "right") => {
    const el = scrollRef.current;
    if (!el) return;
    interactionPauseUntilRef.current = Date.now() + 2600;
    const distance = Math.min(240, el.clientWidth * 0.7);
    if (direction === "left" && shouldLoop && el.scrollLeft < 24) {
      el.scrollLeft += el.scrollWidth / 2;
    }
    el.scrollBy({
      left: direction === "left" ? -distance : distance,
      behavior: "smooth",
    });
  };

  return (
    <section
      aria-labelledby="flash-deals-heading"
      className="relative overflow-hidden rounded-xl border border-orange-200/80 dark:border-orange-500/25 bg-gradient-to-r from-orange-50/85 via-white to-amber-50/60 dark:from-[#131C2E] dark:via-[#111827] dark:to-[#1C1411] p-3 sm:p-4 shadow-xs"
    >
      {/* Compact Header Row */}
      <div className="flex items-center justify-between gap-2 mb-2.5 sm:mb-3">
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-gradient-to-r from-[#F97316] to-red-600 text-white text-[10px] font-extrabold uppercase tracking-wider">
            <Zap size={11} className="fill-current" />
            Flash Deals
          </span>

          <h2
            id="flash-deals-heading"
            className="text-sm sm:text-base font-bold text-[#0F172A] dark:text-white truncate"
          >
            Limited-Time Offers
          </h2>

          {headerCountdown && (
            <div className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-[#0F172A] dark:bg-slate-900 text-white text-[10px] font-semibold border border-slate-800">
              <Clock size={11} className="text-orange-400 shrink-0" />
              <span className="text-slate-300 hidden xs:inline">Ends in</span>
              <span className="font-mono font-bold text-orange-400 tracking-wider">
                {headerCountdown}
              </span>
            </div>
          )}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {shouldLoop && (
            <div className="hidden xs:flex items-center gap-1">
              <button
                type="button"
                onClick={() => handleStepScroll("left")}
                className="w-7 h-7 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-orange-500 hover:text-orange-500 flex items-center justify-center transition cursor-pointer"
                aria-label="Scroll flash deals left"
              >
                <ChevronLeft size={14} />
              </button>
              <button
                type="button"
                onClick={() => setIsManuallyPaused((prev) => !prev)}
                className="w-7 h-7 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-orange-500 hover:text-orange-500 flex items-center justify-center transition cursor-pointer"
                aria-label={isManuallyPaused ? "Resume flash deals" : "Pause flash deals"}
              >
                {isManuallyPaused ? <Play size={11} /> : <Pause size={11} />}
              </button>
              <button
                type="button"
                onClick={() => handleStepScroll("right")}
                className="w-7 h-7 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-orange-500 hover:text-orange-500 flex items-center justify-center transition cursor-pointer"
                aria-label="Scroll flash deals right"
              >
                <ChevronRight size={14} />
              </button>
            </div>
          )}

          <Link
            href="/sale"
            className="inline-flex items-center gap-0.5 px-2.5 py-1 rounded-lg bg-[#F97316] hover:bg-[#EA580C] text-white text-[11px] font-bold transition"
          >
            <span>All Deals</span>
            <ChevronRight size={12} />
          </Link>
        </div>
      </div>

      {/* Compact Auto-Moving Strip */}
      <div
        ref={scrollRef}
        onMouseEnter={() => setIsHovered(true)}
        onMouseLeave={() => setIsHovered(false)}
        onTouchStart={() => {
          interactionPauseUntilRef.current = Date.now() + 3500;
        }}
        onFocusCapture={() => setIsHovered(true)}
        onBlurCapture={() => setIsHovered(false)}
        className="flex gap-2.5 sm:gap-3 overflow-x-auto scrollbar-none pb-0.5 select-none"
      >
        {marqueeItems.map((product, index) => {
          const pricing = calculateProductPricing(product.price, product.discount);
          const discountPercent = Number(product.discount || 0);
          const isClone = index >= activeProducts.length;

          return (
            <div
              key={`${product._id}-${isClone ? "clone" : "orig"}-${index}`}
              aria-hidden={isClone}
              className="w-[146px] sm:w-[164px] shrink-0 group bg-white dark:bg-[#162033] border border-slate-200/90 dark:border-slate-700/80 hover:border-orange-500 rounded-xl overflow-hidden transition flex flex-col justify-between shadow-2xs"
            >
              <Link href={`/product/${product._id}`} tabIndex={isClone ? -1 : undefined} className="block">
                <div className="relative h-24 sm:h-28 w-full bg-[#F4F4F5] dark:bg-[#1E293B] overflow-hidden">
                  <ProductImage
                    product={product}
                    alt={product.name}
                    fill
                    sizes="164px"
                    className="object-cover object-center group-hover:scale-105 transition-transform duration-300"
                  />
                  {discountPercent > 0 && (
                    <span className="absolute top-1.5 left-1.5 bg-[#C2410C] text-white text-[10px] font-extrabold px-1.5 py-0.5 rounded-md leading-none">
                      -{discountPercent}%
                    </span>
                  )}
                </div>

                <div className="px-2.5 pt-2">
                  <p className="text-xs font-semibold text-[#0F172A] dark:text-slate-100 line-clamp-1 group-hover:text-[#F97316] transition-colors">
                    {product.name}
                  </p>
                </div>
              </Link>

              <div className="px-2.5 pb-2 pt-1.5 flex items-center justify-between gap-1.5">
                <div className="min-w-0">
                  <span className="text-xs sm:text-sm font-extrabold text-[#0F172A] dark:text-white">
                    ₹{Math.round(pricing.finalPrice).toLocaleString("en-IN")}
                  </span>
                  {discountPercent > 0 && (
                    <span className="ml-1 text-[10px] text-slate-400 line-through">
                      ₹{Math.round(product.price).toLocaleString("en-IN")}
                    </span>
                  )}
                </div>

                <button
                  type="button"
                  tabIndex={isClone ? -1 : undefined}
                  onClick={(e) => handleAddToCart(product._id, e)}
                  aria-label={`Add ${product.name} to cart`}
                  title="Quick Add"
                  className="w-7 h-7 rounded-lg bg-orange-500/10 hover:bg-[#C2410C] text-[#C2410C] hover:text-white flex items-center justify-center transition shrink-0 cursor-pointer"
                >
                  <ShoppingCart size={13} />
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
