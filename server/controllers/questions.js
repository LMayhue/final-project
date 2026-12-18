import express from "express";
import { requireAuth } from "../middleware/auth.js";
import {
  listQuestions,
  findQuestion,
  createQuestion,
  findQuestionOwner,
  deleteQuestion,
  listAnswers,
  createAnswer,
  createReport,
} from "../models/board.js";
import {
  MAX_TITLE_LENGTH,
  MAX_BODY_LENGTH,
  readRequiredText,
  readReason,
} from "../utils/postText.js";
import { parseId } from "../utils/ids.js";
import { notifyNewAnswer } from "../notifications/notify.js";

const router = express.Router();

// Mounted at /api/discussion: the Expert Advice board. Anyone, guests included,
// can read it. Asking, answering, deleting and reporting need a login
// (requireAuth on those routes). Answers' own routes (delete, upvote, report)
// are in controllers/answers.js; admins remove posts through
// controllers/adminReports.js.
//
// A question an admin removed answers 404 here, the same as a missing one.

// GET /api/discussion
// Every question, newest first, with its author, badge and number of answers.
router.get("/", async (req, res) => {
  try {
    const questions = await listQuestions();
    res.json({ questions });
  } catch (err) {
    console.error("List questions error:", err);
    res.status(500).json({ error: "Server error." });
  }
});

// GET /api/discussion/:id
// One question with its answers, most upvoted first. For a logged-in user,
// is_mine, upvoted_by_me and reported_by_me say what they can still do.
router.get("/:id", async (req, res) => {
  const questionId = parseId(req.params.id);
  if (!questionId) {
    return res.status(400).json({ error: "Invalid question id." });
  }

  const viewerId = req.user ? req.user.id : null;

  try {
    const question = await findQuestion(questionId, viewerId);
    if (!question) {
      return res.status(404).json({ error: "Question not found." });
    }
    const answers = await listAnswers(questionId, viewerId);
    res.json({ question: { ...question, answers } });
  } catch (err) {
    console.error("Get question error:", err);
    res.status(500).json({ error: "Server error." });
  }
});

// POST /api/discussion
// Body: { title, body }. Asks a new question; returns its id.
router.post("/", requireAuth, async (req, res) => {
  const title = readRequiredText(req.body.title, "Title", MAX_TITLE_LENGTH);
  if (title.error) {
    return res.status(400).json({ error: title.error });
  }
  const body = readRequiredText(req.body.body, "Question details", MAX_BODY_LENGTH);
  if (body.error) {
    return res.status(400).json({ error: body.error });
  }

  try {
    const id = await createQuestion(req.user.id, title.value, body.value);
    res.status(201).json({ question: { id } });
  } catch (err) {
    console.error("Create question error:", err);
    res.status(500).json({ error: "Server error." });
  }
});

// DELETE /api/discussion/:id
// Deletes the user's own question for good, with all of its answers.
// Someone else's question is refused (403); admins remove posts instead.
router.delete("/:id", requireAuth, async (req, res) => {
  const questionId = parseId(req.params.id);
  if (!questionId) {
    return res.status(400).json({ error: "Invalid question id." });
  }

  try {
    const question = await findQuestionOwner(questionId);
    if (!question || question.removed_at) {
      return res.status(404).json({ error: "Question not found." });
    }
    if (question.user_id !== req.user.id) {
      return res.status(403).json({ error: "You can only delete your own questions." });
    }

    await deleteQuestion(questionId);
    res.json({ deleted: true });
  } catch (err) {
    console.error("Delete question error:", err);
    res.status(500).json({ error: "Server error." });
  }
});

// POST /api/discussion/:id/answers
// Body: { body }. Answers a question; returns the new answer's id.
router.post("/:id/answers", requireAuth, async (req, res) => {
  const questionId = parseId(req.params.id);
  if (!questionId) {
    return res.status(400).json({ error: "Invalid question id." });
  }
  const body = readRequiredText(req.body.body, "Your answer", MAX_BODY_LENGTH);
  if (body.error) {
    return res.status(400).json({ error: body.error });
  }

  try {
    const question = await findQuestionOwner(questionId);
    if (!question || question.removed_at) {
      return res.status(404).json({ error: "Question not found." });
    }

    const id = await createAnswer(questionId, req.user.id, body.value);
    // Tell the person who asked (errors are only logged).
    await notifyNewAnswer(questionId, req.user);
    res.status(201).json({ answer: { id } });
  } catch (err) {
    console.error("Create answer error:", err);
    res.status(500).json({ error: "Server error." });
  }
});

// POST /api/discussion/:id/report
// Body: { reason? }. Reports a question to the admins. Each person can
// report a question once, and not their own.
router.post("/:id/report", requireAuth, async (req, res) => {
  const questionId = parseId(req.params.id);
  if (!questionId) {
    return res.status(400).json({ error: "Invalid question id." });
  }
  const reason = readReason(req.body.reason);
  if (reason.error) {
    return res.status(400).json({ error: reason.error });
  }

  try {
    const question = await findQuestionOwner(questionId);
    if (!question || question.removed_at) {
      return res.status(404).json({ error: "Question not found." });
    }
    if (question.user_id === req.user.id) {
      return res.status(400).json({ error: "You can't report your own question." });
    }

    const created = await createReport(
      req.user.id,
      { questionId, answerId: null },
      reason.value
    );
    if (!created) {
      return res.status(409).json({ error: "You already reported this question." });
    }
    res.status(201).json({ reported: true });
  } catch (err) {
    console.error("Report question error:", err);
    res.status(500).json({ error: "Server error." });
  }
});

export default router;
