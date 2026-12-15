// One place for talking to the Express API, so every page handles errors the
// same way.
//
//   const data = await api("/api/cart");
//   const data = await api("/api/cart", { method: "POST", body: { variant_id: 4, quantity: 2 } });
//
// Returns the response's JSON. If the request fails, it throws an Error whose
// message is the server's { error } text (or a general message), and whose
// status is the HTTP status code (0 if the server couldn't be reached).
export async function api(path, { method = "GET", body } = {}) {
  const options = { method };
  if (body !== undefined) {
    options.headers = { "Content-Type": "application/json" };
    options.body = JSON.stringify(body);
  }

  let res;
  try {
    res = await fetch(path, options);
  } catch {
    const err = new Error("Couldn't reach the server. Check your connection and try again.");
    err.status = 0;
    throw err;
  }

  // If the server didn't send JSON (e.g. it crashed), fall back to an empty object.
  const data = await res.json().catch(() => ({}));

  if (!res.ok) {
    const err = new Error(data.error || "Something went wrong. Please try again.");
    err.status = res.status;
    throw err;
  }
  return data;
}
