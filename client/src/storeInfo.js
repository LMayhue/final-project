// The store's contact details, in one place so the Home and Contact pages always match.
export const STORE = {
  name: "Logan's Plumbing Supply",
  street: "123 Main Street",
  cityStateZip: "Logan, UT 84321",
  phone: "(555) 555-0100",
  // Used for the tap-to-call link: digits only, with the country code.
  phoneHref: "tel:+15555550100",
  // Sunday is closed, matching the pickup-date rules.
  hours: [
    { days: "Monday – Friday", time: "7:00 AM – 6:00 PM" },
    { days: "Saturday", time: "8:00 AM – 4:00 PM" },
    { days: "Sunday", time: "Closed" },
  ],
};
