"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { handleAuthResponse } from "@/lib/authGuard";

type CartCountContextValue = {
  cartCount: number;
  cartQuantities: Record<string, number>;
  cartBump: boolean;
  refreshCartCount: () => Promise<void>;
};

const CartCountContext = createContext<CartCountContextValue | null>(null);
const API_URL = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000").replace(/\/$/, "");

export function CartCountProvider({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const shouldLoadCart = !pathname.startsWith("/admin");
  const [cartCount, setCartCount] = useState(0);
  const [cartQuantities, setCartQuantities] = useState<Record<string, number>>({});
  const [cartBump, setCartBump] = useState(false);
  const prevCountRef = useRef<number>(0);
  const inFlightRef = useRef<Promise<void> | null>(null);

  const refreshCartCount = useCallback(async () => {
    const token = localStorage.getItem("token");
    const guestCartId = localStorage.getItem("cartId");
    if (!token && !guestCartId) {
      prevCountRef.current = 0;
      setCartCount(0);
      setCartQuantities({});
      return;
    }

    if (inFlightRef.current) {
      return inFlightRef.current;
    }

    const request = (async () => {
      try {
        const response = token
          ? await fetch(`${API_URL}/cart/getCart`, {
              headers: { Authorization: `Bearer ${token}` },
            })
          : await fetch(`${API_URL}/cart/getGuestCart/${guestCartId}`);
        if (token && handleAuthResponse(response)) return;
        const result = await response.json();
        const products = result.success && result.data?.products ? result.data.products : [];
        const qtyMap: Record<string, number> = {};
        let nextCount = 0;
        for (const item of products as Array<{ productId?: { _id?: string } | string; quantity?: number }>) {
          const pid = typeof item.productId === "object" ? item.productId?._id : item.productId;
          const qty = Number(item.quantity || 1);
          if (pid) {
            qtyMap[String(pid)] = (qtyMap[String(pid)] || 0) + qty;
          }
          nextCount += qty;
        }
        if (nextCount > prevCountRef.current) {
          setCartBump(true);
          setTimeout(() => setCartBump(false), 600);
        }
        prevCountRef.current = nextCount;
        setCartQuantities(qtyMap);
        setCartCount(nextCount);
      } catch {
        // Cart count is non-critical UI; keep the last known value on transient errors.
      } finally {
        inFlightRef.current = null;
      }
    })();

    inFlightRef.current = request;
    return request;
  }, []);

  useEffect(() => {
    // Admin pages do not render the public navigation and should not fetch a cart.
    if (!shouldLoadCart) return;

    void refreshCartCount();
    const handleCartUpdate = () => void refreshCartCount();
    const handleAuthUpdate = (event: Event) => {
      const detail = (event as CustomEvent<{ isNewUser?: boolean }>).detail;
      const guestCartId = localStorage.getItem("cartId");
      if (detail?.isNewUser && !guestCartId) {
        prevCountRef.current = 0;
        setCartCount(0);
        setCartQuantities({});
        return;
      }
      void refreshCartCount();
    };
    window.addEventListener("cartUpdated", handleCartUpdate);
    window.addEventListener("authUpdated", handleAuthUpdate);

    return () => {
      window.removeEventListener("cartUpdated", handleCartUpdate);
      window.removeEventListener("authUpdated", handleAuthUpdate);
    };
    // `shouldLoadCart` only changes when crossing the public/admin boundary,
    // so ordinary public-page navigation does not refetch the cart.
  }, [refreshCartCount, shouldLoadCart]);

  const value = useMemo(
    () => ({ cartCount, cartQuantities, cartBump, refreshCartCount }),
    [cartCount, cartQuantities, cartBump, refreshCartCount]
  );
  return <CartCountContext.Provider value={value}>{children}</CartCountContext.Provider>;
}

export function useCartCount() {
  const context = useContext(CartCountContext);
  if (!context) throw new Error("useCartCount must be used inside CartCountProvider");
  return context;
}
