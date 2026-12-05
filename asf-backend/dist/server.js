

   import { createRequire } from 'module';

   const require = createRequire(import.meta.url);

  

// src/app.ts
import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";

// src/config/env.ts
import dotenv from "dotenv";
dotenv.config();
var mongoUri = process.env.MONGODB_URI;
var firebaseProjectId = process.env.FIREBASE_PROJECT_ID;
var firebaseClientEmail = process.env.FIREBASE_CLIENT_EMAIL;
var firebasePrivateKey = process.env.FIREBASE_PRIVATE_KEY?.trim().replace(/^["']|["'],?$/g, "");
if (!mongoUri) {
  throw new Error("MONGODB_URI is missing in .env");
}
if (!firebaseProjectId) {
  throw new Error("FIREBASE_PROJECT_ID is missing in .env");
}
if (!firebaseClientEmail) {
  throw new Error("FIREBASE_CLIENT_EMAIL is missing in .env");
}
if (!firebasePrivateKey) {
  throw new Error("FIREBASE_PRIVATE_KEY is missing in .env");
}
var config = {
  port: Number(process.env.PORT) || 5e3,
  MONGODB_URI: mongoUri,
  DB_NAME: process.env.DB_NAME || "asf26",
  DNS_SERVERS: (process.env.DNS_SERVERS ?? "").split(",").map((s) => s.trim()).filter(Boolean),
  client_urls: (process.env.CLIENT_URL || "http://localhost:5173").split(",").map((s) => s.trim().replace(/^["']|["']$/g, "").replace(/\/+$/, "")).filter(Boolean),
  isProduction: process.env.NODE_ENV === "production",
  firebase_project_id: firebaseProjectId,
  firebase_client_email: firebaseClientEmail,
  firebase_private_key: firebasePrivateKey
};
var env_default = config;

// src/modules/users/users.route.ts
import { Router } from "express";

// src/models/user.model.ts
import { Schema, model } from "mongoose";
var studentClasses = [
  "Class 6",
  "Class 7",
  "Class 8",
  "Class 9",
  "Class 10",
  "Class 11",
  "Class 12",
  "Other"
];
var genders = ["Male", "Female", "Other"];
var bloodGroups = [
  "A+",
  "A-",
  "B+",
  "B-",
  "AB+",
  "AB-",
  "O+",
  "O-"
];
var userSchema = new Schema(
  {
    firebaseUid: {
      type: String,
      required: true,
      unique: true,
      trim: true
    },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true
    },
    name: {
      type: String,
      required: true,
      trim: true
    },
    phone: {
      type: String,
      required: true,
      trim: true
    },
    studentClass: {
      type: String,
      required: true,
      enum: studentClasses
    },
    gender: {
      type: String,
      required: true,
      enum: genders
    },
    bloodGroup: {
      type: String,
      required: true,
      enum: bloodGroups
    },
    address: {
      type: String,
      required: true,
      trim: true
    },
    role: {
      type: String,
      required: true,
      enum: ["cr", "dr", "club_partner", "admin", "user"],
      default: "user",
      trim: true
    },
    institution: {
      type: Schema.Types.ObjectId,
      ref: "Institution",
      required: true
    },
    profilePicture: {
      type: String,
      trim: true
    },
    emailVerified: {
      type: Boolean,
      default: false
    },
    applicabilityTags: {
      type: [String],
      default: []
    }
  },
  {
    timestamps: true
  }
);
var User = model(
  "User",
  userSchema,
  "users"
);
var user_model_default = User;

// src/models/institution.model.ts
import { Schema as Schema2, model as model2 } from "mongoose";
var institutionSchema = new Schema2(
  {
    name: {
      type: String,
      required: true,
      unique: true,
      trim: true
    },
    normalizedName: {
      type: String,
      required: true,
      unique: true
    },
    aliases: {
      type: [String],
      default: []
    },
    isVerified: {
      type: Boolean,
      default: false
    }
  },
  {
    timestamps: true,
    versionKey: false
  }
);
var Institution = model2(
  "Institution",
  institutionSchema,
  "institutions"
);
var institution_model_default = Institution;

// src/utils/appError.ts
var AppError = class extends Error {
  statusCode;
  constructor(message, statusCode) {
    super(message);
    this.statusCode = statusCode;
  }
};
var appError_default = AppError;

// src/modules/users/users.service.ts
var toText = (value) => typeof value === "string" ? value.trim() : "";
var createUserIntoDB = async (userData, identity) => {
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
    address
  };
  for (const [field, value] of Object.entries(required)) {
    if (!value) {
      throw new appError_default(`${field} is required`, 400);
    }
  }
  const phone = phoneInput.replace(/\D/g, "");
  if (phone.length < 10 || phone.length > 15) {
    throw new appError_default("Phone number must have 10 to 15 digits", 400);
  }
  if (!studentClasses.includes(studentClass)) {
    throw new appError_default("Invalid class", 400);
  }
  if (!genders.includes(gender)) {
    throw new appError_default("Invalid gender", 400);
  }
  if (!bloodGroups.includes(bloodGroup)) {
    throw new appError_default("Invalid blood group", 400);
  }
  const institution = await institution_model_default.exists({ _id: institutionId }).catch(
    () => null
  );
  if (!institution) {
    throw new appError_default("Institution not found", 400);
  }
  try {
    const user = await user_model_default.create({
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
      ...profilePicture ? { profilePicture } : {}
    });
    return user;
  } catch (error) {
    if (typeof error === "object" && error !== null && "code" in error && error.code === 11e3) {
      throw new appError_default("A user with this email already exists", 409);
    }
    throw error;
  }
};
var getMeFromDB = async (firebaseUid) => {
  const user = await user_model_default.findOne({ firebaseUid }).populate(
    "institution",
    "name"
  );
  if (!user) {
    throw new appError_default("Profile not found", 404);
  }
  return user;
};
var getTeammateFromDB = async (firebaseUid, emailInput) => {
  const notFound = new appError_default(
    "No student from your institution found with this email",
    404
  );
  const requester = await user_model_default.findOne({ firebaseUid });
  const email = toText(emailInput).toLowerCase();
  if (!requester || !email) {
    throw notFound;
  }
  const target = await user_model_default.findOne({ email });
  if (!target || target.email === requester.email || String(target.institution) !== String(requester.institution)) {
    throw notFound;
  }
  return { email: target.email, name: target.name };
};
var usersService = {
  createUserIntoDB,
  getMeFromDB,
  getTeammateFromDB
};
var users_service_default = usersService;

// src/utils/sendError.ts
import mongoose from "mongoose";
var sendError = (res, error, fallbackMessage) => {
  if (error instanceof appError_default) {
    res.status(error.statusCode).send({
      success: false,
      message: error.message
    });
    return;
  }
  if (typeof error === "object" && error !== null && "code" in error && error.code === 11e3) {
    res.status(409).send({
      success: false,
      message: "Duplicate entry"
    });
    return;
  }
  if (error instanceof mongoose.Error.ValidationError) {
    res.status(400).send({
      success: false,
      message: error.message
    });
    return;
  }
  console.error(fallbackMessage, error);
  res.status(500).send({
    success: false,
    message: fallbackMessage
  });
};

// src/modules/users/users.controller.ts
var createUser = async (req, res) => {
  try {
    const user = await users_service_default.createUserIntoDB(req.body, {
      firebaseUid: res.locals.uid,
      email: res.locals.email,
      emailVerified: res.locals.emailVerified
    });
    res.status(201).send({
      success: true,
      message: "User created successfully",
      data: user
    });
  } catch (error) {
    sendError(res, error, "Failed to create user");
  }
};
var getMe = async (req, res) => {
  try {
    const user = await users_service_default.getMeFromDB(res.locals.uid);
    res.status(200).send({
      success: true,
      message: "Profile fetched successfully",
      data: user
    });
  } catch (error) {
    sendError(res, error, "Failed to fetch profile");
  }
};
var getTeammate = async (req, res) => {
  try {
    const teammate = await users_service_default.getTeammateFromDB(
      res.locals.uid,
      req.query.email
    );
    res.status(200).send({
      success: true,
      message: "Teammate found",
      data: teammate
    });
  } catch (error) {
    sendError(res, error, "Failed to find teammate");
  }
};
var usersController = {
  createUser,
  getMe,
  getTeammate
};
var users_controller_default = usersController;

// src/middlewares/verifyToken.ts
import { getAuth } from "firebase-admin/auth";

// src/config/firebase.ts
import { initializeApp, getApps, cert } from "firebase-admin/app";
var firebaseApp = getApps().length ? getApps()[0] : initializeApp({
  credential: cert({
    projectId: env_default.firebase_project_id,
    clientEmail: env_default.firebase_client_email,
    privateKey: env_default.firebase_private_key.replace(/\\n/g, "\n")
  })
});
var firebase_default = firebaseApp;

// src/middlewares/verifyToken.ts
var verifyToken = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader?.startsWith("Bearer ")) {
      res.status(401).json({
        success: false,
        message: "Unauthorized access"
      });
      return;
    }
    const token = authHeader.split(" ")[1];
    const decodedToken = await getAuth(firebase_default).verifyIdToken(token);
    if (!decodedToken.email || decodedToken.email_verified !== true) {
      res.status(401).json({
        success: false,
        message: "A verified email is required"
      });
      return;
    }
    res.locals.uid = decodedToken.uid;
    res.locals.email = decodedToken.email.toLowerCase();
    res.locals.emailVerified = true;
    next();
  } catch {
    res.status(401).json({
      success: false,
      message: "Invalid or expired token"
    });
  }
};

