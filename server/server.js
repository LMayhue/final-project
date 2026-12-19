import "dotenv/config";
import express from "express";
import cookieParser from "cookie-parser";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { create } from "express-handlebars";
import { loadUser } from "./middleware/auth.js";
import { apiNotFound } from "./middleware/notFound.js";
import { apiErrorHandler } from "./middleware/errors.js";
import { startCancelledOrderCleanup } from "./jobs/cancelledOrderCleanup.js";

import authController from "./controllers/auth.js";
import categoriesController from "./controllers/categories.js";
import itemsController from "./controllers/items.js";
import cartController from "./controllers/cart.js";
import ordersController from "./controllers/orders.js";
import staffOrdersController from "./controllers/staffOrders.js";
import languagesController from "./controllers/languages.js";
import adminUsersController from "./controllers/adminUsers.js";
import profileController from "./controllers/profile.js";
import questionsController from "./controllers/questions.js";
import answersController from "./controllers/answers.js";
import adminReportsController from "./controllers/adminReports.js";
import adminLanguagesController from "./controllers/adminLanguages.js";
import notificationsController from "./controllers/notifications.js";
import adminCategoriesController from "./controllers/adminCategories.js";
import adminItemsController from "./controllers/adminItems.js";
import adminVariantsController from "./controllers/adminVariants.js";
import adminLengthsController from "./controllers/adminLengths.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 3000;
const VITE_ORIGIN = process.env.VITE_ORIGIN || "http://localhost:5173";

// Handlebars setup
const hbs = create({ defaultLayout: false });
app.engine("handlebars", hbs.engine);
app.set("view engine", "handlebars");
app.set("views", path.join(__dirname, "views"));

// Middleware
app.use(express.json());
app.use(cookieParser());
app.use(loadUser);

// API Routes
app.use("/api/auth", authController);
app.use("/api/categories", categoriesController);
app.use("/api/items", itemsController);
app.use("/api/cart", cartController);
app.use("/api/orders", ordersController);
app.use("/api/staff/orders", staffOrdersController);
app.use("/api/languages", languagesController);
app.use("/api/admin/users", adminUsersController);
app.use("/api/admin/languages", adminLanguagesController);
// The catalog editor: categories, items (with their pictures), sizes and lengths.
app.use("/api/admin/catalog/categories", adminCategoriesController);
app.use("/api/admin/catalog/items", adminItemsController);
app.use("/api/admin/catalog/variants", adminVariantsController);
app.use("/api/admin/catalog/lengths", adminLengthsController);
app.use("/api/profile", profileController);
app.use("/api/notifications", notificationsController);
// The Expert Advice board. /api/discussion/answers comes before
// /api/discussion, so "answers" isn't read as a question id (/:id).
app.use("/api/discussion/answers", answersController);
app.use("/api/discussion", questionsController);
app.use("/api/admin/discussion/reports", adminReportsController);

// Any other /api URL is a JSON 404, not the React page.
app.use("/api", apiNotFound);

// Errors in /api requests (like a body that isn't valid JSON) come back as
// { error } JSON, not Express's HTML error page.
app.use("/api", apiErrorHandler);

// Serve the React app
if (process.env.NODE_ENV === "production") {
  // In production, load the Vite manifest and serve built files from client/dist
  const manifestPath = path.join(
    __dirname,
    "../client/dist/.vite/manifest.json"
  );
  const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf-8"));
  const entries = Object.values(manifest).filter((e) => e.isEntry);
  const jsFiles = entries.map((e) => e.file);
  const cssFiles = [...new Set(entries.flatMap((e) => e.css || []))];

  app.use(express.static(path.join(__dirname, "../client/dist")));

  app.get("*", (req, res) => {
    res.render("index", {
      isDev: false,
      jsFiles,
      cssFiles,
    });
  });
} else {
  // In development, redirect asset/file requests to the Vite dev server
  app.use((req, res, next) => {
    if (req.path.includes(".")) {
      return res.redirect(`${VITE_ORIGIN}${req.path}`);
    }
    next();
  });

  // In development, Express serves the HTML which loads JS from Vite dev server
  app.get("*", (req, res) => {
    res.render("index", { isDev: true, viteOrigin: VITE_ORIGIN });
  });
}

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});

// Delete cancelled orders older than 2 days now, then every hour.
startCancelledOrderCleanup();
