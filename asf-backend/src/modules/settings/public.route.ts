import { Router } from "express";
import { getPublicPortals, getPublicSettings } from "./settings.service.js";

/** Public, no login. Mounted at /api/portals and /api/settings. */
export const portalsRouter = Router();
export const publicSettingsRouter = Router();

portalsRouter.get("/", async (req, res) => {
  // Short cache: state changes show on the public site within about a minute (plan section 4).
  res.set("Cache-Control", "public, s-maxage=30, stale-while-revalidate=30");
  res.json({ success: true, data: await getPublicPortals() });
});

publicSettingsRouter.get("/public", async (req, res) => {
  res.set("Cache-Control", "public, s-maxage=60, stale-while-revalidate=300");
  res.json({ success: true, data: await getPublicSettings() });
});
