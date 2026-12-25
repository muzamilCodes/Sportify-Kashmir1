"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { MapPin, X, CheckCircle2, Plus, Loader2, Home } from "lucide-react";
import { STORE_CONFIG, getSavedLocation, saveLocationSelection } from "@/lib/storeConfig";
import type { PincodeLookupResult } from "@/lib/pincodeDirectory";

interface HeaderPincodeModalProps {
  isOpen: boolean;
  onClose: () => void;
  apiUrl: string;
}

interface SavedUserAddress {
  _id: string;
  fullName?: string;
  firstName?: string;
  lastName?: string;
  street?: string;
  city?: string;
  state?: string;
  pincode?: string;
  postalCode?: string;
  addressType?: string;
  isDefault?: boolean;
}

export default function HeaderPincodeModal({ isOpen, onClose, apiUrl }: HeaderPincodeModalProps) {
  const [pincodeInput, setPincodeInput] = useState("");
  const [pincodeError, setPincodeError] = useState("");
  const [pincodeResult, setPincodeResult] = useState<PincodeLookupResult | null>(null);
  const [checkingPin, setCheckingPin] = useState(false);
  const [savedAddresses, setSavedAddresses] = useState<SavedUserAddress[]>([]);
  const [loadingAddresses, setLoadingAddresses] = useState(false);
  const [selectedPin, setSelectedPin] = useState("");

  useEffect(() => {
    if (!isOpen) return;
    setPincodeResult(null);
    setPincodeError("");

    const token = typeof window !== "undefined" ? localStorage.getItem("token") : null;
    if (!token) {
      setSavedAddresses([]);
      setPincodeInput("");
      setSelectedPin("");
      return;
    }

    const saved = getSavedLocation();
    if (saved?.pincode) {
      setPincodeInput(saved.pincode);
      setSelectedPin(saved.pincode);
    } else {
      setPincodeInput("");
      setSelectedPin("");
    }

    let cancelled = false;
    setLoadingAddresses(true);
    fetch(`${apiUrl}/addresses`, {
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (cancelled) return;
        const list: SavedUserAddress[] = Array.isArray(json?.data) ? json.data : [];
        setSavedAddresses(list);
        if (!saved?.pincode && list.length > 0) {
          const def = list.find((a) => a.isDefault) || list[0];
          const pin = String(def.pincode || def.postalCode || "").replace(/\D/g, "").slice(0, 6);
          if (/^\d{6}$/.test(pin)) {
            setPincodeInput(pin);
            setSelectedPin(pin);
          }
        }
      })
      .catch(() => {
        if (!cancelled) setSavedAddresses([]);
      })
      .finally(() => {
        if (!cancelled) setLoadingAddresses(false);
      });

    return () => {
      cancelled = true;
    };
  }, [isOpen, apiUrl]);

  if (!isOpen) return null;

  const handleCheckHeaderPincode = async (pinArg?: string, customAreaLabel?: string) => {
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
    setSelectedPin(raw);
    const shortArea = (customAreaLabel || instant.areas[0] || instant.district || instant.location)
      .split("/")[0]
      .trim();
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
        className="w-full max-w-md max-h-[90vh] flex flex-col rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="bg-[#0F172A] text-white px-5 py-3.5 flex items-center justify-between shrink-0">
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

        <div className="p-5 space-y-4 overflow-y-auto overscroll-contain">
          <p className="text-xs text-[#64748B] dark:text-slate-400">
            Dispatched from {STORE_CONFIG.dispatchOrigin}. {STORE_CONFIG.shippingPromiseShort}.
          </p>

          {/* User's Saved Addresses (added during checkout or /address) */}
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#64748B] dark:text-slate-400">
                Your Saved Addresses
              </p>
              <Link
                href="/address"
                onClick={onClose}
                className="inline-flex items-center gap-1 text-[11px] font-bold text-orange-600 dark:text-orange-400 hover:underline"
              >
                <Plus size={12} />
                <span>Add / Manage</span>
              </Link>
            </div>

            {loadingAddresses ? (
              <div className="flex items-center gap-2 p-3 rounded-xl border border-zinc-200 dark:border-zinc-800 text-xs text-slate-500">
                <Loader2 size={14} className="animate-spin text-orange-500" />
                <span>Loading your saved addresses...</span>
              </div>
            ) : savedAddresses.length > 0 ? (
              <div className="space-y-2 max-h-48 overflow-y-auto pr-0.5">
                {savedAddresses.map((addr) => {
                  const pin = String(addr.pincode || addr.postalCode || "").replace(/\D/g, "").slice(0, 6);
                  const active = selectedPin === pin;
                  const areaName = String(addr.city || addr.street || "Saved Location").trim();
                  const displayName = addr.fullName || `${addr.firstName || ""} ${addr.lastName || ""}`.trim();
                  return (
                    <button
                      key={addr._id}
                      type="button"
                      onClick={() => void handleCheckHeaderPincode(pin, areaName)}
                      className={`w-full text-left p-3 rounded-xl border transition cursor-pointer flex items-start justify-between gap-2.5 ${
                        active
                          ? "border-orange-500 bg-orange-50/70 dark:bg-orange-950/25"
                          : "border-zinc-200 dark:border-zinc-700 bg-zinc-50/70 dark:bg-zinc-800/60 hover:border-orange-400"
                      }`}
                    >
                      <div className="min-w-0 flex-1 space-y-0.5">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <Home size={12} className="text-orange-500 shrink-0" />
                          <span className="text-xs font-bold text-[#0F172A] dark:text-white truncate">
                            {displayName || areaName}
                          </span>
                          {addr.isDefault && (
                            <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                              Default
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-slate-600 dark:text-slate-300 truncate">
                          {[addr.street, addr.city, addr.state].filter(Boolean).join(", ")}
                        </p>
                        <p className="text-[11px] font-bold text-orange-600 dark:text-orange-400">
                          PIN: {pin}
                        </p>
                      </div>
                      {active && <CheckCircle2 size={16} className="text-orange-500 shrink-0 mt-0.5" />}
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className="p-3 rounded-xl border border-dashed border-zinc-300 dark:border-zinc-700 bg-zinc-50/60 dark:bg-zinc-800/40 text-xs text-slate-600 dark:text-slate-400 flex items-center justify-between gap-2">
                {typeof window !== "undefined" && localStorage.getItem("token") ? (
                  <>
                    <span>No saved address yet. Add your delivery address to see it in the header.</span>
                    <Link
                      href="/address"
                      onClick={onClose}
                      className="shrink-0 font-bold text-orange-600 dark:text-orange-400 hover:underline"
                    >
                      Add
                    </Link>
                  </>
                ) : (
                  <>
                    <span>Sign in to see your own saved delivery addresses.</span>
                    <Link
                      href="/login"
                      onClick={onClose}
                      className="shrink-0 font-bold text-orange-600 dark:text-orange-400 hover:underline"
                    >
                      Sign in
                    </Link>
                  </>
                )}
              </div>
            )}
          </div>

          {/* Manual PIN Code Checker */}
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

          {savedAddresses.length === 0 && (
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#64748B] mb-2">
                Quick Kashmir Hubs
              </p>
              <div className="flex flex-wrap gap-1.5">
                {[
                  { pin: "193221", label: "Handwara (193221)" },
                  { pin: "190001", label: "Srinagar (190001)" },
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
          )}
        </div>
      </div>
    </div>
  );
}
