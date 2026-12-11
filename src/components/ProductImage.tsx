"use client";

import React from "react";
import { resolveProductImage } from "@/lib/imageHelper";

const FALLBACK_IMAGE = "/placeholder.svg";

export type ProductImageProps = {
  product?: unknown;
  src?: string;
  url?: string;
  alt?: string;
  sizes?: string;
  className?: string;
  priority?: boolean;
  fill?: boolean;
  width?: number;
  height?: number;
  loading?: "lazy" | "eager";
};

/**
 * Lightweight, Zero-Re-Render Product Image Component.
 * Uses native browser lazy loading & async decoding without per-image IntersectionObservers
 * or state-churn transitions so SSR product grids hydrate with near-zero main-thread cost.
 */
function ProductImageComponent({
  product,
  src,
  url,
  alt = "Sportify Kashmir product",
  className = "object-contain",
  priority = false,
  fill = false,
  width = 300,
  height = 300,
  loading,
}: ProductImageProps) {
  const displaySrc = resolveProductImage(src || url || product) || FALLBACK_IMAGE;
  const safeAlt = alt || "Sportify Kashmir product gear";

  return (
    <div
      className={`relative overflow-hidden flex items-center justify-center bg-slate-100/80 dark:bg-zinc-800/80 rounded-lg ${
        fill ? "w-full h-full" : ""
      }`}
      style={{ aspectRatio: "1 / 1" }}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={displaySrc}
        alt={safeAlt}
        width={width}
        height={height}
        loading={priority ? "eager" : loading || "lazy"}
        fetchPriority={priority ? "high" : "auto"}
        decoding={priority ? "sync" : "async"}
        referrerPolicy="no-referrer"
        onError={(e) => {
          const targetEl = e.currentTarget;
          if (!targetEl.src.endsWith(FALLBACK_IMAGE)) {
            targetEl.src = FALLBACK_IMAGE;
          }
        }}
        className={`${fill ? "w-full h-full" : ""} ${className}`}
      />
    </div>
  );
}

const ProductImage = React.memo(ProductImageComponent);
export default ProductImage;
