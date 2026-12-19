import express from "express";
import { requireAdmin } from "../middleware/auth.js";
import {
  findItemForAdmin,
  listLengthsForAdmin,
  findLengthForAdmin,
  lengthLabelTaken,
  createLength,
  renameLength,
  setLengthActive,
  moveLength,
} from "../models/adminCatalog.js";
import { parseId } from "../utils/ids.js";
import { readRequiredText } from "../utils/postText.js";

const router = express.Router();

// Mounted at /api/admin/catalog/lengths: the stock lengths of each item
// (pipe: "100 ft roll", "300 ft roll"). Every size of the item comes in each
// of them. Lengths are hidden, never deleted, since old orders point to them.
// Whether the item can also be cut to length is set on the item
// (PATCH /api/admin/catalog/items/:id). Admin only.
router.use(requireAdmin);

// Longest length label, in characters (the same as migration 012).
const MAX_LABEL_LENGTH = 50;

// Checks a length label from the request body. Returns { value } (trimmed) or
// { error }. Also refuses a label another length of the item has, ignoring
// case; exceptId is the length being renamed (null when adding one).
async function checkLengthLabel(input, itemId, exceptId) {
  const label = readRequiredText(input, "A length", MAX_LABEL_LENGTH);
  if (label.error) return label;
  if (await lengthLabelTaken(itemId, label.value, exceptId)) {
    return { error: `This item already has a length called "${label.value}".` };
  }
  return label;
}

// Finds the length named in the URL. Returns it, or sends a 400 / 404
// response and returns null.
async function findLengthOrRespond(req, res) {
  const lengthId = parseId(req.params.id);
  if (!lengthId) {
    res.status(400).json({ error: "Invalid length id." });
    return null;
  }
  const length = await findLengthForAdmin(lengthId);
  if (!length) {
    res.status(404).json({ error: "Length not found." });
    return null;
  }
  return length;
}

// POST /api/admin/catalog/lengths
// Body: { item_id, label }, e.g. { item_id: 12, label: "300 ft roll" }.
// Adds a length at the end of the item's list. Returns 201 { length }.
router.post("/", async (req, res) => {
  try {
    const itemId = Number.isInteger(req.body.item_id) ? parseId(String(req.body.item_id)) : null;
    const item = itemId ? await findItemForAdmin(itemId) : null;
    if (!item) {
      return res.status(400).json({ error: "That item doesn't exist." });
    }
    const label = await checkLengthLabel(req.body.label, item.id, null);
    if (label.error) {
      return res.status(400).json({ error: label.error });
    }
    const id = await createLength(item.id, label.value);
    res.status(201).json({ length: await findLengthForAdmin(id) });
  } catch (err) {
    console.error("Create length error:", err);
    res.status(500).json({ error: "Server error." });
  }
});

// PATCH /api/admin/catalog/lengths/:id
// Body: any of { label, active }. Renames the length and/or hides it (active:
// false) or shows it again. A new label also shows on old orders, since they
// point to this length. Hiding one makes cart lines at that length
// unavailable. Returns { length }.
router.patch("/:id", async (req, res) => {
  const body = req.body;
  if (!("label" in body) && !("active" in body)) {
    return res.status(400).json({ error: "Send a label or active to change." });
  }
  if ("active" in body && typeof body.active !== "boolean") {
    return res.status(400).json({ error: "active must be true or false." });
  }

  try {
    const length = await findLengthOrRespond(req, res);
    if (!length) return;

    if ("label" in body) {
      const label = await checkLengthLabel(body.label, length.item_id, length.id);
      if (label.error) {
        return res.status(400).json({ error: label.error });
      }
      await renameLength(length.id, label.value);
    }
    if ("active" in body) {
      await setLengthActive(length.id, body.active);
    }
    res.json({ length: await findLengthForAdmin(length.id) });
  } catch (err) {
    console.error("Update length error:", err);
    res.status(500).json({ error: "Server error." });
  }
});

// POST /api/admin/catalog/lengths/:id/move
// Body: { direction: "up" | "down" }. Moves the length one place in its
// item's list. Already at that end -> 400. Returns the item's lengths in
// their new order.
router.post("/:id/move", async (req, res) => {
  const direction = req.body.direction;
  if (direction !== "up" && direction !== "down") {
    return res.status(400).json({ error: 'direction must be "up" or "down".' });
  }

  try {
    const length = await findLengthOrRespond(req, res);
    if (!length) return;

    if (!(await moveLength(length, direction))) {
      return res.status(400).json({
        error: `${length.label} is already at the ${direction === "up" ? "top" : "bottom"}.`,
      });
    }
    res.json({ lengths: await listLengthsForAdmin(length.item_id) });
  } catch (err) {
    console.error("Move length error:", err);
    res.status(500).json({ error: "Server error." });
  }
});

export default router;
