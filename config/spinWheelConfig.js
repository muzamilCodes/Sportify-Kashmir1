/**
 * Single authoritative configuration for Sportify Kashmir Spin-to-Win Wheel.
 * Adjust slice prizes, coupon rules, probabilities (weights), and popup timings here.
 */
const SPIN_WHEEL_CONFIG = {
  enabled: true,
  // Delay after first visit before auto-opening the Spin Wheel (15–20 seconds per UX spec)
  autoOpenDelayMs: 16000,
  // Install App popup must wait at least 45s (and until Spin Wheel has finished/closed)
  installPromptDelayMs: 45000,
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
      weight: 20,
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
      weight: 20,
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
      weight: 15,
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
      weight: 15,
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
      weight: 15,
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
      weight: 15,
      bg: "#EA580C",
      color: "#FFFFFF",
      icon: "⚡",
      title: "5% Instant Discount on Any Gear",
    },
  ],
};

function pickWeightedSlice(slices = SPIN_WHEEL_CONFIG.slices) {
  const valid = slices.filter((s) => Number(s.weight) > 0);
  const totalWeight = valid.reduce((sum, s) => sum + Number(s.weight), 0);
  if (totalWeight <= 0) {
    const idx = Math.floor(Math.random() * slices.length);
    return { slice: slices[idx], sliceIndex: idx };
  }

  let roll = Math.random() * totalWeight;
  for (let i = 0; i < slices.length; i += 1) {
    const w = Math.max(0, Number(slices[i].weight || 0));
    if (roll < w) {
      return { slice: slices[i], sliceIndex: i };
    }
    roll -= w;
  }
  return { slice: slices[0], sliceIndex: 0 };
}

module.exports = {
  SPIN_WHEEL_CONFIG,
  pickWeightedSlice,
};
