
import { randomBytes } from "node:crypto";
import mongoose from "mongoose";

import ReferralCode from "../../models/referralCode.model.js";
import Application from "../../models/application.model.js";
import User from "../../models/user.model.js";
import AppError from "../../utils/appError.js";

import type {
  CreateReferralCodeInput,
  ReferralCodeIdentity,
  UpdateReferralCodeStatusInput,
} from "./referralCode.interface.js";

const referralTypes = ["cr", "dr", "club_partner"] as const;

const toText = (value: unknown): string =>
  typeof value === "string" ? value.trim() : "";

// Checks whether the requester is an admin
// const getAdminFromDB = async (identity: ReferralCodeIdentity) => {
//   const email = toText(identity.email).toLowerCase();

//   const admin = await User.findOne({
//     email,
//     role: "admin",
//   });

//   if (!admin) {
//     throw new AppError("You are not authorized to perform this action", 403);
//   }

//   return admin;
// };

// Generates a unique referral code
const generateReferralCode = async () => {
  let code = "";

  do {
    code = `ASF-${randomBytes(4).toString("hex").toUpperCase()}`;
  } while (await ReferralCode.exists({ code }));

  return code;
};

// Creates a referral code for an approved application
const createReferralCodeIntoDB = async (
  referralCodeData: CreateReferralCodeInput,
  identity: ReferralCodeIdentity
) => {
  // await getAdminFromDB(identity);

  const applicationId = toText(referralCodeData?.applicationId);

  if (!applicationId) {
    throw new AppError("Application ID is required", 400);
  }

  if (!mongoose.isValidObjectId(applicationId)) {
    throw new AppError("Invalid application ID", 400);
  }

  const application = await Application.findById(applicationId);

  if (!application) {
    throw new AppError("Application not found", 404);
  }

  if(application.email.toLowerCase() !== toText(identity.email).toLowerCase()) {
    throw new AppError("You are not authorized to create a referral code for this application", 403);
  }

  if (application.applicationStatus !== "approved") {
    throw new AppError(
      "Referral code can only be created for an approved application",
      400
    );
  }

  if (!referralTypes.includes(application.applicationType as typeof referralTypes[number])) {
    throw new AppError("Invalid application type for referral code", 400);
  }

  const existingReferralCode = await ReferralCode.findOne({
    applicationId: application._id,
  });

  if (existingReferralCode) {
    throw new AppError(
      "A referral code already exists for this application",
      409
    );
  }

  const code = await generateReferralCode();

  try {
    const referralCode = await ReferralCode.create({
      code,
      userEmail: application.email,
      applicationId: application._id,
      referralType: application.applicationType,
      isActive: true,
    });

    return referralCode;
  } catch (error: unknown) {
    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === 11000
    ) {
      throw new AppError("Referral code already exists", 409);
    }

    throw error;
  }
};

// Gets all referral codes belonging to the logged-in user
const getMyReferralCodesFromDB = async (
  identity: ReferralCodeIdentity
) => {
  const email = toText(identity.email).toLowerCase();

  if (!email) {
    throw new AppError("User identity not found", 401);
  }

  const referralCodes = await ReferralCode.find({
    userEmail: email,
  }).sort({ createdAt: -1 });

  return referralCodes;
};

// Gets all referral codes (admin only)
const getAllReferralCodesFromDB = async (
  identity: ReferralCodeIdentity
) => {
  // await getAdminFromDB(identity);

  const referralCodes = await ReferralCode.find().sort({
    createdAt: -1,
  });

  return referralCodes;
};

// Validates a referral code before registration
const validateReferralCodeFromDB = async (codeInput: unknown) => {
  const code = toText(codeInput).toUpperCase();

  if (!code) {
    throw new AppError("Referral code is required", 400);
  }

  const referralCode = await ReferralCode.findOne({
    code,
    isActive: true,
  });

  if (!referralCode) {
    return { isValid: false };
  }

  return {
    isValid: true,
    referralType: referralCode.referralType,
  };
};

// Activates or deactivates a referral code (admin only)
const updateReferralCodeStatusIntoDB = async (
  referralCodeId: string,
  referralCodeData: UpdateReferralCodeStatusInput,
  identity: ReferralCodeIdentity
) => {
  // await getAdminFromDB(identity);

  if (!mongoose.isValidObjectId(referralCodeId)) {
    throw new AppError("Invalid referral code ID", 400);
  }

  if (typeof referralCodeData?.isActive !== "boolean") {
    throw new AppError("isActive must be true or false", 400);
  }

  const referralCode = await ReferralCode.findById(referralCodeId);

  if (!referralCode) {
    throw new AppError("Referral code not found", 404);
  }

  referralCode.isActive = referralCodeData.isActive;

  await referralCode.save();

  return referralCode;
};

const referralCodeService = {
  createReferralCodeIntoDB,
  getMyReferralCodesFromDB,
  getAllReferralCodesFromDB,
  validateReferralCodeFromDB,
  updateReferralCodeStatusIntoDB,
};

export default referralCodeService;