// src/modules/users/users.route.ts
var userRouter = Router();
userRouter.post("/", verifyToken, users_controller_default.createUser);
userRouter.get("/me", verifyToken, users_controller_default.getMe);
userRouter.get("/teammate", verifyToken, users_controller_default.getTeammate);
var users_route_default = userRouter;

// src/modules/institutions/institutions.route.ts
import { Router as Router2 } from "express";

// src/modules/institutions/institutions.service.ts
import { isValidObjectId } from "mongoose";

// src/utils/normalizeName.ts
var normalizeName = (value) => value.toLowerCase().replace(/&/g, "and").replace(/[^a-z0-9 ]/g, "").replace(/ +/g, " ").trim();

// src/modules/institutions/institutions.service.ts
var escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
var getInstitutionsFromDB = async (search) => {
  const normalized = normalizeName(search);
  const filter = normalized ? {
    $or: [
      { normalizedName: { $regex: escapeRegex(normalized) } },
      { aliases: { $regex: escapeRegex(normalized) } }
    ]
  } : {};
  const institutions = await institution_model_default.find(filter).sort({ isVerified: -1, name: 1 }).limit(20).lean();
  return institutions;
};
var createInstitutionIntoDB = async (input) => {
  const name = typeof input?.name === "string" ? input.name.trim() : "";
  const normalizedName = normalizeName(name);
  if (name.length < 3 || !normalizedName) {
    throw new appError_default("Institution name must be at least 3 characters", 400);
  }
  const existing = await institution_model_default.findOne({
    $or: [{ normalizedName }, { aliases: normalizedName }]
  });
  if (existing) {
    return { institution: existing, created: false };
  }
  const institution = await institution_model_default.create({
    name,
    normalizedName,
    isVerified: false
  });
  return { institution, created: true };
};
var updateInstitutionIntoDB = async (id, input) => {
  if (!isValidObjectId(id)) {
    throw new appError_default("Institution not found", 404);
  }
  const update = {};
  if (typeof input?.name === "string" && input.name.trim()) {
    update.name = input.name.trim();
    update.normalizedName = normalizeName(input.name);
  }
  if (Array.isArray(input?.aliases)) {
    update.aliases = input.aliases.map((alias) => typeof alias === "string" ? normalizeName(alias) : "").filter(Boolean);
  }
  if (typeof input?.isVerified === "boolean") {
    update.isVerified = input.isVerified;
  }
  const institution = await institution_model_default.findByIdAndUpdate(id, update, {
    new: true,
    runValidators: true
  });
  if (!institution) {
    throw new appError_default("Institution not found", 404);
  }
  return institution;
};
var institutionsService = {
  getInstitutionsFromDB,
  createInstitutionIntoDB,
  updateInstitutionIntoDB
};
var institutions_service_default = institutionsService;

// src/modules/institutions/institutions.controller.ts
var getInstitutions = async (req, res) => {
  try {
    const search = typeof req.query.search === "string" ? req.query.search : "";
    const institutions = await institutions_service_default.getInstitutionsFromDB(search);
    res.status(200).send({
      success: true,
      message: "Institutions fetched successfully",
      data: institutions
    });
  } catch (error) {
    sendError(res, error, "Failed to fetch institutions");
  }
};
var createInstitution = async (req, res) => {
  try {
    const { institution, created } = await institutions_service_default.createInstitutionIntoDB(req.body);
    res.status(created ? 201 : 200).send({
      success: true,
      message: created ? "Institution created successfully" : "Institution already exists",
      data: institution
    });
  } catch (error) {
    sendError(res, error, "Failed to create institution");
  }
};
var updateInstitution = async (req, res) => {
  try {
    const institution = await institutions_service_default.updateInstitutionIntoDB(
      req.params.id,
      req.body
    );
    res.status(200).send({
      success: true,
      message: "Institution updated successfully",
      data: institution
    });
  } catch (error) {
    sendError(res, error, "Failed to update institution");
  }
};
var institutionsController = {
  getInstitutions,
  createInstitution,
  updateInstitution
};
var institutions_controller_default = institutionsController;

// src/middlewares/verifyAdmin.ts
var verifyAdmin = async (req, res, next) => {
  try {
    const user = await user_model_default.findOne({ email: res.locals.email });
    if (!user || user.role !== "admin") {
      res.status(403).json({
        success: false,
        message: "Admin access required"
      });
      return;
    }
    next();
  } catch (error) {
    sendError(res, error, "Failed to verify admin access");
  }
};

// src/modules/institutions/institutions.route.ts
var institutionRouter = Router2();
institutionRouter.get("/", institutions_controller_default.getInstitutions);
institutionRouter.post("/", verifyToken, institutions_controller_default.createInstitution);
institutionRouter.patch(
  "/:id",
  verifyToken,
  verifyAdmin,
  institutions_controller_default.updateInstitution
);
var institutions_route_default = institutionRouter;

// src/modules/segments/segments.route.ts
import { Router as Router3 } from "express";

// src/modules/segments/segments.service.ts
import { isValidObjectId as isValidObjectId2 } from "mongoose";

// src/models/segment.model.ts
import mongoose2, { Schema as Schema3 } from "mongoose";
var segmentSchema = new Schema3(
  {
    name: {
      type: String,
      unique: true,
      required: true,
      trim: true
    },
    description: {
      type: String,
      required: true,
      trim: true
    },
    image: {
      type: String,
      trim: true
    }
  },
  {
    timestamps: true
  }
);
var Segment = mongoose2.model(
  "Segment",
  segmentSchema,
  "segments"
);
var segment_model_default = Segment;

// src/models/subSegment.model.ts
import { Schema as Schema4, model as model3 } from "mongoose";
var formFieldSchema = new Schema4(
  {
    key: {
      type: String,
      required: true,
      trim: true
    },
    label: {
      type: String,
      required: true,
      trim: true
    },
    type: {
      type: String,
      enum: ["text", "textarea", "number", "select"],
      default: "text"
    },
    required: {
      type: Boolean,
      default: false
    },
    options: {
      type: [String],
      default: []
    }
  },
  { _id: false }
);
var subSegmentSchema = new Schema4(
  {
    segmentName: {
      type: String,
      required: true,
      trim: true
    },
    name: {
      type: String,
      required: true,
      trim: true
    },
    description: {
      type: String,
      trim: true
    },
    registrationFee: {
      type: Number,
      required: true,
      min: 0
    },
    isActive: {
      type: Boolean,
      default: true
    },
    registrationStart: {
      type: Date
    },
    registrationEnd: {
      type: Date
    },
    applicabilityTags: {
      type: [String],
      default: []
    },
    registrationType: {
      type: String,
      enum: ["solo", "team", "both"],
      default: "solo"
    },
    teamMin: {
      type: Number,
      default: 1,
      min: 1
    },
    teamMax: {
      type: Number,
      default: 1,
      min: 1
    },
    capacity: {
      type: Number,
      min: 1
    },
    formFields: {
      type: [formFieldSchema],
      default: []
    }
  },
  {
    timestamps: true
  }
);
subSegmentSchema.index({ segmentName: 1, name: 1 }, { unique: true });
var SubSegment = model3(
  "SubSegment",
  subSegmentSchema,
  "sub_segments"
);
var subSegment_model_default = SubSegment;

// src/utils/eventRules.ts
var isRegistrationOpen = (subSegment) => {
  const now = /* @__PURE__ */ new Date();
  return subSegment.isActive === true && (!subSegment.registrationStart || now >= subSegment.registrationStart) && (!subSegment.registrationEnd || now <= subSegment.registrationEnd);
};
var isEligible = (subSegment, user) => {
  const tags = subSegment.applicabilityTags ?? [];
  if (tags.length === 0) {
    return true;
  }
  return tags.includes(user.studentClass) || (user.applicabilityTags ?? []).some((tag) => tags.includes(tag));
};

