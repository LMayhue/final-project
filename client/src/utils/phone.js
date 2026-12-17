// Phone numbers come from the server as exactly 10 digits ("5551110001").

// "5551110001" -> "(555) 111-0001", for showing on a page.
export function formatPhone(digits) {
  return `(${digits.slice(0, 3)}) ${digits.slice(3, 6)}-${digits.slice(6)}`;
}

// "5551110001" -> "tel:+15551110001", for tap-to-call links (+1 is the US
// country code).
export function phoneHref(digits) {
  return `tel:+1${digits}`;
}
