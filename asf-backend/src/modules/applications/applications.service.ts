import mongoose from "mongoose";

import Application from "../../models/application.model.js";
import User from "../../models/user.model.js";
import AppError from "../../utils/appError.js";

import type {
  ApplicationIdentity,
  ApplicationStatus,
  ApplicationType,
  CreateApplicationInput,
  UpdateApplicationStatusInput,
} from "./applications.interface.js";
import referralCodeService from "../referralCode/referralCode.service.js";

const applicationTypes: ApplicationType[] = [
  "cr",
  "dr",
  "club_partner",
];

const applicationStatuses: ApplicationStatus[] = [
  "pending",
  "approved",
  "rejected",
];

const isApplicationType = (value: string): value is ApplicationType =>
  (applicationTypes as string[]).includes(value);

const isApplicationStatus = (value: string): value is ApplicationStatus =>
  (applicationStatuses as string[]).includes(value);

const toText = (value: unknown): string =>
  typeof value === "string" ? value.trim() : "";

// Creates a new application
const createApplicationIntoDB = async (
  applicationData: CreateApplicationInput,
  identity: ApplicationIdentity
) => {
  const name = toText(applicationData?.name);
  const email = toText(identity.email).toLowerCase();
  const firebaseUid = toText(identity.firebaseUid);
  const applicationType = toText(applicationData?.applicationType);

  const required = {
    name,
    email,
    firebaseUid,
    applicationType,
  };

  for (const [field, value] of Object.entries(required)) {
    if (!value) {
      throw new AppError(`${field} is required`, 400);
    }
  }

  if (!isApplicationType(applicationType)) {
    throw new AppError("Invalid application type", 400);
  }

  if (
    applicationData?.formResponses !== undefined &&
    (
      typeof applicationData.formResponses !== "object" ||
      applicationData.formResponses === null ||
      Array.isArray(applicationData.formResponses)
    )
  ) {
    throw new AppError("Form responses must be an object", 400);
  }

  const application = await Application.create({
    firebaseUid,
    email,
    name,
    applicationType,
    ...(applicationData.formResponses !== undefined
      ? { formResponses: applicationData.formResponses }
      : {}),
  });

  return application;
};

// Gets all applications submitted by the logged-in user
const getMyApplicationsFromDB = async (
  identity: ApplicationIdentity
) => {
  const email = toText(identity.email).toLowerCase();
  const firebaseUid = toText(identity.firebaseUid);
  if (!email || !firebaseUid) {
    throw new AppError("User identity not found", 401);
  }

  const applications = await Application.find({
    email,
    firebaseUid,
  }).sort({ createdAt: -1 });

  return applications;
};

// Gets all applications (admin access is handled by middleware)
const getAllApplicationsFromDB = async () => {
  const applications = await Application.find()
    .populate("reviewedBy", "name email")
    .sort({ createdAt: -1 });

  return applications;
};

// Updates application status after admin review
const updateApplicationStatusIntoDB = async (
  applicationId: string,
  applicationData: UpdateApplicationStatusInput,
  identity: ApplicationIdentity
) => {
  if (!mongoose.isValidObjectId(applicationId)) {
    throw new AppError("Invalid application ID", 400);
  }

  const applicationStatus = toText(
    applicationData?.applicationStatus
  );

  if (!isApplicationStatus(applicationStatus)) {
    throw new AppError("Invalid application status", 400);
  }

  const email = toText(identity.email).toLowerCase();

  if (!email) {
    throw new AppError("Admin identity not found", 401);
  }


  const application = await Application.findById(applicationId);

  if (!application) {
    throw new AppError("Application not found", 404);
  }

  application.applicationStatus = applicationStatus;
  application.reviewedBy = identity.firebaseUid;
  application.reviewerEmail = identity.email;
  application.reviewedAt = new Date();

  const savedApplication = await application.save();

  if (savedApplication.applicationStatus === "approved") {
    const referralCode = await referralCodeService.createReferralCodeIntoDB(
      { applicationId: savedApplication._id.toString() },
      { email: savedApplication.email }
    );

    return { ...savedApplication.toObject(), referralCode: referralCode.code };
  } 
  return savedApplication;
};

const ApplicationsService = {
  createApplicationIntoDB,
  getMyApplicationsFromDB,
  getAllApplicationsFromDB,
  updateApplicationStatusIntoDB,
};

export default ApplicationsService;
