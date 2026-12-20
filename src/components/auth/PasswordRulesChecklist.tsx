"use client";

import { CheckCircle2, Circle } from "lucide-react";
import { getPasswordChecks, getPasswordStrength } from "@/lib/passwordPolicy";

interface PasswordRulesChecklistProps {
  password: string;
  alwaysShow?: boolean;
}

const RULE_ITEMS: Array<{ key: keyof ReturnType<typeof getPasswordChecks>; label: string }> = [
  { key: "minLength", label: "8+ characters" },
  { key: "hasUpper", label: "Uppercase (A–Z)" },
  { key: "hasLower", label: "Lowercase (a–z)" },
  { key: "hasNumber", label: "Number (0–9)" },
  { key: "hasSpecial", label: "Symbol (@, !, #, $...)" },
];

export default function PasswordRulesChecklist({
  password,
  alwaysShow = true,
}: PasswordRulesChecklistProps) {
  if (!alwaysShow && !password) return null;

  const checks = getPasswordChecks(password);
  const strength = getPasswordStrength(password);

  return (
    <div className="mt-2 p-3 rounded-xl bg-gray-50 dark:bg-gray-900/60 border border-gray-200 dark:border-gray-700 space-y-2">
      {password && (
        <div className="space-y-1">
          <div className="grid grid-cols-4 gap-1">
            {[1, 2, 3, 4].map((level) => (
              <div
                key={level}
                className={`h-1.5 rounded-full transition-colors ${
                  strength.score >= level ? strength.barClass : "bg-gray-200 dark:bg-gray-700"
                }`}
              />
            ))}
          </div>
          <div className="flex items-center justify-between text-[11px]">
            <span className={`font-bold ${strength.textClass}`}>Strength: {strength.label}</span>
            <span className="text-gray-400">Example: Sportify@123</span>
          </div>
        </div>
      )}

      <div className="grid grid-cols-2 gap-x-2 gap-y-1">
        {RULE_ITEMS.map((rule) => {
          const passed = checks[rule.key];
          return (
            <div
              key={rule.key}
              className={`flex items-center gap-1.5 text-[11px] font-medium ${
                passed ? "text-emerald-600 dark:text-emerald-400" : "text-gray-500 dark:text-gray-400"
              }`}
            >
              {passed ? (
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
              ) : (
                <Circle className="w-3.5 h-3.5 shrink-0 opacity-60" />
              )}
              <span>{rule.label}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
