import { Router } from "express";
import { getPublicPortals, getPublicSettings } from "./settings.service.js";

/** Public, no login. Mounted at /api/portals and /api/settings. */
export const portalsRouter = Router();
export const publicSettingsRouter = Router();

portalsRouter.get("/", async (req, res) => {
  // Short cache: state changes show on the public site within about a minute (plan section 4).
  res.set("Cache-Control", "public, s-maxage=60, stale-while-revalidate=120");
  res.json({ success: true, data: await getPublicPortals() });
});

publicSettingsRouter.get("/public", async (req, res) => {
  res.set("Cache-Control", "public, s-maxage=300, stale-while-revalidate=600");
  res.json({ success: true, data: await getPublicSettings() });
});
