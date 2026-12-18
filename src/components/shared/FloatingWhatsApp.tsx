"use client";

import { useState, useEffect } from "react";
import { MessageCircle, X, Sparkles } from "lucide-react";
import { usePathname } from "next/navigation";

const WHATSAPP_NUMBER = "919682645127"; // Sportify Kashmir WhatsApp support number

export default function FloatingWhatsApp() {
  const pathname = usePathname();
  const [isOpen, setIsOpen] = useState(false);
  const [showTooltip, setShowTooltip] = useState(true);

  useEffect(() => {
    const timer = setTimeout(() => {
      setShowTooltip(false);
    }, 6000);
    return () => clearTimeout(timer);
  }, []);

  const handleOpenWhatsApp = (customMsg?: string) => {
    const text = customMsg || "Assalamu Alaikum Sportify Kashmir! I need assistance regarding sports gear & delivery.";
    const url = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(text)}`;
    window.open(url, "_blank");
    setIsOpen(false);
  };

  // Hide on admin routes; hide on mobile /product/* (which has WhatsApp right inside its sticky purchase bar)
  if (pathname?.startsWith("/admin")) {
    return null;
  }
  const hasStickyBarOnMobile = pathname?.startsWith("/product/") || pathname?.startsWith("/checkout");

  return (
    <div
      className={`fixed bottom-20 md:bottom-6 right-3 sm:right-4 z-40 flex-col items-end ${
        hasStickyBarOnMobile ? "hidden md:flex" : "flex"
      }`}
    >
      {/* Quick Questions Popup Menu */}
      {isOpen && (
        <div className="mb-3 w-[min(calc(100vw-1.5rem),20rem)] rounded-2xl bg-white dark:bg-[#131C2E] shadow-xl border border-slate-200 dark:border-slate-800 p-4 animate-in fade-in slide-in-from-bottom-3 duration-200">
          {/* Header */}
          <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-full bg-[#F97316] text-[#0F172A] flex items-center justify-center">
                <MessageCircle size={17} />
              </div>
              <div>
                <h4 className="text-xs font-bold text-[#0F172A] dark:text-white">Sportify Support</h4>
                <span className="text-[10px] text-slate-500 dark:text-slate-400 font-medium flex items-center gap-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#F97316]" />
                  WhatsApp Desk
                </span>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setIsOpen(false)}
              className="text-slate-400 hover:text-[#0F172A] dark:hover:text-white p-1 rounded-full cursor-pointer"
              aria-label="Close WhatsApp menu"
            >
              <X size={16} />
            </button>
          </div>

          <p className="text-xs text-slate-600 dark:text-slate-300 my-3 leading-relaxed">
            Ask about Kashmir willow bats, delivery pincodes, or academy orders.
          </p>

          {/* Quick Question Chips */}
          <div className="space-y-1.5">
            {[
              "Help me choose a Kashmir Willow Bat",
              "Kashmir & Pan-India Delivery Inquiry",
              "Academy & Custom Jersey Bulk Order",
              "Cash on Delivery (COD) & UPI Help",
            ].map((msg, i) => (
              <button
                key={i}
                type="button"
                onClick={() => handleOpenWhatsApp(msg)}
                className="w-full text-left px-3 py-2 text-xs font-medium text-[#0F172A] dark:text-slate-200 bg-slate-50 dark:bg-slate-800/80 hover:border-[#F97316] border border-transparent rounded-xl transition cursor-pointer flex items-center justify-between"
              >
                <span>{msg}</span>
                <span className="text-[#F97316] font-bold">›</span>
              </button>
            ))}
          </div>

          {/* Direct Chat CTA */}
          <button
            type="button"
            onClick={() => handleOpenWhatsApp()}
            className="sk-btn-primary w-full mt-3 py-2.5 text-xs flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <MessageCircle size={15} />
            <span>Start WhatsApp Chat</span>
          </button>
        </div>
      )}

      {/* Calm Floating WhatsApp Action */}
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        aria-label="Contact Sportify Kashmir on WhatsApp"
        title="Chat on WhatsApp"
        className="w-12 h-12 rounded-full bg-[#0F172A] dark:bg-[#F97316] text-white dark:text-[#0F172A] border border-slate-700/60 dark:border-transparent shadow-lg flex items-center justify-center hover:scale-105 active:scale-95 transition-transform cursor-pointer"
      >
        <MessageCircle className="w-5 h-5" />
      </button>
    </div>
  );
}
