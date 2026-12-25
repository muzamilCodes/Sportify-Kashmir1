"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { usePathname, useRouter } from "next/navigation";
import { X, Sparkles, Gift, Check, Copy, ArrowRight, Clock, ShieldCheck } from "lucide-react";
import toast from "react-hot-toast";
import { soundEffects } from "@/lib/audioHelper";
import {
  SPIN_WHEEL_DEFAULTS,
  SpinSliceConfig,
  ActiveSpinCoupon,
  getCurrentSpinUserId,
  getSpinCouponStorageKey,
  getSpinAutoShownKey,
  getOrCreateSpinDeviceId,
  getSavedSpinCoupon,
  saveSpinCoupon,
  markSpinCycleDone,
  setActivePopupLock,
  getActivePopupLock,
} from "@/lib/spinWheelConfig";

function isAuditOrBot(): boolean {
  if (typeof navigator === "undefined") return false;
  const ua = navigator.userAgent || "";
  return /Lighthouse|Speed Insights|Googlebot|headless|HeadlessChrome/i.test(ua);
}

function isAllowedSliceForClient(slice: SpinSliceConfig): boolean {
  if (!slice) return false;
  if (slice.discountType === "None") return true;
  if (slice.discountType !== "Percentage") return false;
  const pct = Number(slice.discountValue || 0);
  return pct > 0 && pct < 100;
}

function formatNextSpinDate(isoDate: string | null): string {
  if (!isoDate) return "next week";
  const dt = new Date(isoDate);
  if (Number.isNaN(dt.getTime())) return "next week";
  return dt.toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" });
}

