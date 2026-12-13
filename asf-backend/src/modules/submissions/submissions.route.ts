import { checkSubmissionKind } from "../../middlewares/checkSubmissionKind.js";

import { Router } from "express";

import { verifyToken } from "../../middlewares/verifyToken.js";
import submissionController from "./submissions.controller.js";
import { limitPerAccount } from "../../utils/rateLimit.js";
const submissionRouter = Router();

submissionRouter.use(verifyToken);

// create a submission
submissionRouter.post("/", limitPerAccount("submission", 60, 60), checkSubmissionKind, submissionController.createSubmission);

submissionRouter.get("/me", submissionController.getMySubmissions);


submissionRouter.get("/:submissionId", submissionController.getSubmission);

submissionRouter.patch("/:submissionId", limitPerAccount("submission-edit", 120, 60), checkSubmissionKind, submissionController.updateSubmission);


submissionRouter.delete("/:submissionId", limitPerAccount("submission-delete", 30, 60), submissionController.deleteSubmission);

export default submissionRouter;
