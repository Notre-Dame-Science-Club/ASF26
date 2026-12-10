/**
 * Recomputes every referral record from the profiles and registrations (plan 9b).
 * Safe to run any number of times. Use it after a bulk change, or to repair a missed update:
 *   npm run recompute:credits
 * Needs the backend env (MONGODB_URI ...). Prints counts only.
 */
const { dbConnect } = await import("../src/config/db.js");
const mongoose = (await import("mongoose")).default;
const { recomputeAllCredits } = await import("../src/modules/promoters/credits.service.js");

await dbConnect();
const r = await recomputeAllCredits();
console.log(`Participants checked: ${r.participants}. Credits created: ${r.created}, restored: ${r.restored}, removed: ${r.voided}.`);
await mongoose.disconnect();
process.exit(0);
