/**
 * Single authoritative configuration for Sportify Kashmir Spin-to-Win Wheel.
 * Adjust slice prizes, coupon rules, probabilities (weights), and popup timings here.
 */
const SPIN_WHEEL_CONFIG = {
  enabled: true,
  // Auto-open Spin Wheel once 20 seconds after a first visit
  autoOpenDelayMs: 20000,
  // Install App popup must wait at least 45s (and until Spin Wheel has finished/closed)
  installPromptDelayMs: 45000,
  // Strict 1 spin per user/device total (no weekly reset); only 20% of attempts win.
  enforceSingleSpinLifetime: true,
  cooldownDays: 0,
  winningProbabilityPercent: 20,
  // Maximum coupon discount cap for percentage rewards
  defaultMaxDiscountAmount: 1500,
  // Slices (even 60-degree sectors; probability is controlled by `weight`)
  slices: [
    {
      id: "OFF_5",
      label: "5% OFF",
      discountType: "Percentage",
      discountValue: 5,
      maxDiscountAmount: 500,
      minOrderValue: 499,
      validityHours: 48,
      weight: 5,
      bg: "#F97316",
      color: "#FFFFFF",
      icon: "🏏",
      title: "5% Instant Discount on Any Gear",
    },
    {
      id: "FREE_SHIP",
      label: "FREE SHIP",
      discountType: "Free Shipping",
      discountValue: 0,
      maxDiscountAmount: 99,
      minOrderValue: 499,
      validityHours: 48,
      weight: 4,
      bg: "#0F172A",
      color: "#F8FAFC",
      icon: "🚚",
      title: "Free Delivery on Orders ₹499+",
    },
    {
      id: "OFF_10",
      label: "10% OFF",
      discountType: "Percentage",
      discountValue: 10,
      maxDiscountAmount: 1000,
      minOrderValue: 999,
      validityHours: 48,
      weight: 3,
      bg: "#16A34A",
      color: "#FFFFFF",
      icon: "🔥",
      title: "10% OFF on Willow & Match Gear (Min ₹999)",
    },
    {
      id: "TRY_AGAIN",
      label: "TRY AGAIN",
      discountType: "None",
      discountValue: 0,
      maxDiscountAmount: 0,
      minOrderValue: 0,
      validityHours: 0,
      weight: 80,
      bg: "#475569",
      color: "#FFFFFF",
      icon: "🎯",
      title: "Better Luck Next Time!",
    },
    {
      id: "FLAT_100",
      label: "₹100 OFF",
      discountType: "Fixed Amount",
      discountValue: 100,
      maxDiscountAmount: 100,
      minOrderValue: 999,
      validityHours: 48,
      weight: 3,
      bg: "#DC2626",
      color: "#FFFFFF",
      icon: "🏆",
      title: "Flat ₹100 OFF on Orders ₹999+",
    },
    {
      id: "OFF_5_BONUS",
      label: "5% OFF",
      discountType: "Percentage",
      discountValue: 5,
      maxDiscountAmount: 500,
      minOrderValue: 499,
      validityHours: 48,
      weight: 5,
      bg: "#EA580C",
      color: "#FFFFFF",
      icon: "⚡",
      title: "5% Instant Discount on Any Gear",
    },
  ],
};

function pickWeightedSlice(slices = SPIN_WHEEL_CONFIG.slices) {
  const indexed = slices.map((slice, sliceIndex) => ({ slice, sliceIndex }));
  const losingPool = indexed.filter((entry) => entry.slice.discountType === "None");
  const winningPool = indexed.filter(
    (entry) => entry.slice.discountType !== "None" && Number(entry.slice.weight) > 0
  );

  const winPercent = Math.max(
    0,
    Math.min(100, Number(SPIN_WHEEL_CONFIG.winningProbabilityPercent ?? 20))
  );

  // Enforce explicit overall win rate (e.g. 20% win / 80% Try Again) regardless of slice weights
  if (winningPool.length > 0 && losingPool.length > 0) {
    const roll = Math.random() * 100;
    if (roll >= winPercent) {
      return losingPool[Math.floor(Math.random() * losingPool.length)];
    }
  }

  const pool = winningPool.length > 0 ? winningPool : indexed;
  const totalWeight = pool.reduce(
    (sum, entry) => sum + Math.max(0, Number(entry.slice.weight || 0)),
    0
  );
  if (totalWeight <= 0) {
    return pool[Math.floor(Math.random() * pool.length)];
  }

  let roll = Math.random() * totalWeight;
  for (const entry of pool) {
    const w = Math.max(0, Number(entry.slice.weight || 0));
    if (roll < w) {
      return entry;
    }
    roll -= w;
  }
  return pool[0];
}

module.exports = {
  SPIN_WHEEL_CONFIG,
  pickWeightedSlice,
};
