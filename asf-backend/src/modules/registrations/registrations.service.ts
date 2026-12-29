import { isValidObjectId, type Types } from "mongoose";
import Registration from "../../models/registration.model.js";
import Payment from "../../models/payment.model.js";
import SubSegment from "../../models/subSegment.model.js";
import User from "../../models/user.model.js";
import { withLock } from "../../utils/lock.js";
import AppError from "../../utils/appError.js";
import { isEligible, isRegistrationOpen } from "../../utils/eventRules.js";
import notificationsService from "../notifications/notifications.service.js";
import { recomputeCreditsSafe, cleanCode } from "../promoters/credits.service.js";
import { recomputePassesSafe } from "../passes/passes.service.js";
import { enqueueEmail } from "../../mail/queue.js";
import { findUserByStoredPhone, normalizePhone, telegramIdForUser } from "../../utils/phoneLookup.js";
import Institution from "../../models/institution.model.js";
import { normalizeName } from "../../utils/normalizeName.js";

// Institution is an ObjectId; duplicate records for one college
// ("Name" vs "Name [EIIN]") must still count as the same institution.
const sameInstitution = async (a: unknown, b: unknown): Promise<boolean> => {
  if (String(a) === String(b)) return true;
  const docs = await Institution.find({ _id: { $in: [a, b] } }).select("name normalizedName").lean();
  if (docs.length < 2) return false;
  return normalizeName(docs[0]!.name) === normalizeName(docs[1]!.name);
};
import { telegramDeps } from "../telegram/telegram.deps.js";
import type {
  CreateRegistrationInput,
  RegistrationFilters,
  UpdateRegistrationStatusInput,
} from "./registrations.interface.js";

const toText = (value: unknown): string =>
  typeof value === "string" ? value.trim() : "";

const findUserByUid = async (firebaseUid: string) => {
  const user = await User.findOne({ firebaseUid });

  if (!user) {
    throw new AppError("Profile not found", 404);
  }

  return user;
};

const findActiveRegistration = (subSegment: Types.ObjectId, email: string) =>
  Registration.findOne({
    subSegment,
    registrationStatus: { $ne: "rejected" },
    $or: [{ email }, { "teamMembers.email": email }],
  });

const findPaymentsByRegistration = async (registrationIds: Types.ObjectId[]) => {
  const payments = await Payment.find({
    registrationId: { $in: registrationIds },
  }).lean();
  const byRegistration = new Map<string, (typeof payments)[number]>();

  for (const payment of payments) {
    byRegistration.set(String(payment.registrationId), payment);
  }

  return byRegistration;
};

const getEventName = async (subSegment: Types.ObjectId): Promise<string> => {
  const event = await SubSegment.findById(subSegment).select("name");

  return event ? event.name : "the event";
};

interface FormFieldRule {
  key: string;
  label: string;
  type?: string | null | undefined;
  required?: boolean | null | undefined;
  options?: string[] | null | undefined;
}

const cleanFormResponses = (
  formFields: FormFieldRule[],
  raw: unknown
): Record<string, string | number> => {
  const source =
    typeof raw === "object" && raw !== null && !Array.isArray(raw)
      ? (raw as Record<string, unknown>)
      : {};
  const cleaned: Record<string, string | number> = {};

  for (const field of formFields) {
    const value = source[field.key];
    const text = typeof value === "string" ? value.trim() : value;

    if (text === undefined || text === null || text === "") {
      if (field.required === true) {
        throw new AppError(`${field.label} is required`, 400);
      }

      continue;
    }

    if (field.type === "number") {
      const number =
        typeof text === "number" || typeof text === "string"
          ? Number(text)
          : NaN;

      if (!Number.isFinite(number)) {
        throw new AppError(`${field.label} must be a number`, 400);
      }

      cleaned[field.key] = number;
      continue;
    }

    if (typeof text !== "string") {
      throw new AppError(`${field.label} is invalid`, 400);
    }

    if (field.type === "select") {
      if (!(field.options ?? []).includes(text)) {
        throw new AppError(`${field.label} must be one of the listed options`, 400);
      }
    } else if (text.length > 500) {
      throw new AppError(`${field.label} must be at most 500 characters`, 400);
    }

    cleaned[field.key] = text;
  }

  return cleaned;
};