// src/modules/segments/segments.service.ts
var registrationTypes = ["solo", "team", "both"];
var fieldTypes = ["text", "textarea", "number", "select"];
var toText2 = (value) => typeof value === "string" ? value.trim() : "";
var toNumber = (value) => typeof value === "number" ? value : typeof value === "string" && value.trim() ? Number(value) : NaN;
var toDate = (value, label) => {
  const date = typeof value === "string" || typeof value === "number" ? new Date(value) : /* @__PURE__ */ new Date(NaN);
  if (Number.isNaN(date.getTime())) {
    throw new appError_default(`${label} is invalid`, 400);
  }
  return date;
};
var parseFormFields = (value) => {
  if (!Array.isArray(value)) {
    throw new appError_default("formFields must be an array", 400);
  }
  const keys = /* @__PURE__ */ new Set();
  return value.map((item) => {
    const field = typeof item === "object" && item !== null ? item : {};
    const key = toText2(field.key);
    const label = toText2(field.label);
    const type = field.type === void 0 ? "text" : toText2(field.type);
    const options = Array.isArray(field.options) ? field.options.map((option) => toText2(option)).filter(Boolean) : [];
    if (!/^[a-zA-Z][a-zA-Z0-9]*$/.test(key)) {
      throw new appError_default(
        "Form field keys must start with a letter and contain only letters and digits",
        400
      );
    }
    if (keys.has(key)) {
      throw new appError_default(`Duplicate form field key: ${key}`, 400);
    }
    keys.add(key);
    if (!label) {
      throw new appError_default(`Label is required for form field ${key}`, 400);
    }
    if (!fieldTypes.includes(type)) {
      throw new appError_default(`Invalid type for form field ${key}`, 400);
    }
    if (type === "select" && options.length === 0) {
      throw new appError_default(`Form field ${key} needs at least one option`, 400);
    }
    return { key, label, type, required: field.required === true, options };
  });
};
var parseSubSegment = (input) => {
  const data = {};
  const body = input ?? {};
  if (body.segmentName !== void 0) {
    data.segmentName = toText2(body.segmentName);
    if (!data.segmentName) {
      throw new appError_default("segmentName is required", 400);
    }
  }
  if (body.name !== void 0) {
    data.name = toText2(body.name);
    if (!data.name) {
      throw new appError_default("name is required", 400);
    }
  }
  if (body.description !== void 0) {
    data.description = toText2(body.description);
  }
  if (body.registrationFee !== void 0) {
    data.registrationFee = toNumber(body.registrationFee);
    if (!Number.isFinite(data.registrationFee) || data.registrationFee < 0) {
      throw new appError_default("registrationFee must be a number of at least 0", 400);
    }
  }
  if (body.isActive !== void 0) {
    if (typeof body.isActive !== "boolean") {
      throw new appError_default("isActive must be true or false", 400);
    }
    data.isActive = body.isActive;
  }
  if (body.registrationStart !== void 0) {
    data.registrationStart = toDate(body.registrationStart, "registrationStart");
  }
  if (body.registrationEnd !== void 0) {
    data.registrationEnd = toDate(body.registrationEnd, "registrationEnd");
  }
  if (body.applicabilityTags !== void 0) {
    if (!Array.isArray(body.applicabilityTags)) {
      throw new appError_default("applicabilityTags must be an array", 400);
    }
    data.applicabilityTags = body.applicabilityTags.map((tag) => toText2(tag)).filter(Boolean);
  }
  if (body.registrationType !== void 0) {
    data.registrationType = toText2(body.registrationType);
    if (!registrationTypes.includes(data.registrationType)) {
      throw new appError_default("registrationType must be solo, team or both", 400);
    }
  }
  if (body.teamMin !== void 0) {
    data.teamMin = toNumber(body.teamMin);
    if (!Number.isFinite(data.teamMin)) {
      throw new appError_default("teamMin must be a number", 400);
    }
  }
  if (body.teamMax !== void 0) {
    data.teamMax = toNumber(body.teamMax);
    if (!Number.isFinite(data.teamMax)) {
      throw new appError_default("teamMax must be a number", 400);
    }
  }
  if (body.capacity !== void 0) {
    data.capacity = toNumber(body.capacity);
    if (!Number.isInteger(data.capacity) || data.capacity < 1) {
      throw new appError_default("capacity must be a whole number of at least 1", 400);
    }
  }
  if (body.formFields !== void 0) {
    data.formFields = parseFormFields(body.formFields);
  }
  return data;
};
var resolveTeamRules = (registrationType, teamMin, teamMax) => {
  if (registrationType === "solo") {
    return { teamMin: 1, teamMax: 1 };
  }
  if (!Number.isInteger(teamMin) || !Number.isInteger(teamMax) || teamMin < 2 || teamMax < teamMin) {
    throw new appError_default(
      "Team events need teamMin of at least 2 and teamMax of at least teamMin",
      400
    );
  }
  return { teamMin, teamMax };
};
var assertSegmentExists = async (segmentName) => {
  const segment = await segment_model_default.exists({ name: segmentName });
  if (!segment) {
    throw new appError_default("Segment not found", 400);
  }
};
var getSegmentsFromDB = async () => {
  const segments = await segment_model_default.find().sort({ createdAt: 1 }).lean();
  const subSegments = await subSegment_model_default.find({ isActive: true }).sort({ createdAt: 1 }).lean();
  return segments.map((segment) => ({
    ...segment,
    subSegments: subSegments.filter((subSegment) => subSegment.segmentName === segment.name).map((subSegment) => ({
      ...subSegment,
      registrationOpen: isRegistrationOpen(subSegment)
    }))
  }));
};
var createSegmentIntoDB = async (input) => {
  const name = toText2(input?.name);
  const description = toText2(input?.description);
  const image = toText2(input?.image);
  if (!name || !description) {
    throw new appError_default("Name and description are required", 400);
  }
  const segment = await segment_model_default.create({
    name,
    description,
    ...image ? { image } : {}
  });
  return segment;
};
var createSubSegmentIntoDB = async (input) => {
  const data = parseSubSegment(input);
  if (!data.segmentName || !data.name || data.registrationFee === void 0) {
    throw new appError_default("segmentName, name and registrationFee are required", 400);
  }
  await assertSegmentExists(data.segmentName);
  const registrationType = data.registrationType ?? "solo";
  const rules = resolveTeamRules(
    registrationType,
    data.teamMin ?? 1,
    data.teamMax ?? 1
  );
  data.registrationType = registrationType;
  data.teamMin = rules.teamMin;
  data.teamMax = rules.teamMax;
  const subSegment = await subSegment_model_default.create(data);
  return subSegment;
};
var updateSubSegmentIntoDB = async (id, input) => {
  if (!isValidObjectId2(id)) {
    throw new appError_default("Sub-segment not found", 404);
  }
  const existing = await subSegment_model_default.findById(id);
  if (!existing) {
    throw new appError_default("Sub-segment not found", 404);
  }
  const data = parseSubSegment(input);
  if (data.segmentName !== void 0) {
    await assertSegmentExists(data.segmentName);
  }
  if (data.registrationType !== void 0 || data.teamMin !== void 0 || data.teamMax !== void 0) {
    const registrationType = data.registrationType ?? existing.registrationType;
    const rules = resolveTeamRules(
      registrationType,
      data.teamMin ?? existing.teamMin,
      data.teamMax ?? existing.teamMax
    );
    data.registrationType = registrationType;
    data.teamMin = rules.teamMin;
    data.teamMax = rules.teamMax;
  }
  const subSegment = await subSegment_model_default.findByIdAndUpdate(id, data, {
    new: true,
    runValidators: true
  });
  if (!subSegment) {
    throw new appError_default("Sub-segment not found", 404);
  }
  return subSegment;
};
var segmentsService = {
  getSegmentsFromDB,
  createSegmentIntoDB,
  createSubSegmentIntoDB,
  updateSubSegmentIntoDB
};
var segments_service_default = segmentsService;

// src/modules/segments/segments.controller.ts
var getSegments = async (req, res) => {
  try {
    const segments = await segments_service_default.getSegmentsFromDB();
    res.status(200).send({
      success: true,
      message: "Segments fetched successfully",
      data: segments
    });
  } catch (error) {
    sendError(res, error, "Failed to fetch segments");
  }
};
var createSegment = async (req, res) => {
  try {
    const segment = await segments_service_default.createSegmentIntoDB(req.body);
    res.status(201).send({
      success: true,
      message: "Segment created successfully",
      data: segment
    });
  } catch (error) {
    sendError(res, error, "Failed to create segment");
  }
};
var createSubSegment = async (req, res) => {
  try {
    const subSegment = await segments_service_default.createSubSegmentIntoDB(req.body);
    res.status(201).send({
      success: true,
      message: "Sub-segment created successfully",
      data: subSegment
    });
  } catch (error) {
    sendError(res, error, "Failed to create sub-segment");
  }
};
var updateSubSegment = async (req, res) => {
  try {
    const subSegment = await segments_service_default.updateSubSegmentIntoDB(
      req.params.id,
      req.body
    );
    res.status(200).send({
      success: true,
      message: "Sub-segment updated successfully",
      data: subSegment
    });
  } catch (error) {
    sendError(res, error, "Failed to update sub-segment");
  }
};
var segmentsController = {
  getSegments,
  createSegment,
  createSubSegment,
  updateSubSegment
};
var segments_controller_default = segmentsController;

// src/modules/segments/segments.route.ts
var segmentRouter = Router3();
segmentRouter.get("/", segments_controller_default.getSegments);
segmentRouter.post("/", verifyToken, verifyAdmin, segments_controller_default.createSegment);
segmentRouter.post(
  "/sub-segments",
  verifyToken,
  verifyAdmin,
  segments_controller_default.createSubSegment
);
segmentRouter.patch(
  "/sub-segments/:id",
  verifyToken,
  verifyAdmin,
  segments_controller_default.updateSubSegment
);
var segments_route_default = segmentRouter;

// src/modules/registrations/registrations.route.ts
import { Router as Router4 } from "express";

// src/modules/registrations/registrations.service.ts
import { isValidObjectId as isValidObjectId4 } from "mongoose";

// src/models/registration.model.ts
import { Schema as Schema5, model as model4 } from "mongoose";
var teamMemberSchema = new Schema5(
  {
    email: {
      type: String,
      required: true,
      lowercase: true,
      trim: true
    },
    name: {
      type: String,
      required: true,
      trim: true
    }
  },
  { _id: false }
);
var registrationSchema = new Schema5(
  {
    email: {
      type: String,
      required: true,
      lowercase: true,
      trim: true
    },
    name: {
      type: String,
      required: true,
      trim: true
    },
    subSegment: {
      type: Schema5.Types.ObjectId,
      ref: "SubSegment",
      required: true
    },
    formResponses: {
      type: Schema5.Types.Mixed
    },
    registrationType: {
      type: String,
      required: true,
      enum: ["team", "solo"]
    },
    teamName: {
      type: String,
      trim: true
    },
    teamMembers: {
      type: [teamMemberSchema],
      default: []
    },
    registrationStatus: {
      type: String,
      required: true,
      enum: ["pending", "confirmed", "rejected"],
      default: "pending",
      trim: true
    },
    paymentStatus: {
      type: String,
      required: true,
      enum: ["not_required", "pending", "verified", "rejected"],
      default: "pending",
      trim: true
    },
    rejectionReason: {
      type: String,
      trim: true
    },
    referralCode: {
      type: String,
      trim: true
    }
  },
  {
    timestamps: true
  }
);
registrationSchema.index({ email: 1, subSegment: 1 });
registrationSchema.index({ "teamMembers.email": 1, subSegment: 1 });
var Registration = model4(
  "Registration",
  registrationSchema,
  "registrations"
);
var registration_model_default = Registration;

