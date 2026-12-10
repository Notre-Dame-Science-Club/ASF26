import { isValidObjectId } from "mongoose";
import Segment from "../../models/segment.model.js";
import SubSegment from "../../models/subSegment.model.js";
import AppError from "../../utils/appError.js";
import { isRegistrationOpen } from "../../utils/eventRules.js";
import { parseStructuralFields, type StructuralFields } from "./structuralFields.js";
import { parseContentFields, type ContentFields } from "./contentFields.js";
import type {
  CreateSegmentInput,
  SubSegmentInput,
  UpdateSegmentInput,
  UpdateSubSegmentInput,
} from "./segments.interface.js";

type RegistrationType = "solo" | "team" | "both";

interface ParsedFormField {
  key: string;
  label: string;
  type: "text" | "textarea" | "number" | "select";
  required: boolean;
  options: string[];
}

interface ParsedSubSegment {
  segmentName: string;
  name: string;
  description: string;
  registrationFee: number;
  feeMode: "per_registration" | "per_head";
  sameGender: boolean;
  isActive: boolean;
  registrationStart: Date;
  registrationEnd: Date;
  applicabilityTags: string[];
  registrationType: RegistrationType;
  teamMin: number;
  teamMax: number;
  capacity: number;
  formFields: ParsedFormField[];
}

type ParsedSubSegmentWithStructure = ParsedSubSegment & StructuralFields & ContentFields;

const registrationTypes: readonly RegistrationType[] = ["solo", "team", "both"];

const isRegistrationType = (value: string): value is RegistrationType =>
  (registrationTypes as readonly string[]).includes(value);
const fieldTypes = ["text", "textarea", "number", "select"];

const toText = (value: unknown): string =>
  typeof value === "string" ? value.trim() : "";

const toNumber = (value: unknown): number =>
  typeof value === "number"
    ? value
    : typeof value === "string" && value.trim()
      ? Number(value)
      : NaN;

const toDate = (value: unknown, label: string): Date => {
  const date =
    typeof value === "string" || typeof value === "number"
      ? new Date(value)
      : new Date(NaN);

  if (Number.isNaN(date.getTime())) {
    throw new AppError(`${label} is invalid`, 400, "VALIDATION_FAILED");
  }

  return date;
};

const parseFormFields = (value: unknown): ParsedFormField[] => {
  if (!Array.isArray(value)) {
    throw new AppError("formFields must be an array", 400, "VALIDATION_FAILED");
  }

  const keys = new Set<string>();

  return value.map((item: unknown) => {
    const field = (
      typeof item === "object" && item !== null ? item : {}
    ) as Record<string, unknown>;
    const key = toText(field.key);
    const label = toText(field.label);
    const type = field.type === undefined ? "text" : toText(field.type);
    const options = Array.isArray(field.options)
      ? field.options.map((option: unknown) => toText(option)).filter(Boolean)
      : [];

    if (!/^[a-zA-Z][a-zA-Z0-9]*$/.test(key)) {
      throw new AppError(
        "Form field keys must start with a letter and contain only letters and digits",
        400, "VALIDATION_FAILED"
      );
    }

    if (keys.has(key)) {
      throw new AppError(`Duplicate form field key: ${key}`, 400, "VALIDATION_FAILED");
    }

    keys.add(key);

    if (!label) {
      throw new AppError(`Label is required for form field ${key}`, 400, "VALIDATION_FAILED");
    }

    if (!fieldTypes.includes(type)) {
      throw new AppError(`Invalid type for form field ${key}`, 400, "VALIDATION_FAILED");
    }

    if (type === "select" && options.length === 0) {
      throw new AppError(`Form field ${key} needs at least one option`, 400, "VALIDATION_FAILED");
    }

    return { key, label, type: type as ParsedFormField["type"], required: field.required === true, options };
  });
};

