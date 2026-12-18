import { useState } from "react";
import { Link, useSearchParams } from "react-router";
import { useApiData } from "../hooks/useApiData";
import { api } from "../utils/api";
import { formatDateTime } from "../utils/dates";
import AdminOnly from "../components/AdminOnly";

// The two lists, as sent to the API (?view=). "open" is the default.
const VIEWS = {
  open: "Waiting for review",
  removed: "Removed posts",
};

// /admin/reports: admins handle reported posts on the Expert Advice board.
//   Waiting for review - posts with reports nobody has handled, newest report
//                        first. Remove hides the post from the board (and
//                        handles its reports); Dismiss keeps it and handles
//                        the reports.
//   Removed posts      - posts an admin removed. Restore puts one back.
// Removing can be undone with Restore, so it doesn't ask for confirmation.
// The list shown is kept in the URL (?view=removed). Admins reach this page
// from the Reports button on the Advice board.
function AdminReports() {
  return (
    <AdminOnly message="Only admins can review reported posts.">
      <ReportsPage />
    </AdminOnly>
  );
}

function ReportsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const view = VIEWS[searchParams.get("view")] ? searchParams.get("view") : "open";
  const { data, error, loading, reload } = useApiData(`/api/admin/discussion/reports?view=${view}`);
  const [message, setMessage] = useState("");

  function chooseView(name) {
    setMessage("");
    // The default view needs no ?view= in the URL.
    setSearchParams(name === "open" ? {} : { view: name }, { replace: true });
  }

  function handleDone(text) {
    setMessage(text);
    reload(); // the post leaves this list
  }

  return (
    <div>
      <Link to="/discussion" className="back-link">
        ← Expert Advice board
      </Link>
      <div className="queue-heading">
        <h2>Reported posts</h2>
        <button type="button" className="btn btn-secondary" onClick={reload} disabled={loading}>
          {loading ? "Loading..." : "Refresh"}
        </button>
      </div>

      <div className="form-group queue-filter">
        <label htmlFor="reports-view">Show</label>
        <select id="reports-view" value={view} onChange={(e) => chooseView(e.target.value)}>
          {Object.entries(VIEWS).map(([name, label]) => (
            <option key={name} value={name}>
              {label}
            </option>
          ))}
        </select>
      </div>

      {message && <p className="success-message">{message}</p>}
      {error && <p className="error-message">{error}</p>}
      {data && <PostList posts={data.posts} view={view} onDone={handleDone} />}
    </div>
  );
}

function PostList({ posts, view, onDone }) {
  if (posts.length === 0) {
    return (
      <p className="info-message">
        {view === "open" ? "No reports to review." : "No posts have been removed."}
      </p>
    );
  }

  return (
    <ul className="order-list">
      {posts.map((post) => (
        // A question and an answer can have the same id, so the key uses both.
        <li key={`${post.type}-${post.id}`}>
          <ReportedPost post={post} view={view} onDone={onDone} />
        </li>
      ))}
    </ul>
  );
}

// One reported or removed post: what it is, what it says, who wrote it, the
// reasons people gave, and the buttons for this list.
function ReportedPost({ post, view, onDone }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const kind = post.type === "question" ? "Question" : "Answer";
  // The server's route uses "questions" / "answers".
  const postPath = `/api/admin/discussion/reports/${post.type}s/${post.id}`;

  async function act(action, doneText) {
    setBusy(true);
    setError("");
    try {
      await api(`${postPath}/${action}`, { method: "POST" });
      onDone(doneText);
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  const reportCount =
    post.open_report_count === 1 ? "1 report" : `${post.open_report_count} reports`;
  // Reports without a reason aren't in `reasons`.
  const withoutReason = post.open_report_count - post.reasons.length;

  return (
    <article className="account-section post reported-post">
      <div className="order-card-top">
        <strong>
          {kind} by {post.author_username}
        </strong>
        {view === "open" ? (
          <span className="status-badge status-badge-cancelled">{reportCount}</span>
        ) : (
          <span className="status-badge">Removed {formatDateTime(post.removed_at)}</span>
        )}
      </div>

      <p className="hint">
        {post.type === "answer" ? "Answer to " : ""}
        {/* Removed posts aren't on the board, so the link would only find "not found". */}
        {view === "open" ? (
          <Link to={`/discussion/${post.question_id}`}>{post.question_title}</Link>
        ) : (
          <span>"{post.question_title}"</span>
        )}
        {" · "}Posted {formatDateTime(post.created_at)}
      </p>

      <p className="post-body reported-post-body">{post.body}</p>

      {view === "open" && (
        <div className="report-reasons">
          <strong>Reasons given</strong>
          <ul>
            {post.reasons.map((reason, i) => (
              <li key={i}>{reason}</li>
            ))}
            {withoutReason > 0 && (
              <li className="hint">
                {withoutReason === 1 ? "1 report" : `${withoutReason} reports`} with no reason
              </li>
            )}
          </ul>
        </div>
      )}

      {error && <p className="error-message">{error}</p>}
      <div className="form-actions">
        {view === "open" ? (
          <>
            <button
              type="button"
              className="btn btn-danger"
              disabled={busy}
              onClick={() => act("remove", `${kind} removed. It's hidden from the board.`)}
            >
              Remove {kind.toLowerCase()}
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              disabled={busy}
              onClick={() => act("dismiss", `Reports dismissed. The ${kind.toLowerCase()} stays on the board.`)}
            >
              Dismiss reports
            </button>
          </>
        ) : (
          <button
            type="button"
            className="btn btn-secondary"
            disabled={busy}
            onClick={() => act("restore", `${kind} restored. It's back on the board.`)}
          >
            Restore {kind.toLowerCase()}
          </button>
        )}
      </div>
    </article>
  );
}

export default AdminReports;
