import express from "express";
import { requireAdmin } from "../middleware/auth.js";
import {
  listPostsForAdmin,
  findPost,
  removePost,
  restorePost,
  dismissReports,
} from "../models/board.js";
import { parseId } from "../utils/ids.js";

const router = express.Router();

// Mounted at /api/admin/discussion/reports: admins handle reported posts on
// the Expert Advice board. Removing a post hides it from the board but keeps
// it in the database, so it can be restored. Admin only.
router.use(requireAdmin);

const VIEWS = ["open", "removed"];

// The URL says "questions" or "answers"; the model wants "question" / "answer".
const POST_TYPES = { questions: "question", answers: "answer" };

// Checks the post type and id in the URL and finds the post. Returns
// { type, id, removed }, or sends a 400 / 404 response and returns null.
async function findPostOrRespond(req, res) {
  const type = POST_TYPES[req.params.type];
  if (!type) {
    res.status(404).json({ error: "Not found." });
    return null;
  }
  const postId = parseId(req.params.id);
  if (!postId) {
    res.status(400).json({ error: `Invalid ${type} id.` });
    return null;
  }
  const post = await findPost(type, postId);
  if (!post) {
    const label = type === "question" ? "Question" : "Answer";
    res.status(404).json({ error: `${label} not found.` });
    return null;
  }
  return { type, id: postId, removed: post.removed };
}

// GET /api/admin/discussion/reports?view=open|removed
// "open" (the default): posts with reports still waiting, newest report first.
// "removed": posts an admin removed, so they can be restored.
router.get("/", async (req, res) => {
  const view = req.query.view || "open";
  if (!VIEWS.includes(view)) {
    return res.status(400).json({ error: `View must be one of: ${VIEWS.join(", ")}.` });
  }

  try {
    const posts = await listPostsForAdmin(view);
    res.json({ posts });
  } catch (err) {
    console.error("List reports error:", err);
    res.status(500).json({ error: "Server error." });
  }
});

// POST /api/admin/discussion/reports/:type/:id/remove   (type: questions or answers)
// Hides the post from the board and resolves its waiting reports. A removed
// question hides its answers too. Admins can remove any post, reported or not.
router.post("/:type/:id/remove", async (req, res) => {
  try {
    const post = await findPostOrRespond(req, res);
    if (!post) return;
    if (post.removed) {
      return res.status(400).json({ error: `This ${post.type} is already removed.` });
    }

    await removePost(post.type, post.id, req.user.id);
    res.json({ removed: true });
  } catch (err) {
    console.error("Remove post error:", err);
    res.status(500).json({ error: "Server error." });
  }
});

// POST /api/admin/discussion/reports/:type/:id/restore
// Puts a removed post back on the board.
router.post("/:type/:id/restore", async (req, res) => {
  try {
    const post = await findPostOrRespond(req, res);
    if (!post) return;
    if (!post.removed) {
      return res.status(400).json({ error: `This ${post.type} isn't removed.` });
    }

    await restorePost(post.type, post.id);
    res.json({ removed: false });
  } catch (err) {
    console.error("Restore post error:", err);
    res.status(500).json({ error: "Server error." });
  }
});

// POST /api/admin/discussion/reports/:type/:id/dismiss
// Dismisses the post's waiting reports and leaves it on the board.
router.post("/:type/:id/dismiss", async (req, res) => {
  try {
    const post = await findPostOrRespond(req, res);
    if (!post) return;

    const dismissed = await dismissReports(post.type, post.id, req.user.id);
    if (dismissed === 0) {
      return res.status(400).json({ error: `This ${post.type} has no reports waiting.` });
    }
    res.json({ dismissed });
  } catch (err) {
    console.error("Dismiss reports error:", err);
    res.status(500).json({ error: "Server error." });
  }
});

export default router;
