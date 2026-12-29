import { ensureParticipantCode } from "../passes/passes.service.js";
import User, {
  studentClasses,
  genders,
  bloodGroups,
} from "../../models/user.model.js";
import Institution from "../../models/institution.model.js";
import { sameInstitution } from "../../utils/sameInstitution.js";
import TelegramAccount from "../../models/telegramAccount.model.js";
import AppError from "../../utils/appError.js";
import { hasAnyRegistration, resolvePromoCodes } from "../promoters/credits.service.js";
import type { CreateUserInput, UserIdentity } from "./users.interface.js";
import { divisionOfDistrict, DIVISIONS } from "../../utils/bdGeo.js";
import { isFacebookUrl, normalizeBdPhone } from "../../utils/validators.js";
import { findUserByStoredPhone, normalizePhone } from "../../utils/phoneLookup.js";

/** Step 10: division + district must be a real pair from Appendix C. */
const checkPlace = (division: string, district: string) => {
  if (!DIVISIONS.includes(division)) {
    throw new AppError("Choose a valid division", 400, "VALIDATION_FAILED");
  }

  if (divisionOfDistrict(district) !== division) {
    throw new AppError("The district does not belong to the chosen division", 400, "VALIDATION_FAILED");
  }
};

/** Step 10: optional WhatsApp (Bangladesh mobile) and Facebook URL. Empty means "not given". */
const optionalContacts = (whatsappInput: unknown, facebookInput: unknown) => {
  const whatsappText = toText(whatsappInput);
  const facebookText = toText(facebookInput);
  let whatsapp = "";

  if (whatsappText) {
    whatsapp = normalizeBdPhone(whatsappText) ?? "";

    if (!whatsapp) {
      throw new AppError("WhatsApp number must be a Bangladesh mobile number (01XXXXXXXXX)", 400, "VALIDATION_FAILED");
    }
  }

  if (facebookText && (facebookText.length > 300 || !isFacebookUrl(facebookText))) {
    throw new AppError("Facebook profile must be a facebook.com link", 400, "VALIDATION_FAILED");
  }

  return { whatsapp, facebookUrl: facebookText };
};

const isProfileIncomplete = (user: { division?: string | null; district?: string | null; preRegistered?: boolean | null }) =>
  !user.division || !user.district || user.preRegistered === true;

/**
 * Step 13: an account made from a club batch has the placeholder firebaseUid `preregistered:<email>`.
 * The first verified Google sign-in with the same email claims it (the token already proves the email).
 * Returns the claimed user or null. Only an unclaimed pre-registered account can be claimed.
 */
const claimPreRegistered = async (firebaseUid: string, email: string) =>
  User.findOneAndUpdate(
    { email: email.toLowerCase(), preRegistered: true, firebaseUid: `preregistered:${email.toLowerCase()}` },
    { $set: { firebaseUid, emailVerified: true } },
    { returnDocument: "after" }
  );

const toText = (value: unknown): string =>
  typeof value === "string" ? value.trim() : "";

