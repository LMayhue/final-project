import express from "express";
import { requireAdmin } from "../middleware/auth.js";
import {
  findItemForAdmin,
  listVariantsForAdmin,
  findVariantForAdmin,
  variantLabelTaken,
  createVariant,
  updateVariant,
  setVariantActive,
  moveVariant,
  sizeCodeExists,
} from "../models/adminCatalog.js";
import { parseId } from "../utils/ids.js";
import { readRequiredText } from "../utils/postText.js";

const router = express.Router();

// Mounted at /api/admin/catalog/variants: the sizes of each item (what the
// customer picks and orders). Sizes are hidden, never deleted, since old
// orders point to them. Admin only.
router.use(requireAdmin);

// Longest size label, in characters (the same as migration 011).
const MAX_LABEL_LENGTH = 100;
// Longest stock length ("20 ft stick"), in characters (migration 012).
const MAX_STOCK_LENGTH = 50;

// Checks a size code from the request body: null (no size), or one of the
// store's size codes (a number such as 0.25 or 3). Returns { value } or { error }.
async function readSizeCode(value, label) {
  if (value === null || value === undefined) {
    return { value: null };
  }
  if (typeof value !== "number" || !(await sizeCodeExists(value))) {
    return { error: `${label} isn't one of the store's size codes.` };
  }
  return { value };
}

// Checks a stock length from the request body: the length a size comes in,
// such as "20 ft stick", or null / "" for none. Returns { value } or { error }.
function readStockLength(value) {
  if (value === null || value === undefined) {
    return { value: null };
  }
  if (typeof value !== "string") {
    return { error: "The stock length must be text, such as 20 ft stick." };
  }
  const trimmed = value.trim();
  if (trimmed === "") {
    return { value: null };
  }
  if (trimmed.length > MAX_STOCK_LENGTH) {
    return { error: `The stock length can be at most ${MAX_STOCK_LENGTH} characters.` };
  }
  return { value: trimmed };
}

// Checks a whole size: the current values (when changing one) with the
// request body's changes on top. Returns { value: { label, sizeCode1,
// sizeCode2, allowsCustomLength, stockLength } } or { error, status }.
//   current: the size being changed, or null when adding one
async function checkVariant(itemId, body, current) {
  const label = readRequiredText(
    "label" in body ? body.label : current?.label,
    "A size label",
    MAX_LABEL_LENGTH
  );
  if (label.error) return { error: label.error };
  if (await variantLabelTaken(itemId, label.value, current ? current.id : null)) {
    return { error: `This item already has a size called "${label.value}".` };
  }

  const size1 = await readSizeCode(
    "size_code_1" in body ? body.size_code_1 : current?.size_code_1,
    "Size 1"
  );
  if (size1.error) return { error: size1.error };
  const size2 = await readSizeCode(
    "size_code_2" in body ? body.size_code_2 : current?.size_code_2,
    "Size 2"
  );
  if (size2.error) return { error: size2.error };
  if (size2.value !== null && size1.value === null) {
    return { error: "Choose Size 1 before Size 2." };
  }

  const allowsCustomLength =
    "allows_custom_length" in body ? body.allows_custom_length : current?.allows_custom_length ?? false;
  if (typeof allowsCustomLength !== "boolean") {
    return { error: "allows_custom_length must be true or false." };
  }
  const stockLength = readStockLength(
    "stock_length" in body ? body.stock_length : current?.stock_length
  );
  if (stockLength.error) return { error: stockLength.error };

  // Cart lines for cut pipe have a length, and lines at the stock length
  // don't. So while the size is in someone's cart, it can't stop (or start)
  // being cut to length, and it can't lose (or gain) a stock length. Renaming
  // the stock length ("20 ft stick" -> "21 ft stick") is fine.
  if (current && current.cart_count > 0) {
    const carts = `${current.cart_count} cart${current.cart_count === 1 ? "" : "s"}`;
    if (allowsCustomLength !== current.allows_custom_length) {
      return {
        status: 409,
        error: `Cut to length can't be changed while this size is in ${carts}.`,
      };
    }
    if ((stockLength.value === null) !== (current.stock_length === null)) {
      return {
        status: 409,
        error: `The stock length can't be added or removed while this size is in ${carts}.`,
      };
    }
  }

  return {
    value: {
      label: label.value,
      sizeCode1: size1.value,
      sizeCode2: size2.value,
      allowsCustomLength,
      stockLength: stockLength.value,
    },
  };
}

