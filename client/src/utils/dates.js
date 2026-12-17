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

// Today's date as "YYYY-MM-DD" in this browser's time zone, or another day
// counted from today: localDateString(1) is tomorrow. (toISOString would give
// the UTC date, which in the evening is already tomorrow in US time zones.)
export function localDateString(daysFromToday = 0) {
  const now = new Date();
  const day = new Date(now.getFullYear(), now.getMonth(), now.getDate() + daysFromToday);
  const month = String(day.getMonth() + 1).padStart(2, "0");
  const date = String(day.getDate()).padStart(2, "0");
  return `${day.getFullYear()}-${month}-${date}`;
}

// True if a date-only value is a Sunday (the store is closed on Sundays).
export function isSunday(isoDate) {
  return new Date(`${isoDate}T00:00`).getDay() === 0;
}
