import pool from "../db/connection.js";

// All the SQL for the Expert Advice board: questions, answers, upvotes and
// reports (tables from migration 008). Posts an admin removed (removed_at set)
// never show on the board; the admin routes are the only ones that see them.

// The badge shown next to an author's name, worked out from their account:
//   "staff"  - employees and admins
//   "expert" - customers whose account type an admin set to business or city
//   NULL     - everyone else (personal accounts)
// "authors" is the name the queries below give the users table.
const AUTHOR_BADGE = `
  CASE
    WHEN authors.role IN ('employee', 'admin') THEN 'staff'
    WHEN authors.account_type IN ('business', 'city') THEN 'expert'
  END AS author_badge`;

// ---------- Questions ----------

// Every question on the board, newest first, with its number of answers
// (removed answers aren't counted).
export async function listQuestions() {
  const result = await pool.query(
    `SELECT questions.id, questions.title, questions.created_at,
            authors.username AS author_username, ${AUTHOR_BADGE},
            (SELECT COUNT(*)::INTEGER FROM answers
             WHERE answers.question_id = questions.id
               AND answers.removed_at IS NULL) AS answer_count
     FROM questions
     JOIN users AS authors ON questions.user_id = authors.id
     WHERE questions.removed_at IS NULL
     ORDER BY questions.created_at DESC, questions.id DESC`
  );
  return result.rows;
}

// One question on the board, or null if it doesn't exist or was removed.
// viewerId is the logged-in user's id, or null for a guest: it fills in
// is_mine (they wrote it) and reported_by_me.
export async function findQuestion(questionId, viewerId) {
  const result = await pool.query(
    `SELECT questions.id, questions.title, questions.body, questions.created_at,
            authors.username AS author_username, ${AUTHOR_BADGE},
            (questions.user_id = $2) IS TRUE AS is_mine,
            EXISTS (SELECT 1 FROM reports
                    WHERE reports.question_id = questions.id
                      AND reports.reporter_id = $2) AS reported_by_me
     FROM questions
     JOIN users AS authors ON questions.user_id = authors.id
     WHERE questions.id = $1 AND questions.removed_at IS NULL`,
    [questionId, viewerId]
  );
  return result.rows[0] || null;
}

// Adds a question and returns its id.
export async function createQuestion(userId, title, body) {
  const result = await pool.query(
    `INSERT INTO questions (user_id, title, body)
     VALUES ($1, $2, $3)
     RETURNING id`,
    [userId, title, body]
  );
  return result.rows[0].id;
}

// The owner of a question and whether it was removed, for the checks before
// deleting or reporting it. null if there's no such question.
export async function findQuestionOwner(questionId) {
  const result = await pool.query(
    "SELECT user_id, removed_at FROM questions WHERE id = $1",
    [questionId]
  );
  return result.rows[0] || null;
}

// Deletes a question for good, with its answers, votes and reports (the
// foreign keys cascade). Only its author does this; admins remove instead.
export async function deleteQuestion(questionId) {
  await pool.query("DELETE FROM questions WHERE id = $1", [questionId]);
}

// ---------- Answers ----------

// The answers to one question, most upvotes first, then oldest first.
// viewerId (null for a guest) fills in is_mine, upvoted_by_me and reported_by_me.
export async function listAnswers(questionId, viewerId) {
  const result = await pool.query(
    `SELECT answers.id, answers.body, answers.created_at,
            authors.username AS author_username, ${AUTHOR_BADGE},
            (SELECT COUNT(*)::INTEGER FROM answer_votes
             WHERE answer_votes.answer_id = answers.id) AS upvotes,
            (answers.user_id = $2) IS TRUE AS is_mine,
            EXISTS (SELECT 1 FROM answer_votes
                    WHERE answer_votes.answer_id = answers.id
                      AND answer_votes.user_id = $2) AS upvoted_by_me,
            EXISTS (SELECT 1 FROM reports
                    WHERE reports.answer_id = answers.id
                      AND reports.reporter_id = $2) AS reported_by_me
     FROM answers
     JOIN users AS authors ON answers.user_id = authors.id
     WHERE answers.question_id = $1 AND answers.removed_at IS NULL
     ORDER BY upvotes DESC, answers.created_at, answers.id`,
    [questionId, viewerId]
  );
  return result.rows;
}

