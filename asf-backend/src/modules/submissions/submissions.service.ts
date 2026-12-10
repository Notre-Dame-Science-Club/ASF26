import mongoose from "mongoose";

import Submission from "../../models/submission.model.js";
import Registration from "../../models/registration.model.js";
import User from "../../models/user.model.js";
import AppError from "../../utils/appError.js";

import type {
  CreateSubmissionInput,
  UpdateSubmissionInput,
  SubmissionIdentity,
  UpdateSubmissionStatusInput,
} from "./submissions.interface.js";

const submissionStatuses = [
  "pending",
  "under_review",
  "accepted",
  "rejected",
] as const;

type SubmissionStatus = (typeof submissionStatuses)[number];

const isSubmissionStatus = (value: string): value is SubmissionStatus =>
  (submissionStatuses as readonly string[]).includes(value);

const toText = (value: unknown): string =>
  typeof value === "string" ? value.trim() : "";

const validateURL = (value: string) => {
  try {
    const url = new URL(value);

    if (!["http:", "https:"].includes(url.protocol)) {
      throw new Error();
    }
  } catch {
    throw new AppError("Invalid submission URL", 400);
  }
};

// const getAdminFromDB = async (identity: SubmissionIdentity) => {
//   const admin = await User.findOne({
//     email: toText(identity.email).toLowerCase(),
//   });

//   if (!admin || admin.role !== "admin") {
//     throw new AppError("You are not authorized to perform this action", 403);
//   }

//   return admin;
// };

const getOwnedSubmissionFromDB = async (
  submissionId: string,
  identity: SubmissionIdentity
) => {
  if (!mongoose.Types.ObjectId.isValid(submissionId)) {
    throw new AppError("Invalid submission ID", 400);
  }

  const submission = await Submission.findById(submissionId);

  if (!submission) {
    throw new AppError("Submission not found", 404);
  }

  const registration = await Registration.findOne({
    _id: submission.registrationId,
    email: toText(identity.email).toLowerCase(),
  });

  if (!registration) {
    throw new AppError("You are not authorized to access this submission", 403);
  }

  return submission;
};

// Create submission
const createSubmissionIntoDB = async (
  submissionData: CreateSubmissionInput,
  identity: SubmissionIdentity
) => {
  const registrationId = toText(submissionData?.registrationId);
  const roundType = toText(submissionData?.roundType);
  const title = toText(submissionData?.title);
  const description = toText(submissionData?.description);
  const submissionURL = toText(submissionData?.submissionURL);

  const required = {
    registrationId,
    roundType,
    title,
    submissionURL,
  };

  for (const [field, value] of Object.entries(required)) {
    if (!value) {
      throw new AppError(`${field} is required`, 400);
    }
  }

  if (!mongoose.Types.ObjectId.isValid(registrationId)) {
    throw new AppError("Invalid registration ID", 400);
  }

  validateURL(submissionURL);

  const registration = await Registration.findOne({
    _id: registrationId,
    email: toText(identity.email).toLowerCase(),
  });

  if (!registration) {
    throw new AppError("Registration not found or unauthorized", 404);
  }

  const submission = await Submission.create({
    registrationId: registration._id,
    roundType,
    title,
    ...(description ? { description } : {}),
    submissionURL,
    links: submissionData.links ?? [],
    roundKey: toText(submissionData.roundKey) || "main",
    submittedAt: new Date(),
  });

  return submission;
};

// Get submissions of the authenticated user
const getMySubmissionsFromDB = async (identity: SubmissionIdentity) => {
  const registrations = await Registration.find({
    email: toText(identity.email).toLowerCase(),
  }).select("_id");

  const registrationIds = registrations.map(
    (registration) => registration._id
  );

  const submissions = await Submission.find({
    registrationId: { $in: registrationIds },
  }).sort({ createdAt: -1 });

  return submissions;
};

// Get all submissions (admin only)
const getAllSubmissionsFromDB = async (identity: SubmissionIdentity) => {
  // await getAdminFromDB(identity);

  const submissions = await Submission.find().sort({ createdAt: -1 });

  return submissions;
};

// Get a particular submission
const getSubmissionFromDB = async (
  submissionId: string,
  identity: SubmissionIdentity
) => {

  if(!submissionId || !identity.email) {
    throw new AppError("Submission ID and user identity are required", 400);
  }

  const submission = await getOwnedSubmissionFromDB(
    submissionId,
    identity
  );

  return submission;
};

// Update submission
const updateSubmissionIntoDB = async (
  submissionId: string,
  submissionData: UpdateSubmissionInput,
  identity: SubmissionIdentity
) => {
  const submission = await getOwnedSubmissionFromDB(
    submissionId,
    identity
  );

  if (submission.submissionStatus !== "pending") {
    throw new AppError(
      "You can only update submissions that are pending",
      400
    );
  }

  const title =
    submissionData.title !== undefined
      ? toText(submissionData.title)
      : undefined;

  const description =
    submissionData.description !== undefined
      ? toText(submissionData.description)
      : undefined;

  const submissionURL =
    submissionData.submissionURL !== undefined
      ? toText(submissionData.submissionURL)
      : undefined;

  if (
    title === undefined &&
    description === undefined &&
    submissionURL === undefined
  ) {
    throw new AppError("At least one field is required to update", 400);
  }

  if (title !== undefined && !title) {
    throw new AppError("Title cannot be empty", 400);
  }

  if (submissionURL !== undefined) {
    if (!submissionURL) {
      throw new AppError("Submission URL cannot be empty", 400);
    }

    validateURL(submissionURL);
  }

  if (title !== undefined) submission.title = title;
  if (description !== undefined) submission.description = description;
  if (submissionURL !== undefined) submission.submissionURL = submissionURL;
  if (submissionURL !== undefined && submissionData.links) submission.set("links", submissionData.links);

  submission.submittedAt = new Date();

  await submission.save();

  return submission;
};

// Update submission status (admin only)
const updateSubmissionStatusIntoDB = async (
  submissionId: string,
  submissionData: UpdateSubmissionStatusInput,
  identity: SubmissionIdentity
) => {
  // await getAdminFromDB(identity);

  if (!mongoose.Types.ObjectId.isValid(submissionId)) {
    throw new AppError("Invalid submission ID", 400);
  }

  const submissionStatus = toText(
    submissionData?.submissionStatus
  );

  if (!isSubmissionStatus(submissionStatus)) {
    throw new AppError("Invalid submission status", 400);
  }

  const submission = await Submission.findById(submissionId);

  if (!submission) {
    throw new AppError("Submission not found", 404);
  }

  submission.submissionStatus = submissionStatus;
  await submission.save();

  return submission;
};

// Delete submission
const deleteSubmissionFromDB = async (
  submissionId: string,
  identity: SubmissionIdentity
) => {
  const submission = await getOwnedSubmissionFromDB(
    submissionId,
    identity
  );

  if (submission.submissionStatus !== "pending") {
    throw new AppError(
      "You can only delete submissions that are pending",
      400
    );
  }

  await submission.deleteOne();

  return submission;
};

const submissionService = {
  createSubmissionIntoDB,
  getMySubmissionsFromDB,
  getAllSubmissionsFromDB,
  getSubmissionFromDB,
  updateSubmissionIntoDB,
  updateSubmissionStatusIntoDB,
  deleteSubmissionFromDB,
};

export default submissionService;
