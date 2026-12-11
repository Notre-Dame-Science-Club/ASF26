/**
 * Step 14A (plan v5 U8): gives every profile without one a participant code (ASF26-00001 ...), oldest profile first,
 * and computes everyone's pass once (recomputePass). Idempotent: a second run changes nothing.
 *
 *   npm run backfill:participants            (dry run: counts only)
 *   npm run backfill:participants -- --apply (writes)
 */
const apply = process.argv.includes("--apply");
const { dbConnect } = await import("../src/config/db.js");
const mongoose = (await import("mongoose")).default;
const User = (await import("../src/models/user.model.js")).default;
const { ensureParticipantCode, recomputePass } = await import("../src/modules/passes/passes.service.js");

await dbConnect();
await User.syncIndexes(); // the unique participantCode index must exist before codes are written
const missing = await User.find({ participantCode: { $exists: false } }).sort({ createdAt: 1 }).select("email").lean();
console.log(`${missing.length} profile(s) without a participant code.`);
let given = 0;
let passChanges = 0;
if (apply) {
  for (const u of missing) if (await ensureParticipantCode(u.email)) given++;
  for await (const u of User.find({}).select("email").lean().cursor()) if (await recomputePass(u.email)) passChanges++;
  console.log(`Codes given: ${given}. Pass changes: ${passChanges}.`);
} else {
  console.log("DRY RUN: nothing written. Add -- --apply to write.");
}
await mongoose.disconnect();
process.exit(0);
