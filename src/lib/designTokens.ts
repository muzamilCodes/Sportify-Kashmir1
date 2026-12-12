/**
 * Sportify Kashmir — Central Design System Tokens
 *
 * Single source of truth for palette, typography, spacing (8px grid),
 * 12px radii, and breakpoints across all redesign phases.
 */

export const DESIGN_TOKENS = {
  colors: {
    navy: "#0F172A",
    navySurface: "#1E293B",
    navyMuted: "#334155",
    orange: "#F97316",
    orangeHover: "#EA580C",
    green: "#16A34A",
    greenHover: "#15803D",
    willowCream: "#F5E9D3",
    pageBg: "#FAFAF9",
    cardBg: "#FFFFFF",
    textPrimary: "#0F172A",
    textOnDark: "#F8FAFC",
    textMuted: "#64748B",
    saleRed: "#DC2626",
    borderLight: "#E2E8F0",
    borderDark: "#334155",
  },
  darkColors: {
    pageBg: "#0F172A",
    cardBg: "#1E293B",
    textPrimary: "#F8FAFC",
    textMuted: "#94A3B8",
    border: "#334155",
  },
  typography: {
    fontHeading: "var(--font-poppins), 'Poppins', system-ui, sans-serif",
    fontBody: "var(--font-inter), 'Inter', system-ui, sans-serif",
    heroTitle: "clamp(1.65rem, 3.6vw, 3.25rem)",
    sectionTitle: "clamp(1.25rem, 2.2vw, 1.875rem)",
  },
  radii: {
    card: "12px",
    button: "12px",
    pill: "9999px",
    input: "12px",
  },
  spacing: {
    gridUnit: "8px",
    mobilePagePadding: "16px",
    desktopPagePadding: "24px",
    maxContentWidth: "1280px",
    minTouchTarget: "44px",
  },
} as const;

export type DesignTokens = typeof DESIGN_TOKENS;