// Finds the size named in the URL. Returns it, or sends a 400 / 404 response
// and returns null.
async function findVariantOrRespond(req, res) {
  const variantId = parseId(req.params.id);
  if (!variantId) {
    res.status(400).json({ error: "Invalid size id." });
    return null;
  }
  const variant = await findVariantForAdmin(variantId);
  if (!variant) {
    res.status(404).json({ error: "Size not found." });
    return null;
  }
  return variant;
}

// POST /api/admin/catalog/variants
// Body: { item_id, label, size_code_1?, size_code_2?, allows_custom_length?,
//         stock_length? }.
// Adds a size at the end of the item's list. The label is what customers see
// (the page fills it in from the size codes). Returns 201 { variant }.
router.post("/", async (req, res) => {
  try {
    const itemId = Number.isInteger(req.body.item_id) ? parseId(String(req.body.item_id)) : null;
    const item = itemId ? await findItemForAdmin(itemId) : null;
    if (!item) {
      return res.status(400).json({ error: "That item doesn't exist." });
    }

    const checked = await checkVariant(item.id, req.body, null);
    if (checked.error) {
      return res.status(checked.status || 400).json({ error: checked.error });
    }
    const id = await createVariant(item.id, checked.value);
    res.status(201).json({ variant: await findVariantForAdmin(id) });
  } catch (err) {
    console.error("Create size error:", err);
    res.status(500).json({ error: "Server error." });
  }
});

// PATCH /api/admin/catalog/variants/:id
// Body: any of { label, size_code_1, size_code_2, allows_custom_length,
//         stock_length, active }.
// Changes the size and/or hides it (active: false) or shows it again.
// A new label also shows on old orders, since they point to this size.
// Returns { variant }.
router.patch("/:id", async (req, res) => {
  const body = req.body;
  const fields = [
    "label",
    "size_code_1",
    "size_code_2",
    "allows_custom_length",
    "stock_length",
    "active",
  ];
  if (!fields.some((field) => field in body)) {
    return res.status(400).json({ error: `Send one of ${fields.join(", ")} to change.` });
  }
  if ("active" in body && typeof body.active !== "boolean") {
    return res.status(400).json({ error: "active must be true or false." });
  }

  try {
    const variant = await findVariantOrRespond(req, res);
    if (!variant) return;

    const checked = await checkVariant(variant.item_id, body, variant);
    if (checked.error) {
      return res.status(checked.status || 400).json({ error: checked.error });
    }
    await updateVariant(variant.id, checked.value);
    if ("active" in body) {
      await setVariantActive(variant.id, body.active);
    }
    res.json({ variant: await findVariantForAdmin(variant.id) });
  } catch (err) {
    console.error("Update size error:", err);
    res.status(500).json({ error: "Server error." });
  }
});

// POST /api/admin/catalog/variants/:id/move
// Body: { direction: "up" | "down" }. Moves the size one place in its item's
// list. Already at that end -> 400. Returns the item's sizes in their new order.
router.post("/:id/move", async (req, res) => {
  const direction = req.body.direction;
  if (direction !== "up" && direction !== "down") {
    return res.status(400).json({ error: 'direction must be "up" or "down".' });
  }

  try {
    const variant = await findVariantOrRespond(req, res);
    if (!variant) return;

    if (!(await moveVariant(variant, direction))) {
      return res.status(400).json({
        error: `${variant.label} is already at the ${direction === "up" ? "top" : "bottom"}.`,
      });
    }
    res.json({ variants: await listVariantsForAdmin(variant.item_id) });
  } catch (err) {
    console.error("Move size error:", err);
    res.status(500).json({ error: "Server error." });
  }
});

export default router;
