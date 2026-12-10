// Offline check of the CR/DR zod schema (no database, no .env needed).
import assert from "node:assert/strict";
process.env.ASF_UPLOAD_BASE_URL = "https://u.test/uploads/asf";
const { crdrApplicationSchema: S } = await import("../src/modules/applications/crdr.validation.js");

const photo = `https://u.test/uploads/asf/crdr-photos/${"a".repeat(32)}.jpg`;
const base = {
  fullName: "Rahim Uddin", phone: "+8801712345678", whatsapp: "", facebookUrl: "https://www.facebook.com/rahim",
  photoUrl: photo, institutionName: "Notre Dame College", institutionType: "College", classLevel: "Class 11",
  group: "Science", district: "Dhaka", hasVolunteered: false, experienceDescription: "", hasEventExperience: true,
  reachBand: "100_200", promotionPlan: "I will talk to my class and share posts in groups.", motivation: "I love science and want to help.",
  consentAccurate: true, consentDuties: true, consentPromote: true, consentGuidelines: true,
};
const cr = { position: "cr", ...base };
const dr = { position: "dr", ...base, division: "Sylhet", district: "Sylhet", drParticipationPlan: "I will contact schools in my division." };
const bad = (v: unknown, path: string) => {
  const r = S.safeParse(v);
  assert.ok(!r.success, `should fail: ${path}`);
  assert.ok(r.error.issues.some((i) => i.path.join(".") === path), `expected error at ${path}, got ${r.error.issues.map((i) => i.path.join("."))}`);
};

const ok = S.parse(cr);
assert.equal((ok as { phone: string }).phone, "01712345678");
assert.equal((ok as { whatsapp: unknown }).whatsapp, null);
assert.ok(S.safeParse(dr).success, "DR from Sylhet is valid");

bad({ ...cr, district: "Sylhet" }, "district");                       // CR must be Dhaka Division
bad({ ...dr, division: "Dhaka", district: "Dhaka" }, "division");      // DR can never choose Dhaka
bad({ ...dr, district: "Dhaka" }, "district");                         // district must belong to the division
bad({ ...dr, drParticipationPlan: undefined }, "drParticipationPlan"); // DR-only question is required
bad({ ...cr, drParticipationPlan: "x".repeat(30) }, "");               // CR cannot send DR-only field (strict)
bad({ ...cr, division: "Sylhet" }, "");                                // unknown field for CR
bad({ ...cr, consentDuties: false }, "consentDuties");
bad({ ...cr, phone: "12345" }, "phone");
bad({ ...cr, facebookUrl: "https://facebook.com.evil.test/x" }, "facebookUrl");
bad({ ...cr, photoUrl: "https://evil.test/a.jpg" }, "photoUrl");
bad({ ...cr, photoUrl: `https://u.test/uploads/asf/club-logos/${"a".repeat(32)}.jpg` }, "photoUrl"); // wrong folder
bad({ ...cr, institutionType: "School", classLevel: "2nd year" }, "classLevel");
assert.ok(S.safeParse({ ...cr, institutionType: "University", classLevel: "2nd year" }).success);
bad({ ...cr, reachBand: "999" }, "reachBand");
bad({ ...cr, promotionPlan: "short" }, "promotionPlan");
bad({ ...cr, motivation: "x".repeat(1501) }, "motivation");
bad({ ...cr, hasVolunteered: "yes" }, "hasVolunteered");
bad({ position: "club", ...base }, "position");
assert.ok(S.safeParse({ ...cr, photoUrl: null }).success, "missing photo passes the schema; the service enforces the setting");
console.log("step6 checks passed");