export default function SpinWheelModal() {
  const pathname = usePathname();
  const router = useRouter();
  const [slices, setSlices] = useState<SpinSliceConfig[]>(SPIN_WHEEL_DEFAULTS.slices);
  const [autoOpenDelayMs, setAutoOpenDelayMs] = useState<number>(SPIN_WHEEL_DEFAULTS.autoOpenDelayMs);
  const [cooldownDays, setCooldownDays] = useState<number>(SPIN_WHEEL_DEFAULTS.cooldownDays);
  const [isOpen, setIsOpen] = useState(false);
  const [isSpinning, setIsSpinning] = useState(false);
  const [activeCoupon, setActiveCoupon] = useState<ActiveSpinCoupon | null>(null);
  const [isExpired, setIsExpired] = useState(false);
  const [couponAlreadyUsed, setCouponAlreadyUsed] = useState(false);
  const [remainingSeconds, setRemainingSeconds] = useState<number>(0);
  const [rotation, setRotation] = useState(0);
  const [copied, setCopied] = useState(false);
  const [betterLuck, setBetterLuck] = useState(false);
  const [hasAlreadySpun, setHasAlreadySpun] = useState(false);
  const [nextSpinAt, setNextSpinAt] = useState<string | null>(null);
  const [statusReady, setStatusReady] = useState(false);
  const [currentUserId, setCurrentUserId] = useState<string>("");
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);

  const API_URL = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000").replace(/\/$/, "");

  const closeModal = useCallback(() => {
    setIsOpen(false);
    setActivePopupLock(null);
    markSpinCycleDone();
  }, []);

  const openModal = useCallback(() => {
    setIsOpen(true);
    setActivePopupLock("spin");
  }, []);

  // Track logged-in user live so Spin & Win reacts immediately to login / logout / account switch
  useEffect(() => {
    const syncUser = () => {
      setCurrentUserId(getCurrentSpinUserId());
    };
    syncUser();
    window.addEventListener("authUpdated", syncUser);
    window.addEventListener("userUpdated", syncUser);
    return () => {
      window.removeEventListener("authUpdated", syncUser);
      window.removeEventListener("userUpdated", syncUser);
    };
  }, [pathname]);

  // Load config + per-user server-side spin status whenever auth user changes
  useEffect(() => {
    if (pathname?.startsWith("/admin")) return;

    // Reset previous user's UI state immediately on logout or account switch
    setActiveCoupon(null);
    setHasAlreadySpun(false);
    setBetterLuck(false);
    setIsExpired(false);
    setCouponAlreadyUsed(false);
    setNextSpinAt(null);
    setRemainingSeconds(0);
    setStatusReady(false);

    if (currentUserId) {
      const cached = getSavedSpinCoupon(currentUserId);
      if (cached) {
        setActiveCoupon(cached);
        setHasAlreadySpun(true);
        setRemainingSeconds(Math.max(0, Math.floor((cached.expiresAt - Date.now()) / 1000)));
        markSpinCycleDone();
      }
    }

    let cancelled = false;
    const deviceId = getOrCreateSpinDeviceId();
    const token = typeof window !== "undefined" ? localStorage.getItem("token") : null;

    const loadSpinState = async () => {
      try {
        const statusController = new AbortController();
        const statusTimeout = setTimeout(() => statusController.abort(), 5000);
        const [cfgRes, statusRes] = await Promise.all([
          fetch(`${API_URL}/coupon/spin-config`, { signal: statusController.signal }).catch(() => null),
          currentUserId && token
            ? fetch(
                `${API_URL}/coupon/spin-status${deviceId ? `?deviceId=${encodeURIComponent(deviceId)}` : ""}`,
                {
                  credentials: "include",
                  signal: statusController.signal,
                  headers: {
                    ...(deviceId ? { "X-Device-Id": deviceId } : {}),
                    Authorization: `Bearer ${token}`,
                  },
                }
              ).catch(() => null)
            : Promise.resolve(null),
        ]);
        clearTimeout(statusTimeout);

        if (cancelled) return;

        if (cfgRes && cfgRes.ok) {
          const cfgJson = await cfgRes.json().catch(() => null);
          if (cfgJson?.success && cfgJson.data) {
            if (Array.isArray(cfgJson.data.slices) && cfgJson.data.slices.length >= 4) {
              const filteredSlices = cfgJson.data.slices.filter(isAllowedSliceForClient);
              if (filteredSlices.length >= 4) {
                setSlices(filteredSlices);
              }
            }
            if (typeof cfgJson.data.autoOpenDelayMs === "number") {
              setAutoOpenDelayMs(cfgJson.data.autoOpenDelayMs);
            }
            if (typeof cfgJson.data.cooldownDays === "number" && cfgJson.data.cooldownDays > 0) {
              setCooldownDays(cfgJson.data.cooldownDays);
            }
          }
        }

        if (statusRes && statusRes.ok) {
          const stJson = await statusRes.json().catch(() => null);
          const data = stJson?.data;
          if (data?.hasSpun && data.record) {
            setHasAlreadySpun(true);
            setNextSpinAt(data.nextSpinAt || null);
            markSpinCycleDone();

            const rec = data.record;
            const expMs = rec.expiresAt ? new Date(rec.expiresAt).getTime() : 0;
            const isDisallowedReward =
              rec.discountType === "Free Shipping" ||
              rec.discountType === "Fixed Amount" ||
              (rec.discountType === "Percentage" && Number(rec.discountValue || 0) >= 100);

            if (rec.couponUsed) {
              setCouponAlreadyUsed(true);
              setActiveCoupon(null);
              saveSpinCoupon(null, currentUserId);
              try {
                sessionStorage.removeItem("sportify_checkout_coupon");
              } catch {}
            } else if (rec.discountType === "None" || !rec.couponCode) {
              setBetterLuck(true);
              setActiveCoupon(null);
              saveSpinCoupon(null, currentUserId);
            } else if (isDisallowedReward || expMs <= Date.now()) {
              setIsExpired(true);
              setActiveCoupon(null);
              saveSpinCoupon(null, currentUserId);
            } else {
              const syncedCoupon: ActiveSpinCoupon = {
                code: rec.couponCode,
                label: rec.label,
                discountType: rec.discountType,
                discountValue: Number(rec.discountValue || 0),
                discountTitle: rec.title || `${rec.label} Spin Reward`,
                minOrderValue: Number(rec.minOrderValue || 0),
                expiresAt: expMs,
              };
              setActiveCoupon(syncedCoupon);
              setRemainingSeconds(Math.floor((expMs - Date.now()) / 1000));
              setIsExpired(false);
              setCouponAlreadyUsed(false);
              const storageKey = getSpinCouponStorageKey(currentUserId);
              if (storageKey) {
                localStorage.setItem(storageKey, JSON.stringify(syncedCoupon));
              }
            }
          } else if (data && data.hasSpun === false) {
            // New weekly window unlocked on server — clear any stale local state for this user
            setHasAlreadySpun(false);
            setBetterLuck(false);
            setIsExpired(false);
            setCouponAlreadyUsed(false);
            setNextSpinAt(null);
            setActiveCoupon(null);
            saveSpinCoupon(null, currentUserId);
          }
        }
      } finally {
        if (!cancelled) setStatusReady(true);
      }
    };

    void loadSpinState();

    const onSpinEvent = (e: Event) => {
      const detail = (e as CustomEvent)?.detail;
      if (!detail) {
        setActiveCoupon(null);
      }
    };
    const onSpinRedeemed = () => {
      setActiveCoupon(null);
      setHasAlreadySpun(true);
      setCouponAlreadyUsed(true);
    };
    window.addEventListener("sportify:spin-won", onSpinEvent);
    window.addEventListener("sportify:spin-redeemed", onSpinRedeemed);
    return () => {
      cancelled = true;
      window.removeEventListener("sportify:spin-won", onSpinEvent);
      window.removeEventListener("sportify:spin-redeemed", onSpinRedeemed);
    };
  }, [API_URL, pathname, currentUserId]);

  // Auto-open ONLY for logged-in users (per-user cooldown so EVERY user gets Spin & Win after login)
  useEffect(() => {
    if (!statusReady || !currentUserId || pathname?.startsWith("/admin") || pathname === "/login" || pathname === "/register" || isAuditOrBot()) return;
    if (hasAlreadySpun || activeCoupon) {
      markSpinCycleDone();
      return;
    }

    const autoShownKey = getSpinAutoShownKey(currentUserId);
    if (!autoShownKey) return;

    const cooldownMs = Math.max(1, cooldownDays || 7) * 24 * 60 * 60 * 1000;
    const alreadyAutoShownAt = Number(localStorage.getItem(autoShownKey) || 0);
    if (alreadyAutoShownAt > 0 && Date.now() - alreadyAutoShownAt < cooldownMs) {
      markSpinCycleDone();
      return;
    }

    const delay = Math.max(4000, Math.min(10000, autoOpenDelayMs ? Math.min(autoOpenDelayMs, 8000) : 6000));
    const timer = setTimeout(() => {
      if (getActivePopupLock()) return;
      localStorage.setItem(autoShownKey, String(Date.now()));
      openModal();
    }, delay);

    return () => clearTimeout(timer);
  }, [statusReady, currentUserId, hasAlreadySpun, activeCoupon, autoOpenDelayMs, cooldownDays, pathname, openModal]);

  // Accessibility: Escape to close & focus close button when opened
  useEffect(() => {
    if (!isOpen) return;
    closeButtonRef.current?.focus();
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !isSpinning) {
        closeModal();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen, isSpinning, closeModal]);

  // Countdown timer for won coupon
  useEffect(() => {
    if (!activeCoupon) return;
    const interval = setInterval(() => {
      const diff = Math.floor((activeCoupon.expiresAt - Date.now()) / 1000);
      if (diff <= 0) {
        setRemainingSeconds(0);
        setIsExpired(true);
        setActiveCoupon(null);
        saveSpinCoupon(null, currentUserId);
        clearInterval(interval);
      } else {
        setRemainingSeconds(diff);
      }
    }, 1000);

    return () => clearInterval(interval);
  }, [activeCoupon]);

  const handleSpin = async () => {
    if (isSpinning || activeCoupon || hasAlreadySpun) return;

    const token = typeof window !== "undefined" ? localStorage.getItem("token") : null;
    const activeUid = currentUserId || getCurrentSpinUserId();
    if (!token || !activeUid) {
      closeModal();
      toast.error("Please login first to spin & win!");
      router.push("/login");
      return;
    }

    setIsSpinning(true);
    setBetterLuck(false);

    const deviceId = getOrCreateSpinDeviceId();

    let serverData: any = null;
    try {
      const spinController = new AbortController();
      const spinTimeout = setTimeout(() => spinController.abort(), 8000);
      const res = await fetch(`${API_URL}/coupon/spin-generate`, {
        method: "POST",
        credentials: "include",
        signal: spinController.signal,
        headers: {
          "Content-Type": "application/json",
          ...(deviceId ? { "X-Device-Id": deviceId } : {}),
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ deviceId }),
      });
      clearTimeout(spinTimeout);

      if (res.status === 401) {
        setIsSpinning(false);
        closeModal();
        toast.error("Please login first to spin & win!");
        router.push("/login");
        return;
      }

      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.success || !json?.data) {
        setIsSpinning(false);
        toast.error(json?.message || "Could not complete spin right now. Please try again.");
        return;
      }

      serverData = json.data;
      if (serverData.nextSpinAt) {
        setNextSpinAt(serverData.nextSpinAt);
      }
      if (json.alreadySpun) {
        setHasAlreadySpun(true);
        markSpinCycleDone();
        setIsSpinning(false);

        const expMs = serverData.expiresAt ? new Date(serverData.expiresAt).getTime() : 0;
        const isDisallowedReward =
          serverData.discountType === "Free Shipping" ||
          serverData.discountType === "Fixed Amount" ||
          (serverData.discountType === "Percentage" && Number(serverData.discountValue || 0) >= 100);
        if (serverData.couponUsed) {
          setCouponAlreadyUsed(true);
          saveSpinCoupon(null, activeUid);
          toast("You already redeemed this week's spin coupon.");
        } else if (serverData.code && !isDisallowedReward && expMs > Date.now()) {
          const restored: ActiveSpinCoupon = {
            code: serverData.code,
            label: serverData.label || "Reward",
            discountType: serverData.discountType || "Percentage",
            discountValue: Number(serverData.discountValue || 0),
            discountTitle: serverData.title || `${serverData.label} Spin Reward`,
            minOrderValue: Number(serverData.minOrderValue || 0),
            expiresAt: expMs,
          };
          setActiveCoupon(restored);
          setRemainingSeconds(Math.floor((expMs - Date.now()) / 1000));
          saveSpinCoupon(restored, activeUid);
        } else {
          setBetterLuck(serverData.discountType === "None");
          setIsExpired(serverData.discountType !== "None");
          toast(json.message || "You have already used this week's spin.");
        }
        return;
      }
    } catch {
      setIsSpinning(false);
      toast.error("Spin server is unreachable right now. Make sure the backend server is running.");
      return;
    }

    const totalSlices = Math.max(1, slices.length);
    const winIndex = Math.max(0, Math.min(totalSlices - 1, Number(serverData.sliceIndex ?? 0)));
    const sliceAngle = 360 / totalSlices;
    const midAngle = winIndex * sliceAngle + sliceAngle / 2;

    const baseSpins = 1800;
    const currentMod = rotation % 360;
    const neededAngle = (360 - midAngle + 360) % 360;
    let additionalRotation = (360 - currentMod + neededAngle) % 360;
    if (additionalRotation === 0) additionalRotation = 360;

    setRotation(rotation + baseSpins + additionalRotation);

    const tickInterval = setInterval(() => {
      soundEffects.playWheelTick();
    }, 200);
    setTimeout(() => clearInterval(tickInterval), 3200);

    setTimeout(async () => {
      setIsSpinning(false);
      setHasAlreadySpun(true);
      const autoKey = getSpinAutoShownKey(activeUid);
      if (autoKey) localStorage.setItem(autoKey, String(Date.now()));
      markSpinCycleDone();

      if (serverData.discountType === "None" || !serverData.code) {
        setBetterLuck(true);
        setActiveCoupon(null);
        setNextSpinAt(
          serverData.nextSpinAt ||
            new Date(Date.now() + (cooldownDays || 7) * 24 * 60 * 60 * 1000).toISOString()
        );
        toast("Better luck next week! Your spin unlocks again in 7 days.");
        return;
      }

      if (serverData.nextSpinAt) {
        setNextSpinAt(serverData.nextSpinAt);
      }

      const expMs = serverData.expiresAt
        ? new Date(serverData.expiresAt).getTime()
        : Date.now() + 48 * 60 * 60 * 1000;

      const newCouponData: ActiveSpinCoupon = {
        code: serverData.code,
        label: serverData.label || "Reward",
        discountType: serverData.discountType,
        discountValue: Number(serverData.discountValue || 0),
        discountTitle: serverData.title || `${serverData.label} Spin Reward`,
        minOrderValue: Number(serverData.minOrderValue || 0),
        expiresAt: expMs,
      };

      setActiveCoupon(newCouponData);
      setRemainingSeconds(Math.max(1, Math.floor((expMs - Date.now()) / 1000)));
      setIsExpired(false);
      saveSpinCoupon(newCouponData, activeUid);

      soundEffects.playCelebrationChime();

      try {
        const confetti = (await import("canvas-confetti")).default;
        confetti({
          particleCount: 90,
          spread: 70,
          origin: { y: 0.6 },
          colors: ["#F97316", "#16A34A", "#F5E9D3", "#FFFFFF"],
        });
      } catch {
        // Optional confetti
      }

      toast.success(`You won ${newCouponData.label}! Code ${newCouponData.code} saved for your cart.`);
    }, 4000);
  };

  const handleCopyCode = async () => {
    if (!activeCoupon) return;
    try {
      await navigator.clipboard.writeText(activeCoupon.code);
      setCopied(true);
      toast.success(`Coupon code ${activeCoupon.code} copied!`);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      toast.error("Could not copy automatically — please select and copy the code.");
    }
  };

  const formatTimer = (totalSecs: number) => {
    const hrs = Math.floor(totalSecs / 3600);
    const mins = Math.floor((totalSecs % 3600) / 60);
    const secs = totalSecs % 60;
    if (hrs > 0) {
      return `${hrs}h ${String(mins).padStart(2, "0")}m`;
    }
    return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
  };

  if (pathname?.startsWith("/admin")) {
    return null;
  }

  const totalSlices = Math.max(1, slices.length);
  const sliceDeg = 360 / totalSlices;
  const R = 120;
  const CX = 130;
  const CY = 130;

  const getCoordinatesForAngle = (angleDeg: number, radius = R) => {
    const rad = (angleDeg * Math.PI) / 180;
    return {
      x: CX + radius * Math.sin(rad),
      y: CY - radius * Math.cos(rad),
    };
  };

  const hideFloatingTriggerOnMobile = pathname?.startsWith("/product/") || pathname?.startsWith("/checkout");

  return (
    <>
      {/* Persistent Floating "Spin & Win" Trigger on Bottom-Left (never overlaps WhatsApp or Sticky Purchase Bar) */}
      <button
        type="button"
        onClick={openModal}
        data-testid="spin-win-trigger"
        className={`fixed bottom-20 md:bottom-6 left-3 sm:left-4 z-30 min-h-[44px] bg-[#0F172A] hover:bg-[#1E293B] text-[#F8FAFC] px-3.5 py-2 rounded-full shadow-xl items-center gap-2 text-xs font-extrabold tracking-wide hover:scale-105 active:scale-95 transition-all cursor-pointer border-2 border-[#F97316] ${
          hideFloatingTriggerOnMobile ? "hidden md:flex" : "flex"
        }`}
        aria-label={activeCoupon ? `Active reward ${activeCoupon.label}` : "Spin and Win discount coupon"}
      >
        <Gift size={16} className="text-[#F97316] shrink-0" aria-hidden="true" />
        {activeCoupon ? (
          <span className="inline-flex items-center gap-1.5 font-mono">
            <span>{activeCoupon.label}</span>
            <span className="bg-[#F97316] text-[#0F172A] px-1.5 py-0.5 rounded text-[10px] font-black">
              {activeCoupon.code}
            </span>
          </span>
        ) : (
          <span>Spin &amp; Win</span>
        )}
      </button>

      {/* Accessible Spin Wheel Dialog */}
      {isOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/75 animate-in fade-in duration-200"
          role="dialog"
          aria-modal="true"
          aria-labelledby="spin-wheel-heading"
          onClick={(e) => {
            if (e.target === e.currentTarget && !isSpinning) closeModal();
          }}
        >
          <div className="relative bg-white dark:bg-[#0F172A] rounded-2xl w-full max-w-md max-h-[92vh] overflow-y-auto shadow-2xl border border-slate-200 dark:border-slate-700 p-5 sm:p-6 flex flex-col items-center text-center">
            <button
              ref={closeButtonRef}
              type="button"
              onClick={closeModal}
              disabled={isSpinning}
              aria-label="Close spin wheel"
              className="absolute top-3 right-3 w-11 h-11 flex items-center justify-center text-slate-500 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer disabled:opacity-40"
            >
              <X size={20} />
            </button>

            <div className="w-11 h-11 rounded-xl bg-[#F97316]/15 text-[#F97316] flex items-center justify-center mb-2">
              <Gift size={22} />
            </div>
            <h2
              id="spin-wheel-heading"
              className="font-display text-xl font-black text-[#0F172A] dark:text-[#F8FAFC] tracking-tight"
            >
              Sportify Kashmir Spin &amp; Win
            </h2>
            <p className="text-xs text-[#64748B] dark:text-slate-300 mt-1 max-w-[300px]">
              Spin once a week to unlock a single-use checkout coupon (5% OFF, 10% OFF, or 15% OFF).
            </p>

            {/* Wheel SVG */}
            <div className="relative my-5 w-60 h-60 sm:w-64 sm:h-64 flex items-center justify-center select-none">
              <div
                aria-hidden="true"
                className="absolute -top-2 left-1/2 -translate-x-1/2 z-30 flex flex-col items-center pointer-events-none drop-shadow-xl"
              >
                <div className="w-0 h-0 border-l-[11px] border-l-transparent border-r-[11px] border-r-transparent border-t-[22px] border-t-[#F97316]" />
                <div className="w-3 h-3 rounded-full bg-white -mt-6 border-2 border-[#0F172A]" />
              </div>

              <div
                className="w-full h-full rounded-full shadow-2xl relative overflow-hidden"
                style={{
                  transform: `rotate(${rotation}deg)`,
                  transition: isSpinning ? "transform 4s cubic-bezier(0.15, 0.85, 0.35, 1.02)" : "none",
                }}
              >
                <svg viewBox="0 0 260 260" className="w-full h-full" aria-hidden="true">
                  {slices.map((s, idx) => {
                    const startAngle = idx * sliceDeg;
                    const endAngle = (idx + 1) * sliceDeg;
                    const midAngle = startAngle + sliceDeg / 2;
                    const p1 = getCoordinatesForAngle(startAngle);
                    const p2 = getCoordinatesForAngle(endAngle);
                    const largeArcFlag = sliceDeg > 180 ? 1 : 0;
                    const pathD = `M ${CX} ${CY} L ${p1.x.toFixed(2)} ${p1.y.toFixed(2)} A ${R} ${R} 0 ${largeArcFlag} 1 ${p2.x.toFixed(2)} ${p2.y.toFixed(2)} Z`;

                    return (
                      <g key={s.id || idx}>
                        <path
                          d={pathD}
                          fill={s.bg}
                          stroke="#ffffff"
                          strokeWidth="1.5"
                          strokeLinejoin="round"
                        />
                        <g transform={`rotate(${midAngle}, ${CX}, ${CY})`}>
                          <text
                            x={CX}
                            y={CY - 88}
                            textAnchor="middle"
                            dominantBaseline="central"
                            fontSize="12"
                            transform={`rotate(90, ${CX}, ${CY - 88})`}
                          >
                            {s.icon}
                          </text>
                          <text
                            x={CX}
                            y={CY - 55}
                            textAnchor="middle"
                            dominantBaseline="central"
                            fill={s.color}
                            fontSize={s.discountType === "None" ? "8.5" : "10.5"}
                            fontWeight="900"
                            letterSpacing="0.4px"
                            transform={`rotate(90, ${CX}, ${CY - 55})`}
                          >
                            {s.label}
                          </text>
                        </g>
                      </g>
                    );
                  })}
                  <circle cx={CX} cy={CY} r={R} fill="none" stroke="#F97316" strokeWidth="4" />
                </svg>
              </div>

              <div
                aria-hidden="true"
                className="absolute w-11 h-11 rounded-full bg-[#0F172A] text-[#F97316] border-2 border-[#F97316] shadow-xl flex items-center justify-center z-20 pointer-events-none"
              >
                <Sparkles size={16} />
              </div>
            </div>

            {activeCoupon ? (
              <div className="w-full p-4 rounded-xl bg-[#F5E9D3]/60 dark:bg-slate-800/80 border border-[#F97316]/40 space-y-3 text-left">
                <div className="text-center">
                  <span className="text-[11px] font-extrabold text-[#16A34A] dark:text-emerald-400 uppercase tracking-wider">
                    Reward Unlocked: {activeCoupon.label}
                  </span>
                  <h3 className="text-sm font-black text-[#0F172A] dark:text-white mt-0.5">
                    {activeCoupon.discountTitle}
                  </h3>
                </div>

                <div className="flex items-center justify-between bg-white dark:bg-[#0F172A] p-2.5 rounded-xl border border-dashed border-[#F97316]">
                  <div>
                    <span className="text-[10px] text-[#64748B] dark:text-slate-400 block font-medium">
                      Single-Use Code (Auto-applies in Cart)
                    </span>
                    <span
                      data-testid="spin-coupon-code"
                      className="text-base font-mono font-black text-[#F97316] tracking-wider"
                    >
                      {activeCoupon.code}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={handleCopyCode}
                    className="min-h-[44px] px-4 py-2 bg-[#F97316] hover:bg-orange-600 text-[#0F172A] text-xs font-extrabold rounded-xl flex items-center gap-1.5 transition cursor-pointer"
                  >
                    {copied ? <Check size={14} /> : <Copy size={14} />}
                    <span>{copied ? "Copied" : "Copy"}</span>
                  </button>
                </div>

                <div className="flex items-center justify-between text-[11px] text-[#64748B] dark:text-slate-300 font-semibold">
                  <span className="inline-flex items-center gap-1">
                    <Clock size={12} className="text-[#F97316]" />
                    Expires in {formatTimer(remainingSeconds)}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <ShieldCheck size={12} className="text-[#16A34A]" />
                    {activeCoupon.minOrderValue > 0
                      ? `Min order ₹${activeCoupon.minOrderValue}`
                      : "No minimum order"}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    closeModal();
                    router.push("/cart");
                  }}
                  className="sk-btn-primary w-full py-2.5 text-xs flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <span>Go to Cart &amp; Apply Automatically</span>
                  <ArrowRight size={14} />
                </button>
              </div>
            ) : betterLuck ? (
              <div className="w-full p-4 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 space-y-2.5">
                <h3 className="text-sm font-black text-[#0F172A] dark:text-white">
                  Better Luck Next Week!
                </h3>
                <p className="text-xs text-[#64748B] dark:text-slate-300">
                  Your weekly spin has been used. Spin again on{" "}
                  <strong className="text-[#0F172A] dark:text-white">{formatNextSpinDate(nextSpinAt)}</strong>!
                  Meanwhile, new customers can use{" "}
                  <strong className="text-[#F97316] font-mono">FIRST10</strong> on orders ₹999+.
                </p>
                <button
                  type="button"
                  onClick={closeModal}
                  className="sk-btn-secondary w-full py-2.5 text-xs cursor-pointer"
                >
                  Continue Shopping
                </button>
              </div>
            ) : couponAlreadyUsed || isExpired || hasAlreadySpun ? (
              <div className="w-full p-4 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/50 space-y-2">
                <span className="text-xs font-black text-amber-800 dark:text-amber-300 block">
                  {couponAlreadyUsed
                    ? "Weekly Spin Coupon Already Used"
                    : isExpired
                      ? "Weekly Spin Reward Expired"
                      : "1 Spin Per Week"}
                </span>
                <p className="text-xs text-[#64748B] dark:text-slate-300">
                  {couponAlreadyUsed
                    ? `Your single-use discount for this week was applied to an order. Spin again on ${formatNextSpinDate(nextSpinAt)}!`
                    : isExpired
                      ? `Your spin coupon validity ended. Come back on ${formatNextSpinDate(nextSpinAt)} for your next weekly spin!`
                      : `You have already used this week's spin. Your next spin opens on ${formatNextSpinDate(nextSpinAt)}.`}
                </p>
                <button
                  type="button"
                  onClick={closeModal}
                  className="sk-btn-secondary w-full py-2 text-xs cursor-pointer"
                >
                  Close
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={handleSpin}
                disabled={isSpinning}
                className="sk-btn-primary w-full py-3.5 text-sm flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
              >
                <Sparkles size={17} />
                <span>
                  {isSpinning
                    ? "Spinning..."
                    : currentUserId
                      ? "Spin Now & Unlock Coupon"
                      : "Login to Spin & Win"}
                </span>
              </button>
            )}
          </div>
        </div>
      )}
    </>
  );
}
