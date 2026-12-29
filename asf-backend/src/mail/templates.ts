export const FEST = "Notre Dame Annual Science Festival 2026 & 36th GKC";
export const SENDER = "Notre Dame Science Club";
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
  crdr_submitted: t("Application received: {{applicationCode}}", `Thank you for applying to be a Festival Representative of ${FEST}. We have received your application, and the organizing team will review it.\n\n${received}\n\nWe will email you as soon as there is an update.`),
  club_submitted: t("Club Partner application received: {{applicationCode}}", `Thank you for applying to partner with ${FEST}. We have received your club's application and will review it.\n\n${received}\n\nWe will email you as soon as there is an update.`),
  application_approved_cr: t("You're selected as a Campus Representative 🎉", `Congratulations! You have been approved as a Campus Representative for ${FEST}.\n\n${approved}`),
  application_approved_dr: t("You're selected as a Divisional Representative 🎉", `Congratulations! You have been approved as a Divisional Representative for ${FEST}.\n\n${approved}`),
  application_approved_club: t("Your club is now an Official Club Partner 🎉", `Congratulations! {{clubName}} has been approved as an Official Club Partner of ${FEST}.\n\n${approved}`),
  application_rejected: t("Update on your application {{applicationCode}}", "Thank you for applying and for the effort you put into it. After careful review, we are unable to select your application this time.\n\nWe truly appreciate your interest in the festival, and we would be glad to see you take part as a participant."),
  application_waitlisted: t("Your application {{applicationCode}} is waitlisted", "Your application is currently on our waitlist. If a place opens, we will email you right away — please keep an eye on your inbox."),
  certificate_ready: t("Your certificate is ready 🏅", "Your certificate is ready. You can download it from your dashboard:\n{{dashboardUrl}}\n\nThank you for being part of the festival."),
  registration_received: t("Registration received: {{eventName}}", "We have received your registration for {{eventName}}.\n\nIf a fee applies, your place is confirmed once your payment is verified. We will email you with every update."),
  registration_confirmed: t("Registration confirmed: {{eventName}} ✓", "Great news — your registration for {{eventName}} is confirmed.\n\nKeep an eye on your inbox and dashboard for the schedule and any next steps. See you at the festival!"),
  registration_rejected: t("Registration not accepted: {{eventName}}", "We are sorry — your registration for {{eventName}} could not be accepted.\nReason: {{reason}}\n\nIf you believe this is a mistake, please write to us and we will look into it."),
  round_selected: t("Selected for the next round: {{eventName}} ★", "Congratulations! Your team has been selected for the next round of {{eventName}}.\n\nWatch your inbox and dashboard for the next round's schedule and instructions. Best of luck!"),
  round_not_selected: t("Round result: {{eventName}}", "Thank you for taking part in {{eventName}}. Your team was not selected for the next round this time.\n\nWe appreciate your effort and hope to see you again at the festival."),
  pass_payment_received: t("Payment received for checking: {{item}}", "We received your payment details for {{item}} ({{amount}} BDT, TrxID {{trxId}}).\n\nAn organiser will check them shortly. Please note this is not yet a confirmation — we will email you once verification is complete."),
  pass_payment_verified: t("Payment verified: {{item}} ✓", "Your payment of {{amount}} BDT for {{item}} is verified (TrxID {{trxId}}).\n\nYou are all set. See you at the festival!"),
  pass_payment_rejected: t("Payment not accepted: {{item}}", "We could not accept your payment details for {{item}}.\nReason: {{reason}}\n\nPlease sign in to your dashboard, correct the details and submit again. If you need help, write to us."),
  offer_winner: t("You were chosen for the festival T-shirt 🎁", `Congratulations! You were chosen in the T-shirt draw of ${FEST}.\n\nThe organisers will tell you how to collect it. You can see this on your dashboard: {{dashboardUrl}}`),
  welcome: t("Welcome to Annual Science Fest 2026", `Welcome aboard, and thank you for signing in to ${FEST}.\n\nYour account is ready. From your dashboard, complete your profile and register for the events you want to join.\n\nOpen your dashboard: {{dashboardUrl}}\n\nWe are glad to have you with us.`),
  announcement: t("{{title}}", "{{message}}"),
  bulk_invite: t("You have been pre-registered for ASF 26", `{{clubName}} registered you for ${FEST}.\nEvents: {{eventNames}}\n\nSign in with this Google email to claim your account and add the few details we still need: {{dashboardUrl}}`),
};

