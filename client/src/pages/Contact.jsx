import { STORE } from "../utils/storeInfo";
import StoreHours from "../components/StoreHours";

// A Google Maps search for the store's address. encodeURIComponent turns the
// spaces and commas into a form that's safe to put in a URL.
const MAP_URL =
  "https://www.google.com/maps/search/?api=1&query=" +
  encodeURIComponent(`${STORE.street}, ${STORE.cityStateZip}`);

// /contact: how to reach and find the store. Public: guests can see it too.
// All the details come from utils/storeInfo.js.
function Contact() {
  return (
    <div className="contact">
      <h2>Contact us</h2>
      <p className="contact-about">{STORE.about}</p>

      <div className="contact-grid">
        <section className="home-section store-details">
          <h3>Call or email</h3>
          {/* Phone first: it's the fastest way to reach the counter. */}
          <p>
            <a href={STORE.phoneHref} className="contact-phone">
              {STORE.phone}
            </a>
          </p>
          <p>
            <a href={`mailto:${STORE.email}`}>{STORE.email}</a>
          </p>
        </section>

        <section className="home-section store-details">
          <h3>Hours</h3>
          <StoreHours />
          <p className="hint contact-note">{STORE.hoursNote}</p>
        </section>

        <section className="home-section store-details contact-visit">
          <h3>Visit the store</h3>
          <address>
            {STORE.name}
            <br />
            {STORE.street}
            <br />
            {STORE.cityStateZip}
          </address>
          <p className="contact-note">{STORE.directions}</p>
          <p>
            {/* Opens in a new tab; noopener stops that tab controlling this one. */}
            <a href={MAP_URL} target="_blank" rel="noopener noreferrer">
              Open in Google Maps
            </a>
          </p>
        </section>
      </div>

      <section className="home-section store-details">
        <h3>How we can help</h3>
        <dl className="contact-topics">
          {STORE.helpTopics.map((item) => (
            <div key={item.topic}>
              <dt>{item.topic}</dt>
              <dd>{item.text}</dd>
            </div>
          ))}
        </dl>
      </section>
    </div>
  );
}

export default Contact;
