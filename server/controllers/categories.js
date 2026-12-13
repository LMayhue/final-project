import express from "express";
import {
  listCategories,
  findCategoryById,
  listItemsInCategory,
} from "../models/catalog.js";
import { parseId } from "../utils/ids.js";

const router = express.Router();

// The catalog is public: guests can browse it without logging in.

// GET /api/categories
// Every category, in display order.
router.get("/", async (req, res) => {
  try {
    const categories = await listCategories();
    res.json({ categories });
  } catch (err) {
    console.error("List categories error:", err);
    res.status(500).json({ error: "Server error." });
  }
});

// GET /api/categories/:id/items
// The category plus the items in it that can be ordered.
router.get("/:id/items", async (req, res) => {
  const id = parseId(req.params.id);
  if (!id) {
    return res.status(400).json({ error: "Invalid category id." });
  }

  try {
    const category = await findCategoryById(id);
    if (!category) {
      return res.status(404).json({ error: "Category not found." });
    }

    const items = await listItemsInCategory(id);
    res.json({ category, items });
  } catch (err) {
    console.error("List category items error:", err);
    res.status(500).json({ error: "Server error." });
  }
});

export default router;
