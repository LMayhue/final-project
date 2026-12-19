import express from "express";
import { requireAdmin } from "../middleware/auth.js";
import {
  listAllCategories,
  findCategory,
  categoryNameTaken,
  createCategory,
  renameCategory,
  setCategoryActive,
  moveCategory,
  listItemsForAdmin,
} from "../models/adminCatalog.js";
import { parseId } from "../utils/ids.js";
import { readRequiredText } from "../utils/postText.js";

const router = express.Router();

// Mounted at /api/admin/catalog/categories: the catalog editor's categories.
// Categories are hidden, never deleted (hiding one hides everything in it from
// customers). Admin only.
router.use(requireAdmin);

// Longest category name, in characters (the same as migration 011).
const MAX_NAME_LENGTH = 50;

// Checks a category name from the request body. Returns { value } (trimmed)
// or { error }. Also refuses a name another category has, ignoring case;
// exceptId is the category being renamed (null when adding one).
async function checkCategoryName(input, exceptId) {
  const name = readRequiredText(input, "A category name", MAX_NAME_LENGTH);
  if (name.error) return name;
  if (await categoryNameTaken(name.value, exceptId)) {
    return { error: `There's already a category called "${name.value}".` };
  }
  return name;
}

// Finds the category named in the URL. Returns it, or sends a 400 / 404
// response and returns null.
async function findCategoryOrRespond(req, res) {
  const categoryId = parseId(req.params.id);
  if (!categoryId) {
    res.status(400).json({ error: "Invalid category id." });
    return null;
  }
  const category = await findCategory(categoryId);
  if (!category) {
    res.status(404).json({ error: "Category not found." });
    return null;
  }
  return category;
}

// GET /api/admin/catalog/categories
// Every category, hidden ones included, in display order, each with
// item_count (hidden items included).
router.get("/", async (req, res) => {
  try {
    res.json({ categories: await listAllCategories() });
  } catch (err) {
    console.error("List categories (admin) error:", err);
    res.status(500).json({ error: "Server error." });
  }
});

// POST /api/admin/catalog/categories
// Body: { name }. Adds a category at the end of the list. Returns 201 { category }.
router.post("/", async (req, res) => {
  try {
    const name = await checkCategoryName(req.body.name, null);
    if (name.error) {
      return res.status(400).json({ error: name.error });
    }
    const id = await createCategory(name.value);
    res.status(201).json({ category: await findCategory(id) });
  } catch (err) {
    console.error("Create category error:", err);
    res.status(500).json({ error: "Server error." });
  }
});

// GET /api/admin/catalog/categories/:id
// The category and every item in it, hidden ones included, in display order.
router.get("/:id", async (req, res) => {
  try {
    const category = await findCategoryOrRespond(req, res);
    if (!category) return;
    res.json({ category, items: await listItemsForAdmin(category.id) });
  } catch (err) {
    console.error("Get category (admin) error:", err);
    res.status(500).json({ error: "Server error." });
  }
});

// PATCH /api/admin/catalog/categories/:id
// Body: any of { name, active }. Renames the category and/or hides it
// (active: false) or shows it again (active: true). Returns { category }.
router.patch("/:id", async (req, res) => {
  const body = req.body;
  if (!("name" in body) && !("active" in body)) {
    return res.status(400).json({ error: "Send a name or active to change." });
  }
  if ("active" in body && typeof body.active !== "boolean") {
    return res.status(400).json({ error: "active must be true or false." });
  }

  try {
    const category = await findCategoryOrRespond(req, res);
    if (!category) return;

    if ("name" in body) {
      const name = await checkCategoryName(body.name, category.id);
      if (name.error) {
        return res.status(400).json({ error: name.error });
      }
      await renameCategory(category.id, name.value);
    }
    if ("active" in body) {
      await setCategoryActive(category.id, body.active);
    }
    res.json({ category: await findCategory(category.id) });
  } catch (err) {
    console.error("Update category error:", err);
    res.status(500).json({ error: "Server error." });
  }
});

// POST /api/admin/catalog/categories/:id/move
// Body: { direction: "up" | "down" }. Moves the category one place. Already at
// that end -> 400. Returns the whole list in its new order.
router.post("/:id/move", async (req, res) => {
  const direction = req.body.direction;
  if (direction !== "up" && direction !== "down") {
    return res.status(400).json({ error: 'direction must be "up" or "down".' });
  }

  try {
    const category = await findCategoryOrRespond(req, res);
    if (!category) return;

    if (!(await moveCategory(category.id, direction))) {
      return res.status(400).json({
        error: `${category.name} is already at the ${direction === "up" ? "top" : "bottom"}.`,
      });
    }
    res.json({ categories: await listAllCategories() });
  } catch (err) {
    console.error("Move category error:", err);
    res.status(500).json({ error: "Server error." });
  }
});

export default router;
