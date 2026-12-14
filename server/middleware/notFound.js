// Middleware for API URLs that no route handled: answers with a JSON 404
// instead of letting the request fall through to the React page.
// Mount it after every API router: app.use("/api", apiNotFound).
// It never calls next(), so the request ends here.
export function apiNotFound(req, res) {
  res.status(404).json({ error: "Not found." });
}
