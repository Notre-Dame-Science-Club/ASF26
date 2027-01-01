import { auditWrite } from "../../middlewares/auditWrite.js";
import { limitPerAccount } from "../../utils/rateLimit.js";
import { Router } from "express";
import { verifyToken } from "../../middlewares/verifyToken.js";
import { requireRole, verifyAdmin } from "../../middlewares/verifyAdmin.js";
import { validate } from "../../middlewares/validate.js";
import { portalActionSchema, updateSettingsSchema } from "../settings/settings.validation.js";
import { createAdminSchema, updateAdminSchema } from "./admin.validation.js";
import * as mail from "./adminEmail.controller.js";
import * as c from "./admin.controller.js";
import * as apps from "./adminApplications.controller.js";
import { bulkSchema, reviewSchema } from "../applications/review.validation.js";
import * as promo from "../promoters/promoters.controller.js";
import * as regs from "./adminRegistrations.js";
import * as submissions from "./adminSubmissions.js";
import * as rounds from "./adminRounds.js";
import * as compose from "./adminCompose.js";
import * as people from "./adminParticipants.js";
import * as schedule from "../schedule/schedule.js";
import * as committee from "../committee/committee.js";
import * as about from "../about/about.js";
import * as content from "./adminContent.controller.js";
import * as bulkAdmin from "./adminBulk.js";
import { mountOrderAdmin } from "../payments/orders.admin.js";
import { nameIssues } from "../receipts/receipts.service.js";
import * as passes from "../passes/passes.controller.js";
import * as offers from "../offers/offers.controller.js";
import { bulkRecognitionSchema, recognitionSchema, voidSchema } from "../promoters/promoters.validation.js";

/**
 * Everything under /api/admin. verifyToken + verifyAdmin run for the whole router,
 * so there is no way to add a route here that skips the admin check.
 * Roles: viewer = read only, editor = read and write (no delete), super = everything.
 */
const adminRouter = Router();

adminRouter.use(verifyToken, verifyAdmin);
// Admin writes: generous per-account ceiling (600/hr) against a hijacked or
// runaway admin session; reads and normal bulk work stay well under it.
const adminWriteLimit = limitPerAccount("admin-write", 600, 60);
adminRouter.use((req, res, next) => (req.method === "GET" ? next() : adminWriteLimit(req, res, next)));

adminRouter.get("/me", c.getAdminMe);

// Admin users: super only
// Step 14C: participants whose name the confirmation PDF cannot print (no Latin letters).
adminRouter.get("/receipts/name-issues", requireRole("viewer"), async (_req, res) => { res.json({ success: true, data: await nameIssues() }); });

adminRouter.get("/admins", requireRole(), c.listAdmins);
adminRouter.post("/admins", requireRole(), validate(createAdminSchema), c.createAdmin);
adminRouter.patch("/admins/:id", requireRole(), validate(updateAdminSchema), c.updateAdmin);
adminRouter.delete("/admins/:id", requireRole(), c.deleteAdmin);

// Settings: any admin can read, super can change
adminRouter.get("/settings", c.getSettings);
adminRouter.patch("/settings", requireRole(), validate(updateSettingsSchema), c.patchSettings);

// Portals: super only
adminRouter.patch("/portals/:key", requireRole(), validate(portalActionSchema), c.patchPortal);

// Audit log: super and editor
adminRouter.get("/schedule", schedule.list);
adminRouter.post("/schedule", requireRole("editor"), auditWrite("schedule"), validate(schedule.itemSchema), schedule.create);
adminRouter.patch("/schedule/:id", requireRole("editor"), auditWrite("schedule"), validate(schedule.itemSchema), schedule.update);
adminRouter.delete("/schedule/:id", requireRole("editor"), auditWrite("schedule"), schedule.remove);

adminRouter.get("/committee", requireRole("editor"), committee.list);
adminRouter.post("/committee", requireRole("editor"), auditWrite("committee", (b) => ({ name: b.name, post: b.post, showInContacts: b.showInContacts })), validate(committee.personSchema), committee.create);
adminRouter.patch("/committee/:id", requireRole("editor"), auditWrite("committee", (b) => ({ name: b.name, post: b.post, showInContacts: b.showInContacts })), validate(committee.personSchema), committee.update);
adminRouter.delete("/committee/:id", requireRole("editor"), auditWrite("committee", (b) => ({ name: b.name, post: b.post, showInContacts: b.showInContacts })), committee.remove);

adminRouter.get("/about", requireRole("editor"), about.get);
adminRouter.patch("/about", requireRole("editor"), auditWrite("about"), validate(about.aboutSchema), about.save);

adminRouter.get("/audit", requireRole("editor"), c.listAudit);

// Email log and templates: super and editor
adminRouter.get("/emails", requireRole("editor"), mail.listEmails);
adminRouter.post("/emails/retry-failed", requireRole("editor"), mail.retry);
adminRouter.post("/emails/:id/retry", requireRole("editor"), mail.retry);
adminRouter.get("/email-templates", requireRole("editor"), mail.listTemplates);
adminRouter.patch("/email-templates/:key", requireRole("editor"), validate(mail.editSchema), mail.saveTemplate);
adminRouter.post("/email-templates/:key/preview", requireRole("editor"), validate(mail.previewSchema), mail.previewTemplate);
adminRouter.post("/email-templates/:key/test", requireRole("editor"), mail.testTemplate);

