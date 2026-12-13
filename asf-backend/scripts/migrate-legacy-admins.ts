/**
 * Step 15: before deploying the release that removed the old User.role === "admin" fallback.
 * Lists participant records that are still "admin" in the old way but have no row in admin_users, and (with --apply)
 * adds each of them to admin_users as SUPER so nobody is locked out. Safe to run twice (it never changes an existing row).
 *   npm run migrate:admins            (only lists)
 *   npm run migrate:admins -- --apply
 * Review the list first: anybody you do not want as a super admin, remove from admin_users afterwards in
 * Admin > Admin users, or give them editor/viewer there.
 */
import mongoose from "mongoose";

const { dbConnect } = await import("../src/config/db.js");
const { default: AdminUser } = await import("../src/models/adminUser.model.js");
await dbConnect();
try {
  const old = await mongoose.connection.collection("users").find({ role: "admin" }, { projection: { email: 1, name: 1 } }).toArray();
  const have = new Set((await AdminUser.find({}, { email: 1 }).lean()).map((a) => a.email));
  const missing = old.filter((u) => u.email && !have.has(String(u.email).toLowerCase()));
  console.log(`Old-style admins: ${old.length}. Already in admin_users: ${old.length - missing.length}. Missing: ${missing.length}.`);
  for (const u of missing) console.log(`  ${u.email}  ${u.name ?? ""}`);
  if (process.argv.includes("--apply") && missing.length) {
    await AdminUser.bulkWrite(missing.map((u) => ({ updateOne: { filter: { email: String(u.email).toLowerCase() }, update: { $setOnInsert: { email: String(u.email).toLowerCase(), role: "super" as const, createdBy: "migration" } }, upsert: true } })));
    console.log("Added as super. Done.");
  } else if (missing.length) console.log("Nothing changed. Run again with --apply to add them as super.");
} finally {
  await mongoose.disconnect();
}
