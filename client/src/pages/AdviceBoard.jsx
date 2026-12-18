import { useState, useEffect } from "react";
import { Link, useLocation, useNavigate } from "react-router";
import { useAuth } from "../hooks/useAuth";
import { useApiData } from "../hooks/useApiData";
import { api } from "../utils/api";
import { formatDateTime } from "../utils/dates";
import AuthorBadge from "../components/AuthorBadge";

// The same limits as the server (server/utils/postText.js).
const MAX_TITLE = 150;
const MAX_BODY = 2000;

// /discussion: the Expert Advice board. Anyone can read it, guests included.
// Logged-in users get an "Ask a question" button that opens the form at the
// top; posting a question opens its page. Each question is a card linking to
// its own page (AdviceQuestion.jsx), newest first.
function AdviceBoard() {
  const { user } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const { data, error, loading } = useApiData("/api/discussion");
  const [asking, setAsking] = useState(false);

  // A message passed from another page, e.g. after deleting your question.
  // It's kept in this state and cleared from the browser's history entry, so
  // reloading the page doesn't show it again.
  const [message] = useState(location.state?.message || "");
  useEffect(() => {
    if (location.state?.message) {
      navigate(location.pathname, { replace: true, state: null });
    }
  }, [location, navigate]);

  function handlePosted(questionId) {
    navigate(`/discussion/${questionId}`);
  }

  return (
    <div>
      <div className="queue-heading">
        <h2>Expert Advice</h2>
        <div className="advice-buttons">
          {/* Admins review reported posts on their own page. (The server
              checks the role too.) */}
          {user?.role === "admin" && (
            <Link to="/admin/reports" className="btn btn-secondary">
              Reports
            </Link>
          )}
          {user && !asking && (
            <button type="button" className="btn btn-primary" onClick={() => setAsking(true)}>
              Ask a question
            </button>
          )}
        </div>
      </div>
      <p className="hint advice-intro">
        Ask about parts, sizes and repairs, and get answers from other customers.
        Answers marked <AuthorBadge badge="expert" /> come from contractors and
        cities the store has verified, and <AuthorBadge badge="staff" /> from the
        store's own staff.
      </p>

      {!user && (
        <p className="info-message">
          {/* After logging in, Login sends them back to the board. */}
          <Link to="/login" state={{ from: location.pathname }}>
            Log in
          </Link>{" "}
          to ask or answer a question.
        </p>
      )}

      {asking && <AskForm onPosted={handlePosted} onCancel={() => setAsking(false)} />}
      {message && <p className="success-message">{message}</p>}

      {loading && <p>Loading questions...</p>}
      {error && <p className="error-message">{error}</p>}
      {data && <QuestionList questions={data.questions} />}
    </div>
  );
}

// The "Ask a question" form: a title and the details.
function AskForm({ onPosted, onCancel }) {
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
      onPosted(data.question.id);
    } catch (err) {
      setError(err.message);
      setSaving(false);
    }
  }

  return (
    <form className="account-section ask-form" onSubmit={handleSubmit}>
      <h3>Ask a question</h3>
      <div className="form-group">
        <label htmlFor="ask-title">Question</label>
        <input
          id="ask-title"
          type="text"
          maxLength={MAX_TITLE}
          placeholder="e.g. Which glue joins PVC to ABS?"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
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
          rows="5"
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
        <button type="button" className="btn btn-secondary" onClick={onCancel} disabled={saving}>
          Cancel
        </button>
      </div>
    </form>
  );
}

// The questions as cards, newest first (the server's order).
function QuestionList({ questions }) {
  if (questions.length === 0) {
    return <p className="info-message">No questions yet. Be the first to ask one!</p>;
  }

  return (
    <ul className="order-list">
      {questions.map((question) => (
        <li key={question.id}>
          <Link to={`/discussion/${question.id}`} className="order-card question-card">
            {/* The title, with the author's badge in the top right corner. */}
            <span className="post-top">
              <AuthorBadge badge={question.author_badge} />
              <strong className="question-card-title">{question.title}</strong>
            </span>
            <span className="question-card-author">{question.author_username}</span>
            <span className="hint">
              {question.answer_count === 1 ? "1 answer" : `${question.answer_count} answers`}
              {" · "}Asked {formatDateTime(question.created_at)}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

export default AdviceBoard;
