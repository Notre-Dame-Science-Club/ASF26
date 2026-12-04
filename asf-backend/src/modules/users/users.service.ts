import User, {
  studentClasses,
  genders,
  bloodGroups,
} from "../../models/user.model.js";
import Institution from "../../models/institution.model.js";
import AppError from "../../utils/appError.js";
import type { CreateUserInput, UserIdentity } from "./users.interface.js";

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

  const required = {
    name,
    phone: phoneInput,
    studentClass,
    institution: institutionId,
    gender,
    bloodGroup,
    address,
  };

  for (const [field, value] of Object.entries(required)) {
    if (!value) {
      throw new AppError(`${field} is required`, 400);
    }
  }

  const phone = phoneInput.replace(/\D/g, "");

  if (phone.length < 10 || phone.length > 15) {
    throw new AppError("Phone number must have 10 to 15 digits", 400);
  }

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
      ...(profilePicture ? { profilePicture } : {}),
    });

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

const getMeFromDB = async (firebaseUid: string) => {
  const user = await User.findOne({ firebaseUid }).populate(
    "institution",
    "name"
  );

  if (!user) {
    throw new AppError("Profile not found", 404);
  }

  return user;
};

const getTeammateFromDB = async (firebaseUid: string, emailInput: unknown) => {
  const notFound = new AppError(
    "No student from your institution found with this email",
    404
  );

  const requester = await User.findOne({ firebaseUid });
  const email = toText(emailInput).toLowerCase();

  if (!requester || !email) {
    throw notFound;
  }

  const target = await User.findOne({ email });

  if (
    !target ||
    target.email === requester.email ||
    String(target.institution) !== String(requester.institution)
  ) {
    throw notFound;
  }

  return { email: target.email, name: target.name };
};

const usersService = {
  createUserIntoDB,
  getMeFromDB,
  getTeammateFromDB,
};

export default usersService;
