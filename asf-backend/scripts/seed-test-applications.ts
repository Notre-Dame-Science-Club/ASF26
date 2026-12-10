/**
 * Seeds FAKE applications so the admin review screens can be tried (Step 8).
 * Every row is marked as test data: name starts with "[TEST]", email ends with @seed.test,
 * application code starts with TEST-, and the row has isTestData: true.
 * Test rows NEVER send email (the review code skips them), and the admin screens show a TEST badge.
 *
 *   npm run seed:test -- --yes                 (60 CR/DR + 12 club applications)
 *   npm run seed:test -- --yes --crdr 120 --club 20
 *   npm run seed:test -- --clear               (remove ALL test rows, their promo codes and notifications)
 *
 * Each run first removes the old test rows, then creates new ones (same data every time).
 * It never touches real applications. Needs the backend environment (MONGODB_URI, FIREBASE_*)
 * in asf-backend/.env or in your shell; it prints only the database NAME, never the connection string.
 */
import config from "../src/config/env.js";
import { dbConnect } from "../src/config/db.js";
import Application from "../src/models/application.model.js";
import Notification from "../src/models/notification.model.js";
import ReferralCode from "../src/models/referralCode.model.js";
import EmailLog from "../src/models/emailLog.model.js";
import { DISTRICTS_BY_DIVISION, DR_DIVISIONS } from "../src/utils/bdGeo.js";

const args = process.argv.slice(2);
const flag = (n: string) => args.includes(`--${n}`);
const num = (n: string, d: number) => {
  const i = args.indexOf(`--${n}`);
  const v = i >= 0 ? Number(args[i + 1]) : d;
  return Number.isInteger(v) && v >= 0 && v <= 1000 ? v : d;
};

const clearTestData = async () => {
  const ids = (await Application.find({ isTestData: true }, { _id: 1 }).lean()).map((a) => a._id);
  const codes = await ReferralCode.deleteMany({ applicationId: { $in: ids } });
  const notes = await Notification.deleteMany({ userEmail: /@seed\.test$/ });
  const mails = await EmailLog.deleteMany({ recipientEmail: /@seed\.test$/ });
  const apps = await Application.deleteMany({ isTestData: true });
  console.log(`Removed ${apps.deletedCount} test applications, ${codes.deletedCount} promo codes, ${notes.deletedCount} notifications, ${mails.deletedCount} email log rows.`);
};

