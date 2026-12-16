// The store's details, in one place so the Home, Contact and order pages
// always match. Everything here is a placeholder: replace it with the real
// details. The parts marked FILLER are sample text written for the Contact page.
export const STORE = {
  name: "Logan's Plumbing Supply",
  street: "123 Main Street",
  cityStateZip: "Logan, UT 84321",
  phone: "(555) 555-0100",
  // Used for the tap-to-call link: digits only, with the country code.
  phoneHref: "tel:+15555550100",
  // FILLER: the store's email address.
  email: "orders@example.com",
  // Sunday is closed, matching the pickup-date rules.
  hours: [
    { days: "Monday – Friday", time: "7:00 AM – 6:00 PM" },
    { days: "Saturday", time: "8:00 AM – 4:00 PM" },
    { days: "Sunday", time: "Closed" },
  ],
  // FILLER: shown under the hours.
  hoursNote: "Closed on major holidays. Holiday hours are posted in the store.",

  // FILLER: a short "about us" paragraph for the Contact page.
  about:
    "Logan's Plumbing Supply has served homeowners, contractors and city crews " +
    "with irrigation and plumbing parts for over 20 years. Our counter staff " +
    "can help you find the right fitting, cut pipe to length, and plan a " +
    "sprinkler system.",

  // FILLER: how to find the store and where to park.
  directions:
    "We're on Main Street across from the hardware store. Customer parking is " +
    "in front, and trucks and trailers can use the loading area on the north side.",

  // FILLER: who to contact about what. Each entry is a heading and a sentence.
  helpTopics: [
    {
      topic: "Questions about an order",
      text: "Call the store with your order number. To cancel an order that's " +
        "already ready for pickup, please call us.",
    },
    {
      topic: "Business and city accounts",
      text: "Contractors and city crews can ask at the counter to have their " +
        "account set up as a business or city account.",
    },
    {
      topic: "Large or special orders",
      text: "For bulk orders or parts not in the catalog, call or email us and " +
        "we'll check what we can get in.",
    },
  ],
};
