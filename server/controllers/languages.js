import express from "express";
import { listActiveLanguages } from "../models/languages.js";

const router = express.Router();

// GET /api/languages
// The languages that can be chosen for an account (public: it's just a list of
// names). The admin account form and profile editing use it for their menus.
router.get("/", async (req, res) => {
  try {
    const languages = await listActiveLanguages();
    res.json({ languages });
  } catch (err) {
    console.error("List languages error:", err);
    res.status(500).json({ error: "Server error." });
  }
});

export default router;