const escapeHtml = (s: string) =>
  s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

// Admins edit plain text only; the HTML is always built here, so no admin HTML is trusted.
export const toHtml = (text: string) =>
  text.replace(/\r/g, "").split("\n\n").map((p) => `<p>${escapeHtml(p).replace(/\n/g, "<br>")}</p>`).join("");

const FALLBACKS: Record<string, string> = {
  name: "participant", dashboardUrl: "https://asf26.ndscbd.net/dashboard",
  applicationCode: "your application", promoCode: "your dashboard", clubName: "your club",
  eventName: "your event", eventNames: "your events", position: "Festival Representative",
  institution: "your institution", item: "your payment", amount: "the amount paid",
  trxId: "not provided", reason: "not specified", title: "Announcement from Notre Dame Science Club",
  message: "Please visit the fest website for details.",
};
// Fetch {{name}} (and legacy [name]) values passed by the caller; a missing or
// empty value falls back to plain words, never a visible {{placeholder}}.
const fill = (s: string, vars: Vars, f: (v: string) => string) =>
  s.replace(/\{\{\s*(\w+)\s*\}\}|\[(\w+)\]|\{(\w+)\}/g, (_m, a: string, b: string, c: string) => {
    const k = a || b || c;
    let v = Object.hasOwn(vars, k) ? String(vars[k]).trim() : "";
    if (/^\[\w+\]$|^\{\{?\s*\w+\s*\}?\}$/.test(v)) v = ""; // sample placeholder value, never show it
    return f(v || FALLBACKS[k] || "participant");
  });

const safeUrl = (raw: string, fallback: string) => {
  try { const u = new URL(raw); return u.protocol === "https:" || u.protocol === "http:" ? u.toString() : fallback; }
  catch { return fallback; }
};

