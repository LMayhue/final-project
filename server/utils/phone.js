// Phone numbers are always US 10-digit numbers.
// Users can type them however they like: "(555) 123-4567", "555.123.4567",
// "+1 555 123 4567", etc. We strip the formatting and store exactly 10 digits.

// Returns the 10-digit string, or null if the input isn't a valid US number.
export function normalizePhone(input) {
  if (typeof input !== "string") return null;

  // Remove spaces, dashes, dots and parentheses.
  let digits = input.replace(/[\s\-.()]/g, "");

  // Allow a leading +1 or 1 (the US country code).
  if (digits.startsWith("+1")) digits = digits.slice(2);
  else if (digits.length === 11 && digits.startsWith("1")) digits = digits.slice(1);

  return /^\d{10}$/.test(digits) ? digits : null;
}
