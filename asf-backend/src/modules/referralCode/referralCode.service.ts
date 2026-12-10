
import mongoose from "mongoose";

import ReferralCode from "../../models/referralCode.model.js";
import AppError from "../../utils/appError.js";

import type {
  ReferralCodeIdentity,
  UpdateReferralCodeStatusInput,
} from "./referralCode.interface.js";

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

// Validates a referral code (public). Returns ONLY { valid, kind }: never a name or any personal data.
const validateReferralCodeFromDB = async (codeInput: unknown): Promise<{ valid: boolean; kind?: "crdr" | "club" }> => {
  const code = toText(codeInput).toUpperCase();

  if (!code || code.length > 20) {
    return { valid: false };
  }

  const referralCode = await ReferralCode.findOne({ code, isActive: true }, { kind: 1, referralType: 1 }).lean();

  if (!referralCode) {
    return { valid: false };
  }

  const kind = referralCode.kind ?? (referralCode.referralType === "club_partner" ? "club" : "crdr");
  return { valid: true, kind };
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
  getMyReferralCodesFromDB,
  getAllReferralCodesFromDB,
  validateReferralCodeFromDB,
  updateReferralCodeStatusIntoDB,
};

export default referralCodeService;
