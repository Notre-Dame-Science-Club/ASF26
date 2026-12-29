import Institution from "../models/institution.model.js";
import { normalizeName } from "./normalizeName.js";

// Institution is an ObjectId; duplicate records for one college
// ("Name" vs "Name [EIIN]") must still count as the same institution.
export const sameInstitution = async (a: unknown, b: unknown): Promise<boolean> => {
  if (!a || !b) return false;
  if (String(a) === String(b)) return true;
  const docs = await Institution.find({ _id: { $in: [a, b] } }).select("name").lean();
  if (docs.length < 2) return false;
  return normalizeName(docs[0]!.name) === normalizeName(docs[1]!.name);
};