// src/models/payment.model.ts
import { Schema as Schema6, model as model5 } from "mongoose";
var paymentSchema = new Schema6(
  {
    registrationId: {
      type: Schema6.Types.ObjectId,
      ref: "Registration",
      required: true
    },
    email: {
      type: String,
      required: true,
      lowercase: true,
      trim: true
    },
    amount: {
      type: Number,
      required: true,
      min: 0
    },
    currency: {
      type: String,
      required: true,
      enum: ["BDT"],
      default: "BDT"
    },
    paymentMethod: {
      type: String,
      required: true,
      trim: true
    },
    transactionId: {
      type: String,
      required: true,
      unique: true,
      trim: true
    },
    paymentStatus: {
      type: String,
      required: true,
      enum: [
        "pending",
        "completed",
        "failed",
        "cancelled",
        "refunded"
      ],
      default: "pending"
    },
    paidAt: {
      type: Date
    },
    verifiedBy: {
      type: String,
      trim: true
    },
    verifiedAt: {
      type: Date
    }
  },
  {
    timestamps: true,
    versionKey: false
  }
);
var Payment = model5(
  "Payment",
  paymentSchema,
  "payments"
);
var payment_model_default = Payment;

// src/modules/notifications/notifications.service.ts
import { isValidObjectId as isValidObjectId3 } from "mongoose";

// src/models/notification.model.ts
import { Schema as Schema7, model as model6 } from "mongoose";
var notificationSchema = new Schema7(
  {
    userEmail: {
      type: String,
      required: true,
      lowercase: true,
      trim: true
    },
    title: {
      type: String,
      required: true,
      trim: true
    },
    message: {
      type: String,
      required: true,
      trim: true
    },
    type: {
      type: String,
      required: true,
      enum: [
        "registration",
        "payment",
        "submission",
        "application",
        "announcement",
        "system"
      ]
    },
    isRead: {
      type: Boolean,
      default: false
    },
    relatedId: {
      type: Schema7.Types.ObjectId
    },
    relatedCollection: {
      type: String,
      enum: [
        "registrations",
        "payments",
        "submissions",
        "applications",
        "announcements"
      ]
    }
  },
  {
    timestamps: true,
    versionKey: false
  }
);
var Notification = model6(
  "Notification",
  notificationSchema,
  "notifications"
);
var notification_model_default = Notification;

// src/modules/notifications/notifications.service.ts
var createNotificationsIntoDB = async (emails, payload) => {
  if (emails.length === 0) {
    return [];
  }
  const notifications = await notification_model_default.insertMany(
    emails.map((userEmail) => ({ userEmail, ...payload }))
  );
  return notifications;
};
var getNotificationsFromDB = async (email) => {
  const notifications = await notification_model_default.find({ userEmail: email }).sort({ createdAt: -1 }).limit(100).lean();
  return notifications;
};
var markAllNotificationsReadIntoDB = async (email) => {
  const result = await notification_model_default.updateMany(
    { userEmail: email, isRead: false },
    { isRead: true }
  );
  return { modifiedCount: result.modifiedCount };
};
var markNotificationReadIntoDB = async (email, id) => {
  if (!isValidObjectId3(id)) {
    throw new appError_default("Notification not found", 404);
  }
  const notification = await notification_model_default.findOneAndUpdate(
    { _id: id, userEmail: email },
    { isRead: true },
    { new: true }
  );
  if (!notification) {
    throw new appError_default("Notification not found", 404);
  }
  return notification;
};
var notificationsService = {
  createNotificationsIntoDB,
  getNotificationsFromDB,
  markAllNotificationsReadIntoDB,
  markNotificationReadIntoDB
};
var notifications_service_default = notificationsService;

