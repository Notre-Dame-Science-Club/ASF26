// Run: node --env-file=.env scripts/import-committee.mjs path/to/committee-import.json
// The JSON holds personal data: keep it outside the repository. Existing names are left untouched.
import { readFileSync } from "node:fs";
import mongoose from "mongoose";
const rows = JSON.parse(readFileSync(process.argv[2], "utf8"));
await mongoose.connect(process.env.MONGODB_URI);
const c = mongoose.connection.collection("people");
let added = 0;
for (const r of rows) added += (await c.updateOne({ name: r.name, session: r.session }, { $setOnInsert: r }, { upsert: true })).upsertedCount;
console.log("added", added, "of", rows.length);
await mongoose.disconnect();
