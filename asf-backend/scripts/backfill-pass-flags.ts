/**
 * Step 14A (plan v5 D18): sets grantsFullPass = true on Project Expo (3 events, their Online Divisional Round is a
 * round inside them), Wall Magazine and Scrapbook, matched BY SLUG. Idempotent. Prints every slug it could not find.
 * coveredByFullPass is never changed here (default off, open question Q14).
 * Then recomputes the pass of everyone registered in a changed event.
 *
 *   npm run backfill:pass-flags            (dry run, prints the plan)
 *   npm run backfill:pass-flags -- --apply (writes)
 */
const apply = process.argv.includes("--apply");
const { dbConnect } = await import("../src/config/db.js");
const mongoose = (await import("mongoose")).default;
const SubSegment = (await import("../src/models/subSegment.model.js")).default;
const { FULL_PASS_EVENT_SLUGS } = await import("../src/modules/passes/passFlags.js");
const { recomputePassesForEvent } = await import("../src/modules/passes/passes.service.js");

await dbConnect();
console.log(apply ? "APPLY mode: writing changes." : "DRY RUN: nothing is written. Add -- --apply to write.");
let changed = 0;
const unmatched: string[] = [];
for (const slug of FULL_PASS_EVENT_SLUGS) {
  const ev = await SubSegment.findOne({ slug }).select("name grantsFullPass").lean();
  if (!ev) { unmatched.push(slug); continue; }
  if (ev.grantsFullPass === true) { console.log(`  OK       ${ev.name} (${slug}) already grants a Full Pass`); continue; }
  console.log(`  SET      ${ev.name} (${slug}): grantsFullPass false -> true`);
  changed++;
  if (apply) {
    await SubSegment.updateOne({ _id: ev._id }, { $set: { grantsFullPass: true } });
    const people = await recomputePassesForEvent(ev._id);
    console.log(`           passes recomputed for ${people} people`);
  }
}
for (const slug of unmatched) console.log(`  MISSING  ${slug}: no event with this slug (run npm run backfill:events or seed:content first)`);
console.log(`${changed} event(s) ${apply ? "changed" : "would change"}, ${unmatched.length} not found.`);
await mongoose.disconnect();
process.exit(0);
