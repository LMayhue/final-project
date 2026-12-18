import { useState, useEffect } from "react";
import { Link, useParams, useNavigate, useLocation } from "react-router";
import { useAuth } from "../hooks/useAuth";
import { api } from "../utils/api";
import { formatDateTime } from "../utils/dates";
import AuthorBadge from "../components/AuthorBadge";
import ConfirmDialog from "../components/ConfirmDialog";

// The same limits as the server (server/utils/postText.js).
const MAX_ANSWER = 2000;
const MAX_REASON = 300;

// /discussion/:questionId: one question on the Expert Advice board with its
// answers, most upvoted first. Anyone can read it. Logged-in users can also:
//   - answer it ("Answer this question" at the bottom opens the answer box)
//   - upvote other people's answers, or take the upvote back
//   - report other people's question or answers, with an optional reason
//   - delete their own question or answers (asks once more in a dialog)
// The server says what each user can do (is_mine, upvoted_by_me,
// reported_by_me) and checks it again on every request.
function AdviceQuestion() {
  const { questionId } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [question, setQuestion] = useState(null);
  const [loadError, setLoadError] = useState("");
  const [actionError, setActionError] = useState("");
  const [answering, setAnswering] = useState(false); // the answer box is open

  // What the delete dialog is about: null (closed), { type: "question" } or
  // { type: "answer", id }.
  const [deleting, setDeleting] = useState(null);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [deleteError, setDeleteError] = useState("");

  const path = `/api/discussion/${questionId}`;

  // Load the question when the page opens (or the id in the URL changes).
  useEffect(() => {
    let ignore = false;
    setQuestion(null);
    setLoadError("");
    setAnswering(false);
    api(path)
      .then((data) => {
        if (!ignore) setQuestion(data.question);
      })
      .catch((err) => {
        if (!ignore) setLoadError(err.message);
      });
    return () => {
      ignore = true;
    };
  }, [path]);

  // Loads the question again after an answer is posted or deleted, without
  // clearing the page first (so it doesn't flash "Loading...").
  async function refresh() {
    try {
      const data = await api(path);
      setQuestion(data.question);
    } catch (err) {
      setActionError(err.message);
    }
  }

  // Changes one answer in the page's copy of the question (after a vote).
  function updateAnswer(answerId, changes) {
    setQuestion((q) => ({
      ...q,
      answers: q.answers.map((a) => (a.id === answerId ? { ...a, ...changes } : a)),
    }));
  }

  async function toggleVote(answer) {
    setActionError("");
    try {
      const data = await api(`/api/discussion/answers/${answer.id}/vote`, {
        method: answer.upvoted_by_me ? "DELETE" : "POST",
      });
      // The answers keep their places until the page is loaded again, so the
      // one you just upvoted doesn't jump away from under your finger.
      updateAnswer(answer.id, { upvotes: data.upvotes, upvoted_by_me: data.upvoted_by_me });
    } catch (err) {
      setActionError(err.message);
    }
  }

  async function confirmDelete() {
    setDeleteBusy(true);
    setDeleteError("");
    try {
      if (deleting.type === "question") {
        await api(path, { method: "DELETE" });
        // The board shows this message once.
        navigate("/discussion", { state: { message: "Your question was deleted." } });
        return;
      }
      await api(`/api/discussion/answers/${deleting.id}`, { method: "DELETE" });
      setDeleting(null);
      await refresh();
    } catch (err) {
      setDeleteError(err.message);
    } finally {
      setDeleteBusy(false);
    }
  }

  function openDelete(target) {
    setDeleteError("");
    setDeleting(target);
  }

  if (loadError) {
    return (
      <div>
        <p className="error-message">{loadError}</p>
        <Link to="/discussion">Back to all questions</Link>
      </div>
    );
  }
  if (!question) return <p>Loading question...</p>;

  const { answers } = question;

  return (
    <div className="advice-question">
      <Link to="/discussion" className="back-link">
        ← All questions
      </Link>

      <article className="account-section post">
        {/* The author's badge sits in the top right corner. */}
        <div className="post-top">
          <AuthorBadge badge={question.author_badge} />
          <h2 className="post-title">{question.title}</h2>
        </div>
        <PostMeta post={question} verb="Asked" />
        <p className="post-body">{question.body}</p>
        {user && (
          <PostActions
            post={question}
            kind="question"
            reportPath={`${path}/report`}
            onReported={() => setQuestion((q) => ({ ...q, reported_by_me: true }))}
            onDelete={() => openDelete({ type: "question" })}
          />
        )}
      </article>

      <section className="answers">
        <h3>{answers.length === 1 ? "1 answer" : `${answers.length} answers`}</h3>
        {actionError && <p className="error-message">{actionError}</p>}
        {answers.length === 0 && <p className="hint">No answers yet.</p>}
        <ul className="order-list">
          {answers.map((answer) => (
            <li key={answer.id} className="account-section post answer">
              <div className="post-top">
                <AuthorBadge badge={answer.author_badge} />
                <p className="post-body">{answer.body}</p>
              </div>
              <PostMeta post={answer} verb="Answered" />
              <div className="answer-footer">
                <VoteButton answer={answer} loggedIn={Boolean(user)} onToggle={toggleVote} />
                {user && (
                  <PostActions
                    post={answer}
                    kind="answer"
                    reportPath={`/api/discussion/answers/${answer.id}/report`}
                    onReported={() => updateAnswer(answer.id, { reported_by_me: true })}
                    onDelete={() => openDelete({ type: "answer", id: answer.id })}
                  />
                )}
              </div>
            </li>
          ))}
        </ul>
      </section>

      {user ? (
        // The answer box only opens after the button is clicked.
        answering ? (
          <AnswerForm
            questionPath={path}
            onPosted={async () => {
              setAnswering(false);
              await refresh();
            }}
            onCancel={() => setAnswering(false)}
          />
        ) : (
          <button type="button" className="btn btn-primary" onClick={() => setAnswering(true)}>
            Answer this question
          </button>
        )
      ) : (
        <p className="info-message">
          {/* After logging in, Login sends them back to this question. */}
          <Link to="/login" state={{ from: location.pathname }}>
            Log in
          </Link>{" "}
          to answer this question or upvote an answer.
        </p>
      )}

      <ConfirmDialog
        open={deleting !== null}
        title={deleting?.type === "question" ? "Delete your question?" : "Delete your answer?"}
        message={
          deleting?.type === "question"
            ? "Your question and all of its answers will be deleted. This can't be undone."
            : "Your answer will be deleted. This can't be undone."
        }
        confirmLabel={deleting?.type === "question" ? "Delete question" : "Delete answer"}
        busy={deleteBusy}
        error={deleteError}
        onConfirm={confirmDelete}
        onCancel={() => setDeleting(null)}
      />
    </div>
  );
}

