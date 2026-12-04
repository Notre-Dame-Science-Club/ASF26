import { Router } from "express";
import segmentsController from "./segments.controller.js";
import { verifyToken } from "../../middlewares/verifyToken.js";
import { verifyAdmin } from "../../middlewares/verifyAdmin.js";

const segmentRouter = Router();

segmentRouter.get("/", segmentsController.getSegments);
segmentRouter.post("/", verifyToken, verifyAdmin, segmentsController.createSegment);
segmentRouter.post(
  "/sub-segments",
  verifyToken,
  verifyAdmin,
  segmentsController.createSubSegment
);
segmentRouter.patch(
  "/sub-segments/:id",
  verifyToken,
  verifyAdmin,
  segmentsController.updateSubSegment
);

export default segmentRouter;
