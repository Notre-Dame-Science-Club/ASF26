import { Router } from "express";
import { verifyToken } from "../../middlewares/verifyToken.js";
import User from "../../models/user.model.js";
import Application from "../../models/application.model.js";
import { resolveAdminAccess } from "../admin/adminAccess.js";
import { meReceiptRouter } from "../receipts/receipts.route.js";
import { limitPerAccount } from "../../utils/rateLimit.js";
import { myPass } from "../passes/passes.controller.js";

/**
 * GET /api/me/portals: which areas the signed-in Google account can open.
 * crdr is filled from the CR/DR application (Step 6), club from the Club Partner application (Step 7).
 * Access is derived from the record that exists for each portal, not from User.role.
 */
const meRouter = Router();

meRouter.get("/portals", verifyToken, async (req, res) => {
  const email = res.locals.email as string | undefined;
  const uid = res.locals.uid as string;
  const [participant, admin, crdr, club] = await Promise.all([
    User.exists(email ? { $or: [{ email }, { firebaseUid: uid }] } : { firebaseUid: uid }),
    email ? resolveAdminAccess(email) : Promise.resolve(null),
    Application.findOne({ portal: "crdr", firebaseUid: uid }, { applicationStatus: 1, applicationCode: 1, applicationType: 1 }).lean(),
    Application.findOne({ portal: "club", firebaseUid: uid }, { applicationStatus: 1, applicationCode: 1, applicationType: 1 }).lean(),
  ]);

  res.json({
    success: true,
    data: {
      participant: Boolean(participant),
      // code = the application ID (for example CR-26-00001), not the promo code (Step 9).
      crdr: crdr ? { status: crdr.applicationStatus, code: crdr.applicationCode, type: crdr.applicationType } : null,
      club: club ? { status: club.applicationStatus, code: club.applicationCode, type: club.applicationType } : null,
      admin: admin ? admin.role : null,
    },
  });
});

// Step 14A: GET /api/me/pass (participant code, pass type and source, what it includes, purchase state).
meRouter.get("/pass", verifyToken, limitPerAccount("my-pass", 120, 10), myPass);

// Step 14C: registration confirmation PDF.
meRouter.use(meReceiptRouter);

export default meRouter;
