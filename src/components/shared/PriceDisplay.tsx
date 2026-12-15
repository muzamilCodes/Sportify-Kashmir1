"use client";

import { calculateProductPricing, formatInr } from "@/lib/storeConfig";

interface PriceDisplayProps {
  price: number;
  discount?: number;
  size?: "xs" | "sm" | "md" | "lg";
  showSavings?: boolean;
  showBadge?: boolean;
  className?: string;
}

/**
 * Single authoritative price presentation component across cards, carousels, deals & product details.
 * Always computes finalPrice = round(price * (1 - discount/100)) consistently.
 */
export default function PriceDisplay({
  price,
  discount = 0,
  size = "md",
  showSavings = false,
  showBadge = false,
  className = "",
}: PriceDisplayProps) {
  const { originalPrice, finalPrice, discountPercent, isDiscounted, savings } =
    calculateProductPricing(price, discount);

  const sizeMap = {
    xs: {
      final: "text-xs font-black",
      original: "text-[10px]",
      badge: "text-[9px] px-1 py-0.5",
      savings: "text-[10px]",
    },
    sm: {
      final: "text-sm font-black",
      original: "text-[11px]",
      badge: "text-[10px] px-1.5 py-0.5",
      savings: "text-[11px]",
    },
    md: {
      final: "text-[18px] sm:text-[20px] font-bold",
      original: "text-xs",
      badge: "text-[10px] px-1.5 py-0.5",
      savings: "text-[11px]",
    },
    lg: {
      final: "text-3xl md:text-4xl font-extrabold",
      original: "text-lg md:text-xl",
      badge: "text-xs px-2 py-0.5",
      savings: "text-sm",
    },
  }[size];

  return (
    <div className={className}>
      <div className="flex items-baseline gap-1.5 flex-wrap">
        <span className={`${sizeMap.final} text-[#0F172A] dark:text-[#F8FAFC] leading-none`}>
          {formatInr(finalPrice)}
        </span>
        {isDiscounted && (
          <span className={`${sizeMap.original} text-[#64748B] dark:text-slate-400 line-through`}>
            {formatInr(originalPrice)}
          </span>
        )}
        {isDiscounted && showBadge && (
          <span
            className={`${sizeMap.badge} inline-flex items-center rounded-md bg-[#0F172A] dark:bg-[#F97316] text-white dark:text-[#0F172A] font-bold tracking-wide leading-none`}
          >
            {discountPercent}% OFF
          </span>
        )}
      </div>
      {isDiscounted && showSavings && savings > 0 && (
        <span className={`block mt-1 ${sizeMap.savings} font-semibold text-[#F97316]`}>
          Save {formatInr(savings)} ({discountPercent}%)
        </span>
      )}
    </div>
  );
}
