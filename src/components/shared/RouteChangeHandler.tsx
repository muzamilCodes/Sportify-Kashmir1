"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";

/** Keep client-side route transitions at the top without forcing initial-load reflow. */
export default function RouteChangeHandler() {
  const pathname = usePathname();
  const prevPathnameRef = useRef<string | null>(null);

  useEffect(() => {
    if (prevPathnameRef.current !== null && prevPathnameRef.current !== pathname) {
      if (window.scrollY > 0) {
        window.scrollTo({ top: 0, left: 0, behavior: "auto" });
      }
    }
    prevPathnameRef.current = pathname;
  }, [pathname]);

  useEffect(() => {
    const previousRestoration = window.history.scrollRestoration;
    window.history.scrollRestoration = "manual";

    return () => {
      window.history.scrollRestoration = previousRestoration;
    };
  }, []);

  return null;
}
