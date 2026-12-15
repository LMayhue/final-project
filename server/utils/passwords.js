// Password rules shared by registration, login and admin password resets.
// Passwords are case-sensitive, may contain any characters, and are never trimmed.

// bcrypt only uses the first 72 bytes of a password and silently ignores the
// rest, so longer passwords are rejected instead of being quietly shortened.
// (Accented letters and emoji take 2-4 bytes each, so this is bytes, not characters.)
export const MAX_PASSWORD_BYTES = 72;

export function isPasswordTooLong(password) {
  return Buffer.byteLength(password, "utf8") > MAX_PASSWORD_BYTES;
}
