// One-time: merge Institution records that normalize to the same name
// ("Name" vs "Name [EIIN]"), repoint users to the kept id, delete dupes.
// Dry-run by default; pass --apply to write. Run with backend env loaded.
import mongoose from "mongoose";
import Institution from "../src/models/institution.model.js";
import User from "../src/models/user.model.js";
import { normalizeName } from "../src/utils/normalizeName.js";

const apply = process.argv.includes("--apply");
await mongoose.connect(process.env.MONGODB_URI as string, { dbName: process.env.DB_NAME ?? "asf26" });
const all = await Institution.find().lean();
const groups = new Map<string, typeof all>();
for (const doc of all) {
  const key = normalizeName(doc.name);
  groups.set(key, [...(groups.get(key) ?? []), doc]);
}
for (const [key, docs] of groups) {
  if (docs.length < 2) continue;
  const [keep, ...dupes] = [...docs].sort((a, b) => Number(b.isVerified) - Number(a.isVerified));
  console.log(key, "keep", String(keep._id), keep.name, "merge", dupes.map((d) => `${String(d._id)} ${d.name}`));
  if (!apply) continue;
  for (const dupe of dupes) {
    const r = await User.updateMany({ institution: dupe._id }, { $set: { institution: keep._id } });
    console.log("  repointed users", r.modifiedCount);
    await Institution.deleteOne({ _id: dupe._id });
  }
  await Institution.updateOne({ _id: keep._id }, { $set: { normalizedName: key } });
}
console.log(apply ? "applied" : "dry-run only; rerun with --apply");
await mongoose.disconnect();