type Meta = { eyebrow: string; headline: string; preheader: string; icon: string; cta: string; tone: "good" | "info" | "bad"; steps?: [string, string][] };
const META: Record<string, Meta> = {
  welcome: { eyebrow: "WELCOME ABOARD", headline: "You're in. Welcome to the festival.", preheader: "Your account is ready — complete your profile and register for events.", icon: "▦", cta: "Open your dashboard", tone: "good", steps: [["Complete your profile", "Add your institution and the details we need for registration."], ["Register for events", "Choose your events and build your team from the dashboard."], ["Watch for updates", "Schedules, rounds and results will reach you by email and on the site."]] },
  crdr_submitted: { eyebrow: "APPLICATION RECEIVED", headline: "We have your application.", preheader: "Your representative application is pending review.", icon: "▦", cta: "Track on your dashboard", tone: "info" },
  club_submitted: { eyebrow: "APPLICATION RECEIVED", headline: "We have your club's application.", preheader: "Your Club Partner application is pending review.", icon: "▦", cta: "Track on your dashboard", tone: "info" },
  application_approved_cr: { eyebrow: "YOU'RE SELECTED", headline: "Welcome, Campus Representative!", preheader: "You are approved — here is your promo code.", icon: "★", cta: "Open your dashboard", tone: "good", steps: [["Copy your promo code", "It is in the card above and on your dashboard."], ["Share it widely", "Participants using your code are credited to you."], ["Watch your dashboard", "Track your referrals and recognition there."]] },
  application_approved_dr: { eyebrow: "YOU'RE SELECTED", headline: "Welcome, Divisional Representative!", preheader: "You are approved — here is your promo code.", icon: "★", cta: "Open your dashboard", tone: "good", steps: [["Copy your promo code", "It is in the card above and on your dashboard."], ["Share it widely", "Participants using your code are credited to you."], ["Watch your dashboard", "Track your referrals and recognition there."]] },
  application_approved_club: { eyebrow: "OFFICIAL CLUB PARTNER", headline: "Your club is officially in!", preheader: "Your club is approved — here is your promo code.", icon: "★", cta: "Open your dashboard", tone: "good", steps: [["Copy your promo code", "It is in the card above and on your dashboard."], ["Share it with your members", "Registrations using your code are credited to your club."], ["Watch your dashboard", "Track your club's referrals and recognition there."]] },
  application_rejected: { eyebrow: "APPLICATION UPDATE", headline: "Thank you for applying.", preheader: "An update on your application.", icon: "◎", cta: "Explore the festival", tone: "bad" },
  application_waitlisted: { eyebrow: "WAITLISTED", headline: "You are on the waitlist.", preheader: "We will email you if a place opens.", icon: "◐", cta: "Open your dashboard", tone: "info" },
  certificate_ready: { eyebrow: "CERTIFICATE READY", headline: "Your certificate is ready.", preheader: "Download your certificate from your dashboard.", icon: "⬇", cta: "Download certificate", tone: "good" },
  registration_received: { eyebrow: "REGISTRATION RECEIVED", headline: "We have your registration.", preheader: "Your registration is received — updates by email.", icon: "▦", cta: "View on your dashboard", tone: "info" },
  registration_confirmed: { eyebrow: "REGISTRATION CONFIRMED", headline: "You're confirmed. See you there!", preheader: "Your event registration is confirmed.", icon: "✓", cta: "View your registration", tone: "good" },
  registration_rejected: { eyebrow: "REGISTRATION UPDATE", headline: "About your registration.", preheader: "Your registration could not be accepted.", icon: "◎", cta: "Explore other events", tone: "bad" },
  round_selected: { eyebrow: "NEXT ROUND", headline: "Your team made it through!", preheader: "Selected for the next round — best of luck.", icon: "★", cta: "View next steps", tone: "good" },
  round_not_selected: { eyebrow: "ROUND RESULT", headline: "Thank you for taking part.", preheader: "The round result for your team.", icon: "◎", cta: "Explore the festival", tone: "bad" },
  pass_payment_received: { eyebrow: "PAYMENT RECEIVED", headline: "Payment received for checking.", preheader: "We are verifying your payment details.", icon: "🧾", cta: "View payment status", tone: "info" },
  pass_payment_verified: { eyebrow: "PAYMENT VERIFIED", headline: "Payment verified. You're all set!", preheader: "Your payment is verified.", icon: "✓", cta: "View your pass", tone: "good" },
  pass_payment_rejected: { eyebrow: "PAYMENT UPDATE", headline: "Please correct your payment.", preheader: "Your payment details need correction.", icon: "↻", cta: "Fix payment on dashboard", tone: "bad", steps: [["Open your dashboard", "Go to your pass / payment section."], ["Correct the details", "Check the amount and TrxID against your bKash record."], ["Submit again", "We will verify the corrected details and email you."]] },
  offer_winner: { eyebrow: "T-SHIRT DRAW", headline: "You won a festival T-shirt!", preheader: "You were chosen in the T-shirt draw.", icon: "🎁", cta: "See it on your dashboard", tone: "good" },
  announcement: { eyebrow: "ANNOUNCEMENT", headline: "News from the festival.", preheader: "An announcement from Notre Dame Science Club.", icon: "◎", cta: "Visit the fest website", tone: "info" },
  bulk_invite: { eyebrow: "YOU'RE PRE-REGISTERED", headline: "Your account is waiting for you.", preheader: "Claim your pre-registered account.", icon: "▦", cta: "Claim your account", tone: "good", steps: [["Sign in with this email", "Use the same Google email this message was sent to."], ["Complete your profile", "Add the few details we still need."], ["Check your events", "Your pre-registered events will be on your dashboard."]] },
};
const FALLBACK_META: Meta = { eyebrow: "ANNUAL SCIENCE FEST 2026", headline: "News from the festival.", preheader: "A message from Notre Dame Science Club.", icon: "▦", cta: "Open your dashboard", tone: "info" };