const createUserIntoDB = async (
  userData: CreateUserInput,
  identity: UserIdentity
) => {
  const name = toText(userData?.name);
  const phoneInput = toText(userData?.phone);
  const studentClass = toText(userData?.studentClass);
  const institutionId = toText(userData?.institution);
  const gender = toText(userData?.gender);
  const bloodGroup = toText(userData?.bloodGroup);
  const address = toText(userData?.address);
  const profilePicture = toText(userData?.profilePicture);
  const division = toText(userData?.division);
  const district = toText(userData?.district);

  const required = {
    name,
    phone: phoneInput,
    studentClass,
    institution: institutionId,
    gender,
    bloodGroup,
    address,
    division,
    district,
  };

  for (const [field, value] of Object.entries(required)) {
    if (!value) {
      throw new AppError(`${field} is required`, 400);
    }
  }

  // Step 10: Bangladesh mobile, stored as 01XXXXXXXXX (+880 and 88 prefixes accepted).
  const phone = normalizeBdPhone(phoneInput);

  if (!phone) {
    throw new AppError("Phone number must be a Bangladesh mobile number (01XXXXXXXXX)", 400, "VALIDATION_FAILED");
  }

  checkPlace(division, district);
  const contacts = optionalContacts(userData?.whatsapp, userData?.facebookUrl);

  if (!studentClasses.includes(studentClass)) {
    throw new AppError("Invalid class", 400);
  }

  if (!genders.includes(gender)) {
    throw new AppError("Invalid gender", 400);
  }

  if (!bloodGroups.includes(bloodGroup)) {
    throw new AppError("Invalid blood group", 400);
  }

  const institution = await Institution.exists({ _id: institutionId }).catch(
    () => null
  );

  if (!institution) {
    throw new AppError("Institution not found", 400);
  }

  // Step 13: the student was pre-registered by a club. Finish that account instead of making a second one.
  // The club code on it stays (it is locked: registrations already exist); codes typed here are ignored.
  const pre = identity.emailVerified
    ? await User.findOne({ email: identity.email.toLowerCase(), preRegistered: true })
    : null;

  if (pre) {
    pre.firebaseUid = identity.firebaseUid;
    pre.emailVerified = identity.emailVerified;
    pre.name = name;
    pre.phone = phone;
    pre.studentClass = studentClass;
    pre.institution = institution._id;
    pre.gender = gender;
    pre.bloodGroup = bloodGroup;
    pre.address = address;
    pre.division = division;
    pre.district = district;
    if (contacts.whatsapp) pre.whatsapp = contacts.whatsapp;
    if (contacts.facebookUrl) pre.facebookUrl = contacts.facebookUrl;
    if (profilePicture) pre.profilePicture = profilePicture;
    pre.preRegistered = false;
    await pre.save();
    try { await ensureParticipantCode(pre.email); } catch (error) { console.error("Could not give a participant code", error); } // Step 14A

    return pre;
  }

  // Step 9a: optional promo codes. Wrong kind, own code or an unknown code are refused here.
  const referredBy = await resolvePromoCodes(identity.email.toLowerCase(), {
    crdr: userData?.crdrCode,
    club: userData?.clubCode,
  });

  try {
    const user = await User.create({
      firebaseUid: identity.firebaseUid,
      email: identity.email,
      emailVerified: identity.emailVerified,
      role: "user",
      name,
      phone,
      studentClass,
      institution: institution._id,
      gender,
      bloodGroup,
      address,
      division,
      district,
      ...(contacts.whatsapp ? { whatsapp: contacts.whatsapp } : {}),
      ...(contacts.facebookUrl ? { facebookUrl: contacts.facebookUrl } : {}),
      referredBy,
      ...(profilePicture ? { profilePicture } : {}),
    });

    // Step 14A: participant code ASF26-00001 at profile creation. A failure here never blocks the profile
    // (GET /api/users/me and the backfill script give the code later).
    // Telegram-first profile (phone login): attach the Telegram identity
    // so the bot account and this profile are one person, and the bot
    // Reg ID is adopted as the participant code below.
    if (identity.firebaseUid.startsWith("telegram:")) {
      const telegramId = identity.firebaseUid.slice("telegram:".length);
      try {
        await User.updateOne(
          { _id: user._id, telegramId: { $exists: false } },
          { $set: { telegramId } },
        );
        await TelegramAccount.updateOne(
          { telegramId },
          { $set: { linkedUserId: user._id } },
        );
      } catch (error) {
        console.error("Could not link Telegram account to profile", error);
      }
    }
    try {
      const code = await ensureParticipantCode(user.email);
      if (code) user.participantCode = code;
    } catch (error) {
      console.error("Could not give a participant code", error);
    }

    return user;
  } catch (error: unknown) {
    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === 11000
    ) {
      throw new AppError("A user with this email already exists", 409);
    }

    throw error;
  }
};

const getMeFromDB = async (firebaseUid: string, email?: string) => {
  let user = await User.findOne({ firebaseUid }).populate(
    "institution",
    "name"
  );

  // Step 13: first sign-in of a student whom a club pre-registered.
  if (!user && email) {
    const claimed = await claimPreRegistered(firebaseUid, email);

    if (claimed) {
      user = await User.findById(claimed._id).populate("institution", "name");
    }
  }

  if (!user) {
    throw new AppError("Profile not found", 404);
  }

  // Step 14A: older profiles get their participant code on first read.
  if (!user.participantCode) {
    try {
      const code = await ensureParticipantCode(user.email);
      if (code) user.participantCode = code;
    } catch (error) {
      console.error("Could not give a participant code", error);
    }
  }

  // promoLocked: the two promo code fields cannot change after the first registration (Step 9a).
  const promoLocked = await hasAnyRegistration(user.email);

  // profileIncomplete: profiles made before Step 10 have no division/district yet (gentle prompt on the dashboard).
  return { ...user.toObject(), promoLocked, profileIncomplete: isProfileIncomplete(user) };
};