const parseSubSegment = (input: UpdateSubSegmentInput): Partial<ParsedSubSegmentWithStructure> => {
  const body = (input ?? {}) as Record<string, unknown>;
  // Step 10: structural fields (slug, groupName, registrationMode, categories, ...).
  const data: Partial<ParsedSubSegmentWithStructure> = { ...parseStructuralFields(body), ...parseContentFields(body) };

  if (body.segmentName !== undefined) {
    data.segmentName = toText(body.segmentName);

    if (!data.segmentName) {
      throw new AppError("segmentName is required", 400, "VALIDATION_FAILED");
    }
  }

  if (body.name !== undefined) {
    data.name = toText(body.name);

    if (!data.name) {
      throw new AppError("name is required", 400, "VALIDATION_FAILED");
    }
  }

  if (body.description !== undefined) {
    data.description = toText(body.description);
  }

  if (body.registrationFee !== undefined) {
    data.registrationFee = toNumber(body.registrationFee);

    if (!Number.isFinite(data.registrationFee) || data.registrationFee < 0) {
      throw new AppError("registrationFee must be a number of at least 0", 400, "VALIDATION_FAILED");
    }
  }

  if (body.feeMode !== undefined) {
    const feeMode = toText(body.feeMode);

    if (feeMode !== "per_registration" && feeMode !== "per_head") {
      throw new AppError("feeMode must be per_registration or per_head", 400, "VALIDATION_FAILED");
    }

    data.feeMode = feeMode;
  }

  if (body.sameGender !== undefined) {
    if (typeof body.sameGender !== "boolean") {
      throw new AppError("sameGender must be true or false", 400, "VALIDATION_FAILED");
    }

    data.sameGender = body.sameGender;
  }

  if (body.isActive !== undefined) {
    if (typeof body.isActive !== "boolean") {
      throw new AppError("isActive must be true or false", 400, "VALIDATION_FAILED");
    }

    data.isActive = body.isActive;
  }

  // Step 11: null or "" clears the window (the admin form needs this to remove a date).
  if (body.registrationStart !== undefined) {
    if (body.registrationStart === null || body.registrationStart === "") {
      (data as Record<string, unknown>).registrationStart = null;
    } else {
      data.registrationStart = toDate(body.registrationStart, "registrationStart");
    }
  }

  if (body.registrationEnd !== undefined) {
    if (body.registrationEnd === null || body.registrationEnd === "") {
      (data as Record<string, unknown>).registrationEnd = null;
    } else {
      data.registrationEnd = toDate(body.registrationEnd, "registrationEnd");
    }
  }

  if (body.applicabilityTags !== undefined) {
    if (!Array.isArray(body.applicabilityTags)) {
      throw new AppError("applicabilityTags must be an array", 400, "VALIDATION_FAILED");
    }

    data.applicabilityTags = body.applicabilityTags
      .map((tag: unknown) => toText(tag))
      .filter(Boolean);
  }

  if (body.registrationType !== undefined) {
    const registrationType = toText(body.registrationType);

    if (!isRegistrationType(registrationType)) {
      throw new AppError("registrationType must be solo, team or both", 400, "VALIDATION_FAILED");
    }

    data.registrationType = registrationType;
  }

  if (body.teamMin !== undefined) {
    data.teamMin = toNumber(body.teamMin);

    if (!Number.isFinite(data.teamMin)) {
      throw new AppError("teamMin must be a number", 400, "VALIDATION_FAILED");
    }
  }

  if (body.teamMax !== undefined) {
    data.teamMax = toNumber(body.teamMax);

    if (!Number.isFinite(data.teamMax)) {
      throw new AppError("teamMax must be a number", 400, "VALIDATION_FAILED");
    }
  }

  if (body.capacity !== undefined) {
    if (body.capacity === null || body.capacity === "") {
      (data as Record<string, unknown>).capacity = null; // Step 11: clears the limit
    } else {
      data.capacity = toNumber(body.capacity);

      if (!Number.isInteger(data.capacity) || data.capacity < 1) {
        throw new AppError("capacity must be a whole number of at least 1", 400, "VALIDATION_FAILED");
      }
    }
  }

  if (body.formFields !== undefined) {
    data.formFields = parseFormFields(body.formFields);
  }

  return data;
};

const resolveTeamRules = (
  registrationType: RegistrationType,
  teamMin: number,
  teamMax: number
): { teamMin: number; teamMax: number } => {
  if (registrationType === "solo") {
    return { teamMin: 1, teamMax: 1 };
  }

  // Step 10: teamMin may be 1 for "maximum N members" events (a team of one is allowed there).
  if (
    !Number.isInteger(teamMin) ||
    !Number.isInteger(teamMax) ||
    teamMin < 1 ||
    teamMax < 2 ||
    teamMax < teamMin
  ) {
    throw new AppError(
      "Team events need teamMin of at least 1, teamMax of at least 2 and teamMax of at least teamMin",
      400, "VALIDATION_FAILED"
    );
  }

  return { teamMin, teamMax };
};

