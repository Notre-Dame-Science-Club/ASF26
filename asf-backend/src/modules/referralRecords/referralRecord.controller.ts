
import type { Request, Response } from "express";

import referralRecordService from "./referralRecord.service.js";
import AppError from "../../utils/appError.js";
import { sendError } from "../../utils/sendError.js";


// Gets the logged-in promoter's referral records
const getMyReferralRecords = async (req: Request, res: Response) => {
  try {
    const result =
      await referralRecordService.getMyReferralRecordsFromDB({
        email: res.locals.email,
      });

    return res.status(200).json({
      success: true,
      message: "Referral records retrieved successfully",
      data: result,
    });
  } catch (error: unknown) {
    return sendError(res, error, "Failed to retrieve referral records");
  }
};

// Gets all referral records (admin only)
const getAllReferralRecords = async (req: Request, res: Response) => {
  try {
    const result =
      await referralRecordService.getAllReferralRecordsFromDB({
        email: res.locals.email,
      });

    return res.status(200).json({
      success: true,
      message: "Referral records retrieved successfully",
      data: result,
    });
  } catch (error: unknown) {
    return sendError(res, error, "Failed to retrieve referral records");
  }
};

const referralRecordController = {
  getMyReferralRecords,
  getAllReferralRecords,
};

export default referralRecordController;
