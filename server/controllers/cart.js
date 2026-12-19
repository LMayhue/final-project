import express from "express";
import { requireAuth } from "../middleware/auth.js";
import {
  listCart,
  findVariantForCart,
  findLengthForCart,
  addToCart,
  setCartQuantity,
  removeCartItem,
  clearCart,
} from "../models/cart.js";
import { parseWholeNumber } from "../utils/numbers.js";
import { parseId } from "../utils/ids.js";

const router = express.Router();

// Most of one variant a single cart line can hold (catches typos like 10000).
const MAX_QUANTITY = 9999;
// Longest custom cut, in whole feet. cart_items.custom_length is NUMERIC(6, 2),
// so the database can't store more than 9999.99.
const MAX_CUSTOM_LENGTH = 9999;

// Any logged-in user (customer, employee or admin) has a cart. Guests don't:
// cart rows are saved under a user account.
router.use(requireAuth);

// GET /api/cart
// The logged-in user's cart. Lines that can't be ordered any more (something
// was hidden or changed since they were added: see CART_LINE_AVAILABLE_SQL in
// models/cart.js) have available: false.
router.get("/", async (req, res) => {
  try {
    const items = await listCart(req.user.id);
    res.json({ items });
  } catch (err) {
    console.error("Get cart error:", err);
    res.status(500).json({ error: "Server error." });
  }
});

// POST /api/cart
// Body: { variant_id, quantity, length_id?, custom_length? }
// Adds a variant to the cart, or raises the quantity if the same variant at the
// same length is already there. Pipe needs exactly one of:
//   length_id      one of the item's shown stock lengths ("100 ft roll")
//   custom_length  whole feet, if the item can be cut to length
// Items without lengths (fittings, glue) take neither.
// Returns the whole updated cart.
router.post("/", async (req, res) => {
  const variantId = parseId(req.body.variant_id);
  const quantity = parseWholeNumber(req.body.quantity);
  const given = (value) => value !== undefined && value !== null;
  const stockGiven = given(req.body.length_id);
  const lengthId = stockGiven ? parseId(String(req.body.length_id)) : null;
  const lengthGiven = given(req.body.custom_length);
  const customLength = lengthGiven ? parseWholeNumber(req.body.custom_length) : null;

  if (stockGiven && !lengthId) {
    return res.status(400).json({ error: "Invalid length_id." });
  }
  if (stockGiven && lengthGiven) {
    return res
      .status(400)
      .json({ error: "Choose a stock length or a custom length, not both." });
  }
  if (!variantId) {
    return res.status(400).json({ error: "A valid variant_id is required." });
  }
  if (!quantity || quantity > MAX_QUANTITY) {
    return res
      .status(400)
      .json({ error: `Quantity must be a whole number from 1 to ${MAX_QUANTITY}.` });
  }
  if (lengthGiven && (!customLength || customLength > MAX_CUSTOM_LENGTH)) {
    return res.status(400).json({
      error: `Length must be a whole number of feet from 1 to ${MAX_CUSTOM_LENGTH}.`,
    });
  }

  try {
    const variant = await findVariantForCart(variantId);
    if (!variant) {
      return res.status(404).json({ error: "Item not found." });
    }
    if (!variant.available) {
      return res.status(400).json({ error: "This item is no longer available." });
    }
    if (stockGiven) {
      const length = await findLengthForCart(lengthId);
      if (!length || length.item_id !== variant.item_id) {
        return res.status(400).json({ error: "This item doesn't come in that length." });
      }
      if (!length.active) {
        return res.status(400).json({ error: "That length is no longer available." });
      }
    }
    if (lengthGiven && !variant.allows_custom_length) {
      return res
        .status(400)
        .json({ error: "This item can't be cut to a custom length." });
    }
    if (!stockGiven && !lengthGiven && (variant.has_lengths || variant.allows_custom_length)) {
      return res.status(400).json({ error: "Please choose a length." });
    }

    const added = await addToCart(
      req.user.id,
      variantId,
      quantity,
      lengthId,
      customLength,
      MAX_QUANTITY
    );
    if (!added) {
      return res.status(400).json({
        error: `A cart line can hold at most ${MAX_QUANTITY}. Your cart already has some of this item.`,
      });
    }

    const items = await listCart(req.user.id);
    res.json({ items });
  } catch (err) {
    console.error("Add to cart error:", err);
    res.status(500).json({ error: "Server error." });
  }
});

// PATCH /api/cart/:id
// Body: { quantity }
// Sets the quantity of one of the user's own cart lines. A line that belongs to
// someone else gets the same 404 as one that doesn't exist, so this never
// reveals other users' carts. Returns the whole updated cart.
router.patch("/:id", async (req, res) => {
  const cartItemId = parseId(req.params.id);
  const quantity = parseWholeNumber(req.body.quantity);

  if (!cartItemId) {
    return res.status(400).json({ error: "Invalid cart item id." });
  }
  if (!quantity || quantity > MAX_QUANTITY) {
    return res
      .status(400)
      .json({ error: `Quantity must be a whole number from 1 to ${MAX_QUANTITY}.` });
  }

  try {
    const updated = await setCartQuantity(req.user.id, cartItemId, quantity);
    if (!updated) {
      return res.status(404).json({ error: "Cart item not found." });
    }

    const items = await listCart(req.user.id);
    res.json({ items });
  } catch (err) {
    console.error("Update cart error:", err);
    res.status(500).json({ error: "Server error." });
  }
});

// DELETE /api/cart/:id
// Removes one of the user's own cart lines (also how an unavailable line is
// cleared out). Someone else's line gets a 404. Returns the whole updated cart.
router.delete("/:id", async (req, res) => {
  const cartItemId = parseId(req.params.id);
  if (!cartItemId) {
    return res.status(400).json({ error: "Invalid cart item id." });
  }

  try {
    const removed = await removeCartItem(req.user.id, cartItemId);
    if (!removed) {
      return res.status(404).json({ error: "Cart item not found." });
    }

    const items = await listCart(req.user.id);
    res.json({ items });
  } catch (err) {
    console.error("Remove cart item error:", err);
    res.status(500).json({ error: "Server error." });
  }
});

// DELETE /api/cart
// Empties the logged-in user's cart. Returns the (now empty) cart.
router.delete("/", async (req, res) => {
  try {
    await clearCart(req.user.id);
    res.json({ items: [] });
  } catch (err) {
    console.error("Clear cart error:", err);
    res.status(500).json({ error: "Server error." });
  }
});

export default router;