const createRegistrationIntoDB = async (
  firebaseUid: string,
  input: CreateRegistrationInput
) => {
  const user = await findUserByUid(firebaseUid);

  if (typeof input?.subSegmentId !== "string" || !isValidObjectId(input.subSegmentId)) {
    throw new AppError("Event not found", 404);
  }

  const subSegment = await SubSegment.findById(input.subSegmentId);

  if (!subSegment || subSegment.deletedAt) {
    throw new AppError("Event not found", 404);
  }

  // Step 10: a group (the Fr. Timm page) is never registered itself, only its tracks.
  if (subSegment.kind === "group") {
    throw new AppError("Choose one of the tracks of this event to register", 400, "EVENT_IS_GROUP");
  }

  // Step 10: invitation-only and on-the-spot events take no website registration.
  if (subSegment.registrationMode === "invite") {
    throw new AppError("This event is by invitation only", 403, "EVENT_INVITE_ONLY");
  }

  if (subSegment.registrationMode === "onspot") {
    throw new AppError(
      "Registration for this event happens on the spot at the festival",
      403,
      "EVENT_ONSPOT_ONLY"
    );
  }

  if (!isRegistrationOpen(subSegment)) {
    throw new AppError("Registration is closed for this event", 400);
  }

  if (!isEligible(subSegment, user)) {
    throw new AppError("This event is not open for your class", 403, "CLASS_NOT_ELIGIBLE");
  }

  if (await findActiveRegistration(subSegment._id, user.email)) {
    throw new AppError(
      "You are already registered or part of a team for this event",
      409
    );
  }

  if (typeof subSegment.capacity === "number") {
    const taken = await Registration.countDocuments({
      subSegment: subSegment._id,
      registrationStatus: { $ne: "rejected" },
    });

    if (taken >= subSegment.capacity) {
      throw new AppError("This event is full", 409, "EVENT_FULL");
    }
  }

  let registrationType: "solo" | "team";

  if (subSegment.registrationType === "both") {
    if (input.registrationType !== "solo" && input.registrationType !== "team") {
      throw new AppError("Choose solo or team registration", 400);
    }

    registrationType = input.registrationType;
  } else {
    registrationType = subSegment.registrationType === "team" ? "team" : "solo";
  }

  let teamName = "";
  const teamMembers: { email: string; name: string; phone?: string }[] = [];

  if (registrationType === "team") {
    teamName = toText(input.teamName);

    if (!teamName) {
      throw new AppError("Team name is required", 400);
    }

    const emails = (Array.isArray(input.teamMemberEmails) ? input.teamMemberEmails : [])
      .map((email: unknown) => toText(email).toLowerCase());

    if (emails.some((email) => !email)) {
      throw new AppError("Teammate email is invalid", 400);
    }

    // Teammates may also be added by the phone number stored in the DB
    // (bot calling/login number or profile phone). A phone resolves to
    // the same account the email path would find; all checks below run
    // on the resolved account, so adding one person by email and again
    // by phone is a duplicate.
    const phones = (Array.isArray(input.teamMemberPhones) ? input.teamMemberPhones : [])
      .map((phone: unknown) => toText(phone));

    const resolved: { member: InstanceType<typeof User>; phone?: string }[] = [];
    for (const email of emails) {
      const member = await User.findOne({ email });
      if (!member) {
        throw new AppError(`${email} does not have an account`, 400);
      }
      resolved.push({ member });
    }
    for (const rawPhone of phones) {
      const phone = normalizePhone(rawPhone);
      if (!phone) {
        throw new AppError("Teammate phone number is invalid", 400);
      }
      const member = await findUserByStoredPhone(phone);
      if (!member) {
        throw new AppError(`${phone} does not have an account`, 400);
      }
      resolved.push({ member, phone });
    }

    const memberEmails = resolved.map(({ member }) => member.email);
    if (new Set(memberEmails).size !== memberEmails.length) {
      throw new AppError("Teammates must be different people", 400);
    }

    if (memberEmails.includes(user.email)) {
      throw new AppError("You cannot add yourself as a teammate", 400);
    }

    // Step 10: teamMin may be 1 for "maximum N" events, so a team of one (no teammates) is allowed there.
    const size = resolved.length + 1;

    if (size < subSegment.teamMin || size > subSegment.teamMax) {
      throw new AppError(
        `Team size must be between ${subSegment.teamMin} and ${subSegment.teamMax} including you`,
        400
      );
    }

    for (const { member, phone } of resolved) {
      const email = member.email;

      if (subSegment.teamScope !== "none" && !(await sameInstitution(member.institution, user.institution))) {
        throw new AppError(`${email} belongs to a different institution`, 400);
      }

      if (subSegment.sameGender && member.gender !== user.gender) {
        throw new AppError(
          `${email} must be of the same gender as the team leader for this event`,
          400
        );
      }

      if (!isEligible(subSegment, member)) {
        throw new AppError(`${email} is not eligible for this event`, 400);
      }

      if (await findActiveRegistration(subSegment._id, email)) {
        throw new AppError(
          `${email} is already registered or part of a team for this event`,
          409
        );
      }

      teamMembers.push({ email, name: member.name, ...(phone ? { phone } : {}) });
    }
  }

  const formResponses = cleanFormResponses(subSegment.formFields, input.formResponses);

  // per_head events (Hunt the Hidden) charge the fee for every team member: 2 members x 100 = 200 BDT
  const headCount = registrationType === "team" ? teamMembers.length + 1 : 1;
  const unitFee = subSegment.registrationFee ?? 0;
  // Step 14A (plan v5 D19, Q14): an event flagged coveredByFullPass charges nothing to people who hold a Full Pass
  // NOW. per_head: only the heads without a Full Pass pay; per registration: waived when the leader holds one.
  // The result is stored in feeCharged and never recomputed later.
  let payingHeads = headCount;
  if (unitFee > 0 && subSegment.coveredByFullPass) {
    const holders = await User.countDocuments({
      email: { $in: [user.email, ...teamMembers.map((member) => member.email)] },
      "pass.type": "full",
    });
    payingHeads = headCount - holders;
    if (subSegment.feeMode !== "per_head" && user.pass?.type === "full") payingHeads = 0;
  }
  const fee =
    subSegment.feeMode === "per_head"
      ? unitFee * payingHeads
      : subSegment.coveredByFullPass && user.pass?.type === "full"
        ? 0
        : unitFee;
  let paymentMethod = "";
  let transactionId = "";

  if (fee > 0) {
    paymentMethod = toText(input.paymentMethod);
    transactionId = toText(input.transactionId);

    if (!paymentMethod) {
      throw new AppError("Payment method is required", 400);
    }

    if (transactionId.length < 4) {
      throw new AppError("Transaction ID must be at least 4 characters", 400);
    }

    if (await Payment.exists({ transactionId })) {
      throw new AppError("This transaction ID is already used", 409);
    }
  }

  const makeRegistration = () => Registration.create({
    email: user.email,
    name: user.name,
    subSegment: subSegment._id,
    formResponses,
    registrationType,
    ...(registrationType === "team" ? { teamName, teamMembers } : {}),
    registrationStatus: fee > 0 ? "pending" : "confirmed",
    // Step 10: store what was charged; old registrations are never recomputed.
    feeCharged: fee,
    ...(subSegment.groupName ? { groupName: subSegment.groupName } : {}),
    paymentStatus: fee > 0 ? "pending" : "not_required",
    // Step 9a: both promo codes of the profile are copied onto the registration for audit.
    ...(cleanCode(user.referredBy?.crdr) ? { referralCodeCrdr: cleanCode(user.referredBy?.crdr) } : {}),
    ...(cleanCode(user.referredBy?.club) ? { referralCodeClub: cleanCode(user.referredBy?.club) } : {}),
  });
  // Step 15: a capped event takes the seat inside a lock, so 100 people pressing Register at once cannot pass the capacity
  // (the early check above is only a friendly first answer).
  const registration =
    typeof subSegment.capacity === "number"
      ? await withLock(`event:${subSegment._id}`, async () => {
          const taken = await Registration.countDocuments({ subSegment: subSegment._id, registrationStatus: { $ne: "rejected" } });
          if (taken >= (subSegment.capacity as number)) throw new AppError("This event is full", 409, "EVENT_FULL");
          return makeRegistration();
        }, "Many people are registering right now. Please try again in a moment.")
      : await makeRegistration();

  if (fee > 0) {
    try {
      await Payment.create({
        registrationId: registration._id,
        email: user.email,
        amount: fee,
        paymentMethod,
        transactionId,
        paymentStatus: "pending",
      });
    } catch (error: unknown) {
      await Registration.findByIdAndDelete(registration._id);
      throw error;
    }
  }

  // Step 9b: a free event is confirmed at once, so credits can change now.
  await recomputeCreditsSafe([user.email, ...teamMembers.map((member) => member.email)]);
  await recomputePassesSafe([user.email, ...teamMembers.map((member) => member.email)]); // Step 14A

  // Free events are confirmed at once; paid ones wait for payment verification.
  await queueRegistrationEmails(
    fee > 0 ? "registration_received" : "registration_confirmed",
    [{ email: user.email, name: user.name }, ...teamMembers.map((member) => ({ email: member.email, name: member.name }))],
    { eventName: await getEventName(registration.subSegment) },
    String(registration._id)
  );

  await notificationsService.createNotificationsIntoDB([user.email], {
    title: "Registration received",
    message: `Your registration for ${subSegment.name} has been received.`,
    type: "registration",
    relatedId: registration._id,
    relatedCollection: "registrations",
  });

  await notificationsService.createNotificationsIntoDB(
    teamMembers.map((member) => member.email),
    {
      title: "Added to a team",
      message: `${user.name} added you to team ${teamName} for ${subSegment.name}`,
      type: "registration",
      relatedId: registration._id,
      relatedCollection: "registrations",
    }
  );

  // Members added by phone also get a Telegram notice when their
  // account is linked to the bot (best-effort; email + in-app notice
  // above already went to everyone). No SMS.
  for (const member of teamMembers.filter((m) => m.phone)) {
    try {
      const owner = await User.findOne({ email: member.email }).select("telegramId").lean();
      const telegramId = owner ? await telegramIdForUser(owner) : null;
      if (telegramId) {
        await telegramDeps.sendBotMessage(
          telegramId,
          `${user.name} added you to team ${teamName} for ${subSegment.name}. Open the fest website dashboard to see your team.`
        );
      }
    } catch {
      // Bot not configured or unreachable: registration already saved.
    }
  }

  return registration;
};

