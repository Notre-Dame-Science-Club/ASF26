
import type { Request, Response } from "express";

import referralCodeService from "./referralCode.service.js";
import AppError from "../../utils/appError.js";
import { sendError } from "../../utils/sendError.js";

// Gets the logged-in user's referral codes
const getMyReferralCodes = async (req: Request, res: Response) => {
  try {
    const result = await referralCodeService.getMyReferralCodesFromDB({
      email: res.locals.email,
    });

    return res.status(200).json({
      success: true,
      message: "Referral codes retrieved successfully",
      data: result,
    });
  } catch (error: unknown) {
    return sendError(res, error, 'getMyReferralCodes');
  }
};

// Gets all referral codes (admin only)
const getAllReferralCodes = async (req: Request, res: Response) => {
  try {
    const result = await referralCodeService.getAllReferralCodesFromDB({
      email: res.locals.email,
    });

    return res.status(200).json({
      success: true,
      message: "Referral codes retrieved successfully",
      data: result,
    });
  } catch (error: unknown) {
    return sendError(res, error, 'getAllReferralCodes');
  }
};

// Validates a referral code (public)
const validateReferralCode = async (req: Request, res: Response) => {
  try {
    const result = await referralCodeService.validateReferralCodeFromDB(
      req.params.code as string
    );

    res.setHeader("Cache-Control", "no-store");
    return res.status(200).json({
      success: true,
      message: result.valid ? "Promo code is valid" : "Promo code is not valid",
      data: result, // { valid, kind } and nothing else
    });
  } catch (error: unknown) {
    return sendError(res, error, 'validateReferralCode');
  }
};

// Activates or deactivates a referral code
const updateReferralCodeStatus = async (
  req: Request,
  res: Response
) => {
  try {
    const result =
      await referralCodeService.updateReferralCodeStatusIntoDB(
        req.params.referralCodeId as string,
        req.body,
        { email: res.locals.email }
      );

    return res.status(200).json({
      success: true,
      message: "Referral code status updated successfully",
      data: result,
    });
  } catch (error: unknown) {
    return sendError(res, error, 'updateReferralCodeStatus');
  }
};

const referralCodeController = {
  getMyReferralCodes,
  getAllReferralCodes,
  validateReferralCode,
  updateReferralCodeStatus,
};

export default referralCodeController;