// src/modules/registrations/registrations.service.ts
var toText3 = (value) => typeof value === "string" ? value.trim() : "";
var findUserByUid = async (firebaseUid) => {
  const user = await user_model_default.findOne({ firebaseUid });
  if (!user) {
    throw new appError_default("Profile not found", 404);
  }
  return user;
};
var findActiveRegistration = (subSegment, email) => registration_model_default.findOne({
  subSegment,
  registrationStatus: { $ne: "rejected" },
  $or: [{ email }, { "teamMembers.email": email }]
});
var findPaymentsByRegistration = async (registrationIds) => {
  const payments = await payment_model_default.find({
    registrationId: { $in: registrationIds }
  }).lean();
  const byRegistration = /* @__PURE__ */ new Map();
  for (const payment of payments) {
    byRegistration.set(String(payment.registrationId), payment);
  }
  return byRegistration;
};
var getEventName = async (subSegment) => {
  const event = await subSegment_model_default.findById(subSegment).select("name");
  return event ? event.name : "the event";
};
var cleanFormResponses = (formFields, raw) => {
  const source = typeof raw === "object" && raw !== null && !Array.isArray(raw) ? raw : {};
  const cleaned = {};
  for (const field of formFields) {
    const value = source[field.key];
    const text = typeof value === "string" ? value.trim() : value;
    if (text === void 0 || text === null || text === "") {
      if (field.required === true) {
        throw new appError_default(`${field.label} is required`, 400);
      }
      continue;
    }
    if (field.type === "number") {
      const number = typeof text === "number" || typeof text === "string" ? Number(text) : NaN;
      if (!Number.isFinite(number)) {
        throw new appError_default(`${field.label} must be a number`, 400);
      }
      cleaned[field.key] = number;
      continue;
    }
    if (typeof text !== "string") {
      throw new appError_default(`${field.label} is invalid`, 400);
    }
    if (field.type === "select") {
      if (!(field.options ?? []).includes(text)) {
        throw new appError_default(`${field.label} must be one of the listed options`, 400);
      }
    } else if (text.length > 500) {
      throw new appError_default(`${field.label} must be at most 500 characters`, 400);
    }
    cleaned[field.key] = text;
  }
  return cleaned;
};
var createRegistrationIntoDB = async (firebaseUid, input) => {
  const user = await findUserByUid(firebaseUid);
  if (typeof input?.subSegmentId !== "string" || !isValidObjectId4(input.subSegmentId)) {
    throw new appError_default("Event not found", 404);
  }
  const subSegment = await subSegment_model_default.findById(input.subSegmentId);
  if (!subSegment) {
    throw new appError_default("Event not found", 404);
  }
  if (!isRegistrationOpen(subSegment)) {
    throw new appError_default("Registration is closed for this event", 400);
  }
  if (!isEligible(subSegment, user)) {
    throw new appError_default("This event is not open for your class", 403);
  }
  if (await findActiveRegistration(subSegment._id, user.email)) {
    throw new appError_default(
      "You are already registered or part of a team for this event",
      409
    );
  }
  if (typeof subSegment.capacity === "number") {
    const taken = await registration_model_default.countDocuments({
      subSegment: subSegment._id,
      registrationStatus: { $ne: "rejected" }
    });
    if (taken >= subSegment.capacity) {
      throw new appError_default("This event is full", 409);
    }
  }
  let registrationType;
  if (subSegment.registrationType === "both") {
    if (input.registrationType !== "solo" && input.registrationType !== "team") {
      throw new appError_default("Choose solo or team registration", 400);
    }
    registrationType = input.registrationType;
  } else {
    registrationType = subSegment.registrationType === "team" ? "team" : "solo";
  }
  let teamName = "";
  const teamMembers = [];
  if (registrationType === "team") {
    teamName = toText3(input.teamName);
    if (!teamName) {
      throw new appError_default("Team name is required", 400);
    }
    const emails = (Array.isArray(input.teamMemberEmails) ? input.teamMemberEmails : []).map((email) => toText3(email).toLowerCase());
    if (emails.some((email) => !email)) {
      throw new appError_default("Teammate email is invalid", 400);
    }
    if (new Set(emails).size !== emails.length) {
      throw new appError_default("Teammate emails must be different", 400);
    }
    if (emails.includes(user.email)) {
      throw new appError_default("You cannot add yourself as a teammate", 400);
    }
    const size = emails.length + 1;
    if (size < subSegment.teamMin || size > subSegment.teamMax) {
      throw new appError_default(
        `Team size must be between ${subSegment.teamMin} and ${subSegment.teamMax} including you`,
        400
      );
    }
    for (const email of emails) {
      const member = await user_model_default.findOne({ email });
      if (!member) {
        throw new appError_default(`${email} does not have an account`, 400);
      }
      if (String(member.institution) !== String(user.institution)) {
        throw new appError_default(`${email} belongs to a different institution`, 400);
      }
      if (!isEligible(subSegment, member)) {
        throw new appError_default(`${email} is not eligible for this event`, 400);
      }
      if (await findActiveRegistration(subSegment._id, email)) {
        throw new appError_default(
          `${email} is already registered or part of a team for this event`,
          409
        );
      }
      teamMembers.push({ email, name: member.name });
    }
  }
  const formResponses = cleanFormResponses(subSegment.formFields, input.formResponses);
  const fee = subSegment.registrationFee;
  let paymentMethod = "";
  let transactionId = "";
  if (fee > 0) {
    paymentMethod = toText3(input.paymentMethod);
    transactionId = toText3(input.transactionId);
    if (!paymentMethod) {
      throw new appError_default("Payment method is required", 400);
    }
    if (transactionId.length < 4) {
      throw new appError_default("Transaction ID must be at least 4 characters", 400);
    }
    if (await payment_model_default.exists({ transactionId })) {
      throw new appError_default("This transaction ID is already used", 409);
    }
  }
  const registration = await registration_model_default.create({
    email: user.email,
    name: user.name,
    subSegment: subSegment._id,
    formResponses,
    registrationType,
    ...registrationType === "team" ? { teamName, teamMembers } : {},
    registrationStatus: fee > 0 ? "pending" : "confirmed",
    paymentStatus: fee > 0 ? "pending" : "not_required"
  });
  if (fee > 0) {
    try {
      await payment_model_default.create({
        registrationId: registration._id,
        email: user.email,
        amount: fee,
        paymentMethod,
        transactionId,
        paymentStatus: "pending"
      });
    } catch (error) {
      await registration_model_default.findByIdAndDelete(registration._id);
      throw error;
    }
  }
  await notifications_service_default.createNotificationsIntoDB([user.email], {
    title: "Registration received",
    message: `Your registration for ${subSegment.name} has been received.`,
    type: "registration",
    relatedId: registration._id,
    relatedCollection: "registrations"
  });
  await notifications_service_default.createNotificationsIntoDB(
    teamMembers.map((member) => member.email),
    {
      title: "Added to a team",
      message: `${user.name} added you to team ${teamName} for ${subSegment.name}`,
      type: "registration",
      relatedId: registration._id,
      relatedCollection: "registrations"
    }
  );
  return registration;
};
var getMyRegistrationsFromDB = async (firebaseUid) => {
  const user = await findUserByUid(firebaseUid);
  const registrations = await registration_model_default.find({
    $or: [{ email: user.email }, { "teamMembers.email": user.email }]
  }).sort({ createdAt: -1 }).populate("subSegment", "name segmentName registrationFee registrationType").lean();
  const paymentByRegistration = await findPaymentsByRegistration(
    registrations.map((registration) => registration._id)
  );
  return registrations.map((registration) => {
    const payment = paymentByRegistration.get(String(registration._id));
    return {
      ...registration,
      myRole: registration.email === user.email ? "leader" : "member",
      leader: { email: registration.email, name: registration.name },
      payment: payment ? {
        transactionId: payment.transactionId,
        paymentStatus: payment.paymentStatus
      } : null
    };
  });
};
var cancelRegistrationFromDB = async (firebaseUid, id) => {
  const user = await findUserByUid(firebaseUid);
  if (!isValidObjectId4(id)) {
    throw new appError_default("Registration not found", 404);
  }
  const registration = await registration_model_default.findById(id);
  if (!registration) {
    throw new appError_default("Registration not found", 404);
  }
  if (registration.email !== user.email) {
    throw new appError_default("Only the team leader can cancel this registration", 403);
  }
  if (registration.registrationStatus !== "pending" && registration.paymentStatus !== "not_required") {
    throw new appError_default("This registration can no longer be cancelled", 400);
  }
  await payment_model_default.deleteMany({ registrationId: registration._id });
  await registration_model_default.findByIdAndDelete(registration._id);
  const eventName = await getEventName(registration.subSegment);
  await notifications_service_default.createNotificationsIntoDB(
    registration.teamMembers.map((member) => member.email),
    {
      title: "Team registration cancelled",
      message: `${registration.name} cancelled the registration of team ${registration.teamName ?? ""} for ${eventName}`,
      type: "registration"
    }
  );
  return { _id: registration._id };
};
var getRegistrationsFromDB = async (filters) => {
  const query = {};
  if (filters.subSegment) {
    if (!isValidObjectId4(filters.subSegment)) {
      throw new appError_default("Invalid sub-segment", 400);
    }
    query.subSegment = filters.subSegment;
  }
  if (filters.status) {
    query.registrationStatus = filters.status;
  }
  const registrations = await registration_model_default.find(query).sort({ createdAt: -1 }).populate("subSegment", "name segmentName").lean();
  const paymentByRegistration = await findPaymentsByRegistration(
    registrations.map((registration) => registration._id)
  );
  return registrations.map((registration) => ({
    ...registration,
    payment: paymentByRegistration.get(String(registration._id)) ?? null
  }));
};
var updateRegistrationStatusIntoDB = async (adminEmail, id, input) => {
  const status = input?.status;
  if (status !== "confirmed" && status !== "rejected") {
    throw new appError_default("Status must be confirmed or rejected", 400);
  }
  if (!isValidObjectId4(id)) {
    throw new appError_default("Registration not found", 404);
  }
  const registration = await registration_model_default.findById(id);
  if (!registration) {
    throw new appError_default("Registration not found", 404);
  }
  if (registration.registrationStatus !== "pending") {
    throw new appError_default("Only pending registrations can be reviewed", 400);
  }
  const reason = toText3(input.rejectionReason);
  if (status === "rejected" && !reason) {
    throw new appError_default("Rejection reason is required", 400);
  }
  const now = /* @__PURE__ */ new Date();
  if (status === "confirmed") {
    registration.registrationStatus = "confirmed";
    registration.paymentStatus = registration.paymentStatus === "not_required" ? "not_required" : "verified";
    await payment_model_default.updateMany(
      { registrationId: registration._id },
      {
        paymentStatus: "completed",
        paidAt: now,
        verifiedBy: adminEmail,
        verifiedAt: now
      }
    );
  } else {
    registration.registrationStatus = "rejected";
    registration.paymentStatus = "rejected";
    registration.rejectionReason = reason;
    await payment_model_default.updateMany(
      { registrationId: registration._id },
      {
        paymentStatus: "failed",
        verifiedBy: adminEmail,
        verifiedAt: now
      }
    );
  }
  await registration.save();
  const eventName = await getEventName(registration.subSegment);
  await notifications_service_default.createNotificationsIntoDB(
    [registration.email, ...registration.teamMembers.map((member) => member.email)],
    {
      title: status === "confirmed" ? "Registration confirmed" : "Registration rejected",
      message: status === "confirmed" ? `The registration for ${eventName} has been confirmed.` : `The registration for ${eventName} was rejected. Reason: ${reason}`,
      type: "registration",
      relatedId: registration._id,
      relatedCollection: "registrations"
    }
  );
  return registration;
};
var registrationsService = {
  createRegistrationIntoDB,
  getMyRegistrationsFromDB,
  cancelRegistrationFromDB,
  getRegistrationsFromDB,
  updateRegistrationStatusIntoDB
};
var registrations_service_default = registrationsService;

// src/modules/registrations/registrations.controller.ts
var createRegistration = async (req, res) => {
  try {
    const registration = await registrations_service_default.createRegistrationIntoDB(
      res.locals.uid,
      req.body
    );
    res.status(201).send({
      success: true,
      message: "Registration created successfully",
      data: registration
    });
  } catch (error) {
    sendError(res, error, "Failed to create registration");
  }
};
var getMyRegistrations = async (req, res) => {
  try {
    const registrations = await registrations_service_default.getMyRegistrationsFromDB(
      res.locals.uid
    );
    res.status(200).send({
      success: true,
      message: "Registrations fetched successfully",
      data: registrations
    });
  } catch (error) {
    sendError(res, error, "Failed to fetch registrations");
  }
};
var cancelRegistration = async (req, res) => {
  try {
    const result = await registrations_service_default.cancelRegistrationFromDB(
      res.locals.uid,
      req.params.id
    );
    res.status(200).send({
      success: true,
      message: "Registration cancelled successfully",
      data: result
    });
  } catch (error) {
    sendError(res, error, "Failed to cancel registration");
  }
};
var getRegistrations = async (req, res) => {
  try {
    const filters = {};
    if (typeof req.query.subSegment === "string" && req.query.subSegment) {
      filters.subSegment = req.query.subSegment;
    }
    if (typeof req.query.status === "string" && req.query.status) {
      filters.status = req.query.status;
    }
    const registrations = await registrations_service_default.getRegistrationsFromDB(filters);
    res.status(200).send({
      success: true,
      message: "Registrations fetched successfully",
      data: registrations
    });
  } catch (error) {
    sendError(res, error, "Failed to fetch registrations");
  }
};
var updateRegistrationStatus = async (req, res) => {
  try {
    const registration = await registrations_service_default.updateRegistrationStatusIntoDB(
      res.locals.email,
      req.params.id,
      req.body
    );
    res.status(200).send({
      success: true,
      message: "Registration status updated successfully",
      data: registration
    });
  } catch (error) {
    sendError(res, error, "Failed to update registration status");
  }
};
var registrationsController = {
  createRegistration,
  getMyRegistrations,
  cancelRegistration,
  getRegistrations,
  updateRegistrationStatus
};
var registrations_controller_default = registrationsController;

// src/modules/registrations/registrations.route.ts
var registrationRouter = Router4();
registrationRouter.post("/", verifyToken, registrations_controller_default.createRegistration);
registrationRouter.get("/mine", verifyToken, registrations_controller_default.getMyRegistrations);
registrationRouter.get(
  "/",
  verifyToken,
  verifyAdmin,
  registrations_controller_default.getRegistrations
);
registrationRouter.patch(
  "/:id/status",
  verifyToken,
  verifyAdmin,
  registrations_controller_default.updateRegistrationStatus
);
registrationRouter.delete(
  "/:id",
  verifyToken,
  registrations_controller_default.cancelRegistration
);
var registrations_route_default = registrationRouter;

