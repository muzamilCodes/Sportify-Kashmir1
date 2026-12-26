"use client";

import React, { useState, useEffect } from "react";
import Image from "next/image";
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
  fetchPriority?: "high" | "low" | "auto";
  fill?: boolean;
  width?: number;
  height?: number;
  loading?: "lazy" | "eager";
  disableAspectRatio?: boolean;
};

function ProductImageComponent({
  product,
  src,
  url,
  alt = "Sportify Kashmir product",
  sizes = "(max-width: 640px) 48vw, (max-width: 1024px) 28vw, 240px",
  className = "object-contain",
  priority = false,
  fetchPriority,
  fill = false,
  width = 300,
  height = 300,
  loading,
  disableAspectRatio = false,
}: ProductImageProps) {
  const [hasError, setHasError] = useState(false);
  const resolved = resolveProductImage(src || url || product) || FALLBACK_IMAGE;

  useEffect(() => {
    setHasError(false);
  }, [resolved]);
  const displaySrc = hasError ? FALLBACK_IMAGE : resolved;
  const safeAlt = alt || "Sportify Kashmir product gear";

  // Already-optimized Cloudinary (`f_auto,q_auto`) and Unsplash (`auto=format`) URLs are served
  // directly from their edge CDN to avoid Vercel /_next/image double-proxy latency and huge srcsets.
  const isAlreadyOptimizedCdn =
    (displaySrc.includes("res.cloudinary.com") && displaySrc.includes("f_auto")) ||
    (displaySrc.includes("images.unsplash.com") && displaySrc.includes("auto=format"));
  const isKnownOptimizedCdn =
    displaySrc.includes("res.cloudinary.com") ||
    displaySrc.includes("images.unsplash.com") ||
    displaySrc.includes("plus.unsplash.com");
  const bypassOptimizer =
    isAlreadyOptimizedCdn ||
    displaySrc.startsWith("data:") ||
    displaySrc.startsWith("blob:") ||
    displaySrc.startsWith("http://localhost") ||
    displaySrc.startsWith("http://127.0.0.1") ||
    displaySrc.endsWith(".svg") ||
    (displaySrc.startsWith("http") && !isKnownOptimizedCdn);

  return (
    <div
      className={`relative overflow-hidden flex items-center justify-center bg-slate-100/80 dark:bg-zinc-800/80 rounded-lg ${
        fill ? "w-full h-full" : ""
      }`}
      style={disableAspectRatio ? undefined : { aspectRatio: "1 / 1" }}
    >
      <Image
        src={displaySrc}
        alt={safeAlt}
        fill={fill}
        width={fill ? undefined : width}
        height={fill ? undefined : height}
        sizes={sizes}
        priority={priority}
        fetchPriority={fetchPriority || (priority ? "high" : undefined)}
        loading={priority ? undefined : loading || "lazy"}
        unoptimized={bypassOptimizer}
        onError={() => {
          if (!hasError) setHasError(true);
        }}
        className={className}
      />
    </div>
  );
}

const ProductImage = React.memo(ProductImageComponent);
export default ProductImage;