// Adds an answer and returns its id.
export async function createAnswer(questionId, userId, body) {
  const result = await pool.query(
    `INSERT INTO answers (question_id, user_id, body)
     VALUES ($1, $2, $3)
     RETURNING id`,
    [questionId, userId, body]
  );
  return result.rows[0].id;
}

// The owner of an answer, and whether it (or its question) was removed, for
// the checks before deleting, upvoting or reporting it. null if there's no
// such answer.
export async function findAnswerOwner(answerId) {
  const result = await pool.query(
    `SELECT answers.user_id, answers.question_id,
            (answers.removed_at IS NOT NULL
             OR questions.removed_at IS NOT NULL) AS hidden
     FROM answers
     JOIN questions ON answers.question_id = questions.id
     WHERE answers.id = $1`,
    [answerId]
  );
  return result.rows[0] || null;
}

// Deletes an answer for good, with its votes and reports. Only its author
// does this; admins remove instead.
export async function deleteAnswer(answerId) {
  await pool.query("DELETE FROM answers WHERE id = $1", [answerId]);
}

// ---------- Upvotes ----------

// Adds the user's upvote. Upvoting twice changes nothing: ON CONFLICT DO
// NOTHING skips the insert when the (answer, user) row already exists.
export async function addVote(answerId, userId) {
  await pool.query(
    `INSERT INTO answer_votes (answer_id, user_id)
     VALUES ($1, $2)
     ON CONFLICT DO NOTHING`,
    [answerId, userId]
  );
}

// Takes back the user's upvote, if they had one.
export async function removeVote(answerId, userId) {
  await pool.query(
    "DELETE FROM answer_votes WHERE answer_id = $1 AND user_id = $2",
    [answerId, userId]
  );
}

// An answer's number of upvotes.
export async function countVotes(answerId) {
  const result = await pool.query(
    "SELECT COUNT(*)::INTEGER AS upvotes FROM answer_votes WHERE answer_id = $1",
    [answerId]
  );
  return result.rows[0].upvotes;
}

// ---------- Reports ----------

// Reports a question or an answer: pass exactly one of questionId / answerId
// (the other null). Returns false if this user already reported it: the
// unique indexes from migration 008 make the insert skip in that case.
export async function createReport(reporterId, { questionId, answerId }, reason) {
  const result = await pool.query(
    `INSERT INTO reports (reporter_id, question_id, answer_id, reason)
     VALUES ($1, $2, $3, $4)
     ON CONFLICT DO NOTHING`,
    [reporterId, questionId, answerId, reason]
  );
  return result.rowCount > 0;
}

// ---------- Admin: reported and removed posts ----------

// The two kinds of post an admin can remove: which table holds it and which
// reports column points at it. Table and column names can't be $1 parameters,
// so the admin functions below pick them from this fixed list; the "type"
// they get ("question" or "answer") is checked by the controller first, and
// is never put into SQL itself.
const POST_TYPES = {
  question: { table: "questions", reportColumn: "question_id" },
  answer: { table: "answers", reportColumn: "answer_id" },
};

