import { Router } from "express";
import segmentsController from "./segments.controller.js";
import { verifyToken } from "../../middlewares/verifyToken.js";
import { verifyAdmin } from "../../middlewares/verifyAdmin.js";

const segmentRouter = Router();

segmentRouter.get("/", segmentsController.getSegments);
segmentRouter.get("/all",verifyToken, verifyAdmin, segmentsController.getAllSegments);
segmentRouter.post("/", verifyToken, verifyAdmin, segmentsController.createSegment);
segmentRouter.patch("/:id", verifyToken, verifyAdmin, segmentsController.updateSegment);
segmentRouter.delete("/:id", verifyToken, verifyAdmin, segmentsController.deleteSegment);

// sub segments route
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

segmentRouter.delete(
  "/sub-segments/:id",
  verifyToken,
  verifyAdmin,
  segmentsController.deleteSubSegment
);

export default segmentRouter;