/**
 * Step 10: PATCH /api/users/me/profile. Completes or edits the newer profile fields
 * (division, district, WhatsApp, Facebook, phone). Name, class, institution and gender are not changed here.
 * Not gated by the participant portal: existing participants can always complete their profile.
 */
const updateMyProfileIntoDB = async (
  firebaseUid: string,
  input: { division: string; district: string; whatsapp?: string | null | undefined; facebookUrl?: string | null | undefined; phone?: string | undefined; bloodGroup?: string | undefined; address?: string | undefined }
) => {
  const user = await User.findOne({ firebaseUid });

  if (!user) {
    throw new AppError("Profile not found", 404);
  }

  const division = toText(input.division);
  const district = toText(input.district);
  checkPlace(division, district);
  const contacts = optionalContacts(input.whatsapp, input.facebookUrl);

  const set: Record<string, string> = { division, district };
  const unset: Record<string, ""> = {};

  if (input.phone !== undefined) {
    const phone = normalizeBdPhone(toText(input.phone));

    if (!phone) {
      throw new AppError("Phone number must be a Bangladesh mobile number (01XXXXXXXXX)", 400, "VALIDATION_FAILED");
    }

    set.phone = phone;
  }

  // Step 13: a claimed pre-registered account must add blood group and address; then it is a normal profile.
  if (user.preRegistered) {
    const bloodGroup = toText(input.bloodGroup);
    const address = toText(input.address);

    if (!bloodGroups.includes(bloodGroup)) {
      throw new AppError("Choose your blood group", 400, "VALIDATION_FAILED");
    }

    if (address.length < 3 || address.length > 300) {
      throw new AppError("Address is required (3 to 300 characters)", 400, "VALIDATION_FAILED");
    }

    set.bloodGroup = bloodGroup;
    set.address = address;
  }

  if (contacts.whatsapp) set.whatsapp = contacts.whatsapp;
  else unset.whatsapp = "";
  if (contacts.facebookUrl) set.facebookUrl = contacts.facebookUrl;
  else unset.facebookUrl = "";

  await User.updateOne(
    { _id: user._id },
    { $set: { ...set, ...(user.preRegistered ? { preRegistered: false } : {}) }, ...(Object.keys(unset).length ? { $unset: unset } : {}) }
  );

  return getMeFromDB(firebaseUid);
};

/** PATCH /api/users/me/promo-codes. Allowed until the first registration; both fields are replaced together. */
const updatePromoCodesIntoDB = async (firebaseUid: string, input: { crdrCode?: unknown; clubCode?: unknown }) => {
  const user = await User.findOne({ firebaseUid });

  if (!user) {
    throw new AppError("Profile not found", 404);
  }

  if (await hasAnyRegistration(user.email)) {
    throw new AppError(
      "Your promo codes are locked because you already have a registration.",
      409,
      "PROMO_LOCKED"
    );
  }

  const current = { crdr: user.referredBy?.crdr ?? null, club: user.referredBy?.club ?? null };
  const next = await resolvePromoCodes(user.email, { crdr: input.crdrCode, club: input.clubCode }, current);

  user.set("referredBy", next);
  await user.save();

  return { referredBy: next, promoLocked: false };
};

const getTeammateFromDB = async (
  firebaseUid: string,
  input: { email?: unknown; phone?: unknown }
) => {
  const byPhone = Boolean(toText(input?.phone));
  const notFound = new AppError(
    byPhone
      ? "No student from your institution found with this phone number"
      : "No student from your institution found with this email",
    404
  );

  const requester = await User.findOne({ firebaseUid });
  if (!requester) {
    throw notFound;
  }

  let target = null;
  let phone: string | undefined;
  if (byPhone) {
    phone = normalizePhone(toText(input.phone)) ?? undefined;
    if (!phone) {
      throw new AppError("Enter a valid phone number", 400);
    }
    target = await findUserByStoredPhone(phone);
  } else {
    const email = toText(input?.email).toLowerCase();
    if (!email) {
      throw notFound;
    }
    target = await User.findOne({ email });
  }

  if (
    !target ||
    target.email === requester.email ||
    !(await sameInstitution(target.institution, requester.institution))
  ) {
    throw notFound;
  }

  return { email: target.email, name: target.name, ...(phone ? { phone } : {}) };
};

const usersService = {
  createUserIntoDB,
  getMeFromDB,
  updatePromoCodesIntoDB,
  updateMyProfileIntoDB,
  getTeammateFromDB,
};

export default usersService;
