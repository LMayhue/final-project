// Text messages (SMS). For now they're printed to the server console instead
// of being sent: the console provider below is the only one.
//
// To send real texts later (e.g. with Twilio), write another provider with
// the same send(phone, text) function and set it in `provider`. Nothing else
// in the app changes, since everything calls sendSms().

// A provider is an object with send(phone, text). phone is the 10 digits
// stored for the account.
const consoleProvider = {
  async send(phone, text) {
    console.log(`[SMS to ${phone}] ${text}`);
  },
};

const provider = consoleProvider;

// Sends one text message. Every message starts with the store's name, so the
// customer knows who it's from.
export async function sendSms(phone, text) {
  await provider.send(phone, `Logan's Plumbing: ${text}`);
}
