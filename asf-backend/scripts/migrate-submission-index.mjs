// Run once: node --env-file=.env scripts/migrate-submission-index.mjs
import mongoose from "mongoose";
await mongoose.connect(process.env.MONGODB_URI);
const c = mongoose.connection.collection("submissions");
const r = await c.updateMany({ roundKey: { $exists: false } }, { $set: { roundKey: "main" } });
await c.createIndex({ registrationId: 1, roundKey: 1 }, { unique: true });
if ((await c.indexes()).some((i) => i.name === "registrationId_1")) await c.dropIndex("registrationId_1");
console.log("updated", r.modifiedCount);
await mongoose.disconnect();
