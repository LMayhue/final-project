import express from "express";
import { findItemById, listVariantsForItem, listLengthsForItem } from "../models/catalog.js";
import { parseId } from "../utils/ids.js";

const router = express.Router();

// GET /api/items/:id
// One item with its orderable variants (sizes) and, for pipe, its stock
// lengths and whether it can be cut to length (public, like the rest of the
// catalog).
router.get("/:id", async (req, res) => {
  const id = parseId(req.params.id);
  if (!id) {
    return res.status(400).json({ error: "Invalid item id." });
  }

  try {
    const item = await findItemById(id);
    if (!item) {
      return res.status(404).json({ error: "Item not found." });
    }

    const variants = await listVariantsForItem(id);
    const lengths = await listLengthsForItem(id);
    res.json({ item: { ...item, variants, lengths } });
  } catch (err) {
    console.error("Get item error:", err);
    res.status(500).json({ error: "Server error." });
  }
});

export default router;
