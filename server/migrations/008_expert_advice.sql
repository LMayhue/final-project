-- Expert Advice: a board where users ask questions and others answer them.
-- Anyone can read it; asking, answering, upvoting and reporting need a login.
--
-- Deleting an account deletes its questions, answers, votes and reports
-- (ON DELETE CASCADE), the same way it deletes the account's orders.
-- Deleting a question deletes its answers, and their votes and reports.

CREATE TABLE questions (
  id          SERIAL PRIMARY KEY,
  user_id     INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title       TEXT NOT NULL CHECK (char_length(title) BETWEEN 1 AND 150),
  body        TEXT NOT NULL CHECK (char_length(body) BETWEEN 1 AND 2000),
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  -- Set when an admin removes the question. It's hidden from the board but
  -- kept, so an admin can restore it.
  removed_at  TIMESTAMPTZ,
  removed_by  INTEGER REFERENCES users(id) ON DELETE SET NULL
);

CREATE INDEX questions_created_at_idx ON questions (created_at);

CREATE TABLE answers (
  id           SERIAL PRIMARY KEY,
  question_id  INTEGER NOT NULL REFERENCES questions(id) ON DELETE CASCADE,
  user_id      INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  body         TEXT NOT NULL CHECK (char_length(body) BETWEEN 1 AND 2000),
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  removed_at   TIMESTAMPTZ,                                   -- same as on questions
  removed_by   INTEGER REFERENCES users(id) ON DELETE SET NULL
);

CREATE INDEX answers_question_id_idx ON answers (question_id);

-- Upvotes on answers. The primary key allows one vote per person per answer.
CREATE TABLE answer_votes (
  answer_id   INTEGER NOT NULL REFERENCES answers(id) ON DELETE CASCADE,
  user_id     INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (answer_id, user_id)
);

-- Reports on a question or an answer: each row is about exactly one of them.
-- An admin resolves a report by removing the post or by dismissing the report.
CREATE TABLE reports (
  id           SERIAL PRIMARY KEY,
  reporter_id  INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  question_id  INTEGER REFERENCES questions(id) ON DELETE CASCADE,
  answer_id    INTEGER REFERENCES answers(id) ON DELETE CASCADE,
  reason       TEXT CHECK (char_length(reason) <= 300),      -- optional
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  resolved_at  TIMESTAMPTZ,                                   -- NULL = still waiting for an admin
  resolved_by  INTEGER REFERENCES users(id) ON DELETE SET NULL,

  -- num_nonnulls counts the arguments that aren't NULL: exactly one is set.
  CONSTRAINT report_has_one_post CHECK (num_nonnulls(question_id, answer_id) = 1)
);

-- Each person can report a given question or answer only once. These are
-- "partial" indexes: each one only covers the rows its WHERE matches.
CREATE UNIQUE INDEX reports_one_per_question_idx
  ON reports (reporter_id, question_id) WHERE question_id IS NOT NULL;
CREATE UNIQUE INDEX reports_one_per_answer_idx
  ON reports (reporter_id, answer_id) WHERE answer_id IS NOT NULL;

-- The admin Reports page lists the reports still waiting.
CREATE INDEX reports_open_idx ON reports (created_at) WHERE resolved_at IS NULL;
