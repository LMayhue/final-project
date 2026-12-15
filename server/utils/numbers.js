// Turns a value from a JSON request body into a positive whole number, or
// returns null if it isn't one. Accepts a number (4) or a string of digits ("4"),
// since form inputs often send numbers as strings. Rejects 0, negatives,
// decimals (2.5), and anything else ("abc", "", null, true).
export function parseWholeNumber(value) {
  if (typeof value === "number") {
    return Number.isInteger(value) && value > 0 ? value : null;
  }
  if (typeof value === "string" && /^\d+$/.test(value.trim())) {
    const n = Number(value.trim());
    return n > 0 ? n : null;
  }
  return null;
}
