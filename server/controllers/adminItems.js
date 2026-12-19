import express from "express";
import { requireAdmin } from "../middleware/auth.js";
import {
  findCategory,
  listItemsForAdmin,
  findItemForAdmin,
  itemNameTaken,
  createItem,
  renameItem,
  setItemActive,
  setItemCutToLength,
  moveItemToCategory,
  moveItem,
  setItemImage,
  listVariantsForAdmin,
  listLengthsForAdmin,
  listSizeCodes,
} from "../models/adminCatalog.js";
import { parseId } from "../utils/ids.js";
import { readRequiredText } from "../utils/postText.js";
import {
  MAX_IMAGE_BYTES,
  IMAGE_TYPES,
  detectImageType,
  saveItemImage,
  deleteUploadedImage,
} from "../utils/itemImages.js";

const router = express.Router();

// Mounted at /api/admin/catalog/items: the catalog editor's items, and their
// pictures. Items are hidden, never deleted, since old orders point to them.
// Their sizes and stock lengths have their own routes (controllers/adminVariants.js
// and adminLengths.js). Admin only.
router.use(requireAdmin);

// Longest item name, in characters (the same as migration 011).
const MAX_NAME_LENGTH = 100;

// Checks an item name from the request body. Returns { value } (trimmed) or
// { error }. Also refuses a name another item in the same category has,
// ignoring case; exceptId is the item being renamed or moved (null when adding).
async function checkItemName(input, categoryId, exceptId) {
  const name = readRequiredText(input, "An item name", MAX_NAME_LENGTH);
  if (name.error) return name;
  if (await itemNameTaken(categoryId, name.value, exceptId)) {
    return { error: `That category already has an item called "${name.value}".` };
  }
  return name;
}

// Finds the category a request body names (category_id). Returns { category }
// or { error }.
async function readCategory(value) {
  const categoryId = Number.isInteger(value) ? parseId(String(value)) : null;
  if (!categoryId) {
    return { error: "Please choose a category." };
  }
  const category = await findCategory(categoryId);
  if (!category) {
    return { error: "That category doesn't exist." };
  }
  return { category };
}

// Finds the item named in the URL. Returns it, or sends a 400 / 404 response
// and returns null.
async function findItemOrRespond(req, res) {
  const itemId = parseId(req.params.id);
  if (!itemId) {
    res.status(400).json({ error: "Invalid item id." });
    return null;
  }
  const item = await findItemForAdmin(itemId);
  if (!item) {
    res.status(404).json({ error: "Item not found." });
    return null;
  }
  return item;
}

// POST /api/admin/catalog/items
// Body: { category_id, name }. Adds an item at the end of the category.
// It has no sizes yet, so customers don't see it until one is added.
// Returns 201 { item }.
router.post("/", async (req, res) => {
  try {
    const found = await readCategory(req.body.category_id);
    if (found.error) {
      return res.status(400).json({ error: found.error });
    }
    const name = await checkItemName(req.body.name, found.category.id, null);
    if (name.error) {
      return res.status(400).json({ error: name.error });
    }
    const id = await createItem(found.category.id, name.value);
    res.status(201).json({ item: await findItemForAdmin(id) });
  } catch (err) {
    console.error("Create item error:", err);
    res.status(500).json({ error: "Server error." });
  }
});

// GET /api/admin/catalog/items/:id
// The item with every size and stock length, hidden ones included, plus the
// size codes for the Size 1 / Size 2 menus.
router.get("/:id", async (req, res) => {
  try {
    const item = await findItemOrRespond(req, res);
    if (!item) return;
    const variants = await listVariantsForAdmin(item.id);
    const lengths = await listLengthsForAdmin(item.id);
    res.json({ item: { ...item, variants, lengths }, size_codes: await listSizeCodes() });
  } catch (err) {
    console.error("Get item (admin) error:", err);
    res.status(500).json({ error: "Server error." });
  }
});

