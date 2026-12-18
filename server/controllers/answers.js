import express from "express";
import { requireAuth } from "../middleware/auth.js";
import {
  findAnswerOwner,
  deleteAnswer,
  addVote,
  removeVote,
  countVotes,
  createReport,
} from "../models/board.js";
import { readReason } from "../utils/postText.js";
import { parseId } from "../utils/ids.js";

const router = express.Router();

// Mounted at /api/discussion/answers: things done to one answer on the
// Expert Advice board. All of them need a login. (Answers are read with their
// question at GET /api/discussion/:id, and posted at
// POST /api/discussion/:id/answers.) server.js mounts this router before the
// questions one, so "answers" in the URL isn't taken for a question id.
router.use(requireAuth);

// Finds the answer named in the URL. Returns { id, user_id, question_id }, or
// sends a 400 / 404 response and returns null. An answer an admin removed,
// or one whose question was removed, gets the same 404 as a missing one.
async function findAnswerOrRespond(req, res) {
  const answerId = parseId(req.params.id);
  if (!answerId) {
    res.status(400).json({ error: "Invalid answer id." });
    return null;
  }
  const answer = await findAnswerOwner(answerId);
  if (!answer || answer.hidden) {
    res.status(404).json({ error: "Answer not found." });
    return null;
  }
  return { id: answerId, user_id: answer.user_id, question_id: answer.question_id };
}

// DELETE /api/discussion/answers/:id
// Deletes the user's own answer for good. Someone else's is refused (403);
// admins remove posts instead.
router.delete("/:id", async (req, res) => {
  try {
    const answer = await findAnswerOrRespond(req, res);
    if (!answer) return;
    if (answer.user_id !== req.user.id) {
      return res.status(403).json({ error: "You can only delete your own answers." });
    }

    await deleteAnswer(answer.id);
    res.json({ deleted: true });
  } catch (err) {
    console.error("Delete answer error:", err);
    res.status(500).json({ error: "Server error." });
  }
});

// POST /api/discussion/answers/:id/vote
// Upvotes an answer. Upvoting it again changes nothing. You can't upvote
// your own answer. Returns the new count.
router.post("/:id/vote", async (req, res) => {
  try {
    const answer = await findAnswerOrRespond(req, res);
    if (!answer) return;
    if (answer.user_id === req.user.id) {
      return res.status(400).json({ error: "You can't upvote your own answer." });
    }

    await addVote(answer.id, req.user.id);
    const upvotes = await countVotes(answer.id);
    res.json({ upvotes, upvoted_by_me: true });
  } catch (err) {
    console.error("Upvote error:", err);
    res.status(500).json({ error: "Server error." });
  }
});

// DELETE /api/discussion/answers/:id/vote
// Takes back the user's upvote (nothing happens if they hadn't upvoted).
// Returns the new count.
router.delete("/:id/vote", async (req, res) => {
  try {
    const answer = await findAnswerOrRespond(req, res);
    if (!answer) return;

    await removeVote(answer.id, req.user.id);
    const upvotes = await countVotes(answer.id);
    res.json({ upvotes, upvoted_by_me: false });
  } catch (err) {
    console.error("Remove upvote error:", err);
    res.status(500).json({ error: "Server error." });
  }
});

// POST /api/discussion/answers/:id/report
// Body: { reason? }. Reports an answer to the admins. Each person can report
// an answer once, and not their own.
router.post("/:id/report", async (req, res) => {
  const reason = readReason(req.body.reason);
  if (reason.error) {
    return res.status(400).json({ error: reason.error });
  }

  try {
    const answer = await findAnswerOrRespond(req, res);
    if (!answer) return;
    if (answer.user_id === req.user.id) {
      return res.status(400).json({ error: "You can't report your own answer." });
    }

    const created = await createReport(
      req.user.id,
      { questionId: null, answerId: answer.id },
      reason.value
    );
    if (!created) {
      return res.status(409).json({ error: "You already reported this answer." });
    }
    res.status(201).json({ reported: true });
  } catch (err) {
    console.error("Report answer error:", err);
    res.status(500).json({ error: "Server error." });
  }
});

export default router;
