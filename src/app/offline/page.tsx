"use client";

import Link from "next/link";
import { RefreshCw, WifiOff, PhoneCall } from "lucide-react";
import { STORE_CONFIG } from "@/lib/storeConfig";

export default function OfflineFallbackPage() {
  return (
    <div className="min-h-[70vh] flex items-center justify-center px-4 py-12 bg-[#FAFAF9] dark:bg-[#0F172A]">
      <div className="max-w-md w-full rounded-2xl bg-white dark:bg-slate-900 border border-zinc-200 dark:border-slate-800 p-6 sm:p-8 text-center shadow-sm space-y-4">
        <div className="w-14 h-14 rounded-2xl bg-[#F5E9D3] dark:bg-slate-800 text-[#0F172A] dark:text-[#F97316] flex items-center justify-center mx-auto">
          <WifiOff size={28} />
        </div>

        <h1 className="font-display text-2xl font-extrabold text-[#0F172A] dark:text-[#F8FAFC]">
          You Are Offline
        </h1>

        <p className="text-sm text-[#64748B] dark:text-slate-400 leading-relaxed">
          Your network connection appears weak or unavailable. Check mobile data or Wi-Fi and tap retry to load {STORE_CONFIG.name}.
        </p>

        <div className="flex flex-col sm:flex-row gap-3 pt-2">
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="flex-1 inline-flex items-center justify-center gap-2 px-5 py-3 min-h-[44px] rounded-xl bg-[#F97316] hover:bg-orange-600 text-white font-bold text-sm transition cursor-pointer"
          >
            <RefreshCw size={16} />
            <span>Retry Connection</span>
          </button>

          <Link
            href="/"
            className="flex-1 inline-flex items-center justify-center px-5 py-3 min-h-[44px] rounded-xl border border-zinc-300 dark:border-slate-700 text-[#0F172A] dark:text-[#F8FAFC] font-bold text-sm hover:bg-zinc-50 dark:hover:bg-slate-800 transition"
          >
            Cached Home
          </Link>
        </div>

        <div className="pt-3 border-t border-zinc-100 dark:border-slate-800 text-xs text-[#64748B] dark:text-slate-400 flex items-center justify-center gap-1.5">
          <PhoneCall size={14} className="text-[#16A34A]" />
          <span>WhatsApp / Call: {STORE_CONFIG.phoneDisplay}</span>
        </div>
      </div>
    </div>
  );
}