// Small deterministic random generator so every run gives the same data.
let seed = 20261209;
const rnd = () => ((seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296);
const pick = <T,>(a: readonly T[]): T => a[Math.floor(rnd() * a.length)]!;
const chance = (p: number) => rnd() < p;

const FIRST = ["Ayaan", "Nusrat", "Rafi", "Tasnim", "Sabbir", "Maisha", "Imran", "Farhana", "Zayan", "Anika", "Shafin", "Mim", "Tahmid", "Sadia", "Arif", "Lamia", "Raihan", "Nabila", "Fahim", "Jannat"];
const LAST = ["Rahman", "Islam", "Hossain", "Ahmed", "Chowdhury", "Khan", "Akter", "Sarker", "Mia", "Das", "Biswas", "Karim"];
const SCHOOLS = ["Notre Dame College", "Dhaka College", "Holy Cross College", "Government Science College", "Viqarunnisa Noon School", "Cumilla Zilla School", "Sylhet Government Pilot School", "Rajshahi Collegiate School", "Khulna Public College", "Barishal Cadet College", "Rangpur Zilla School", "Mymensingh Zilla School", "Chattogram Collegiate School"];
const REACH = ["below_50", "50_100", "100_200", "200_500", "500_plus"];
const CLASSES = ["Class 8", "Class 9", "Class 10", "Class 11", "Class 12"];
const GROUPS = ["Science", "Business Studies", "Humanities", "Other"];
const CATS = ["Science & Technology", "Robotics & Engineering", "Programming & IT", "Business & Entrepreneurship", "Cultural & Creative", "Debate & Literature"];
const PLAN = "We will talk to friends, post in our class groups and ask teachers to announce the festival.";
const WHY = "I want to represent my institution because science festivals changed how I see learning, and I want others to join.";

const pad = (n: number, w = 4) => String(n).padStart(w, "0");
const phone = (n: number) => `017${pad(10000 + n * 37, 8).slice(-8)}`;

const seedAll = async (crdrCount: number, clubCount: number) => {
  const docs: Record<string, unknown>[] = [];
  const now = Date.now();
  const status = (): string => { const r = rnd(); return r < 0.8 ? "pending" : r < 0.9 ? "shortlisted" : r < 0.95 ? "waitlisted" : "rejected"; };
  const history = (st: string, at: Date) => [
    { status: "pending", by: "seed-script", at },
    ...(st === "pending" ? [] : [{ status: st, by: "seed-script", at: new Date(at.getTime() + 3_600_000), ...(st === "rejected" ? { reason: "Test rejection" } : {}) }]),
  ];

  for (let i = 1; i <= crdrCount; i++) {
    const isCr = i % 2 === 1; // half CR, half DR
    const division = isCr ? "Dhaka" : DR_DIVISIONS[i % DR_DIVISIONS.length]!;
    const district = pick(DISTRICTS_BY_DIVISION[division]!);
    const st = status();
    const at = new Date(now - (crdrCount - i) * 3_600_000 * 2);
    const dupe = i > 4 && i % 25 === 0; // some rows share a phone and Facebook link with an earlier row
    const base = dupe ? i - 4 : i;
    docs.push({
      isTestData: true,
      firebaseUid: `test-seed-crdr-${pad(i)}`,
      email: `test-crdr-${pad(i)}@seed.test`,
      name: `[TEST] ${pick(FIRST)} ${pick(LAST)}`,
      portal: "crdr", applicationType: isCr ? "cr" : "dr",
      applicationCode: `TEST-${isCr ? "CR" : "DR"}-${pad(i, 5)}`,
      applicationStatus: st, division, district,
      institutionName: dupe ? `${SCHOOLS[base % SCHOOLS.length]}` : pick(SCHOOLS),
      reachBand: pick(REACH), photoUrl: null,
      profile: {
        phone: phone(base), whatsapp: chance(0.6) ? phone(base) : null, facebookUrl: `https://www.facebook.com/test.user.${base}`,
        institutionType: pick(["School", "College", "College", "University"]), classLevel: pick(CLASSES), group: pick(GROUPS),
        hasVolunteered: chance(0.4), experienceDescription: chance(0.4) ? "Helped at the school science fair." : null,
        hasEventExperience: chance(0.5), promotionPlan: PLAN, motivation: WHY,
        ...(isCr ? {} : { drParticipationPlan: "I will contact schools in my division and share the Project Expo video round details." }),
        division,
      },
      consents: { consentAccurate: true, consentDuties: true, consentPromote: true, consentGuidelines: true, acceptedAt: at },
      review: { history: history(st, at), ...(st !== "pending" && chance(0.7) ? { score: 1 + Math.floor(rnd() * 5) } : {}), notes: "", reason: st === "rejected" ? "Test rejection" : "" },
      createdAt: at, updatedAt: at,
    });
  }

  for (let i = 1; i <= clubCount; i++) {
    const st = status();
    const at = new Date(now - (clubCount - i) * 3_600_000 * 5);
    const rep = `${pick(FIRST)} ${pick(LAST)}`;
    docs.push({
      isTestData: true,
      firebaseUid: `test-seed-club-${pad(i)}`,
      email: `test-club-rep-${pad(i)}@seed.test`,
      name: `[TEST] ${rep}`,
      portal: "club", applicationType: "club_partner",
      applicationCode: `TEST-CP-${pad(i, 5)}`,
      applicationStatus: st,
      institutionName: pick(SCHOOLS), clubName: `[TEST] ${pick(["Robotics", "Science", "Coding", "Debate", "Creative", "Business"])} Club ${i}`,
      clubEmail: `test-club-${pad(i)}@seed.test`, logoUrl: null,
      profile: {
        repName: rep, repDesignation: pick(["President", "General Secretary", "Vice President"]), repEmail: `test-club-rep-${pad(i)}@seed.test`, repPhone: phone(500 + i),
        clubCategory: pick(CATS), categoryOther: null, facebookPageUrl: `https://www.facebook.com/test.club.${i}`, location: "Dhaka", websiteUrl: null,
        participantsCount: 10 + Math.floor(rnd() * 400), promotionPlan: PLAN, offlineBooth: chance(0.5), socialPostsCount: Math.floor(rnd() * 12),
        establishedYear: 2005 + Math.floor(rnd() * 20), memberCount: 10 + Math.floor(rnd() * 90), previousExperience: null,
      },
      consents: { consentAccurate: true, acceptedAt: at },
      review: { history: history(st, at), notes: "", reason: st === "rejected" ? "Test rejection" : "" },
      createdAt: at, updatedAt: at,
    });
  }
  // insertMany keeps createdAt/updatedAt because timestamps only fill missing values.
  await Application.insertMany(docs);
  console.log(`Created ${crdrCount} CR/DR and ${clubCount} club TEST applications (about 80% pending, none approved yet).`);
};

await dbConnect();
console.log(`Database: ${config.DB_NAME}`);
if (flag("clear")) {
  await clearTestData();
} else if (flag("yes")) {
  await clearTestData();
  await seedAll(num("crdr", 60), num("club", 12));
} else {
  console.log("This will add fake TEST applications to the database above. Run again with --yes to confirm (or --clear to remove them).");
  process.exit(1);
}
process.exit(0);
