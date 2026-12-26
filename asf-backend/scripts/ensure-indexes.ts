/**
 * Step 15: creates every index the models declare (never drops anything) and lists, per collection, the indexes it has.
 * Run once after a deploy that added indexes, on the production database:  npm run ensure:indexes
 * Safe to run twice. A unique index fails if the data already breaks it: the error names the collection.
 */
import mongoose from "mongoose";
const { dbConnect } = await import("../src/config/db.js");
// Importing the app registers every Mongoose model (routes -> services ->
// models); without this, mongoose.modelNames() is empty and no index is
// created. Needs the same env as the backend (MONGODB_URI, Firebase, ...).
await import("../src/app.js");
await dbConnect();
try {
  for (const name of mongoose.modelNames().sort()) {
    const model = mongoose.model(name);
    try {
      await model.createIndexes();
      const idx = await model.collection.indexes();
      console.log(`${model.collection.collectionName}: ${idx.length} indexes${idx.some((i) => i.expireAfterSeconds !== undefined) ? " (has a TTL index)" : ""}`);
    } catch (error) {
      console.error(`${model.collection.collectionName}: FAILED, ${(error as Error).message}`);
      process.exitCode = 1;
    }
  }
} finally {
  await mongoose.disconnect();
}
