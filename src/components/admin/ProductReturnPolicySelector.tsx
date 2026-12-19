"use client";

import { Ban, CheckCircle2, ShieldCheck } from "lucide-react";
import type { ProductReturnPolicyValue } from "@/lib/returnPolicy";

interface ProductReturnPolicySelectorProps {
  value: ProductReturnPolicyValue;
  onChange: (value: ProductReturnPolicyValue) => void;
}

const POLICY_OPTIONS: Array<{
  value: ProductReturnPolicyValue;
  title: string;
  description: string;
  badge: string;
  icon: typeof ShieldCheck;
  activeClasses: string;
  badgeClasses: string;
}> = [
  {
    value: "return_policy",
    title: "Return Policy",
    description:
      "Eligible for our 7-Day Return & Replacement Policy after delivery. Displayed with the product on the storefront.",
    badge: "7-Day Return Policy",
    icon: ShieldCheck,
    activeClasses: "border-emerald-500 bg-emerald-50/70 ring-2 ring-emerald-500/20",
    badgeClasses: "bg-emerald-100 text-emerald-800 border-emerald-200",
  },
  {
    value: "not_returnable",
    title: "Not Return Policy",
    description:
      "Final sale item with no returns or refunds after delivery. Clearly shown as Not Return Policy with the product.",
    badge: "Not Return Policy",
    icon: Ban,
    activeClasses: "border-rose-500 bg-rose-50/70 ring-2 ring-rose-500/20",
    badgeClasses: "bg-rose-100 text-rose-800 border-rose-200",
  },
];

/**
 * Clickable two-option product return policy selector shared across admin product forms.
 */
export default function ProductReturnPolicySelector({
  value,
  onChange,
}: ProductReturnPolicySelectorProps) {
  const selectedOption =
    POLICY_OPTIONS.find((opt) => opt.value === value) || POLICY_OPTIONS[0];

  return (
    <div className="bg-white rounded-xl shadow-sm border p-6 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-xl font-semibold text-gray-900">Product Return Policy</h2>
          <p className="text-sm text-gray-500">
            Select one option below — it will be shown directly with this product for customers.
          </p>
        </div>
        <span
          className={`inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1 rounded-full border ${selectedOption.badgeClasses}`}
        >
          <selectedOption.icon className="w-3.5 h-3.5" />
          <span>{selectedOption.badge}</span>
        </span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {POLICY_OPTIONS.map((option) => {
          const Icon = option.icon;
          const isSelected = value === option.value;

          return (
            <button
              key={option.value}
              type="button"
              onClick={() => onChange(option.value)}
              aria-pressed={isSelected}
              className={`text-left rounded-xl border-2 p-4 transition-all cursor-pointer flex items-start gap-3 ${
                isSelected
                  ? option.activeClasses
                  : "border-gray-200 bg-white hover:border-gray-300 hover:bg-gray-50"
              }`}
            >
              <div
                className={`mt-0.5 p-2 rounded-lg shrink-0 ${
                  isSelected
                    ? option.value === "return_policy"
                      ? "bg-emerald-600 text-white"
                      : "bg-rose-600 text-white"
                    : "bg-gray-100 text-gray-500"
                }`}
              >
                <Icon className="w-5 h-5" />
              </div>

              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-gray-900">{option.title}</span>
                  {isSelected ? (
                    <CheckCircle2
                      className={`w-5 h-5 shrink-0 ${
                        option.value === "return_policy" ? "text-emerald-600" : "text-rose-600"
                      }`}
                    />
                  ) : (
                    <span className="w-4 h-4 rounded-full border-2 border-gray-300 shrink-0" />
                  )}
                </div>
                <p className="text-xs text-gray-600 mt-1 leading-relaxed">
                  {option.description}
                </p>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