const getMyRegistrationsFromDB = async (firebaseUid: string) => {
  const user = await findUserByUid(firebaseUid);

  const registrations = await Registration.find({
    $or: [{ email: user.email }, { "teamMembers.email": user.email }],
  })
    .sort({ createdAt: -1 })
    .populate("subSegment", "name segmentName registrationFee feeMode registrationType groupName slug mode submissionKind rounds")
    .lean();

  const paymentByRegistration = await findPaymentsByRegistration(
    registrations.map((registration) => registration._id)
  );

  return registrations.map((registration) => {
    const payment = paymentByRegistration.get(String(registration._id));

    return {
      ...registration,
      myRole: registration.email === user.email ? "leader" : "member",
      leader: { email: registration.email, name: registration.name },
      payment: payment
        ? {
            transactionId: payment.transactionId,
            paymentStatus: payment.paymentStatus,
          }
        : null,
    };
  });
};

const cancelRegistrationFromDB = async (firebaseUid: string, id: string) => {
  const user = await findUserByUid(firebaseUid);

  if (!isValidObjectId(id)) {
    throw new AppError("Registration not found", 404);
  }

  const registration = await Registration.findById(id);

  if (!registration) {
    throw new AppError("Registration not found", 404);
  }

  if (registration.email !== user.email) {
    throw new AppError("Only the team leader can cancel this registration", 403);
  }

  if (
    registration.registrationStatus !== "pending" &&
    registration.paymentStatus !== "not_required"
  ) {
    throw new AppError("This registration can no longer be cancelled", 400);
  }

  await Payment.deleteMany({ registrationId: registration._id });
  await Registration.findByIdAndDelete(registration._id);
  await recomputeCreditsSafe([registration.email, ...registration.teamMembers.map((member) => member.email)]);
  await recomputePassesSafe([registration.email, ...registration.teamMembers.map((member) => member.email)]); // Step 14A

  const eventName = await getEventName(registration.subSegment);

  await notificationsService.createNotificationsIntoDB(
    registration.teamMembers.map((member) => member.email),
    {
      title: "Team registration cancelled",
      message: `${registration.name} cancelled the registration of team ${registration.teamName ?? ""} for ${eventName}`,
      type: "registration",
    }
  );

  return { _id: registration._id };
};

