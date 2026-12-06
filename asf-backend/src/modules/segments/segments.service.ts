import { isValidObjectId } from "mongoose";
import Segment from "../../models/segment.model.js";
import SubSegment from "../../models/subSegment.model.js";
import AppError from "../../utils/appError.js";
import { isRegistrationOpen } from "../../utils/eventRules.js";
import type {
  CreateSegmentInput,
  SubSegmentInput,
  UpdateSubSegmentInput,
} from "./segments.interface.js";

type RegistrationType = "solo" | "team" | "both";

interface ParsedFormField {
  key: string;
  label: string;
  type: string;
  required: boolean;
  options: string[];
}

interface ParsedSubSegment {
  segmentName: string;
  name: string;
  description: string;
  registrationFee: number;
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
    throw new AppError(`${label} is invalid`, 400);
  }

  return date;
};

const parseFormFields = (value: unknown): ParsedFormField[] => {
  if (!Array.isArray(value)) {
    throw new AppError("formFields must be an array", 400);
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
        400
      );
    }

    if (keys.has(key)) {
      throw new AppError(`Duplicate form field key: ${key}`, 400);
    }

    keys.add(key);

    if (!label) {
      throw new AppError(`Label is required for form field ${key}`, 400);
    }

    if (!fieldTypes.includes(type)) {
      throw new AppError(`Invalid type for form field ${key}`, 400);
    }

    if (type === "select" && options.length === 0) {
      throw new AppError(`Form field ${key} needs at least one option`, 400);
    }

    return { key, label, type, required: field.required === true, options };
  });
};

const parseSubSegment = (input: UpdateSubSegmentInput): Partial<ParsedSubSegment> => {
  const data: Partial<ParsedSubSegment> = {};
  const body = (input ?? {}) as Record<string, unknown>;

  if (body.segmentName !== undefined) {
    data.segmentName = toText(body.segmentName);

    if (!data.segmentName) {
      throw new AppError("segmentName is required", 400);
    }
  }

  if (body.name !== undefined) {
    data.name = toText(body.name);

    if (!data.name) {
      throw new AppError("name is required", 400);
    }
  }

  if (body.description !== undefined) {
    data.description = toText(body.description);
  }

  if (body.registrationFee !== undefined) {
    data.registrationFee = toNumber(body.registrationFee);

    if (!Number.isFinite(data.registrationFee) || data.registrationFee < 0) {
      throw new AppError("registrationFee must be a number of at least 0", 400);
    }
  }

  if (body.isActive !== undefined) {
    if (typeof body.isActive !== "boolean") {
      throw new AppError("isActive must be true or false", 400);
    }

    data.isActive = body.isActive;
  }

  if (body.registrationStart !== undefined) {
    data.registrationStart = toDate(body.registrationStart, "registrationStart");
  }

  if (body.registrationEnd !== undefined) {
    data.registrationEnd = toDate(body.registrationEnd, "registrationEnd");
  }

  if (body.applicabilityTags !== undefined) {
    if (!Array.isArray(body.applicabilityTags)) {
      throw new AppError("applicabilityTags must be an array", 400);
    }

    data.applicabilityTags = body.applicabilityTags
      .map((tag: unknown) => toText(tag))
      .filter(Boolean);
  }

  if (body.registrationType !== undefined) {
    const registrationType = toText(body.registrationType);

    if (!isRegistrationType(registrationType)) {
      throw new AppError("registrationType must be solo, team or both", 400);
    }

    data.registrationType = registrationType;
  }

  if (body.teamMin !== undefined) {
    data.teamMin = toNumber(body.teamMin);

    if (!Number.isFinite(data.teamMin)) {
      throw new AppError("teamMin must be a number", 400);
    }
  }

  if (body.teamMax !== undefined) {
    data.teamMax = toNumber(body.teamMax);

    if (!Number.isFinite(data.teamMax)) {
      throw new AppError("teamMax must be a number", 400);
    }
  }

  if (body.capacity !== undefined) {
    data.capacity = toNumber(body.capacity);

    if (!Number.isInteger(data.capacity) || data.capacity < 1) {
      throw new AppError("capacity must be a whole number of at least 1", 400);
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

  if (
    !Number.isInteger(teamMin) ||
    !Number.isInteger(teamMax) ||
    teamMin < 2 ||
    teamMax < teamMin
  ) {
    throw new AppError(
      "Team events need teamMin of at least 2 and teamMax of at least teamMin",
      400
    );
  }

  return { teamMin, teamMax };
};

const assertSegmentExists = async (segmentName: string): Promise<void> => {
  const segment = await Segment.exists({ name: segmentName });

  if (!segment) {
    throw new AppError("Segment not found", 400);
  }
};

const getSegmentsFromDB = async () => {
  const segments = await Segment.find().sort({ createdAt: 1 }).lean();
  const subSegments = await SubSegment.find({ isActive: true })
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
  const name = toText(input?.name);
  const description = toText(input?.description);
  const image = toText(input?.image);

  if (!name || !description) {
    throw new AppError("Name and description are required", 400);
  }

  const segment = await Segment.create({
    name,
    description,
    ...(image ? { image } : {}),
  });

  return segment;
};

const updateSegmentIntoDB = async (
  id: string,
  input: CreateSegmentInput
) => {
  if (!isValidObjectId(id)) {
    throw new AppError("Segment not found", 404);
  }

  const existing = await Segment.findById(id);

  if (!existing) {
    throw new AppError("Segment not found", 404);
  }

  const allowedFields = ["name", "description", "image"];

  for (const field of Object.keys(input)) {
    if (!allowedFields.includes(field)) {
      throw new AppError(`Invalid field: ${field}`, 400);
    }
  }

  const updateData: {
    name?: string;
    description?: string;
    image?: string;
  } = {};

  if (input.name !== undefined) {
    const name = toText(input.name);

    if (!name) {
      throw new AppError("Name is required", 400);
    }

    if (name !== existing.name) {
      const duplicate = await Segment.exists({ name });

      if (duplicate) {
        throw new AppError("A segment with this name already exists", 409);
      }
    }

    updateData.name = name;
  }

  if (input.description !== undefined) {
    const description = toText(input.description);

    if (!description) {
      throw new AppError("Description is required", 400);
    }

    updateData.description = description;
  }

  if (input.image !== undefined) {
    updateData.image = toText(input.image);
  }

  if (Object.keys(updateData).length === 0) {
    throw new AppError("No valid fields provided for update", 400);
  }

  const oldName = existing.name;

  const result = await Segment.updateOne(
    { _id: id },
    { $set: updateData },
    { runValidators: true }
  );

  if (result.matchedCount === 0) {
    throw new AppError("Segment not found", 404);
  }

  if (result.modifiedCount === 0) {
    return {
      updatedSegment: existing,
      updatedCount: 0,
    };
  }

  if (updateData.name && updateData.name !== oldName) {
    await SubSegment.updateMany(
      { segmentName: oldName },
      { $set: { segmentName: updateData.name } }
    );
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
      400
    );
  };

  await Segment.findByIdAndDelete(id);

  return segment;
};

// sub segment service functions

const createSubSegmentIntoDB = async (input: SubSegmentInput) => {
  const data = parseSubSegment(input);

  if (!data.segmentName || !data.name || data.registrationFee === undefined) {
    throw new AppError("segmentName, name and registrationFee are required", 400);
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