// The posts for the admin Reports page. view is:
//   "open"    - posts with at least one report still waiting, newest report first
//   "removed" - posts an admin removed, most recently removed first
// Each row is a question or an answer (type), with the question it belongs to,
// its author, how many reports are waiting, and the reasons people gave.
// Answers to a removed question aren't listed (they're hidden with it).
// FILTER (WHERE ...) makes COUNT, array_agg and MAX look only at open reports.
export async function listPostsForAdmin(view) {
  const result = await pool.query(
    `SELECT * FROM (
       SELECT 'question' AS type, questions.id, questions.id AS question_id,
              questions.title AS question_title, questions.body,
              questions.created_at, questions.removed_at,
              authors.username AS author_username,
              COUNT(reports.id) FILTER (WHERE reports.resolved_at IS NULL)::INTEGER
                AS open_report_count,
              COALESCE(array_remove(
                array_agg(reports.reason ORDER BY reports.created_at)
                  FILTER (WHERE reports.resolved_at IS NULL), NULL), '{}') AS reasons,
              MAX(reports.created_at) FILTER (WHERE reports.resolved_at IS NULL)
                AS last_reported_at
       FROM questions
       JOIN users AS authors ON questions.user_id = authors.id
       LEFT JOIN reports ON reports.question_id = questions.id
       GROUP BY questions.id, authors.username

       UNION ALL

       SELECT 'answer', answers.id, answers.question_id,
              questions.title, answers.body,
              answers.created_at, answers.removed_at,
              authors.username,
              COUNT(reports.id) FILTER (WHERE reports.resolved_at IS NULL)::INTEGER,
              COALESCE(array_remove(
                array_agg(reports.reason ORDER BY reports.created_at)
                  FILTER (WHERE reports.resolved_at IS NULL), NULL), '{}'),
              MAX(reports.created_at) FILTER (WHERE reports.resolved_at IS NULL)
       FROM answers
       JOIN questions ON answers.question_id = questions.id
       JOIN users AS authors ON answers.user_id = authors.id
       LEFT JOIN reports ON reports.answer_id = answers.id
       -- Answers to a removed question are hidden along with it, so they're
       -- left out here too until the question is restored.
       WHERE questions.removed_at IS NULL
       GROUP BY answers.id, questions.title, authors.username
     ) AS posts
     WHERE ($1 = 'open' AND open_report_count > 0)
        OR ($1 = 'removed' AND removed_at IS NOT NULL)
     ORDER BY CASE WHEN $1 = 'removed' THEN removed_at ELSE last_reported_at END DESC,
              type, id`,
    [view]
  );
  return result.rows;
}

// Whether a question or answer exists and whether it's removed: { removed }
// or null if there's no such post.
export async function findPost(type, postId) {
  const { table } = POST_TYPES[type];
  const result = await pool.query(
    `SELECT removed_at IS NOT NULL AS removed FROM ${table} WHERE id = $1`,
    [postId]
  );
  return result.rows[0] || null;
}

// Removes a post from the board (it stays in the database) and resolves its
// waiting reports, in one transaction so the two always happen together.
export async function removePost(type, postId, adminId) {
  const { table, reportColumn } = POST_TYPES[type];
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await client.query(
      `UPDATE ${table} SET removed_at = NOW(), removed_by = $2
       WHERE id = $1 AND removed_at IS NULL`,
      [postId, adminId]
    );
    await client.query(
      `UPDATE reports SET resolved_at = NOW(), resolved_by = $2
       WHERE ${reportColumn} = $1 AND resolved_at IS NULL`,
      [postId, adminId]
    );
    await client.query("COMMIT");
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
  }
}

// Puts a removed post back on the board. Its old reports stay resolved.
export async function restorePost(type, postId) {
  const { table } = POST_TYPES[type];
  await pool.query(
    `UPDATE ${table} SET removed_at = NULL, removed_by = NULL WHERE id = $1`,
    [postId]
  );
}

// Dismisses a post's waiting reports and leaves the post on the board.
// Returns how many reports were dismissed.
export async function dismissReports(type, postId, adminId) {
  const { reportColumn } = POST_TYPES[type];
  const result = await pool.query(
    `UPDATE reports SET resolved_at = NOW(), resolved_by = $2
     WHERE ${reportColumn} = $1 AND resolved_at IS NULL`,
    [postId, adminId]
  );
  return result.rowCount;
}
