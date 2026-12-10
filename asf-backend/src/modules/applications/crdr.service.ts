import { ZodError } from "zod";
import Application from "../../models/application.model.js";
import Notification from "../../models/notification.model.js";
import { nextCode } from "../../models/counter.model.js";
import AppError from "../../utils/appError.js";
import { enqueueEmail } from "../../mail/queue.js";
import { getSettingsDoc } from "../settings/settings.service.js";
import { POSITION_WORDS, type CrdrApplicationInput } from "./crdr.validation.js";

export interface Identity {
  email: string;
  firebaseUid: string;
}

const CONSENT_KEYS = ["consentAccurate", "consentDuties", "consentPromote", "consentGuidelines"] as const;

const ALREADY = () =>
  new AppError("You have already submitted an application for this portal. One application per Google account.", 409, "ALREADY_APPLIED");

/** Saves one CR or DR application. The portal gate and the body validation run before this. */
export const createCrdrApplication = async (input: CrdrApplicationInput, who: Identity) => {
  // Photo rule is a setting (settings.crdr.photoRequired, default true).
  const settings = await getSettingsDoc();
  const photoRequired = settings.crdr?.photoRequired !== false;
  if (photoRequired && !input.photoUrl) {
    throw new ZodError([{ code: "custom", path: ["photoUrl"], message: "A profile photograph is required", input: undefined }]);
  }

  // Friendly early answer. The unique indexes below are the real protection against a race.
  if (await Application.exists({ portal: "crdr", $or: [{ firebaseUid: who.firebaseUid }, { email: who.email }] })) {
    throw ALREADY();
  }

  const { position, fullName, phone, whatsapp, facebookUrl, photoUrl, consentAccurate, consentDuties, consentPromote, consentGuidelines, ...rest } = input;
  void consentAccurate; void consentDuties; void consentPromote; void consentGuidelines;
  const division = input.position === "cr" ? "Dhaka" : input.division;
  const acceptedAt = new Date();
  const consents = Object.fromEntries(CONSENT_KEYS.map((k) => [k, true]));

  const applicationCode = await nextCode(position === "cr" ? "CR" : "DR");

  let application;
  try {
    application = await Application.create({
      firebaseUid: who.firebaseUid,
      email: who.email,
      name: fullName,
      portal: "crdr",
      applicationType: position,
      applicationCode,
      applicationStatus: "pending",
      division,
      district: input.district,
      institutionName: input.institutionName,
      reachBand: input.reachBand,
      photoUrl,
      profile: { phone, whatsapp, facebookUrl, ...rest, division },
      consents: { ...consents, acceptedAt },
      review: { history: [{ status: "pending", by: who.email, at: acceptedAt }] },
    });
  } catch (error) {
    if (typeof error === "object" && error !== null && (error as { code?: number }).code === 11000) throw ALREADY();
    throw error;
  }

  const summary = {
    applicationCode,
    name: fullName,
    position,
    institution: input.institutionName,
    status: "pending" as const,
  };

  // Notification and email must never turn a saved application into an error.
  try {
    await Notification.create({
      userEmail: who.email,
      title: "Application received",
      message: `Your ${position.toUpperCase()} application ${applicationCode} was submitted and is pending review.`,
      type: "application",
      relatedId: application._id,
      relatedCollection: "applications",
    });
  } catch (error) {
    console.error("CR/DR notification failed", error);
  }
  try {
    await enqueueEmail({
      templateKey: "crdr_submitted",
      to: who.email,
      toName: fullName,
      vars: { name: fullName, applicationCode, position: POSITION_WORDS[position], institution: input.institutionName },
      relatedType: "application",
      relatedId: String(application._id),
    });
  } catch (error) {
    console.error("CR/DR confirmation email could not be queued", error);
  }

  return summary;
};

/** The signed-in person's own application, or null. Never returns internal notes or scores. */
export const getMyCrdrApplication = async (who: Identity) => {
  const a = await Application.findOne({ portal: "crdr", firebaseUid: who.firebaseUid }).lean();
  if (!a) return null;
  const profile = (a.profile ?? {}) as Record<string, unknown>;
  return {
    applicationCode: a.applicationCode,
    position: a.applicationType,
    name: a.name,
    email: a.email,
    institution: a.institutionName,
    institutionType: profile.institutionType ?? null,
    division: a.division,
    district: a.district,
    status: a.applicationStatus,
    photoUrl: a.photoUrl ?? null,
    // The applicant's own answers, shown on their dashboard. Consent ticks and anything internal are left out.
    profile: Object.fromEntries(
      ["phone", "whatsapp", "facebookUrl", "classLevel", "group", "hasVolunteered", "experienceDescription", "hasEventExperience", "reachBand", "promotionPlan", "motivation", "drParticipationPlan"]
        .filter((k) => profile[k] !== undefined && profile[k] !== null && profile[k] !== "")
        .map((k) => [k, profile[k]])
    ),
    submittedAt: (a as { createdAt?: Date }).createdAt ?? null,
    // The reason is shown only for a rejection and only if the admin wrote one for the applicant.
    recognition: a.applicationStatus === "approved" ? a.recognition ?? null : null,
  };
};
