// Route parameters like /api/items/:id arrive as strings. This turns one into a
// positive whole number, or returns null for anything else ("abc", "1.5", "-3"),
// so routes can answer 400 instead of sending bad input to PostgreSQL.
export function parseId(value) {
  if (!/^\d+$/.test(value)) return null;
  const id = Number(value);
  // SERIAL ids are PostgreSQL INTEGERs, which can't go above 2147483647.
  return id > 0 && id <= 2147483647 ? id : null;
}