// Application review (Step 8). Read: any admin. Change: editor and super (viewer is read-only).
// Personal data in exports: editor and super only. Fixed paths come before /:id.
adminRouter.get("/applications", apps.list);
adminRouter.get("/applications/stats", apps.stats);
adminRouter.get("/applications/options", apps.filterOptions);
adminRouter.get("/applications/export.csv", requireRole("editor"), apps.exportCsv);
adminRouter.post("/applications/bulk-status", requireRole("editor"), validate(bulkSchema), apps.bulk);
adminRouter.get("/applications/:id", apps.detail);
adminRouter.patch("/applications/:id/review", requireRole("editor"), validate(reviewSchema), apps.review);

// Promoters, credits, recognition, certificates (Step 9d). Read: any admin. Change and export: editor and super.
adminRouter.get("/promoters", promo.adminList);
adminRouter.get("/promoters/export.csv", requireRole("editor"), promo.adminExport);
adminRouter.post("/promoters/bulk-recognition", requireRole("editor"), validate(bulkRecognitionSchema), promo.adminBulkRecognition);
adminRouter.get("/promoters/:applicationId/credits", promo.adminCredits);
adminRouter.patch("/promoters/:applicationId/recognition", requireRole("editor"), validate(recognitionSchema), promo.adminRecognition);
adminRouter.post("/credits/:id/void", requireRole("editor"), validate(voidSchema), promo.adminVoid);
adminRouter.post("/credits/:id/restore", requireRole("editor"), promo.adminRestore);
adminRouter.get("/certificate/preview.pdf", requireRole("editor"), promo.adminCertificatePreview);

// Registrations (Step 12a). CSV has personal data: editor and super only.
adminRouter.get("/stats", regs.stats);
adminRouter.get("/registrations", regs.list);
adminRouter.get("/registrations/export.csv", requireRole("editor"), regs.exportCsv);
adminRouter.post("/registrations/bulk-status", requireRole("editor"), validate(regs.bulkRegistrationSchema), regs.bulk);

// Participants list and institution lookup (Step 12b). CSV has personal data: editor and super only.
adminRouter.get("/participants", people.list);
adminRouter.get("/participants/export.csv", requireRole("editor"), people.exportCsv);
adminRouter.get("/institutions", people.institutions);

// Submissions (Step 12c).
adminRouter.get("/submissions", submissions.list);
adminRouter.get("/submissions/events", submissions.events);
adminRouter.patch("/submissions/:id/status", requireRole("editor"), validate(submissions.submissionStatusSchema), submissions.setStatus);

// Round selection (Step 12d).
adminRouter.get("/rounds/events", rounds.events);
adminRouter.post("/rounds/final", requireRole("editor"), validate(rounds.roundSchema), rounds.setResult);

// Composer and announcements (Step 12d).
adminRouter.post("/compose/count", requireRole("editor"), validate(compose.countSchema), compose.count);
adminRouter.post("/compose/test", requireRole("editor"), validate(compose.testSchema), compose.test);
adminRouter.post("/emails", requireRole("editor"), validate(compose.sendSchema), compose.send);
adminRouter.patch("/announcements/:id", requireRole("editor"), validate(compose.announcementSchema), compose.changeAnnouncement);
adminRouter.delete("/announcements/:id", requireRole("editor"), compose.changeAnnouncement);

// Club offline bulk batches (Step 13). Read: any admin. Approve, reject, errors CSV: editor and super.
adminRouter.get("/bulk-batches", bulkAdmin.list);
adminRouter.get("/bulk-batches/:id", bulkAdmin.detail);
adminRouter.get("/bulk-batches/:id/errors.csv", requireRole("editor"), bulkAdmin.errorsCsv);
adminRouter.post("/bulk-batches/:id/approve", requireRole("editor"), bulkAdmin.approve);
adminRouter.post("/bulk-batches/:id/reject", requireRole("editor"), validate(bulkAdmin.rejectSchema), bulkAdmin.reject);

// Passes (Step 14A, plan v5 U8). Read: any admin. Grant / revoke (reason, audited): editor and super.
mountOrderAdmin(adminRouter);
adminRouter.get("/passes", passes.list);
adminRouter.get("/passes/stats", passes.stats);
adminRouter.post("/passes/grant", requireRole("editor"), validate(passes.grantSchema), passes.grant);
adminRouter.get("/offers/summary", offers.summary);
adminRouter.get("/offers/draws", offers.draws);
adminRouter.post("/offers/draw", requireRole(), validate(offers.drawSchema), offers.draw);
adminRouter.post("/passes/revoke", requireRole("editor"), validate(passes.grantSchema), passes.revoke);

// Segments and events (Step 11). Read: any admin. Change: editor and super. Hard delete of a segment: super.
// Fixed paths come before /:id. Event removal is POST (soft delete for editors, real delete only for super).
adminRouter.get("/content/segments", content.listSegments);
adminRouter.post("/content/segments", requireRole("editor"), content.createSegment);
adminRouter.post("/content/segments/reorder", requireRole("editor"), content.reorderSegments);
adminRouter.patch("/content/segments/:id", requireRole("editor"), content.updateSegment);
adminRouter.post("/content/segments/:id/delete", requireRole(), content.deleteSegment);
adminRouter.get("/content/events", content.listEvents);
adminRouter.post("/content/events", requireRole("editor"), content.createEvent);
adminRouter.post("/content/events/reorder", requireRole("editor"), content.reorderEvents);
adminRouter.get("/content/events/:id", content.getEvent);
adminRouter.patch("/content/events/:id", requireRole("editor"), content.updateEvent);
adminRouter.post("/content/events/:id/duplicate", requireRole("editor"), content.duplicateEvent);
adminRouter.post("/content/events/:id/remove", requireRole("editor"), content.removeEvent);
adminRouter.post("/content/events/:id/restore", requireRole("editor"), content.restoreEvent);

export default adminRouter;