// src/modules/notifications/notifications.route.ts
import { Router as Router5 } from "express";

// src/modules/notifications/notifications.controller.ts
var getNotifications = async (req, res) => {
  try {
    const notifications = await notifications_service_default.getNotificationsFromDB(
      res.locals.email
    );
    res.status(200).send({
      success: true,
      message: "Notifications fetched successfully",
      data: notifications
    });
  } catch (error) {
    sendError(res, error, "Failed to fetch notifications");
  }
};
var markAllNotificationsRead = async (req, res) => {
  try {
    const result = await notifications_service_default.markAllNotificationsReadIntoDB(
      res.locals.email
    );
    res.status(200).send({
      success: true,
      message: "Notifications marked as read",
      data: result
    });
  } catch (error) {
    sendError(res, error, "Failed to mark notifications as read");
  }
};
var markNotificationRead = async (req, res) => {
  try {
    const notification = await notifications_service_default.markNotificationReadIntoDB(
      res.locals.email,
      req.params.id
    );
    res.status(200).send({
      success: true,
      message: "Notification marked as read",
      data: notification
    });
  } catch (error) {
    sendError(res, error, "Failed to mark notification as read");
  }
};
var notificationsController = {
  getNotifications,
  markAllNotificationsRead,
  markNotificationRead
};
var notifications_controller_default = notificationsController;

// src/modules/notifications/notifications.route.ts
var notificationRouter = Router5();
notificationRouter.get("/", verifyToken, notifications_controller_default.getNotifications);
notificationRouter.patch(
  "/read-all",
  verifyToken,
  notifications_controller_default.markAllNotificationsRead
);
notificationRouter.patch(
  "/:id/read",
  verifyToken,
  notifications_controller_default.markNotificationRead
);
var notifications_route_default = notificationRouter;

// src/modules/announcements/announcements.route.ts
import { Router as Router6 } from "express";

// src/models/announcement.model.ts
import { Schema as Schema8, model as model7 } from "mongoose";
var announcementSchema = new Schema8(
  {
    title: {
      type: String,
      required: true,
      trim: true
    },
    content: {
      type: String,
      required: true,
      trim: true
    },
    createdBy: {
      type: String,
      required: true,
      trim: true
    },
    publishedAt: {
      type: Date
    }
  },
  {
    timestamps: true,
    versionKey: false
  }
);
var Announcement = model7(
  "Announcement",
  announcementSchema,
  "announcements"
);
var announcement_model_default = Announcement;

// src/modules/announcements/announcements.service.ts
var getAnnouncementsFromDB = async () => {
  const announcements = await announcement_model_default.find({
    publishedAt: { $lte: /* @__PURE__ */ new Date() }
  }).sort({ publishedAt: -1 }).limit(50).lean();
  return announcements;
};
var createAnnouncementIntoDB = async (input, adminEmail) => {
  const title = typeof input?.title === "string" ? input.title.trim() : "";
  const content = typeof input?.content === "string" ? input.content.trim() : "";
  if (!title || !content) {
    throw new appError_default("Title and content are required", 400);
  }
  const announcement = await announcement_model_default.create({
    title,
    content,
    createdBy: adminEmail,
    publishedAt: /* @__PURE__ */ new Date()
  });
  return announcement;
};
var announcementsService = {
  getAnnouncementsFromDB,
  createAnnouncementIntoDB
};
var announcements_service_default = announcementsService;

// src/modules/announcements/announcements.controller.ts
var getAnnouncements = async (req, res) => {
  try {
    const announcements = await announcements_service_default.getAnnouncementsFromDB();
    res.status(200).send({
      success: true,
      message: "Announcements fetched successfully",
      data: announcements
    });
  } catch (error) {
    sendError(res, error, "Failed to fetch announcements");
  }
};
var createAnnouncement = async (req, res) => {
  try {
    const announcement = await announcements_service_default.createAnnouncementIntoDB(
      req.body,
      res.locals.email
    );
    res.status(201).send({
      success: true,
      message: "Announcement created successfully",
      data: announcement
    });
  } catch (error) {
    sendError(res, error, "Failed to create announcement");
  }
};
var announcementsController = {
  getAnnouncements,
  createAnnouncement
};
var announcements_controller_default = announcementsController;

// src/modules/announcements/announcements.route.ts
var announcementRouter = Router6();
announcementRouter.get("/", verifyToken, announcements_controller_default.getAnnouncements);
announcementRouter.post(
  "/",
  verifyToken,
  verifyAdmin,
  announcements_controller_default.createAnnouncement
);
var announcements_route_default = announcementRouter;

// src/modules/submissions/submissions.route.ts
import { Router as Router7 } from "express";

// src/modules/submissions/submissions.service.ts
import mongoose3 from "mongoose";

// src/models/submission.model.ts
import { Schema as Schema9, model as model8 } from "mongoose";
var submissionSchema = new Schema9(
  {
    registrationId: {
      type: Schema9.Types.ObjectId,
      ref: "Registration",
      required: true
    },
    roundType: {
      type: String,
      required: true,
      trim: true
    },
    title: {
      type: String,
      required: true,
      trim: true
    },
    description: {
      type: String,
      trim: true
    },
    submissionURL: {
      type: String,
      required: true,
      trim: true
    },
    submissionStatus: {
      type: String,
      required: true,
      enum: ["pending", "accepted", "rejected"],
      default: "pending"
    },
    submittedAt: {
      type: Date,
      required: true
    }
  },
  {
    timestamps: true,
    versionKey: false
  }
);
submissionSchema.index({ registrationId: 1 }, { unique: true });
var Submission = model8(
  "Submission",
  submissionSchema,
  "submissions"
);
var submission_model_default = Submission;

// src/modules/submissions/submissions.service.ts
var submissionStatuses = [
  "pending",
  "under_review",
  "accepted",
  "rejected"
];
var toText4 = (value) => typeof value === "string" ? value.trim() : "";
var validateURL = (value) => {
  try {
    const url = new URL(value);
    if (!["http:", "https:"].includes(url.protocol)) {
      throw new Error();
    }
  } catch {
    throw new appError_default("Invalid submission URL", 400);
  }
};
var getOwnedSubmissionFromDB = async (submissionId, identity) => {
  if (!mongoose3.Types.ObjectId.isValid(submissionId)) {
    throw new appError_default("Invalid submission ID", 400);
  }
  const submission = await submission_model_default.findById(submissionId);
  if (!submission) {
    throw new appError_default("Submission not found", 404);
  }
  const registration = await registration_model_default.findOne({
    _id: submission.registrationId,
    email: toText4(identity.email).toLowerCase()
  });
  if (!registration) {
    throw new appError_default("You are not authorized to access this submission", 403);
  }
  return submission;
};
var createSubmissionIntoDB = async (submissionData, identity) => {
  const registrationId = toText4(submissionData?.registrationId);
  const roundType = toText4(submissionData?.roundType);
  const title = toText4(submissionData?.title);
  const description = toText4(submissionData?.description);
  const submissionURL = toText4(submissionData?.submissionURL);
  const required = {
    registrationId,
    roundType,
    title,
    submissionURL
  };
  for (const [field, value] of Object.entries(required)) {
    if (!value) {
      throw new appError_default(`${field} is required`, 400);
    }
  }
  if (!mongoose3.Types.ObjectId.isValid(registrationId)) {
    throw new appError_default("Invalid registration ID", 400);
  }
  validateURL(submissionURL);
  const registration = await registration_model_default.findOne({
    _id: registrationId,
    email: toText4(identity.email).toLowerCase()
  });
  if (!registration) {
    throw new appError_default("Registration not found or unauthorized", 404);
  }
  const submission = await submission_model_default.create({
    registrationId: registration._id,
    roundType,
    title,
    ...description ? { description } : {},
    submissionURL,
    submittedAt: /* @__PURE__ */ new Date()
  });
  return submission;
};
var getMySubmissionsFromDB = async (identity) => {
  const registrations = await registration_model_default.find({
    email: toText4(identity.email).toLowerCase()
  }).select("_id");
  const registrationIds = registrations.map(
    (registration) => registration._id
  );
  const submissions = await submission_model_default.find({
    registrationId: { $in: registrationIds }
  }).sort({ createdAt: -1 });
  return submissions;
};
var getAllSubmissionsFromDB = async (identity) => {
  const submissions = await submission_model_default.find().sort({ createdAt: -1 });
  return submissions;
};
var getSubmissionFromDB = async (submissionId, identity) => {
  if (!submissionId || !identity.email) {
    throw new appError_default("Submission ID and user identity are required", 400);
  }
  const submission = await getOwnedSubmissionFromDB(
    submissionId,
    identity
  );
  return submission;
};
var updateSubmissionIntoDB = async (submissionId, submissionData, identity) => {
  const submission = await getOwnedSubmissionFromDB(
    submissionId,
    identity
  );
  if (submission.submissionStatus !== "pending") {
    throw new appError_default(
      "You can only update submissions that are pending",
      400
    );
  }
  const title = submissionData.title !== void 0 ? toText4(submissionData.title) : void 0;
  const description = submissionData.description !== void 0 ? toText4(submissionData.description) : void 0;
  const submissionURL = submissionData.submissionURL !== void 0 ? toText4(submissionData.submissionURL) : void 0;
  if (title === void 0 && description === void 0 && submissionURL === void 0) {
    throw new appError_default("At least one field is required to update", 400);
  }
  if (title !== void 0 && !title) {
    throw new appError_default("Title cannot be empty", 400);
  }
  if (submissionURL !== void 0) {
    if (!submissionURL) {
      throw new appError_default("Submission URL cannot be empty", 400);
    }
    validateURL(submissionURL);
  }
  if (title !== void 0) submission.title = title;
  if (description !== void 0) submission.description = description;
  if (submissionURL !== void 0) submission.submissionURL = submissionURL;
  submission.submittedAt = /* @__PURE__ */ new Date();
  await submission.save();
  return submission;
};
var updateSubmissionStatusIntoDB = async (submissionId, submissionData, identity) => {
  if (!mongoose3.Types.ObjectId.isValid(submissionId)) {
    throw new appError_default("Invalid submission ID", 400);
  }
  const submissionStatus = toText4(
    submissionData?.submissionStatus
  );
  if (!submissionStatuses.includes(
    submissionStatus
  )) {
    throw new appError_default("Invalid submission status", 400);
  }
  const submission = await submission_model_default.findById(submissionId);
  if (!submission) {
    throw new appError_default("Submission not found", 404);
  }
  submission.submissionStatus = submissionStatus;
  await submission.save();
  return submission;
};
var deleteSubmissionFromDB = async (submissionId, identity) => {
  const submission = await getOwnedSubmissionFromDB(
    submissionId,
    identity
  );
  if (submission.submissionStatus !== "pending") {
    throw new appError_default(
      "You can only delete submissions that are pending",
      400
    );
  }
  await submission.deleteOne();
  return submission;
};
var submissionService = {
  createSubmissionIntoDB,
  getMySubmissionsFromDB,
  getAllSubmissionsFromDB,
  getSubmissionFromDB,
  updateSubmissionIntoDB,
  updateSubmissionStatusIntoDB,
  deleteSubmissionFromDB
};
var submissions_service_default = submissionService;