// Dark-maroon fest theme for every template, email-safe tables + inline CSS.
// Admin-edited plain text stays the source of the words; detail lines
// ("Application ID: …") become an info card, the dashboard URL becomes the
// purpose button, greeting/sign-off are styled in place. No admin HTML trusted.
function renderDesigned(key: string, tpl: Template, vars: Vars) {
  const meta = META[key] ?? FALLBACK_META;
  const dashboard = safeUrl(vars.dashboardUrl ?? "", "https://asf26.ndscbd.net/dashboard");
  const origin = new URL(dashboard).origin;
  const logo = "https://asf26.ndscbd.net/img/asf26-logo.jpg"; // ASF26 logo (fest bot logo), header branding only
  const filled = fill(tpl.bodyText, vars, (v) => v)
    .replace("Welcome, and thank you for signing in to", "Welcome aboard, and thank you for signing in to")
    .replace(/Your account is ready\. Complete your profile and register for events from your dashboard: \S+/, "Your account is ready. From your dashboard, complete your profile and register for the events you want to join.");
  const paras = filled.replace(/\r/g, "").split(/\n{2,}/).map((x) => x.trim()).filter(Boolean);
  let greeting = paras.find((x) => /^dear\b/i.test(x)) ?? `Dear ${vars.name || "participant"},`;
  if (/^dear\s*,?$/i.test(greeting)) greeting = `Dear ${vars.name || "participant"},`;
  const detailRe = /^(Application ID|Position \/ club|Institution|Status|Your promo code|Events|Reason):\s*(.+)$/;
  const details: [string, string][] = [];
  const bodyParas: string[] = [];
  for (const para of paras) {
    if (para === greeting || /^regards,?\s*\n/i.test(para)) continue;
    const kept: string[] = [];
    for (const line of para.split("\n")) {
      const m = line.trim().match(detailRe);
      if (m && m[2]!.trim()) { details.push([m[1]!, m[2]!.trim()]); continue; }
      if (line.includes(dashboard) || /\{\{dashboardUrl\}\}/.test(line)) {
        const rest = line.replace(dashboard, "").replace(/[:\s]+$/, "").trim();
        if (rest && !/^(dashboard|open your dashboard)$/i.test(rest)) kept.push(rest);
        continue;
      }
      kept.push(line);
    }
    const text = kept.join("\n").trim();
    if (text) bodyParas.push(text);
  }
  const primaryUrl = meta.tone === "bad" || key === "announcement" ? origin : dashboard;
  const promo = vars.promoCode?.trim();
  const shareText = encodeURIComponent(`Join me at Notre Dame Annual Science Festival 2026 & 36th GKC! Use my promo code ${promo ?? ""} when you register: https://asf26.ndscbd.net`);
  const p = (x: string) => `<p style="margin:0 0 16px;font-size:16px;line-height:1.65;color:#f3e2e6">${escapeHtml(x).replace(/\n/g, "<br>")}</p>`;
  const detailRows = details.map(([k, v]) => k === "Your promo code"
    ? `<tr><td colspan="2" style="padding:14px 18px;background:#5c1224;border-radius:10px;text-align:center"><div style="font-size:11px;letter-spacing:2px;font-weight:700;color:#ff8fa0">YOUR PROMO CODE</div><div style="font-size:26px;font-weight:800;letter-spacing:2px;color:#ffffff;margin-top:4px">${escapeHtml(v)}</div></td></tr>`
    : `<tr><td style="padding:7px 12px 7px 0;font-size:13px;color:#b98d96;white-space:nowrap" valign="top">${escapeHtml(k)}</td><td style="padding:7px 0;font-size:14px;font-weight:700;color:#ffffff" valign="top">${escapeHtml(v)}</td></tr>`).join("");
  const step = (n: number, title: string, desc: string) =>
    `<tr><td width="38" valign="top" style="padding:0 12px 14px 0"><div style="width:30px;height:30px;line-height:30px;text-align:center;border-radius:50%;background:#8f1228;color:#fff;font-size:14px;font-weight:700">${n}</div></td><td valign="top" style="padding:0 0 14px"><div style="font-size:15px;font-weight:700;color:#ffffff">${title}</div><div style="font-size:14px;line-height:1.55;color:#d9b8bf">${desc}</div></td></tr>`;
  const secondary = (href: string, label: string) =>
    `<td style="padding-left:10px"><a href="${escapeHtml(href)}" style="display:inline-block;padding:13px 18px;font-size:14px;font-weight:700;color:#ffb3c0;text-decoration:none;border:1px solid #8f4356;border-radius:999px">${label}</a></td>`;
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="dark light"><title>${escapeHtml(meta.headline)}</title><style>
@keyframes asfPulse{0%,100%{transform:scale(1);box-shadow:0 0 0 0 rgba(194,24,58,.55)}50%{transform:scale(1.035);box-shadow:0 0 0 10px rgba(194,24,58,0)}}
@keyframes asfShine{0%{background-position:-200% 0}100%{background-position:200% 0}}
.asf-cta{animation:asfPulse 2.2s ease-in-out infinite}
.asf-cta a{background-image:linear-gradient(110deg,transparent 30%,rgba(255,255,255,.35) 50%,transparent 70%);background-size:200% 100%;animation:asfShine 2.8s linear infinite}
@media only screen and (max-width:560px){.asf-btns td{display:block!important;padding:0 0 10px!important}.asf-btns a{display:block!important;text-align:center}}
@media (prefers-reduced-motion:reduce){.asf-cta,.asf-cta a{animation:none!important}}
</style></head>
<body style="margin:0;padding:0;background:#16030a">
<div style="display:none;max-height:0;overflow:hidden;opacity:0">${escapeHtml(meta.preheader)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#16030a;padding:28px 12px"><tr><td align="center">
<table role="presentation" width="600" cellpadding="0" cellspacing="0" style="width:100%;max-width:600px;background:#2b0410;border:1px solid #5c1224;border-radius:18px;overflow:hidden;font-family:Arial,Helvetica,sans-serif">
<tr><td style="padding:26px 34px 0"><table role="presentation" cellpadding="0" cellspacing="0"><tr>
<td style="padding-right:14px"><img src="${logo}" width="72" height="72" alt="ASF 26 logo" style="display:block;border-radius:14px;background:#5c1224"></td>
<td><div style="font-size:12px;letter-spacing:2px;font-weight:700;color:#ff8fa0">NOTRE DAME SCIENCE CLUB</div><div style="font-size:13px;color:#d9b8bf;margin-top:3px">Notre Dame Annual Science Festival 2026 &amp; 36th GKC</div></td>
</tr></table></td></tr>
<tr><td style="padding:26px 34px 6px">
<div style="font-size:12px;letter-spacing:2px;font-weight:700;color:#ff8fa0">${meta.eyebrow}</div>
<h1 style="margin:10px 0 18px;font-size:30px;line-height:1.2;color:#ffffff">${escapeHtml(meta.headline)}</h1>
<p style="margin:0 0 16px;font-size:16px;line-height:1.65;color:#ffffff">${escapeHtml(greeting)}</p>
${bodyParas.map(p).join("")}
${details.length ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#3d0716;border:1px solid #5c1224;border-radius:12px;margin:4px 0 20px"><tr><td style="padding:12px 18px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0">${detailRows}</table></td></tr></table>` : ""}
<table role="presentation" class="asf-btns" cellpadding="0" cellspacing="0" style="margin:8px 0 10px"><tr>
<td class="${meta.tone === "bad" ? "" : "asf-cta"}" style="border-radius:999px;background:#c2183a"><!--[if mso]><v:roundrect xmlns:v="urn:schemas-microsoft-com:vml" href="${escapeHtml(primaryUrl)}" style="width:280px;height:50px;v-text-anchor:middle" arcsize="50%" fillcolor="#c2183a" strokecolor="#c2183a"><v:textbox inset="0,0,0,0"><center style="font-family:Arial,sans-serif;font-size:16px;font-weight:700;color:#ffffff">${meta.icon}&nbsp; ${escapeHtml(meta.cta)}</center></v:textbox></v:roundrect><![endif]--><!--[if !mso]><!--><a href="${escapeHtml(primaryUrl)}" style="display:inline-block;padding:14px 28px;font-size:16px;font-weight:700;color:#ffffff;text-decoration:none;border-radius:999px">${meta.icon}&nbsp; ${escapeHtml(meta.cta)}</a><!--<![endif]--></td>
${promo ? secondary(`https://wa.me/?text=${shareText}`, "Share on WhatsApp") + secondary(`https://t.me/share/url?url=${encodeURIComponent("https://asf26.ndscbd.net")}&text=${shareText}`, "Share on Telegram") : secondary(origin, "◎&nbsp; Fest website") + secondary("mailto:contact@ndscbd.net", "✉&nbsp; Contact us")}
</tr></table>
<p style="margin:0 0 24px;font-size:13px;line-height:1.5;color:#b98d96">Button not working? Open <a href="${escapeHtml(primaryUrl)}" style="color:#ff8fa0">${escapeHtml(primaryUrl)}</a></p>
</td></tr>
${meta.steps ? `<tr><td style="padding:0 34px"><div style="border-top:1px solid #5c1224"></div></td></tr>
<tr><td style="padding:22px 34px 8px">
<div style="font-size:12px;letter-spacing:2px;font-weight:700;color:#ff8fa0;margin-bottom:16px">YOUR NEXT STEPS</div>
<table role="presentation" cellpadding="0" cellspacing="0">
${meta.steps.map(([a, b], i) => step(i + 1, a, b)).join("")}
</table></td></tr>` : ""}
<tr><td style="padding:8px 34px 26px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#3d0716;border:1px solid #5c1224;border-radius:12px"><tr><td style="padding:16px 18px;font-size:14px;line-height:1.6;color:#f3e2e6"><strong style="color:#ffffff">18, 19 and 20 March 2027</strong><br>Notre Dame College, Dhaka 1000</td></tr></table></td></tr>
<tr><td style="padding:0 34px 28px;font-size:14px;line-height:1.65;color:#d9b8bf">Regards,<br><strong style="color:#ffffff">Notre Dame Science Club</strong></td></tr>
<tr><td style="padding:18px 34px;background:#1d0209;font-size:12px;line-height:1.6;color:#a97c86">Questions? Write to <a href="mailto:contact@ndscbd.net" style="color:#ff8fa0;text-decoration:none">contact@ndscbd.net</a><br>You received this email from Notre Dame Science Club about Annual Science Fest 2026.</td></tr>
</table></td></tr></table></body></html>`;
  const text = `${FEST}\n${SENDER}\n\n${filled}\n${meta.steps ? `\nYour next steps:\n${meta.steps.map(([a, b], i) => `${i + 1}. ${a} — ${b}`).join("\n")}\n` : ""}\n18, 19 and 20 March 2027\nNotre Dame College, Dhaka 1000\n\nQuestions? contact@ndscbd.net`;
  return { html, text };
}

export function render(tpl: Template, vars: Vars, key?: string) {
  const subject = fill(tpl.subject, vars, (v) => v).replace(/[\r\n]+/g, " ").trim();
  return { subject, ...renderDesigned(key ?? "", tpl, vars) };
}
