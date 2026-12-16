"use client";

import { useEffect, useState } from "react";
import { resolveProfileImage, toSameOriginProfileSrc } from "@/lib/imageHelper";

interface ProfileAvatarProps {
  src?: string | null;
  alt: string;
  className?: string;
  fallback: React.ReactNode;
  apiUrl?: string;
}

/**
 * Resilient avatar component:
 * 1. Tries same-origin /_next/image proxy for HTTPS CDN images (prevents Edge Tracking Prevention blocks).
 * 2. Automatically falls back once to raw HTTPS URL with no-referrer policy.
 * 3. Renders provided fallback UI only if both fail or src is empty.
 */
export default function ProfileAvatar({
  src,
  alt,
  className = "w-full h-full object-cover",
  fallback,
  apiUrl,
}: ProfileAvatarProps) {
  const rawResolved = resolveProfileImage(src, apiUrl);
  const proxied = toSameOriginProfileSrc(rawResolved);
  const [stage, setStage] = useState<"proxied" | "direct" | "failed">("proxied");

  useEffect(() => {
    setStage("proxied");
  }, [rawResolved]);

  if (!rawResolved || stage === "failed") {
    return <>{fallback}</>;
  }

  const activeSrc = stage === "proxied" && proxied ? proxied : rawResolved;

  return (
    <img
      src={activeSrc}
      alt={alt}
      referrerPolicy="no-referrer"
      className={className}
      onError={() => {
        if (stage === "proxied" && proxied && proxied !== rawResolved) {
          setStage("direct");
        } else {
          setStage("failed");
        }
      }}
    />
  );
}