// "AdminUser  Asked Dec 17, 5:19 PM". (The author's badge is in the post's
// top right corner, not here.) On a phone the date can wrap onto its own line.
function PostMeta({ post, verb }) {
  return (
    <p className="post-meta">
      <span className="post-author">{post.author_username}</span>
      <span className="hint">
        {verb} {formatDateTime(post.created_at)}
      </span>
    </p>
  );
}

// The upvote count. It's a button for logged-in users on other people's
// answers; for guests and your own answers it's only a number.
function VoteButton({ answer, loggedIn, onToggle }) {
  const label = answer.upvotes === 1 ? "1 upvote" : `${answer.upvotes} upvotes`;

  if (!loggedIn || answer.is_mine) {
    return <span className="vote-count">▲ {label}</span>;
  }
  return (
    <button
      type="button"
      className={answer.upvoted_by_me ? "vote-button voted" : "vote-button"}
      aria-pressed={answer.upvoted_by_me}
      title={answer.upvoted_by_me ? "Take back your upvote" : "Upvote this answer"}
      onClick={() => onToggle(answer)}
    >
      ▲ {label}
    </button>
  );
}

// Delete (your own post) or Report (someone else's). Report opens a small
// form under the post for an optional reason.
function PostActions({ post, kind, reportPath, onReported, onDelete }) {
  const [reporting, setReporting] = useState(false);

  if (post.is_mine) {
    return (
      <div className="post-actions">
        <button type="button" className="btn btn-link-danger" onClick={onDelete}>
          Delete {kind}
        </button>
      </div>
    );
  }

  if (post.reported_by_me) {
    return (
      <div className="post-actions">
        <span className="hint">Reported. An admin will take a look.</span>
      </div>
    );
  }

  return (
    <div className="post-actions">
      {reporting ? (
        <ReportForm
          kind={kind}
          path={reportPath}
          onReported={onReported}
          onCancel={() => setReporting(false)}
        />
      ) : (
        <button type="button" className="btn btn-link-muted" onClick={() => setReporting(true)}>
          Report
        </button>
      )}
    </div>
  );
}

// Reporting a question or answer: an optional reason, then Send report.
function ReportForm({ kind, path, onReported, onCancel }) {
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const id = `report-${path.replace(/\W/g, "-")}`; // unique per post, for the label

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    setSaving(true);
    try {
      await api(path, { method: "POST", body: { reason } });
      onReported();
    } catch (err) {
      setError(err.message);
      setSaving(false);
    }
  }

  return (
    <form className="report-form" onSubmit={handleSubmit}>
      <div className="form-group">
        <label htmlFor={id}>Why are you reporting this {kind}? (optional)</label>
        <textarea
          id={id}
          rows="2"
          maxLength={MAX_REASON}
          value={reason}
          onChange={(e) => setReason(e.target.value)}
        />
      </div>
      {error && <p className="error-message">{error}</p>}
      <div className="form-actions">
        <button type="submit" className="btn btn-danger" disabled={saving}>
          {saving ? "Sending..." : "Send report"}
        </button>
        <button type="button" className="btn btn-secondary" onClick={onCancel} disabled={saving}>
          Cancel
        </button>
      </div>
    </form>
  );
}

// "Your answer": a text box, Post answer and Cancel. Opened by the "Answer
// this question" button, with the cursor already in the box. After posting,
// the box closes and the page loads the question again, so the new answer
// shows in the list. Cancel closes it without posting.
function AnswerForm({ questionPath, onPosted, onCancel }) {
  const [body, setBody] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    if (!body.trim()) return setError("Please write an answer first.");

    setSaving(true);
    try {
      await api(`${questionPath}/answers`, { method: "POST", body: { body } });
      await onPosted(); // closes this form
    } catch (err) {
      setError(err.message);
      setSaving(false);
    }
  }

  return (
    <form className="account-section" onSubmit={handleSubmit}>
      <div className="form-group">
        <label htmlFor="answer-body" className="answer-form-label">
          Your answer
        </label>
        <textarea
          id="answer-body"
          rows="5"
          maxLength={MAX_ANSWER}
          value={body}
          onChange={(e) => setBody(e.target.value)}
          autoFocus
          required
        />
        <span className="hint">
          {body.length} / {MAX_ANSWER} characters
        </span>
      </div>
      {error && <p className="error-message">{error}</p>}
      <div className="form-actions">
        <button type="submit" className="btn btn-primary" disabled={saving}>
          {saving ? "Posting..." : "Post answer"}
        </button>
        <button type="button" className="btn btn-secondary" onClick={onCancel} disabled={saving}>
          Cancel
        </button>
      </div>
    </form>
  );
}

export default AdviceQuestion;
