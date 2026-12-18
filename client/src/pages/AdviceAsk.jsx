import { useState } from "react";
import { Link, useNavigate } from "react-router";
import { useRequireUser } from "../hooks/useRequireUser";
import { api } from "../utils/api";

// The same limits as the server (server/utils/postText.js).
const MAX_TITLE = 150;
const MAX_BODY = 2000;

// /discussion/new: ask a question on the Expert Advice board, for any
// logged-in user (guests are sent to the login page, which brings them back
// here). Posting opens the new question's page; Cancel goes back to the board.
function AdviceAsk() {
  const user = useRequireUser();
  if (!user) return null; // being sent to the login page
  return <AskForm />;
}

function AskForm() {
  const navigate = useNavigate();
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    if (!title.trim()) return setError("Please give your question a title.");
    if (!body.trim()) return setError("Please add some details.");

    setSaving(true);
    try {
      const data = await api("/api/discussion", { method: "POST", body: { title, body } });
      // replace: Back from the new question goes to the board, not this form.
      navigate(`/discussion/${data.question.id}`, { replace: true });
    } catch (err) {
      setError(err.message);
      setSaving(false);
    }
  }

  return (
    <div>
      <Link to="/discussion" className="back-link">
        ← All questions
      </Link>
      <h2>Ask a question</h2>
      <p className="hint advice-intro">
        Other customers, verified experts and store staff can answer it.
      </p>

      <form className="account-section" onSubmit={handleSubmit}>
        <div className="form-group">
          <label htmlFor="ask-title">Question</label>
          <input
            id="ask-title"
            type="text"
            maxLength={MAX_TITLE}
            placeholder="e.g. Which glue joins PVC to ABS?"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            autoFocus
            required
          />
          <span className="hint">
            {title.length} / {MAX_TITLE} characters
          </span>
        </div>
        <div className="form-group">
          <label htmlFor="ask-body">Details</label>
          <textarea
            id="ask-body"
            rows="6"
            maxLength={MAX_BODY}
            placeholder="Sizes, materials, what you've tried..."
            value={body}
            onChange={(e) => setBody(e.target.value)}
            required
          />
          <span className="hint">
            {body.length} / {MAX_BODY} characters
          </span>
        </div>
        {error && <p className="error-message">{error}</p>}
        <div className="form-actions">
          <button type="submit" className="btn btn-primary" disabled={saving}>
            {saving ? "Posting..." : "Post question"}
          </button>
          <Link to="/discussion" className="btn btn-secondary">
            Cancel
          </Link>
        </div>
      </form>
    </div>
  );
}

export default AdviceAsk;
