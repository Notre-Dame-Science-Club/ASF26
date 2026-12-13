import { Router } from "express";
import segmentsController from "./segments.controller.js";

// Step 15: only the public list is left. Admins edit segments and events through /api/admin/content.
const segmentRouter = Router();
segmentRouter.get("/", segmentsController.getSegments);

export default segmentRouter;
