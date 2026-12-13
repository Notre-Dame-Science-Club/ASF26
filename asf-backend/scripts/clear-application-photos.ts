/**
 * Step 15 (plan step 5): after the club has deleted the uploaded photo folders on Hostinger (about 3 months after the festival,
 * around 20 June 2027), run this so the database stops pointing at files that no longer exist.
 *   npm run clear:photos                 only counts what it would change
 *   npm run clear:photos -- --yes        sets photoUrl (CR/DR photos) and logoUrl (club logos) to null on every application
 * It changes nothing else, and writes one audit row. Safe to run twice.
 */
import mongoose from "mongoose";

const { dbConnect } = await import("../src/config/db.js");
const { default: Application } = await import("../src/models/application.model.js");
const { audit } = await import("../src/utils/audit.js");
await dbConnect();
try {
  const filter = { $or: [{ photoUrl: { $ne: null } }, { logoUrl: { $ne: null } }] };
  const count = await Application.countDocuments(filter);
  console.log(`Applications that still point at an uploaded photo or logo: ${count}.`);
  if (process.argv.includes("--yes") && count) {
    const r = await Application.updateMany(filter, { $set: { photoUrl: null, logoUrl: null } });
    await audit("script", "applications.photos_cleared", "application", "all", null, { changed: r.modifiedCount });
    console.log(`Cleared ${r.modifiedCount}. Done.`);
  } else if (count) console.log("Nothing changed. Run again with --yes after the folders are deleted.");
} finally {
  await mongoose.disconnect();
}