const getRegistrationsFromDB = async (filters: RegistrationFilters) => {
  const query: Record<string, unknown> = {};

  if (filters.subSegment) {
    if (!isValidObjectId(filters.subSegment)) {
      throw new AppError("Invalid sub-segment", 400);
    }

    query.subSegment = filters.subSegment;
  }

  if (filters.status) {
    query.registrationStatus = filters.status;
  }

  const registrations = await Registration.find(query)
    .sort({ createdAt: -1 })
    .populate("subSegment", "name segmentName")
    .lean();

  const paymentByRegistration = await findPaymentsByRegistration(
    registrations.map((registration) => registration._id)
  );

  return registrations.map((registration) => ({
    ...registration,
    payment: paymentByRegistration.get(String(registration._id)) ?? null,
  }));
};

// An email problem must never fail the registration itself. Sweeper / immediate attempt sends it.
const queueRegistrationEmails = async (
  templateKey: string,
  recipients: { email: string; name?: string }[],
  vars: { eventName: string; reason?: string },
  relatedId: string,
  immediate = true
) => {
  for (const { email: to, name } of recipients) {
    try {
      await enqueueEmail({ templateKey, to, ...(name ? { toName: name } : {}), vars: { ...vars, name: name?.trim() || "participant" }, relatedType: "registration", relatedId, immediate });
    } catch {
      console.error("Could not queue a registration email");
    }
  }
};

