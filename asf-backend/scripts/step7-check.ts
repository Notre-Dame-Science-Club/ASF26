// Offline check of the Club Partner zod schema (no database, no .env needed).
import assert from "node:assert/strict";
process.env.ASF_UPLOAD_BASE_URL = "https://u.test/uploads/asf";
const { clubApplicationSchema: S } = await import("../src/modules/applications/club.validation.js");

const logo = `https://u.test/uploads/asf/club-logos/${"b".repeat(32)}.png`;
const base = {
  clubName: "Notre Dame Robotics Club", instituteName: "Notre Dame College", clubCategory: "Robotics & Engineering",
  categoryOther: "", logoUrl: logo, facebookPageUrl: "https://www.facebook.com/ndrc", clubEmail: "Club@Example.com",
  location: "Motijheel, Dhaka", websiteUrl: "",
  repName: "Karim Hasan", repDesignation: "President", repEmail: "karim@example.com", repPhone: "+8801712345678",
  participantsCount: 120, promotionPlan: "We will promote in our campus and on our page for a month.",
  offlineBooth: true, socialPostsCount: 5, establishedYear: 2015, memberCount: 40, previousExperience: "",
  consentAccurate: true,
};
const bad = (v: unknown, path: string) => {
  const r = S.safeParse(v);
  assert.ok(!r.success, `should fail: ${path}`);
  assert.ok(r.error.issues.some((i) => i.path.join(".") === path), `expected error at ${path}, got ${r.error.issues.map((i) => i.path.join("."))}`);
};

const ok = S.parse(base) as Record<string, unknown>;
assert.equal(ok.clubEmail, "club@example.com");          // lowercased
assert.equal(ok.repPhone, "01712345678");                 // normalised
assert.equal(ok.websiteUrl, null);                        // empty optional -> null
assert.equal(ok.categoryOther, null);
assert.ok(S.safeParse({ ...base, establishedYear: undefined, memberCount: undefined }).success, "optional fields can be left out");
assert.ok(S.safeParse({ ...base, clubCategory: "Other", categoryOther: "Chess" }).success, "Other with text is valid");
assert.ok(S.safeParse({ ...base, websiteUrl: "https://ndrc.example.org" }).success);

bad({ ...base, clubCategory: "Other" }, "categoryOther");                 // Other needs text
bad({ ...base, categoryOther: "Chess" }, "categoryOther");                 // text only for Other
bad({ ...base, clubName: "x" }, "clubName");
bad({ ...base, logoUrl: "https://evil.test/a.png" }, "logoUrl");
bad({ ...base, logoUrl: `https://u.test/uploads/asf/crdr-photos/${"b".repeat(32)}.png` }, "logoUrl"); // wrong folder
bad({ ...base, logoUrl: `https://u.test/uploads/asf/club-logos/${"b".repeat(32)}.svg` }, "logoUrl");  // SVG refused
bad({ ...base, logoUrl: undefined }, "logoUrl");
bad({ ...base, facebookPageUrl: "https://facebook.com.evil.test/x" }, "facebookPageUrl");
bad({ ...base, clubEmail: "not-an-email" }, "clubEmail");
bad({ ...base, repEmail: "" }, "repEmail");
bad({ ...base, repPhone: "12345" }, "repPhone");
bad({ ...base, repName: undefined }, "repName");
bad({ ...base, repDesignation: undefined }, "repDesignation");
bad({ ...base, participantsCount: 0 }, "participantsCount");
bad({ ...base, participantsCount: 10001 }, "participantsCount");
bad({ ...base, participantsCount: 1.5 }, "participantsCount");
bad({ ...base, participantsCount: "50" }, "participantsCount");
bad({ ...base, socialPostsCount: 101 }, "socialPostsCount");
bad({ ...base, socialPostsCount: -1 }, "socialPostsCount");
bad({ ...base, establishedYear: 1899 }, "establishedYear");
bad({ ...base, establishedYear: 2027 }, "establishedYear");
bad({ ...base, promotionPlan: "too short" }, "promotionPlan");
bad({ ...base, offlineBooth: undefined }, "offlineBooth");
bad({ ...base, consentAccurate: false }, "consentAccurate");
bad({ ...base, websiteUrl: "ftp://x.test" }, "websiteUrl");
bad({ ...base, surprise: 1 }, "");                                         // unknown field refused (strict)
console.log("Club schema: all checks passed.");
