/**
 * Step 15 (plan step 5): weekly backup of the whole database to files, for a MongoDB that has no automatic backup (Atlas free).
 *   npm run backup                         writes backups/asf-YYYY-MM-DD/<collection>.jsonl.gz and manifest.json
 *   npm run backup -- --out /safe/place    another folder
 *   npm run backup -- --verify backups/asf-2027-01-10     re-reads every file and checks the counts in manifest.json
 * The files contain PERSONAL DATA (names, phones, emails, payment TrxIDs). Keep them private (an encrypted disk or a private
 * drive), never in the repository, never in a zip you send around. Rate-limit counters are skipped (they expire by themselves).
 * To restore a collection later: mongoimport --db <name> --collection <c> --file <c>.jsonl (after gunzip). See docs/RELEASE.md.
 */
import { createReadStream, createWriteStream, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createGunzip, createGzip } from "node:zlib";
import { createInterface } from "node:readline";
import { pipeline } from "node:stream/promises";
import { Readable } from "node:stream";
import path from "node:path";
import mongoose from "mongoose";
import { EJSON } from "bson";

const args = process.argv.slice(2);
const arg = (name: string) => { const i = args.indexOf(`--${name}`); return i >= 0 ? args[i + 1] : undefined; };
const SKIP = new Set(["counters"]);

const countLines = async (file: string) => {
  let n = 0;
  for await (const _ of createInterface({ input: createReadStream(file).pipe(createGunzip()) })) n++;
  return n;
};

const verify = async (dir: string) => {
  const manifest = JSON.parse(readFileSync(path.join(dir, "manifest.json"), "utf8")) as { collections: Record<string, number> };
  let bad = 0;
  for (const [name, expected] of Object.entries(manifest.collections)) {
    const got = await countLines(path.join(dir, `${name}.jsonl.gz`));
    console.log(`${got === expected ? "OK " : "BAD"} ${name}: ${got} of ${expected}`);
    if (got !== expected) bad++;
  }
  console.log(bad ? `${bad} collection(s) do not match.` : "Backup is complete.");
  process.exit(bad ? 1 : 0);
};

const verifyDir = arg("verify");
if (verifyDir) await verify(verifyDir);

const { dbConnect } = await import("../src/config/db.js");
await dbConnect();
try {
  const db = mongoose.connection.db!;
  const day = new Date().toISOString().slice(0, 10);
  const dir = path.resolve(arg("out") ?? "backups", `asf-${day}`);
  mkdirSync(dir, { recursive: true });
  const counts: Record<string, number> = {};
  for (const { name } of await db.listCollections({}, { nameOnly: true }).toArray()) {
    if (SKIP.has(name) || name.startsWith("system.")) continue;
    let n = 0;
    const cursor = db.collection(name).find({});
    const lines = Readable.from((async function* () { for await (const doc of cursor) { n++; yield EJSON.stringify(doc, { relaxed: false }) + "\n"; } })());
    await pipeline(lines, createGzip(), createWriteStream(path.join(dir, `${name}.jsonl.gz`)));
    counts[name] = n;
    console.log(`${name}: ${n}`);
  }
  writeFileSync(path.join(dir, "manifest.json"), JSON.stringify({ takenAt: new Date().toISOString(), database: db.databaseName, collections: counts }, null, 2));
  console.log(`Backup written to ${dir}`);
  await mongoose.disconnect();
  await verify(dir);
} catch (error) {
  console.error("Backup failed:", (error as Error).message);
  process.exit(1);
}
