// Checks for account fields, shared by admin account management and
// customers editing their own profile. Each returns { value } with the cleaned
// value when the input is fine, or { error } with a message to show.
import { isActiveLanguage } from "../models/languages.js";
import { parseId } from "./ids.js";
import { normalizePhone } from "./phone.js";

// Email is optional: missing, null or blank all mean "no email".
export function checkEmail(input) {
  if (input === undefined || input === null) return { value: null };
  if (typeof input !== "string") return { error: "Email must be text." };
  return { value: input.trim() || null };
}

// Every account needs a US 10-digit phone number, typed in any format.
export function checkPhone(input) {
  const phone = normalizePhone(input);
  return phone
    ? { value: phone }
    : { error: "Please enter a 10-digit US phone number." };
}

// Language is optional: null means "No preference". Otherwise it must be the
// id of a language that isn't hidden (this one asks the database).
// currentLanguageId is the account's language before this change (null for a
// new account): an account can keep a language an admin has since hidden,
// even though nobody can newly choose it.
export async function checkLanguage(input, currentLanguageId = null) {
  if (input === undefined || input === null) return { value: null };
  const languageId = parseId(input);
  if (languageId && languageId === currentLanguageId) return { value: languageId };
  if (!languageId || !(await isActiveLanguage(languageId))) {
    return { error: "Please choose a language from the list." };
  }
  return { value: languageId };
}