const updateRegistrationStatusIntoDB = async (
  adminEmail: string,
  id: string,
  input: UpdateRegistrationStatusInput,
  immediate = true // bulk passes false: the sweeper sends in batches
) => {
  const status = input?.status;

  if (status !== "confirmed" && status !== "rejected") {
    throw new AppError("Status must be confirmed or rejected", 400);
  }

  if (!isValidObjectId(id)) {
    throw new AppError("Registration not found", 404);
  }

  const registration = await Registration.findById(id);

  if (!registration) {
    throw new AppError("Registration not found", 404);
  }

  // Step 14A (plan v5 D18): a CONFIRMED free registration (nothing was paid) may be rejected later, for example a
  // Wall Magazine team that broke the rules; the free Full Pass then falls back through recomputePass.
  const rejectingConfirmedFree =
    status === "rejected" &&
    registration.registrationStatus === "confirmed" &&
    registration.paymentStatus === "not_required";

  if (registration.registrationStatus !== "pending" && !rejectingConfirmedFree) {
    throw new AppError("Only pending registrations can be reviewed", 400);
  }

  const reason = toText(input.rejectionReason);

  if (status === "rejected" && !reason) {
    throw new AppError("Rejection reason is required", 400);
  }

  // Atomic claim: two admins (or a repeated bulk action) cannot both review the same row.
  const claim = await Registration.updateOne(
    { _id: registration._id, registrationStatus: rejectingConfirmedFree ? "confirmed" : "pending" },
    { $set: { registrationStatus: status } }
  );

  if (!claim.modifiedCount) {
    throw new AppError("Only pending registrations can be reviewed", 400);
  }

  const now = new Date();

  if (status === "confirmed") {
    registration.registrationStatus = "confirmed";
    registration.paymentStatus =
      registration.paymentStatus === "not_required" ? "not_required" : "verified";

    await Payment.updateMany(
      { registrationId: registration._id },
      {
        paymentStatus: "completed",
        paidAt: now,
        verifiedBy: adminEmail,
        verifiedAt: now,
      }
    );
  } else {
    registration.registrationStatus = "rejected";
    // a free registration stays "not_required": there was never a payment to reject
    registration.paymentStatus = rejectingConfirmedFree ? "not_required" : "rejected";
    registration.rejectionReason = reason;

    await Payment.updateMany(
      { registrationId: registration._id },
      {
        paymentStatus: "failed",
        verifiedBy: adminEmail,
        verifiedAt: now,
      }
    );
  }

  await registration.save();
  await recomputeCreditsSafe([registration.email, ...registration.teamMembers.map((member) => member.email)]);
  await recomputePassesSafe([registration.email, ...registration.teamMembers.map((member) => member.email)]); // Step 14A

  const eventName = await getEventName(registration.subSegment);

  await notificationsService.createNotificationsIntoDB(
    [registration.email, ...registration.teamMembers.map((member) => member.email)],
    {
      title: status === "confirmed" ? "Registration confirmed" : "Registration rejected",
      message:
        status === "confirmed"
          ? `The registration for ${eventName} has been confirmed.`
          : `The registration for ${eventName} was rejected. Reason: ${reason}`,
      type: "registration",
      relatedId: registration._id,
      relatedCollection: "registrations",
    }
  );

  await queueRegistrationEmails(
    `registration_${status}`,
    [{ email: registration.email, name: registration.name }, ...registration.teamMembers.map((member) => ({ email: member.email, name: member.name }))],
    { eventName, reason: reason?.trim() || "not specified" },
    String(registration._id),
    immediate
  );

  return registration;
};

const registrationsService = {
  createRegistrationIntoDB,
  getMyRegistrationsFromDB,
  cancelRegistrationFromDB,
  getRegistrationsFromDB,
  updateRegistrationStatusIntoDB,
};

export default registrationsService;
