"use client";

import { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { ThemeProvider } from "@/components/providers/ThemeProvider";
import { LanguageProvider } from "@/context/LanguageContext";
import { CartCountProvider } from "@/components/providers/CartCountProvider";
import MobileBottomNav from "@/components/shared/MobileBottomNav";
import { installRequestDedupe } from "@/lib/requestDedupe";

// High Performance: Dynamic client-only imports to remove blocking hydration from critical path
const ScrollToTop = dynamic(() => import("@/components/shared/ScrollToTop"), { ssr: false });
const RouteChangeHandler = dynamic(() => import("@/components/shared/RouteChangeHandler"), { ssr: false });
const InstallPrompt = dynamic(() => import("@/components/shared/InstallPrompt"), { ssr: false });
const PWARegister = dynamic(() => import("@/components/shared/PWARegister"), { ssr: false });
const FloatingWhatsApp = dynamic(() => import("@/components/shared/FloatingWhatsApp"), { ssr: false });
const LiveSalesPopup = dynamic(() => import("@/components/shared/LiveSalesPopup"), { ssr: false });
const SpinWheelModal = dynamic(() => import("@/components/shared/SpinWheelModal"), { ssr: false });

export default function ClientProviders({
  children,
}: {
  children: React.ReactNode;
}) {
  const [isIdleLoaded, setIsIdleLoaded] = useState(false);

  useEffect(() => {
    installRequestDedupe();

    // Progressive WebMCP tool registration for Agentic Browsing when supported
    try {
      const navAny = navigator as Navigator & {
        modelContext?: {
          provideContext?: (ctx: { tools: Array<Record<string, unknown>> }) => void;
        };
      };
      if (navAny.modelContext?.provideContext) {
        navAny.modelContext.provideContext({
          tools: [
            {
              name: "search_products",
              description: "Search Sportify Kashmir sports equipment, cricket bats, football gear, and sportswear",
              inputSchema: {
                type: "object",
                properties: { query: { type: "string", description: "Product search keywords" } },
                required: ["query"],
              },
              execute: async ({ query }: { query: string }) => {
                window.location.href = `/products?search=${encodeURIComponent(String(query || ""))}`;
                return { navigated: true };
              },
            },
            {
              name: "browse_category",
              description: "Browse products in a sports category such as Cricket, Football, Badminton, Gym & Fitness, or Running",
              inputSchema: {
                type: "object",
                properties: { category: { type: "string", description: "Sports category slug" } },
                required: ["category"],
              },
              execute: async ({ category }: { category: string }) => {
                window.location.href = `/categories/${encodeURIComponent(String(category || "cricket").toLowerCase())}`;
                return { navigated: true };
              },
            },
          ],
        });
      }
    } catch {
      // Progressive enhancement only
    }

    // Defer non-critical background widgets until interaction or quiet period
    let activated = false;
    const activate = () => {
      if (activated) return;
      activated = true;
      setIsIdleLoaded(true);
    };

    const events = ["pointerdown", "keydown", "scroll", "touchstart"] as const;
    events.forEach((ev) => window.addEventListener(ev, activate, { passive: true, once: true }));
    const timer = setTimeout(activate, 6000);

    return () => {
      clearTimeout(timer);
      events.forEach((ev) => window.removeEventListener(ev, activate));
    };
  }, []);

  return (
    <ThemeProvider attribute="class" defaultTheme="system" enableSystem>
      <LanguageProvider>
        <CartCountProvider>
          {children}
          <MobileBottomNav />
          <ScrollToTop />
          <RouteChangeHandler />
          {isIdleLoaded && (
            <>
              <PWARegister />
              <InstallPrompt />
              <FloatingWhatsApp />
              <LiveSalesPopup />
              <SpinWheelModal />
            </>
          )}
        </CartCountProvider>
      </LanguageProvider>
    </ThemeProvider>
  );
}
