// The store's contact details, in one place so the Home and Contact pages
// always match. These are PLACEHOLDERS: replace them with the real details.
export const STORE = {
  name: "Logan's Plumbing Supply",
  street: "123 Main Street",
  cityStateZip: "Springfield, UT 84000",
  phone: "(555) 555-0100",
  // Used for the tap-to-call link: digits only, with the country code.
  phoneHref: "tel:+15555550100",
  // Sunday is closed, matching the pickup-date rules.
  hours: [
    { days: "Monday – Friday", time: "7:00 AM – 5:30 PM" },
    { days: "Saturday", time: "8:00 AM – 2:00 PM" },
    { days: "Sunday", time: "Closed" },
  ],
};
