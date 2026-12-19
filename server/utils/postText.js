// Limits and checks for text people write on the Expert Advice board.
// The database has the same limits (migration 008), so the two must match.

export const MAX_TITLE_LENGTH = 150;
export const MAX_BODY_LENGTH = 2000;
export const MAX_REASON_LENGTH = 300;

// Checks one required piece of text, like a question's title. The catalog
// editor uses it too, for category, item and size names.
// Returns { value } with the text trimmed, or { error } with a message.
//   label: what to call it in the message ("Title", "Your answer", ...)
export function readRequiredText(value, label, maxLength) {
  if (typeof value !== "string" || value.trim() === "") {
    return { error: `${label} is required.` };
  }
  const text = value.trim();
  if (text.length > maxLength) {
    return { error: `${label} can be at most ${maxLength} characters.` };
  }
  return { value: text };
}

// Checks an optional report reason. Missing or blank means no reason (null).
export function readReason(value) {
  if (value === undefined || value === null) {
    return { value: null };
  }
  if (typeof value !== "string") {
    return { error: "The reason must be text." };
  }
  const text = value.trim();
  if (text.length > MAX_REASON_LENGTH) {
    return { error: `The reason can be at most ${MAX_REASON_LENGTH} characters.` };
  }
  return { value: text || null };
}
