"use client";

import { useState, useEffect } from "react";
import { MapPin, X } from "lucide-react";
import { STORE_CONFIG, getSavedLocation, saveLocationSelection } from "@/lib/storeConfig";
import type { PincodeLookupResult } from "@/lib/pincodeDirectory";

interface HeaderPincodeModalProps {
  isOpen: boolean;
  onClose: () => void;
  apiUrl: string;
}

export default function HeaderPincodeModal({ isOpen, onClose, apiUrl }: HeaderPincodeModalProps) {
  const [pincodeInput, setPincodeInput] = useState("");
  const [pincodeError, setPincodeError] = useState("");
  const [pincodeResult, setPincodeResult] = useState<PincodeLookupResult | null>(null);
  const [checkingPin, setCheckingPin] = useState(false);

  useEffect(() => {
    const saved = getSavedLocation();
    if (saved?.pincode) setPincodeInput(saved.pincode);
  }, [isOpen]);

  if (!isOpen) return null;

  const handleCheckHeaderPincode = async (pinArg?: string) => {
    const raw = (pinArg ?? pincodeInput).replace(/\D/g, "").slice(0, 6);
    setPincodeInput(raw);
    if (!/^\d{6}$/.test(raw)) {
      setPincodeError("Enter a valid 6-digit Indian PIN code (e.g. 193221, 190001)");
      setPincodeResult(null);
      return;
    }
    setPincodeError("");
    setCheckingPin(true);
    const { resolvePincodeInstant } = await import("@/lib/pincodeDirectory");
    let instant = resolvePincodeInstant(raw);
    try {
      const res = await fetch(`${apiUrl}/shipping/check-pincode`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pincode: raw, orderAmount: 0 }),
      });
      if (res.ok) {
        const json = await res.json();
        if (json?.success && json.data) {
          instant = {
            ...instant,
            speed: json.data.estimatedDelivery || instant.speed,
            shippingFee: Number(json.data.shippingCharge ?? instant.shippingFee),
            isFreeShipping: Boolean(json.data.isFreeShipping),
          };
        }
      }
    } catch {
      // Fallback to instant lookup
    } finally {
      setCheckingPin(false);
    }
    setPincodeResult(instant);
    const shortArea = (instant.areas[0] || instant.district || instant.location).split("/")[0].trim();
    saveLocationSelection({
      pincode: raw,
      area: shortArea,
      label: `${shortArea} ${raw}`,
      speed: instant.speed,
      express: instant.express,
    });
  };

  return (
    <div
      className="fixed inset-0 z-[80] flex items-center justify-center bg-black/60 p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="bg-[#0F172A] text-white px-5 py-3.5 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <MapPin size={16} className="text-orange-400" />
            <h3 className="font-bold text-sm">Check Delivery Availability</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close pincode modal"
            className="p-1 rounded-lg hover:bg-white/10 cursor-pointer"
          >
            <X size={16} />
          </button>
        </div>
        <div className="p-5 space-y-4">
          <p className="text-xs text-[#64748B] dark:text-slate-400">
            Dispatched from {STORE_CONFIG.dispatchOrigin}. {STORE_CONFIG.shippingPromiseShort}.
          </p>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void handleCheckHeaderPincode();
            }}
            className="flex gap-2"
          >
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  value={pincodeInput}
                  onChange={(e) => setPincodeInput(e.target.value.replace(/\D/g, "").slice(0, 6))}
                  placeholder="Enter 6-digit PIN (e.g. 193221)"
                  aria-label="Delivery PIN code"
                  className="flex-1 min-h-[44px] rounded-xl border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 px-3.5 py-2 text-base sm:text-sm font-semibold text-[#0F172A] dark:text-white outline-none focus:border-orange-500"
                />
                <button
                  type="submit"
                  disabled={checkingPin}
                  className="min-h-[44px] px-4 py-2 rounded-xl bg-[#F97316] hover:bg-orange-600 text-[#0F172A] text-sm font-bold cursor-pointer disabled:opacity-60"
                >
              {checkingPin ? "Checking..." : "Check"}
            </button>
          </form>
          {pincodeError && <p className="text-xs font-semibold text-[#DC2626]">{pincodeError}</p>}
          {pincodeResult && pincodeResult.valid && (
            <div className="rounded-xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50/70 dark:bg-emerald-950/30 p-3.5 text-xs space-y-1">
              <p className="font-bold text-[#16A34A] dark:text-emerald-400">
                Delivery available to {pincodeResult.location}
              </p>
              <p className="text-[#0F172A] dark:text-slate-200 font-medium">
                Estimated: {pincodeResult.speed}
              </p>
              <p className="text-[#64748B] dark:text-slate-400">
                COD Available • {STORE_CONFIG.shippingPromiseShort}
              </p>
            </div>
          )}
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#64748B] mb-2">
              Quick Kashmir Hubs
            </p>
            <div className="flex flex-wrap gap-1.5">
              {[
                { pin: "193221", label: "Handwara (193221)" },
                { pin: "190001", label: "Srinagar (190001)" },
                { pin: "192121", label: "Sangam (192121)" },
                { pin: "192101", label: "Anantnag (192101)" },
                { pin: "193201", label: "Sopore (193201)" },
                { pin: "180001", label: "Jammu (180001)" },
              ].map((hub) => (
                <button
                  key={hub.pin}
                  type="button"
                  onClick={() => void handleCheckHeaderPincode(hub.pin)}
                  className="px-2.5 py-1 rounded-lg bg-zinc-100 dark:bg-zinc-800 hover:bg-orange-500/15 hover:text-orange-600 text-[11px] font-semibold text-zinc-700 dark:text-zinc-300 cursor-pointer"
                >
                  {hub.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
