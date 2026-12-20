export interface PasswordChecks {
  minLength: boolean;
  hasUpper: boolean;
  hasLower: boolean;
  hasNumber: boolean;
  hasSpecial: boolean;
}

export const PASSWORD_POLICY_MESSAGE =
  "Password must be at least 8 characters and include uppercase (A-Z), lowercase (a-z), a number (0-9), and a special character (e.g. @, !, #).";

export function getPasswordChecks(password: string): PasswordChecks {
  const value = String(password ?? "");
  return {
    minLength: value.length >= 8,
    hasUpper: /[A-Z]/.test(value),
    hasLower: /[a-z]/.test(value),
    hasNumber: /[0-9]/.test(value),
    hasSpecial: /[^A-Za-z0-9]/.test(value),
  };
}

export function isStrongPassword(password: string): boolean {
  const c = getPasswordChecks(password);
  return c.minLength && c.hasUpper && c.hasLower && c.hasNumber && c.hasSpecial;
}

export function getPasswordStrength(password: string): {
  label: string;
  score: number;
  barClass: string;
  textClass: string;
} {
  if (!password) {
    return { label: "", score: 0, barClass: "bg-gray-200 dark:bg-gray-700", textClass: "text-gray-400" };
  }
  const c = getPasswordChecks(password);
  const passedCount = [c.minLength, c.hasUpper, c.hasLower, c.hasNumber, c.hasSpecial].filter(
    Boolean
  ).length;

  if (passedCount <= 2) {
    return { label: "Weak", score: 1, barClass: "bg-rose-500", textClass: "text-rose-600" };
  }
  if (passedCount === 3) {
    return { label: "Fair", score: 2, barClass: "bg-amber-500", textClass: "text-amber-600" };
  }
  if (passedCount === 4) {
    return { label: "Good", score: 3, barClass: "bg-blue-500", textClass: "text-blue-600" };
  }
  return { label: "Strong", score: 4, barClass: "bg-emerald-500", textClass: "text-emerald-600" };
}
