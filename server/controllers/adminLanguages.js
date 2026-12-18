import express from "express";
import { requireAdmin } from "../middleware/auth.js";
import {
  listAllLanguages,
  findLanguage,
  languageNameTaken,
  createLanguage,
  renameLanguage,
  setLanguageActive,
  moveLanguage,
} from "../models/languages.js";
import { parseId } from "../utils/ids.js";

const router = express.Router();

// Mounted at /api/admin/languages: admins manage the language list that
// accounts choose from (GET /api/languages is the public list of the shown
// ones). Languages are hidden, never deleted, so accounts that chose one keep
// it. Admin only.
router.use(requireAdmin);

// Longest language name, in characters (the same as migration 009).
const MAX_NAME_LENGTH = 50;

// Checks a language name from the request body. Returns { value } (trimmed)
// or { error }. Also refuses a name another language has, ignoring case;
// exceptId is the language being renamed (null when adding one).
async function checkLanguageName(input, exceptId) {
  if (typeof input !== "string" || input.trim() === "") {
    return { error: "Please enter a language name." };
  }
  const name = input.trim();
  if (name.length > MAX_NAME_LENGTH) {
    return { error: `A language name can be at most ${MAX_NAME_LENGTH} characters.` };
  }
  if (await languageNameTaken(name, exceptId)) {
    return { error: `There's already a language called "${name}".` };
  }
  return { value: name };
}

// Finds the language named in the URL. Returns it, or sends a 400 / 404
// response and returns null.
async function findLanguageOrRespond(req, res) {
  const languageId = parseId(req.params.id);
  if (!languageId) {
    res.status(400).json({ error: "Invalid language id." });
    return null;
  }
  const language = await findLanguage(languageId);
  if (!language) {
    res.status(404).json({ error: "Language not found." });
    return null;
  }
  return language;
}

// GET /api/admin/languages
// Every language, hidden ones included, in menu order, each with
// account_count (how many accounts chose it).
router.get("/", async (req, res) => {
  try {
    const languages = await listAllLanguages();
    res.json({ languages });
  } catch (err) {
    console.error("List languages (admin) error:", err);
    res.status(500).json({ error: "Server error." });
  }
});

// POST /api/admin/languages
// Body: { name }. Adds a language at the bottom of the menus. Returns 201
// { language }.
router.post("/", async (req, res) => {
  try {
    const name = await checkLanguageName(req.body.name, null);
    if (name.error) {
      return res.status(400).json({ error: name.error });
    }
    const id = await createLanguage(name.value);
    res.status(201).json({ language: await findLanguage(id) });
  } catch (err) {
    console.error("Create language error:", err);
    res.status(500).json({ error: "Server error." });
  }
});

// PATCH /api/admin/languages/:id
// Body: any of { name, active }. Renames the language and/or hides it from the
// menus (active: false) or shows it again (active: true). Accounts that chose
// it keep it either way. Returns { language }.
router.patch("/:id", async (req, res) => {
  const body = req.body;
  if (!("name" in body) && !("active" in body)) {
    return res.status(400).json({ error: "Send a name or active to change." });
  }
  if ("active" in body && typeof body.active !== "boolean") {
    return res.status(400).json({ error: "active must be true or false." });
  }

  try {
    const language = await findLanguageOrRespond(req, res);
    if (!language) return;

    if ("name" in body) {
      const name = await checkLanguageName(body.name, language.id);
      if (name.error) {
        return res.status(400).json({ error: name.error });
      }
      await renameLanguage(language.id, name.value);
    }
    if ("active" in body) {
      await setLanguageActive(language.id, body.active);
    }
    res.json({ language: await findLanguage(language.id) });
  } catch (err) {
    console.error("Update language error:", err);
    res.status(500).json({ error: "Server error." });
  }
});

// POST /api/admin/languages/:id/move
// Body: { direction: "up" | "down" }. Moves the language one place in the
// menus. Already at that end -> 400. Returns the whole list in its new order.
router.post("/:id/move", async (req, res) => {
  const direction = req.body.direction;
  if (direction !== "up" && direction !== "down") {
    return res.status(400).json({ error: 'direction must be "up" or "down".' });
  }

  try {
    const language = await findLanguageOrRespond(req, res);
    if (!language) return;

    const moved = await moveLanguage(language.id, direction);
    if (!moved) {
      return res.status(400).json({
        error: `${language.name} is already at the ${direction === "up" ? "top" : "bottom"}.`,
      });
    }
    res.json({ languages: await listAllLanguages() });
  } catch (err) {
    console.error("Move language error:", err);
    res.status(500).json({ error: "Server error." });
  }
});

export default router;
