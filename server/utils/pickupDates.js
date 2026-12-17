// Pickup-date rules. All dates are plain "YYYY-MM-DD" strings in the server's
// local time zone (no times), which is also how PostgreSQL DATE columns look.
//
// - Sunday is never a pickup day.
// - Orders placed Monday-Saturday before noon can be picked up the same day.
//   At or after noon, the earliest is the next pickup day (Saturday afternoon
//   rolls over to Monday).
// - Orders placed on Sunday can be picked up Tuesday at the earliest.
// - The pickup date can be at most 14 days after the day the order is placed.
//
// Every function takes "now" as an argument (defaulting to the real time) so
// the rules can be tested with any day and time.

const SUNDAY = 0;
const NOON = 12;
const MAX_DAYS_AHEAD = 14;

// Formats a Date as "YYYY-MM-DD" using its local date (not UTC, which
// toISOString would use and which can be a different day in the evening).
function toDateString(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

// The local calendar day n days after date's day, at midnight. Building a new
// Date from year/month/day lets JavaScript roll over months and years for us
// (e.g. January 32 becomes February 1).
function addDays(date, n) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + n);
}

// The earliest date an order placed at "now" can be picked up.
export function earliestPickupDate(now = new Date()) {
  if (now.getDay() === SUNDAY) {
    return toDateString(addDays(now, 2)); // Tuesday
  }
  if (now.getHours() < NOON) {
    return toDateString(addDays(now, 0)); // same day
  }
  const next = addDays(now, 1);
  // Saturday afternoon: the next day is Sunday, so skip to Monday.
  return toDateString(next.getDay() === SUNDAY ? addDays(next, 1) : next);
}

// The latest date an order placed at "now" can be picked up: 14 days after
// today, or the Saturday before if that lands on a Sunday (which happens when
// the order is placed on a Sunday).
export function latestPickupDate(now = new Date()) {
  const last = addDays(now, MAX_DAYS_AHEAD);
  return toDateString(last.getDay() === SUNDAY ? addDays(last, -1) : last);
}

// Turns a "YYYY-MM-DD" string into a local Date, or returns null if it isn't a
// real calendar date in that exact format ("2026-02-30" and "12/15/2026" fail).
function parseDateString(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return null;
  }
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(year, month - 1, day);
  // If JavaScript rolled the date over (Feb 30 -> Mar 2), it wasn't real.
  return toDateString(date) === value ? date : null;
}

// Checks a requested pickup date for an order placed at "now".
// Returns null if the date is allowed, or an error message saying why not.
export function checkPickupDate(value, now = new Date()) {
  const date = parseDateString(value);
  if (!date) {
    return "Pickup date must be a real date in YYYY-MM-DD format.";
  }
  if (date.getDay() === SUNDAY) {
    return "The store is closed on Sundays. Please pick another day.";
  }

  // "YYYY-MM-DD" strings sort the same way the dates do, so they can be
  // compared directly.
  const earliest = earliestPickupDate(now);
  const latest = latestPickupDate(now);
  if (value < earliest) {
    return `The earliest pickup date is ${readableDate(earliest)}.`;
  }
  if (value > latest) {
    return `The latest pickup date is ${readableDate(latest)}.`;
  }
  return null;
}

// "2026-12-16" -> "Wednesday, December 16", for messages people read.
function readableDate(value) {
  return parseDateString(value).toLocaleDateString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
  });
}
