
import { Router } from "express";

import { verifyToken } from "../../middlewares/verifyToken.js";
import referralRecordController from "./referralRecord.controller.js";
import {verifyAdmin} from "../../middlewares/verifyAdmin.js";

const referralRecordsRouter = Router();

// All referral record routes require authentication
referralRecordsRouter.use(verifyToken);

// Gets the logged-in promoter's referral records
referralRecordsRouter.get("/me", referralRecordController.getMyReferralRecords);

// Gets all referral records (admin only)
referralRecordsRouter.get("/", verifyAdmin, referralRecordController.getAllReferralRecords);

export default referralRecordsRouter;
