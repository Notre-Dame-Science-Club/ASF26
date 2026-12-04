import { isValidObjectId } from "mongoose";
import Institution from "../../models/institution.model.js";
import AppError from "../../utils/appError.js";
import { normalizeName } from "../../utils/normalizeName.js";
import type {
  CreateInstitutionInput,
  UpdateInstitutionInput,
} from "./institutions.interface.js";

const escapeRegex = (value: string): string =>
  value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const getInstitutionsFromDB = async (search: string) => {
  const normalized = normalizeName(search);

  const filter = normalized
    ? {
        $or: [
          { normalizedName: { $regex: escapeRegex(normalized) } },
          { aliases: { $regex: escapeRegex(normalized) } },
        ],
      }
    : {};

  const institutions = await Institution.find(filter)
    .sort({ isVerified: -1, name: 1 })
    .limit(20)
    .lean();

  return institutions;
};

const createInstitutionIntoDB = async (input: CreateInstitutionInput) => {
  const name = typeof input?.name === "string" ? input.name.trim() : "";
  const normalizedName = normalizeName(name);

  if (name.length < 3 || !normalizedName) {
    throw new AppError("Institution name must be at least 3 characters", 400);
  }

  const existing = await Institution.findOne({
    $or: [{ normalizedName }, { aliases: normalizedName }],
  });

  if (existing) {
    return { institution: existing, created: false };
  }

  const institution = await Institution.create({
    name,
    normalizedName,
    isVerified: false,
  });

  return { institution, created: true };
};

const updateInstitutionIntoDB = async (
  id: string,
  input: UpdateInstitutionInput
) => {
  if (!isValidObjectId(id)) {
    throw new AppError("Institution not found", 404);
  }

  const update: Record<string, unknown> = {};

  if (typeof input?.name === "string" && input.name.trim()) {
    update.name = input.name.trim();
    update.normalizedName = normalizeName(input.name);
  }

  if (Array.isArray(input?.aliases)) {
    update.aliases = input.aliases
      .map((alias) => (typeof alias === "string" ? normalizeName(alias) : ""))
      .filter(Boolean);
  }

  if (typeof input?.isVerified === "boolean") {
    update.isVerified = input.isVerified;
  }

  const institution = await Institution.findByIdAndUpdate(id, update, {
    new: true,
    runValidators: true,
  });

  if (!institution) {
    throw new AppError("Institution not found", 404);
  }

  return institution;
};

const institutionsService = {
  getInstitutionsFromDB,
  createInstitutionIntoDB,
  updateInstitutionIntoDB,
};

export default institutionsService;
