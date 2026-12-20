/**
 * Shared strong password policy for Sportify Kashmir.
 * Requirements:
 * - At least 8 characters
 * - At least one uppercase letter (A-Z)
 * - At least one lowercase letter (a-z)
 * - At least one digit (0-9)
 * - At least one special character (e.g. @, !, #, $, %, ^, &, *)
 */
function getPasswordChecks(password) {
  const value = String(password ?? "");
  return {
    minLength: value.length >= 8,
    hasUpper: /[A-Z]/.test(value),
    hasLower: /[a-z]/.test(value),
    hasNumber: /[0-9]/.test(value),
    hasSpecial: /[^A-Za-z0-9]/.test(value),
  };
}

const PASSWORD_POLICY_MESSAGE =
  "Password must be at least 8 characters and include uppercase (A-Z), lowercase (a-z), a number (0-9), and a special character (e.g. @, !, #).";

function validateStrongPassword(password) {
  const checks = getPasswordChecks(password);
  const valid =
    checks.minLength &&
    checks.hasUpper &&
    checks.hasLower &&
    checks.hasNumber &&
    checks.hasSpecial;
  return {
    valid,
    checks,
    message: valid ? "" : PASSWORD_POLICY_MESSAGE,
  };
}

module.exports = {
  getPasswordChecks,
  validateStrongPassword,
  PASSWORD_POLICY_MESSAGE,
};
