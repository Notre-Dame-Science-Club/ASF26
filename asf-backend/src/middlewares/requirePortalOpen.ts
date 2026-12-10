import type { RequestHandler } from "express";
import type { PortalKey } from "../models/settings.model.js";
import type { EffectiveState } from "../utils/portalState.js";
import AppError from "../utils/appError.js";
import { loadPortalState } from "../modules/settings/settings.service.js";

const WORDS: Record<PortalKey, { not_open: string; closed: string }> = {
  crdr: { not_open: "Applications are not open yet", closed: "Applications are closed" },
  club: { not_open: "Applications are not open yet", closed: "Applications are closed" },
  participant: { not_open: "Registration is not open yet", closed: "Registration is closed" },
};

/**
 * Lets the request through only while the portal is open, judged by the SERVER clock.
 * Otherwise answers 403 PORTAL_NOT_OPEN (still "soon") or PORTAL_CLOSED.
 * Place it after verifyToken. Fails closed: if settings cannot be read, the request errors.
 * `load` is only replaced in the offline self-check.
 */
export const requirePortalOpen =
  (
    key: PortalKey,
    load: (key: PortalKey) => Promise<EffectiveState> = loadPortalState
  ): RequestHandler =>
  async (req, res, next) => {
    const state = await load(key);
    if (state === "open") {
      next();
      return;
    }
    if (state === "closed") throw new AppError(WORDS[key].closed, 403, "PORTAL_CLOSED");
    throw new AppError(WORDS[key].not_open, 403, "PORTAL_NOT_OPEN");
  };
