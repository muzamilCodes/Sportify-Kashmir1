"use client";

import { useEffect } from "react";
import dynamic from "next/dynamic";

const CompareBar = dynamic(() => import("@/components/CompareBar"), { ssr: false });

export default function MainLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  useEffect(() => {
    // Initialize cart from localStorage
    const cart = localStorage.getItem("cart");
    if (!cart) {
      localStorage.setItem("cart", JSON.stringify({ items: [] }));
    }
  }, []);

  return (
    <div className="min-h-screen bg-[var(--color-bg-primary)] transition-colors duration-300">
      {children}
      <CompareBar />
    </div>
  );
}