const assertSegmentExists = async (segmentName: string): Promise<void> => {
  const segment = await Segment.exists({ name: segmentName });

  if (!segment) {
    throw new AppError("Segment not found", 400, "VALIDATION_FAILED");
  }
};

const getSegmentsFromDB = async () => {
  const segments = await Segment.find().sort({ createdAt: 1 }).lean();
  // Step 10: hidden and soft-deleted events are never public.
  const subSegments = await SubSegment.find({
    isActive: true,
    isVisible: { $ne: false },
    deletedAt: null,
  })
    .sort({ createdAt: 1 })
    .lean();

  return segments.map((segment) => ({
    ...segment,
    subSegments: subSegments
      .filter((subSegment) => subSegment.segmentName === segment.name)
      .map((subSegment) => ({
        ...subSegment,
        registrationOpen: isRegistrationOpen(subSegment),
      })),
  }));
};

const getAllSegmentsFromDB = async () => {
  const segments = await Segment.find().sort({ createdAt: 1 }).lean();
  const subSegments = await SubSegment.find().sort({ createdAt: 1 }).lean();

  return segments.map((segment) => ({
    ...segment,
    subSegments: subSegments
      .filter((subSegment) => subSegment.segmentName === segment.name)
      .map((subSegment) => ({
        ...subSegment,
        registrationOpen: isRegistrationOpen(subSegment),
      })),
  }));
};

const createSegmentIntoDB = async (input: CreateSegmentInput) => {
  const slug = toText(input.slug);
  const name = toText(input.name);
  const subtitle = toText(input.subtitle);
  const tagline = toText(input.tagline);
  const logoUrl = toText(input.logoUrl);
  const generalPolicy = toText(input.generalPolicy);
  const order = Number(input.order);

  const required = {
    slug,
    name,
    subtitle,
    tagline,
    logoUrl,
  };

  for (const [field, value] of Object.entries(required)) {
    if (!value) {
      throw new AppError(`${field} is required`, 400, "VALIDATION_FAILED");
    }
  }

  if (!Number.isInteger(order) || order < 1 || order > 50) {
    throw new AppError("Order must be an integer between 1 and 50", 400, "VALIDATION_FAILED");
  }

  if (
    input.isVisible !== undefined &&
    typeof input.isVisible !== "boolean"
  ) {
    throw new AppError("isVisible must be a boolean", 400, "VALIDATION_FAILED");
  }

  const existingSlug = await Segment.exists({ slug });

  if (existingSlug) {
    throw new AppError("A segment with this slug already exists", 409);
  }

  const segment = await Segment.create({
    slug,
    name,
    subtitle,
    tagline,
    order,
    logoUrl,
    ...(generalPolicy ? { generalPolicy } : {}),
    isVisible: input.isVisible ?? true,
  });

  return segment;
};

