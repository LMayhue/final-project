// Error-handling middleware for the API. Express knows it's an error handler
// because it takes four arguments (err, req, res, next). It runs when
// something before it calls next(err) or throws, for example when
// express.json() can't read a request body.
//
// Without it, Express answers with its default HTML error page, which isn't
// the { error } JSON the React app expects and shows a stack trace with
// server file paths. Mount it last: app.use("/api", apiErrorHandler).
export function apiErrorHandler(err, req, res, next) {
  // If part of the response was already sent, let Express close the connection.
  if (res.headersSent) {
    return next(err);
  }

  // Thrown by express.json() when the body isn't valid JSON.
  if (err.type === "entity.parse.failed") {
    return res.status(400).json({ error: "The request body isn't valid JSON." });
  }
  // Thrown by express.json() when the body is over its size limit (100 KB),
  // and by express.raw() when an uploaded item picture is over 5 MB.
  if (err.type === "entity.too.large") {
    const message = req.is("image/*")
      ? "That picture is too large. Pictures can be at most 5 MB."
      : "The request body is too large.";
    return res.status(413).json({ error: message });
  }

  console.error("Unhandled API error:", err);
  res.status(500).json({ error: "Server error." });
}
