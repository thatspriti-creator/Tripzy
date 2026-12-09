import "dotenv/config";
import express, { type Request, type Response } from "express";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import aiPlannerHandler from "./api/ai-planner.js";
import authHandler from "./api/auth.js";
import bookingsHandler from "./api/bookings.js";
import dealsHandler from "./api/deals.js";
import destinationsHandler from "./api/destinations.js";
import inquiriesHandler from "./api/inquiries.js";
import searchHandler from "./api/search.js";
import siteDataHandler from "./api/site-data.js";
import wishlistsHandler from "./api/wishlists.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PORT = Number(process.env.PORT) || 3000;
const isProd = process.env.NODE_ENV === "production";

type VercelHandler = (req: Request, res: Response) => Promise<unknown> | unknown;

function mountVercelHandler(fn: VercelHandler) {
  return async (req: Request, res: Response) => {
    try {
      await fn(req, res);
    } catch (err) {
      console.error("[Express API Wrapper] Unhandled error:", err);
      if (!res.headersSent) {
        res.status(500).json({ error: "Internal server error." });
      }
    }
  };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: "1mb" }));

  // Mount Vercel Serverless Functions identically under /api/*
  app.all("/api/site-data", mountVercelHandler(siteDataHandler));
  app.all("/api/search", mountVercelHandler(searchHandler));
  app.all("/api/destinations", mountVercelHandler(destinationsHandler));
  app.all("/api/deals", mountVercelHandler(dealsHandler));
  app.all("/api/bookings", mountVercelHandler(bookingsHandler));
  app.all("/api/wishlists", mountVercelHandler(wishlistsHandler));
  app.all("/api/inquiries", mountVercelHandler(inquiriesHandler));
  app.all("/api/ai-planner", mountVercelHandler(aiPlannerHandler));
  app.all("/api/auth", mountVercelHandler(authHandler));

  // Redirect clean /admin route to /admin.html
  app.get("/admin", (_req, res) => {
    res.redirect("/admin.html");
  });

  if (!isProd) {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "mpa",
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, "dist");
    app.use(express.static(distDir));
    app.get("/admin.html", (_req, res) => {
      res.sendFile(path.join(distDir, "admin.html"));
    });
    app.get("*", (_req, res) => {
      const indexFile = path.join(distDir, "index.html");
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send("Build not found. Run npm run build.");
      }
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Tripzy server listening on http://localhost:${PORT}`);
  });
}

startServer();