const updateSegmentIntoDB = async (
  id: string,
  input: UpdateSegmentInput
) => {
  if (!isValidObjectId(id)) {
    throw new AppError("Segment not found", 404);
  }

  const existing = await Segment.findById(id);

  if (!existing) {
    throw new AppError("Segment not found", 404);
  }

  const allowedFields = [
    "name",
    "subtitle",
    "tagline",
    "order",
    "logoUrl",
    "generalPolicy",
    "isVisible",
  ];

  for (const field of Object.keys(input)) {
    if (!allowedFields.includes(field)) {
      throw new AppError(`Invalid field: ${field}`, 400, "VALIDATION_FAILED");
    }
  }

  const updateData: {
    name?: string;
    subtitle?: string;
    tagline?: string;
    order?: number;
    logoUrl?: string;
    generalPolicy?: string;
    isVisible?: boolean;
  } = {};

  const textFields = {
    name: input.name,
    subtitle: input.subtitle,
    tagline: input.tagline,
    logoUrl: input.logoUrl,
  };

  for (const [field, value] of Object.entries(textFields)) {
    if (value !== undefined) {
      const text = toText(value);

      if (!text) {
        throw new AppError(`${field} is required`, 400, "VALIDATION_FAILED");
      }

      Object.assign(updateData, { [field]: text });
    }
  }

  if (input.order !== undefined) {
    const order = Number(input.order);

    if (!Number.isInteger(order) || order < 1 || order > 50) {
      throw new AppError("Order must be an integer between 1 and 50", 400, "VALIDATION_FAILED");
    }

    updateData.order = order;
  }

  if (input.generalPolicy !== undefined) {
    const generalPolicy = toText(input.generalPolicy);

    if (generalPolicy) {
      updateData.generalPolicy = generalPolicy;
    }
  }

  if (input.isVisible !== undefined) {
    if (typeof input.isVisible !== "boolean") {
      throw new AppError("isVisible must be a boolean", 400, "VALIDATION_FAILED");
    }

    updateData.isVisible = input.isVisible;
  }

  if (Object.keys(updateData).length === 0) {
    throw new AppError("No valid fields provided for update", 400, "VALIDATION_FAILED");
  }

  const result = await Segment.updateOne(
    { _id: id },
    { $set: updateData },
    { runValidators: true }
  );

  if (result.matchedCount === 0) {
    throw new AppError("Segment not found", 404);
  }

  const updatedSegment = await Segment.findById(id);

  if (!updatedSegment) {
    throw new AppError("Segment not found after update", 404);
  }

  return {
    updatedSegment,
    updatedCount: result.modifiedCount,
  };
};

const deleteSegmentFromDB = async (id: string) => {
  if (!isValidObjectId(id)) {
    throw new AppError("Segment not found", 404);
  }

  const segment = await Segment.findById(id);

  if (!segment) {
    throw new AppError("Segment not found", 404);
  }

  const hasSubSegments = await SubSegment.exists({
    segmentName: segment.name,
  });

  if (hasSubSegments) {
    throw new AppError(
      "Cannot delete segment because it has sub-segments",
      400, "VALIDATION_FAILED"
    );
  };

  await Segment.findByIdAndDelete(id);

  return segment;
};

// sub segment service functions

const createSubSegmentIntoDB = async (input: SubSegmentInput) => {
  const data = parseSubSegment(input);

  if (!data.segmentName || !data.name || data.registrationFee === undefined) {
    throw new AppError("segmentName, name and registrationFee are required", 400, "VALIDATION_FAILED");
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

  const subSegment = await SubSegment.create(data);

  return subSegment;
};

const updateSubSegmentIntoDB = async (
  id: string,
  input: UpdateSubSegmentInput
) => {
  if (!isValidObjectId(id)) {
    throw new AppError("Sub-segment not found", 404);
  }

  const existing = await SubSegment.findById(id);

  if (!existing) {
    throw new AppError("Sub-segment not found", 404);
  }

  const data = parseSubSegment(input);

  if (data.segmentName !== undefined) {
    await assertSegmentExists(data.segmentName);
  }

  if (
    data.registrationType !== undefined ||
    data.teamMin !== undefined ||
    data.teamMax !== undefined
  ) {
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

  const subSegment = await SubSegment.findByIdAndUpdate(id, data, {
    new: true,
    runValidators: true,
  });

  if (!subSegment) {
    throw new AppError("Sub-segment not found", 404);
  }

  return subSegment;
};

const deleteSubSegmentFromDB = async (id: string) => {
  if (!isValidObjectId(id)) {
    throw new AppError("Sub-segment not found", 404);
  }

  const existing = await SubSegment.findById(id);

  if (!existing) {
    throw new AppError("Sub-segment not found", 404);
  }

  const result = await SubSegment.deleteOne({ _id: id });

  if (result.deletedCount === 0) {
    throw new AppError("Failed to delete sub-segment", 500);
  }

  return {
    deletedSubSegment: existing,
    deletedCount: result.deletedCount,
  };
};

export { parseSubSegment, resolveTeamRules };

const segmentsService = {
  getSegmentsFromDB,
  getAllSegmentsFromDB,
  createSegmentIntoDB,
  updateSegmentIntoDB,
  deleteSegmentFromDB,
  createSubSegmentIntoDB,
  updateSubSegmentIntoDB,
  deleteSubSegmentFromDB,
};

export default segmentsService;