// src/modules/submissions/submissions.controller.ts
var createSubmission = async (req, res) => {
  try {
    const result = await submissions_service_default.createSubmissionIntoDB(
      req.body,
      { email: res.locals.email }
    );
    res.status(201).json({
      success: true,
      message: "Submission created successfully",
      data: result
    });
  } catch (error) {
    sendError(res, error, "Failed to create submission");
  }
};
var getMySubmissions = async (req, res) => {
  try {
    const result = await submissions_service_default.getMySubmissionsFromDB({
      email: res.locals.email
    });
    res.status(200).json({
      success: true,
      message: "Your submissions retrieved successfully",
      data: result
    });
  } catch (error) {
    sendError(res, error, "Failed to retrieve your submissions");
  }
};
var getAllSubmissions = async (req, res) => {
  try {
    const result = await submissions_service_default.getAllSubmissionsFromDB({
      email: res.locals.email
    });
    res.status(200).json({
      success: true,
      message: "Submissions retrieved successfully",
      data: result
    });
  } catch (error) {
    sendError(res, error, "Failed to retrieve submissions");
  }
};
var getSubmission = async (req, res) => {
  try {
    const result = await submissions_service_default.getSubmissionFromDB(
      req.params.submissionId,
      { email: res.locals.email }
    );
    res.status(200).json({
      success: true,
      message: "Submission retrieved successfully",
      data: result
    });
  } catch (error) {
    sendError(res, error, "Failed to retrieve submission");
  }
};
var updateSubmission = async (req, res) => {
  try {
    const result = await submissions_service_default.updateSubmissionIntoDB(
      req.params.submissionId,
      req.body,
      { email: res.locals.email }
    );
    res.status(200).json({
      success: true,
      message: "Submission updated successfully",
      data: result
    });
  } catch (error) {
    sendError(res, error, "Failed to update submission");
  }
};
var updateSubmissionStatus = async (req, res) => {
  try {
    const result = await submissions_service_default.updateSubmissionStatusIntoDB(
      req.params.submissionId,
      req.body,
      { email: res.locals.email }
    );
    res.status(200).json({
      success: true,
      message: "Submission status updated successfully",
      data: result
    });
  } catch (error) {
    sendError(res, error, "Failed to update submission status");
  }
};
var deleteSubmission = async (req, res) => {
  try {
    const result = await submissions_service_default.deleteSubmissionFromDB(
      req.params.submissionId,
      { email: res.locals.email }
    );
    res.status(200).json({
      success: true,
      message: "Submission deleted successfully",
      data: result
    });
  } catch (error) {
    sendError(res, error, "Failed to delete submission");
  }
};
var submissionController = {
  createSubmission,
  getMySubmissions,
  getAllSubmissions,
  getSubmission,
  updateSubmission,
  updateSubmissionStatus,
  deleteSubmission
};
var submissions_controller_default = submissionController;

// src/modules/submissions/submissions.route.ts
var submissionRouter = Router7();
submissionRouter.use(verifyToken);
submissionRouter.post("/", submissions_controller_default.createSubmission);
submissionRouter.get("/me", submissions_controller_default.getMySubmissions);
submissionRouter.get("/", verifyAdmin, submissions_controller_default.getAllSubmissions);
submissionRouter.get("/:submissionId", submissions_controller_default.getSubmission);
submissionRouter.patch("/:submissionId", submissions_controller_default.updateSubmission);
submissionRouter.patch(
  "/:submissionId/status",
  verifyAdmin,
  submissions_controller_default.updateSubmissionStatus
);
submissionRouter.delete("/:submissionId", submissions_controller_default.deleteSubmission);
var submissions_route_default = submissionRouter;

// src/modules/applications/applications.route.ts
import { Router as Router8 } from "express";

// src/modules/applications/applications.service.ts
import mongoose5 from "mongoose";

// src/models/application.model.ts
import { Schema as Schema10, model as model9 } from "mongoose";
var applicationSchema = new Schema10(
  {
    firebaseUid: {
      type: String,
      required: true,
      trim: true
    },
    email: {
      type: String,
      required: true,
      lowercase: true,
      trim: true
    },
    name: {
      type: String,
      required: true,
      trim: true
    },
    applicationType: {
      type: String,
      required: true,
      enum: ["cr", "dr", "club_partner"]
    },
    formResponses: {
      type: Schema10.Types.Mixed
    },
    applicationStatus: {
      type: String,
      required: true,
      enum: ["pending", "approved", "rejected"],
      default: "pending"
    },
    reviewedBy: {
      type: String,
      required: true
    },
    reviewerEmail: {
      type: String,
      required: true
    },
    reviewedAt: {
      type: Date
    }
  },
  {
    timestamps: true,
    versionKey: false
  }
);
var Application = model9(
  "Application",
  applicationSchema,
  "applications"
);
var application_model_default = Application;

// src/modules/referralCode/referralCode.service.ts
import { randomBytes } from "crypto";
import mongoose4 from "mongoose";

// src/models/referralCode.model.ts
import { Schema as Schema11, model as model10 } from "mongoose";
var referralCodeSchema = new Schema11(
  {
    code: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      trim: true
    },
    userEmail: {
      type: String,
      required: true,
      lowercase: true,
      unique: true,
      trim: true
    },
    applicationId: {
      type: Schema11.Types.ObjectId,
      ref: "Application",
      required: true
    },
    referralType: {
      type: String,
      required: true,
      enum: ["cr", "dr", "club_partner"]
    },
    isActive: {
      type: Boolean,
      default: true
    }
  },
  {
    timestamps: true,
    versionKey: false
  }
);
var ReferralCode = model10(
  "ReferralCode",
  referralCodeSchema,
  "referral_codes"
);
var referralCode_model_default = ReferralCode;

