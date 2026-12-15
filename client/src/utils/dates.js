// Date formatting, in the browser's language.

// A date-only value from the API, "2026-12-16" -> "Wed, Dec 16".
// "T00:00" makes it local midnight; without it, JavaScript reads the date as
// UTC midnight, which is still the day before in US time zones.
export function formatDate(isoDate) {
  return new Date(`${isoDate}T00:00`).toLocaleDateString(undefined, {
    weekday: "short",
    month: "short",
    day: "numeric",
  });
}

// A timestamp from the API (e.g. created_at) -> "Dec 15, 9:42 AM".
export function formatDateTime(timestamp) {
  return new Date(timestamp).toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

// True if a date-only value is a Sunday (the store is closed on Sundays).
export function isSunday(isoDate) {
  return new Date(`${isoDate}T00:00`).getDay() === 0;
}
