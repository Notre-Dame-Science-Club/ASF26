import { ZodError } from "zod";
import Application from "../../models/application.model.js";
import Notification from "../../models/notification.model.js";
import { nextCode } from "../../models/counter.model.js";
import AppError from "../../utils/appError.js";
import { enqueueEmail } from "../../mail/queue.js";
import type { ClubApplicationInput } from "./club.validation.js";
import type { Identity } from "./crdr.service.js";

const ALREADY = () =>
  new AppError("You have already submitted an application for this portal. One application per Google account.", 409, "ALREADY_APPLIED");

const EMAIL_TAKEN = () =>
  new ZodError([{ code: "custom", path: ["clubEmail"], message: "This club email is already used by another application", input: undefined }]);

/** Saves one Club Partner application. The portal gate and the body validation run before this. */
export const createClubApplication = async (input: ClubApplicationInput, who: Identity) => {
  // Friendly early answers. The unique indexes below are the real protection against a race.
  if (await Application.exists({ portal: "club", $or: [{ firebaseUid: who.firebaseUid }, { email: who.email }] })) throw ALREADY();
  if (await Application.exists({ portal: "club", clubEmail: input.clubEmail })) throw EMAIL_TAKEN();

  const { clubName, instituteName, logoUrl, clubEmail, consentAccurate, repName, ...rest } = input;
  void consentAccurate;
  const acceptedAt = new Date();
  const applicationCode = await nextCode("CP");

  let application;
  try {
    application = await Application.create({
      firebaseUid: who.firebaseUid,
      email: who.email,
      name: repName, // the representative; the club's own name is clubName
      portal: "club",
      applicationType: "club_partner",
      applicationCode,
      applicationStatus: "pending",
      clubName,
      institutionName: instituteName,
      logoUrl,
      clubEmail,
      profile: { repName, ...rest },
      consents: { consentAccurate: true, acceptedAt },
      review: { history: [{ status: "pending", by: who.email, at: acceptedAt }] },
    });
  } catch (error) {
    const e = error as { code?: number; keyPattern?: Record<string, unknown> };
    if (e?.code === 11000) throw e.keyPattern && "clubEmail" in e.keyPattern ? EMAIL_TAKEN() : ALREADY();
    throw error;
  }

  const summary = {
    applicationCode,
    clubName,
    institution: instituteName,
    representative: repName,
    status: "pending" as const,
  };

  // Notification and email must never turn a saved application into an error.
  try {
    await Notification.create({
      userEmail: who.email,
      title: "Application received",
      message: `The Club Partner application ${applicationCode} for ${clubName} was submitted and is pending review.`,
      type: "application",
      relatedId: application._id,
      relatedCollection: "applications",
    });
  } catch (error) {
    console.error("Club notification failed", error);
  }
  try {
    // Goes to the club's official email; the representative is copied (plan 6.3).
    const cc = input.repEmail !== clubEmail ? [input.repEmail] : [];
    await enqueueEmail({
      templateKey: "club_submitted",
      to: clubEmail,
      toName: clubName,
      cc,
      vars: { name: clubName, clubName, applicationCode, position: clubName, institution: instituteName },
      relatedType: "application",
      relatedId: String(application._id),
    });
  } catch (error) {
    console.error("Club confirmation email could not be queued", error);
  }

  return summary;
};

/** The signed-in person's own club application, or null. Never returns internal notes or scores. */
export const getMyClubApplication = async (who: Identity) => {
  const a = await Application.findOne({ portal: "club", firebaseUid: who.firebaseUid }).lean();
  if (!a) return null;
  const p = (a.profile ?? {}) as Record<string, unknown>;
  return {
    applicationCode: a.applicationCode,
    clubName: a.clubName ?? null,
    institution: a.institutionName,
    clubCategory: p.clubCategory ?? null,
    categoryOther: p.categoryOther ?? null,
    location: p.location ?? null,
    clubEmail: a.clubEmail ?? null,
    representative: a.name,
    designation: p.repDesignation ?? null,
    repEmail: p.repEmail ?? null,
    logoUrl: a.logoUrl ?? null,
    status: a.applicationStatus,
    submittedAt: (a as { createdAt?: Date }).createdAt ?? null,
    recognition: a.applicationStatus === "approved" ? a.recognition ?? null : null,
  };
};
