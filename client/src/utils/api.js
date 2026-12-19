// One place for talking to the Express API, so every page handles errors the
// same way.
//
//   const data = await api("/api/cart");
//   const data = await api("/api/cart", { method: "POST", body: { variant_id: 4, quantity: 2 } });
//   const data = await api("/api/admin/catalog/items/3/image", { method: "PUT", file });
//
// body is sent as JSON. file (a File from an <input type="file">) is sent as
// the request body itself, with its own Content-Type (e.g. image/png): the
// item picture upload reads it that way.
//
// Returns the response's JSON. If the request fails, it throws an Error whose
// message is the server's { error } text (or a general message), and whose
// status is the HTTP status code (0 if the server couldn't be reached).
//
// A 401 means the server no longer sees a login: the session expired, or an
// admin reset the password or deactivated the account. api() then sends the
// SESSION_ENDED event, and AuthContext forgets the user, so the navbar
// updates and pages that need a login go to the login page. (On the login
// form a 401 means a wrong password; nobody is logged in then anyway.)
export const SESSION_ENDED = "session-ended";

export async function api(path, { method = "GET", body, file } = {}) {
  const options = { method };
  if (body !== undefined) {
    options.headers = { "Content-Type": "application/json" };
    options.body = JSON.stringify(body);
  } else if (file !== undefined) {
    options.headers = { "Content-Type": file.type };
    options.body = file;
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
    if (res.status === 401) {
      window.dispatchEvent(new Event(SESSION_ENDED));
    }
    const err = new Error(data.error || "Something went wrong. Please try again.");
    err.status = res.status;
    throw err;
  }
  return data;
}