// src/modules/referralCode/referralCode.service.ts
var referralTypes = ["cr", "dr", "club_partner"];
var toText5 = (value) => typeof value === "string" ? value.trim() : "";
var generateReferralCode = async () => {
  let code = "";
  do {
    code = `ASF-${randomBytes(4).toString("hex").toUpperCase()}`;
  } while (await referralCode_model_default.exists({ code }));
  return code;
};
var createReferralCodeIntoDB = async (referralCodeData, identity) => {
  const applicationId = toText5(referralCodeData?.applicationId);
  if (!applicationId) {
    throw new appError_default("Application ID is required", 400);
  }
  if (!mongoose4.isValidObjectId(applicationId)) {
    throw new appError_default("Invalid application ID", 400);
  }
  const application = await application_model_default.findById(applicationId);
  if (!application) {
    throw new appError_default("Application not found", 404);
  }
  if (application.email.toLowerCase() !== toText5(identity.email).toLowerCase()) {
    throw new appError_default("You are not authorized to create a referral code for this application", 403);
  }
  if (application.applicationStatus !== "approved") {
    throw new appError_default(
      "Referral code can only be created for an approved application",
      400
    );
  }
  if (!referralTypes.includes(application.applicationType)) {
    throw new appError_default("Invalid application type for referral code", 400);
  }
  const existingReferralCode = await referralCode_model_default.findOne({
    applicationId: application._id
  });
  if (existingReferralCode) {
    throw new appError_default(
      "A referral code already exists for this application",
      409
    );
  }
  const code = await generateReferralCode();
  try {
    const referralCode = await referralCode_model_default.create({
      code,
      userEmail: application.email,
      applicationId: application._id,
      referralType: application.applicationType,
      isActive: true
    });
    return referralCode;
  } catch (error) {
    if (typeof error === "object" && error !== null && "code" in error && error.code === 11e3) {
      throw new appError_default("Referral code already exists", 409);
    }
    throw error;
  }
};
var getMyReferralCodesFromDB = async (identity) => {
  const email = toText5(identity.email).toLowerCase();
  if (!email) {
    throw new appError_default("User identity not found", 401);
  }
  const referralCodes = await referralCode_model_default.find({
    userEmail: email
  }).sort({ createdAt: -1 });
  return referralCodes;
};
var getAllReferralCodesFromDB = async (identity) => {
  const referralCodes = await referralCode_model_default.find().sort({
    createdAt: -1
  });
  return referralCodes;
};
var validateReferralCodeFromDB = async (codeInput) => {
  const code = toText5(codeInput).toUpperCase();
  if (!code) {
    throw new appError_default("Referral code is required", 400);
  }
  const referralCode = await referralCode_model_default.findOne({
    code,
    isActive: true
  });
  if (!referralCode) {
    return { isValid: false };
  }
  return {
    isValid: true,
    referralType: referralCode.referralType
  };
};
var updateReferralCodeStatusIntoDB = async (referralCodeId, referralCodeData, identity) => {
  if (!mongoose4.isValidObjectId(referralCodeId)) {
    throw new appError_default("Invalid referral code ID", 400);
  }
  if (typeof referralCodeData?.isActive !== "boolean") {
    throw new appError_default("isActive must be true or false", 400);
  }
  const referralCode = await referralCode_model_default.findById(referralCodeId);
  if (!referralCode) {
    throw new appError_default("Referral code not found", 404);
  }
  referralCode.isActive = referralCodeData.isActive;
  await referralCode.save();
  return referralCode;
};
var referralCodeService = {
  createReferralCodeIntoDB,
  getMyReferralCodesFromDB,
  getAllReferralCodesFromDB,
  validateReferralCodeFromDB,
  updateReferralCodeStatusIntoDB
};
var referralCode_service_default = referralCodeService;

// src/modules/applications/applications.service.ts
var applicationTypes = [
  "cr",
  "dr",
  "club_partner"
];
var applicationStatuses = [
  "pending",
  "approved",
  "rejected"
];
var toText6 = (value) => typeof value === "string" ? value.trim() : "";
var createApplicationIntoDB = async (applicationData, identity) => {
  const name = toText6(applicationData?.name);
  const email = toText6(identity.email).toLowerCase();
  const firebaseUid = toText6(identity.firebaseUid);
  const applicationType = toText6(applicationData?.applicationType);
  const required = {
    name,
    email,
    firebaseUid,
    applicationType
  };
  for (const [field, value] of Object.entries(required)) {
    if (!value) {
      throw new appError_default(`${field} is required`, 400);
    }
  }
  if (!applicationTypes.includes(applicationType)) {
    throw new appError_default("Invalid application type", 400);
  }
  if (applicationData?.formResponses !== void 0 && (typeof applicationData.formResponses !== "object" || applicationData.formResponses === null || Array.isArray(applicationData.formResponses))) {
    throw new appError_default("Form responses must be an object", 400);
  }
  const application = await application_model_default.create({
    firebaseUid,
    email,
    name,
    applicationType,
    ...applicationData.formResponses !== void 0 ? { formResponses: applicationData.formResponses } : {}
  });
  return application;
};
var getMyApplicationsFromDB = async (identity) => {
  const email = toText6(identity.email).toLowerCase();
  const firebaseUid = toText6(identity.firebaseUid);
  if (!email || !firebaseUid) {
    throw new appError_default("User identity not found", 401);
  }
  const applications = await application_model_default.find({
    email,
    firebaseUid
  }).sort({ createdAt: -1 });
  return applications;
};
var getAllApplicationsFromDB = async () => {
  const applications = await application_model_default.find().populate("reviewedBy", "name email").sort({ createdAt: -1 });
  return applications;
};
var updateApplicationStatusIntoDB = async (applicationId, applicationData, identity) => {
  if (!mongoose5.isValidObjectId(applicationId)) {
    throw new appError_default("Invalid application ID", 400);
  }
  const applicationStatus = toText6(
    applicationData?.applicationStatus
  );
  if (!applicationStatuses.includes(
    applicationStatus
  )) {
    throw new appError_default("Invalid application status", 400);
  }
  const email = toText6(identity.email).toLowerCase();
  if (!email) {
    throw new appError_default("Admin identity not found", 401);
  }
  const application = await application_model_default.findById(applicationId);
  if (!application) {
    throw new appError_default("Application not found", 404);
  }
  application.applicationStatus = applicationStatus;
  application.reviewedBy = identity.firebaseUid;
  application.reviewerEmail = identity.email;
  application.reviewedAt = /* @__PURE__ */ new Date();
  const savedApplication = await application.save();
  if (savedApplication.applicationStatus === "approved") {
    const referralCode = await referralCode_service_default.createReferralCodeIntoDB(
      { applicationId: savedApplication._id.toString() },
      { email: savedApplication.email }
    );
    return { ...savedApplication.toObject(), referralCode: referralCode.code };
  }
  return savedApplication;
};
var ApplicationsService = {
  createApplicationIntoDB,
  getMyApplicationsFromDB,
  getAllApplicationsFromDB,
  updateApplicationStatusIntoDB
};
var applications_service_default = ApplicationsService;

// src/modules/applications/applications.controller.ts
var createApplication = async (req, res) => {
  try {
    const result = await applications_service_default.createApplicationIntoDB(
      req.body,
      {
        email: res.locals.email,
        firebaseUid: res.locals.uid
      }
    );
    return res.status(201).json({
      success: true,
      message: "Application submitted successfully",
      data: result
    });
  } catch (error) {
    return sendError(res, error, "Failed to submit application");
  }
};
var getMyApplications = async (req, res) => {
  try {
    const result = await applications_service_default.getMyApplicationsFromDB({
      email: res.locals.email,
      firebaseUid: res.locals.uid
    });
    return res.status(200).json({
      success: true,
      message: "Applications retrieved successfully",
      data: result
    });
  } catch (error) {
    return sendError(res, error, "Failed to retrieve applications");
  }
};
var getAllApplications = async (req, res) => {
  try {
    const result = await applications_service_default.getAllApplicationsFromDB();
    return res.status(200).json({
      success: true,
      message: "Applications retrieved successfully",
      data: result
    });
  } catch (error) {
    return sendError(res, error, "Failed to retrieve applications");
  }
};
var updateApplicationStatus = async (req, res) => {
  try {
    const result = await applications_service_default.updateApplicationStatusIntoDB(
      req.params.applicationId,
      req.body,
      {
        email: res.locals.email,
        firebaseUid: res.locals.uid
      }
    );
    return res.status(200).json({
      success: true,
      message: "Application status updated successfully",
      data: result
    });
  } catch (error) {
    return sendError(res, error, "Failed to update application status");
  }
};
var ApplicationsController = {
  createApplication,
  getMyApplications,
  getAllApplications,
  updateApplicationStatus
};
var applications_controller_default = ApplicationsController;

// src/modules/applications/applications.route.ts
var ApplicationsRoute = Router8();
ApplicationsRoute.use(verifyToken);
ApplicationsRoute.post("/", applications_controller_default.createApplication);
ApplicationsRoute.get("/me", applications_controller_default.getMyApplications);
ApplicationsRoute.get(
  "/",
  verifyAdmin,
  applications_controller_default.getAllApplications
);
ApplicationsRoute.patch(
  "/:applicationId/status",
  verifyAdmin,
  applications_controller_default.updateApplicationStatus
);
var applications_route_default = ApplicationsRoute;

// src/app.ts
var app = express();
app.use(cors({
  origin: (origin, callback) => {
    const allowed = !origin || env_default.client_urls.includes(origin) || !env_default.isProduction && /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin);
    callback(null, allowed);
  },
  credentials: true
}));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());
app.get("/", (req, res) => {
  res.send("Hello, World!");
});
app.use("/api/users", users_route_default);
app.use("/api/institutions", institutions_route_default);
app.use("/api/segments", segments_route_default);
app.use("/api/registrations", registrations_route_default);
app.use("/api/notifications", notifications_route_default);
app.use("/api/announcements", announcements_route_default);
app.use("/api/submissions", submissions_route_default);
app.use("/api/applications", applications_route_default);
var app_default = app;

// src/config/db.ts
import dns from "dns";
import mongoose6 from "mongoose";
if (process.env.DNS_SERVERS) {
  dns.setServers(process.env.DNS_SERVERS.split(",").map((s) => s.trim()));
}
var connectionPromise = null;
var dbConnect = async () => {
  try {
    if (mongoose6.connection.readyState === 1) {
      return mongoose6;
    }
    if (!connectionPromise) {
      connectionPromise = mongoose6.connect(env_default.MONGODB_URI, {
        dbName: env_default.DB_NAME ?? "asf26"
      });
    }
    await connectionPromise;
    console.log("MongoDB connected successfully");
    return mongoose6;
  } catch (err) {
    connectionPromise = null;
    console.error("MongoDB connection failed:", err);
    throw err;
  }
};

// src/server.ts
var PORT = env_default.port || 5e3;
var startServer = async () => {
  try {
    await dbConnect();
    if (!process.env.VERCEL) {
      app_default.listen(PORT, () => {
        console.log(`Server running on port ${PORT}`);
      });
    }
  } catch (err) {
    console.error("Server startup failed:", err);
    process.exit(1);
  }
};
startServer();
var server_default = app_default;
export {
  server_default as default
};
//# sourceMappingURL=server.js.map