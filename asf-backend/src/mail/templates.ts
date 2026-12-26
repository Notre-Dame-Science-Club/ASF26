export const FEST = "Notre Dame Annual Science Festival 2026 & 36th GKC";
export type Vars = Record<string, string>;
export type Template = { subject: string; bodyText: string; bodyHtml: string };

const t = (subject: string, body: string): Template => {
  const bodyText = `Dear {{name}},\n\n${body}\n\nRegards,\nNotre Dame Science Club`;
  const bodyHtml = bodyText.split("\n\n").map((p) => `<p>${p.replace(/\n/g, "<br>")}</p>`).join("");
  return { subject, bodyText, bodyHtml };
};

const received = "Application ID: {{applicationCode}}\nPosition / club: {{position}}\nInstitution: {{institution}}\nStatus: Pending Review";
const approved = "Application ID: {{applicationCode}}\nYour promo code: {{promoCode}}\nDashboard: {{dashboardUrl}}\n\nNext step: sign in, copy your code and start sharing it.";

export const DEFAULT_TEMPLATES: Record<string, Template> = {
  crdr_submitted: t("Application received: {{applicationCode}}", `Thank you for applying to be a Festival Representative of ${FEST}. The organizing team will review your application.\n\n${received}`),
  club_submitted: t("Club Partner application received: {{applicationCode}}", `Thank you for applying to partner with ${FEST}. We will review your club's application.\n\n${received}`),
  application_approved_cr: t("You are selected as a Campus Representative", `Congratulations! You have been approved as a Campus Representative.\n\n${approved}`),
  application_approved_dr: t("You are selected as a Divisional Representative", `Congratulations! You have been approved as a Divisional Representative.\n\n${approved}`),
  application_approved_club: t("Your club is now an Official Club Partner", `Congratulations! {{clubName}} has been approved as an Official Club Partner.\n\n${approved}`),
  application_rejected: t("Update on your application {{applicationCode}}", "Thank you for your interest. We are unable to select your application this time. We truly appreciate the effort you put into it."),
  application_waitlisted: t("Your application {{applicationCode}} is waitlisted", "Your application is on our waitlist. We will email you if a place opens."),
  certificate_ready: t("Your certificate is ready", "Your certificate can be downloaded from your dashboard: {{dashboardUrl}}"),
  registration_received: t("Registration received: {{eventName}}", "We have received your registration for {{eventName}}."),
  registration_confirmed: t("Registration confirmed: {{eventName}}", "Your registration for {{eventName}} is confirmed."),
  registration_rejected: t("Registration not accepted: {{eventName}}", "Your registration for {{eventName}} was not accepted.\nReason: {{reason}}"),
  round_selected: t("Selected for the next round: {{eventName}}", "Your team has been selected for the next round of {{eventName}}."),
  round_not_selected: t("Round result: {{eventName}}", "Your team was not selected for the next round of {{eventName}}. Thank you for taking part."),
  pass_payment_received: t("Payment received for checking: {{item}}", "We received your payment details for {{item}} ({{amount}} BDT, TrxID {{trxId}}). An organiser will check them. This is not yet a confirmation."),
  pass_payment_verified: t("Payment verified: {{item}}", "Your payment of {{amount}} BDT for {{item}} is verified (TrxID {{trxId}})."),
  pass_payment_rejected: t("Payment not accepted: {{item}}", "We could not accept your payment details for {{item}}.\nReason: {{reason}}\n\nSign in to your dashboard to correct them."),
  offer_winner: t("You were chosen for the festival T-shirt", `Congratulations! You were chosen in the T-shirt draw of ${FEST}.\n\nThe organisers will tell you how to collect it. You can see this on your dashboard: {{dashboardUrl}}`),
  welcome: t("Welcome to Annual Science Fest 2026", `Welcome, and thank you for signing in to ${FEST}.\n\nYour account is ready. Complete your profile and register for events from your dashboard: {{dashboardUrl}}\n\nWe are glad to have you with us.`),
  announcement: t("{{title}}", "{{message}}"),
  bulk_invite: t("You have been pre-registered", `{{clubName}} registered you for ${FEST}.\nEvents: {{eventNames}}\n\nSign in with this Google email to claim your account and add the few details we still need: {{dashboardUrl}}`),
};

const escapeHtml = (s: string) =>
  s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

// Admins edit plain text only; the HTML is always built here, so no admin HTML is trusted.
export const toHtml = (text: string) =>
  text.replace(/\r/g, "").split("\n\n").map((p) => `<p>${escapeHtml(p).replace(/\n/g, "<br>")}</p>`).join("");

const fill = (s: string, vars: Vars, f: (v: string) => string) =>
  s.replace(/\{\{\s*(\w+)\s*\}\}/g, (_, k: string) => f(Object.hasOwn(vars, k) ? String(vars[k]) : ""));

export function render(tpl: Template, vars: Vars) {
  const subject = fill(tpl.subject, vars, (v) => v).replace(/[\r\n]+/g, " ").trim();
  const html = `<div style="font-family:Arial,sans-serif;max-width:600px;margin:auto"><h2>${escapeHtml(FEST)}</h2><p>Notre Dame Science Club</p><hr>${fill(tpl.bodyHtml, vars, (v) => escapeHtml(v).replace(/\n/g, "<br>"))}<hr><p><small>contact@ndscbd.net</small></p></div>`;
  const text = `${FEST}\n\n${fill(tpl.bodyText, vars, (v) => v)}\n\ncontact@ndscbd.net`;
  return { subject, html, text };
}
