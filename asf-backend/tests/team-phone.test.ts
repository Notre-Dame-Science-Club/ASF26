// Offline tests for adding teammates by stored phone number.
// Models are stubbed; no MongoDB. Run: npx tsx --test tests/team-phone.test.ts
import { test } from "node:test";
import assert from "node:assert/strict";
import User from "../src/models/user.model.js";
import TelegramAccount from "../src/models/telegramAccount.model.js";
import SubSegment from "../src/models/subSegment.model.js";
import Registration from "../src/models/registration.model.js";
import usersService from "../src/modules/users/users.service.js";
import registrationsService from "../src/modules/registrations/registrations.service.js";
import { normalizePhone } from "../src/utils/phoneLookup.js";

const leader = {
  _id: "leader1", firebaseUid: "fb-leader", email: "leader@x.com",
  name: "Leader", institution: "inst1", gender: "male", studentClass: "Class 11",
};
const mate = {
  _id: "mate1", firebaseUid: "fb-mate", email: "mate@x.com",
  name: "Mate", institution: "inst1", gender: "male", studentClass: "Class 11",
  phone: "01712345678",
};
const outsider = { ...mate, _id: "out1", email: "out@x.com", institution: "inst2" };

const lean = (doc: unknown) => ({ lean: async () => doc, select: () => ({ lean: async () => doc }) });

function stubUsers(target: typeof mate | null, account: unknown = null) {
  (User as any).findOne = async (q: any) => {
    if (q.firebaseUid) return leader;
    if (q.email) return q.email === mate.email ? mate : null;
    if (q.phone) return target && target.phone ? target : null;
    if (q.participantCode || q.telegramId) return null;
    return null;
  };
  (User as any).findById = async () => target;
  (TelegramAccount as any).findOne = () => lean(account);
}

test("normalizePhone: BD forms to +8801..., invalid rejected", () => {
  assert.equal(normalizePhone("01712345678"), "+8801712345678");
  assert.equal(normalizePhone("+880 1712-345678"), "+8801712345678");
  assert.equal(normalizePhone("8801712345678"), "+8801712345678");
  assert.equal(normalizePhone("12345"), null);
  assert.equal(normalizePhone("not-a-phone"), null);
});

test("teammate lookup by phone found (profile phone)", async () => {
  stubUsers(mate);
  const found = await usersService.getTeammateFromDB("fb-leader", { phone: "01712345678" });
  assert.deepEqual(found, { email: "mate@x.com", name: "Mate", phone: "+8801712345678" });
});

test("teammate lookup by phone found via telegram account callPhone", async () => {
  stubUsers(null, { telegramId: "99", callPhone: "+8801712345678", linkedUserId: "mate1" });
  (User as any).findById = async () => mate;
  const found = await usersService.getTeammateFromDB("fb-leader", { phone: "+8801712345678" });
  assert.equal(found.email, "mate@x.com");
});

test("teammate lookup by phone not in DB -> 404 like email", async () => {
  stubUsers(null);
  await assert.rejects(
    usersService.getTeammateFromDB("fb-leader", { phone: "01712345678" }),
    /No student from your institution found with this phone number/
  );
});

test("teammate lookup by phone, different institution -> 404", async () => {
  stubUsers(outsider as any);
  await assert.rejects(
    usersService.getTeammateFromDB("fb-leader", { phone: "01712345678" }),
    /No student from your institution/
  );
});

test("teammate lookup invalid phone -> 400", async () => {
  stubUsers(mate);
  await assert.rejects(
    usersService.getTeammateFromDB("fb-leader", { phone: "123" }),
    /Enter a valid phone number/
  );
});

test("teammate lookup unauthorized (no requester profile) -> 404", async () => {
  (User as any).findOne = async () => null;
  await assert.rejects(
    usersService.getTeammateFromDB("fb-nobody", { phone: "01712345678" }),
    /No student from your institution/
  );
});

function stubRegistration() {
  stubUsers(mate);
  (SubSegment as any).findById = async () => ({
    _id: "64b64c2f4f1a2b3c4d5e6f70", name: "Robo Soccer", kind: "event",
    registrationMode: "web", isActive: true, registrationType: "team",
    teamMin: 2, teamMax: 3, teamScope: "institution", sameGender: false,
    registrationFee: 0, feeMode: "per_registration", formFields: [],
    applicabilityTags: [],
  });
  (Registration as any).findOne = async () => null;
}

const baseInput = {
  subSegmentId: "64b64c2f4f1a2b3c4d5e6f70",
  registrationType: "team", teamName: "Team A",
};

test("registration: same person by email and phone -> duplicate blocked", async () => {
  stubRegistration();
  await assert.rejects(
    registrationsService.createRegistrationIntoDB("fb-leader", {
      ...baseInput, teamMemberEmails: ["mate@x.com"], teamMemberPhones: ["01712345678"],
    }),
    /Teammates must be different people/
  );
});

test("registration: phone not in DB -> does not have an account", async () => {
  stubRegistration();
  stubUsers(null);
  await assert.rejects(
    registrationsService.createRegistrationIntoDB("fb-leader", {
      ...baseInput, teamMemberPhones: ["01712345678"],
    }),
    /does not have an account/
  );
});

test("registration: invalid phone -> 400", async () => {
  stubRegistration();
  await assert.rejects(
    registrationsService.createRegistrationIntoDB("fb-leader", {
      ...baseInput, teamMemberPhones: ["123"],
    }),
    /Teammate phone number is invalid/
  );
});

test("registration: adding self by phone blocked", async () => {
  stubRegistration();
  (User as any).findOne = async (q: any) => {
    if (q.firebaseUid) return leader;
    if (q.phone) return leader;
    return null;
  };
  await assert.rejects(
    registrationsService.createRegistrationIntoDB("fb-leader", {
      ...baseInput, teamMemberPhones: ["01712345678"],
    }),
    /You cannot add yourself/
  );
});
