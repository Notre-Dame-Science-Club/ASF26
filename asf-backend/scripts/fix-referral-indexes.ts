/**
 * One-time fix (Step 8). The first version of the promo code collection had a unique index on userEmail
 * alone. A Google account that is both a CR/DR and a club representative needs one code per portal, so the
 * unique rule is now (userEmail + kind). This script drops the old index if it exists and builds the new ones.
 *
 *   npm run fix:referral-indexes
 *
 * Safe to run more than once. Needs the backend environment; prints no secrets.
 */
import { dbConnect } from "../src/config/db.js";
import ReferralCode from "../src/models/referralCode.model.js";

await dbConnect();
const indexes = await ReferralCode.collection.indexes().catch(() => []);
if (indexes.some((i) => i.name === "userEmail_1")) {
  await ReferralCode.collection.dropIndex("userEmail_1");
  console.log("Dropped old index userEmail_1.");
} else {
  console.log("Old index userEmail_1 not present (nothing to drop).");
}
await ReferralCode.createIndexes();
console.log("Indexes now:", (await ReferralCode.collection.indexes()).map((i) => i.name).join(", "));
process.exit(0);
