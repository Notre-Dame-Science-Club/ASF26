import { checkSubmissionKind } from "../../middlewares/checkSubmissionKind.js";

import { Router } from "express";

import { verifyToken } from "../../middlewares/verifyToken.js";
import submissionController from "./submissions.controller.js";
import { verifyAdmin } from "../../middlewares/verifyAdmin.js";
const submissionRouter = Router();

submissionRouter.use(verifyToken);

// create a submission
submissionRouter.post("/", checkSubmissionKind, submissionController.createSubmission);

submissionRouter.get("/me", submissionController.getMySubmissions);

submissionRouter.get("/",verifyAdmin, submissionController.getAllSubmissions);

submissionRouter.get("/:submissionId", submissionController.getSubmission);

submissionRouter.patch("/:submissionId", checkSubmissionKind, submissionController.updateSubmission);

submissionRouter.patch(
  "/:submissionId/status",verifyAdmin,
  submissionController.updateSubmissionStatus
);

submissionRouter.delete("/:submissionId", submissionController.deleteSubmission);

export default submissionRouter;
