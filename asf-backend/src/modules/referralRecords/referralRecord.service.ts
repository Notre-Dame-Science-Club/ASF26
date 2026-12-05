
import ReferralRecord from "../../models/referralRecord.model.js";
import ReferralCode from "../../models/referralCode.model.js";
import AppError from "../../utils/appError.js";

import type {
  CreateReferralRecordInput,
  ReferralRecordIdentity,
} from "./referralRecords.interface.js";

const toText = (value: unknown): string =>
  typeof value === "string" ? value.trim() : "";

// Creates a referral record after a successful registration
const createReferralRecordIntoDB = async (
  referralRecordData: CreateReferralRecordInput
) => {
  const code = toText(referralRecordData?.code).toUpperCase();
  const participantEmail = toText(
    referralRecordData?.participantEmail
  ).toLowerCase();

  const required = {
    code,
    participantEmail,
  };

  for (const [field, value] of Object.entries(required)) {
    if (!value) {
      throw new AppError(`${field} is required`, 400);
    }
  }

  const referralCode = await ReferralCode.findOne({
    code,
    isActive: true,
  });

  if (!referralCode) {
    throw new AppError("Invalid or inactive referral code", 400);
  }

  const promoterEmail = toText(referralCode.userEmail).toLowerCase();

  if (participantEmail === promoterEmail) {
    throw new AppError("You cannot use your own referral code", 400);
  }

  const existingRecord = await ReferralRecord.findOne({
    referralCodeId: referralCode._id,
    participantEmail,
  });

  if (existingRecord) {
    throw new AppError(
      "This participant has already been recorded for this referral code",
      409
    );
  }

  try {
    const referralRecord = await ReferralRecord.create({
      referralCodeId: referralCode._id,
      participantEmail,
      promoterEmail,
    });

    return referralRecord;
  } catch (error: unknown) {
    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === 11000
    ) {
      throw new AppError("Referral record already exists", 409);
    }

    throw error;
  }
};

// Gets referral records belonging to the logged-in promoter
const getMyReferralRecordsFromDB = async (
  identity: ReferralRecordIdentity
) => {
  const email = toText(identity.email).toLowerCase();

  if (!email) {
    throw new AppError("User identity not found", 401);
  }

  const referralRecords = await ReferralRecord.find({
    promoterEmail: email,
  })
    .populate("referralCodeId", "code referralType")
    .sort({ createdAt: -1 });

  return referralRecords;
};

// Gets all referral records (admin only)
const getAllReferralRecordsFromDB = async (
  identity: ReferralRecordIdentity
) => {
//   await getAdminFromDB(identity);

  const referralRecords = await ReferralRecord.find()
    .populate("referralCodeId", "code referralType")
    .sort({ createdAt: -1 });

  return referralRecords;
};

const referralRecordService = {
  createReferralRecordIntoDB,
  getMyReferralRecordsFromDB,
  getAllReferralRecordsFromDB,
};

export default referralRecordService;