// PATCH /api/admin/catalog/items/:id
// Body: any of { name, category_id, active, allows_custom_length }. Renames
// the item, moves it to another category (at the end of its list), hides or
// shows it, and/or sets whether it can be cut to length (pipe).
// Returns { item }.
router.patch("/:id", async (req, res) => {
  const body = req.body;
  const fields = ["name", "category_id", "active", "allows_custom_length"];
  if (!fields.some((field) => field in body)) {
    return res.status(400).json({ error: `Send one of ${fields.join(", ")} to change.` });
  }
  for (const field of ["active", "allows_custom_length"]) {
    if (field in body && typeof body[field] !== "boolean") {
      return res.status(400).json({ error: `${field} must be true or false.` });
    }
  }

  try {
    const item = await findItemOrRespond(req, res);
    if (!item) return;

    // Check everything before changing anything.
    let newCategoryId = item.category_id;
    if ("category_id" in body) {
      const found = await readCategory(body.category_id);
      if (found.error) {
        return res.status(400).json({ error: found.error });
      }
      newCategoryId = found.category.id;
    }
    // The name (new or current) must be free in the category it ends up in.
    const name = await checkItemName("name" in body ? body.name : item.name, newCategoryId, item.id);
    if (name.error) {
      return res.status(400).json({ error: name.error });
    }

    if ("name" in body) {
      await renameItem(item.id, name.value);
    }
    if (newCategoryId !== item.category_id) {
      await moveItemToCategory(item.id, newCategoryId);
    }
    if ("active" in body) {
      await setItemActive(item.id, body.active);
    }
    if ("allows_custom_length" in body) {
      await setItemCutToLength(item.id, body.allows_custom_length);
    }
    res.json({ item: await findItemForAdmin(item.id) });
  } catch (err) {
    console.error("Update item error:", err);
    res.status(500).json({ error: "Server error." });
  }
});

// POST /api/admin/catalog/items/:id/move
// Body: { direction: "up" | "down" }. Moves the item one place within its
// category. Already at that end -> 400. Returns the category's items in
// their new order.
router.post("/:id/move", async (req, res) => {
  const direction = req.body.direction;
  if (direction !== "up" && direction !== "down") {
    return res.status(400).json({ error: 'direction must be "up" or "down".' });
  }

  try {
    const item = await findItemOrRespond(req, res);
    if (!item) return;

    if (!(await moveItem(item, direction))) {
      return res.status(400).json({
        error: `${item.name} is already at the ${direction === "up" ? "top" : "bottom"}.`,
      });
    }
    res.json({ items: await listItemsForAdmin(item.category_id) });
  } catch (err) {
    console.error("Move item error:", err);
    res.status(500).json({ error: "Server error." });
  }
});

// PUT /api/admin/catalog/items/:id/image
// The body is the picture file itself (not JSON), sent with its Content-Type:
// image/jpeg, image/png or image/webp, at most 5 MB. express.raw() reads it
// into a Buffer. The server checks the file's first bytes to be sure it really
// is one of those types, saves it in client/public/images/items/ under a new
// name, and deletes the item's old uploaded picture. Returns { item }.
router.put(
  "/:id/image",
  express.raw({ type: IMAGE_TYPES, limit: MAX_IMAGE_BYTES }),
  async (req, res) => {
    try {
      const item = await findItemOrRespond(req, res);
      if (!item) return;

      // req.body is a Buffer only when the Content-Type was one of IMAGE_TYPES.
      const bytes = Buffer.isBuffer(req.body) ? req.body : null;
      const extension = bytes && bytes.length > 0 ? detectImageType(bytes) : null;
      if (!extension) {
        return res.status(400).json({ error: "Please choose a JPEG, PNG or WebP picture." });
      }

      const fileName = await saveItemImage(item.id, bytes, extension);
      await setItemImage(item.id, fileName);
      await deleteUploadedImage(item.image_file);
      res.json({ item: await findItemForAdmin(item.id) });
    } catch (err) {
      console.error("Upload item picture error:", err);
      res.status(500).json({ error: "Server error." });
    }
  }
);

// DELETE /api/admin/catalog/items/:id/image
// Removes the item's picture (the page shows "No picture yet" again), and
// deletes the file if the app uploaded it. Returns { item }.
router.delete("/:id/image", async (req, res) => {
  try {
    const item = await findItemOrRespond(req, res);
    if (!item) return;
    if (!item.image_file) {
      return res.status(400).json({ error: "This item has no picture." });
    }
    await setItemImage(item.id, null);
    await deleteUploadedImage(item.image_file);
    res.json({ item: await findItemForAdmin(item.id) });
  } catch (err) {
    console.error("Remove item picture error:", err);
    res.status(500).json({ error: "Server error." });
  }
});

export default router;
