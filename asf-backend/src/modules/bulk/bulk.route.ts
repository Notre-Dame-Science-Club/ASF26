import { Router, type Request, type Response } from "express";
import { verifyToken } from "../../middlewares/verifyToken.js";
import { validate } from "../../middlewares/validate.js";
import { limitPerAccount } from "../../utils/rateLimit.js";
import { sendError } from "../../utils/sendError.js";
import * as bulk from "./bulk.service.js";

/**
 * Step 13, club side: /api/club-bulk. Every route needs the Google sign-in of an APPROVED club partner
 * (checked in the service from the application record, never from User.role).
 */
const router = Router();
router.use(verifyToken);

const wrap =
  (fallback: string, fn: (req: Request, res: Response) => Promise<unknown>) =>
  async (req: Request, res: Response) => {
    try {
      res.json({ success: true, data: await fn(req, res) });
    } catch (error) {
      sendError(res, error, fallback);
    }
  };

router.get("/events", wrap("Could not load events", async (_req, res) => {
  await bulk.getClubContext(res.locals.uid); // only approved clubs see the tool
  return bulk.listBatchEvents();
}));

router.post("/preview", limitPerAccount("bulk-preview", 30, 60), validate(bulk.rowsBodySchema),
  wrap("Could not check the file", (req, res) => bulk.previewRows(res.locals.uid, req.body.rows)));

router.post("/batches", limitPerAccount("bulk-submit", 10, 60), validate(bulk.rowsBodySchema),
  async (req: Request, res: Response) => {
    try {
      const data = await bulk.submitBatch(res.locals.uid, req.body.rows, req.body.note);
      res.status(201).json({ success: true, message: "Batch sent for approval", data });
    } catch (error) {
      sendError(res, error, "Could not submit the batch");
    }
  });

router.get("/batches", wrap("Could not load batches", (_req, res) => bulk.listMyBatches(res.locals.uid)));
router.get("/batches/:id", wrap("Could not load the batch", (req, res) => bulk.getMyBatch(res.locals.uid, String(req.params.id))));

export default router;
