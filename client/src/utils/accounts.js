// Account roles and types, and helpers shared by the admin account pages.
// The server checks the same lists (ROLES and ACCOUNT_TYPES in
// server/models/users.js); these only fill the menus and labels.
import { formatPhone } from "./phone";

export const ROLES = ["customer", "employee", "admin"];
export const ROLE_LABELS = {
  customer: "Customer",
  employee: "Employee",
  admin: "Admin",
};

// Only customers have an account type. Business and city are set by an admin
// after the store has verified the customer.
export const ACCOUNT_TYPES = ["personal", "business", "city"];
export const ACCOUNT_TYPE_LABELS = {
  personal: "Personal",
  business: "Business",
  city: "City",
};

// "Customer · Business", "Employee", "Admin".
export function roleLabel(account) {
  const role = ROLE_LABELS[account.role];
  return account.account_type
    ? `${role} · ${ACCOUNT_TYPE_LABELS[account.account_type]}`
    : role;
}

// The starting values of the New account form.
export const BLANK_ACCOUNT_FORM = {
  phone: "",
  email: "",
  role: "customer",
  account_type: "personal",
  language_id: "", // "" = No preference
};

// An account from the API, turned into the strings the form inputs hold
// (an input's value can't be null, so null becomes "").
export function accountToForm(account) {
  return {
    phone: formatPhone(account.phone),
    email: account.email || "",
    role: account.role,
    account_type: account.account_type || "",
    language_id: account.language_id ? String(account.language_id) : "",
  };
}

// The other way: form values -> the body for POST or PATCH /api/admin/users.
// Staff have no account type, so it's sent as null for them. The server
// checks everything again (and turns any phone format into 10 digits).
export function formToRequest(form) {
  return {
    phone: form.phone,
    email: form.email,
    role: form.role,
    account_type: form.role === "customer" ? form.account_type || null : null,
    language_id: form.language_id ? Number(form.language_id) : null,
  };
}

// Checks the two "new password" boxes. Returns a message, or null if they're fine.
export function passwordProblem(password, confirm) {
  if (!password) return "Please enter a password.";
  if (password !== confirm) return "The two passwords don't match.";
  return null;
}
