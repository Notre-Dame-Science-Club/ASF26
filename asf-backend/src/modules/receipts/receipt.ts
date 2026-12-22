import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFImage, type PDFPage } from "pdf-lib";
import qrcode from "qrcode-generator";
import { RECEIPT_BACKDROP_JPG_BASE64, RECEIPT_LOGO_PNG_BASE64 } from "../../assets/receiptAssets.js";

/**
 * Step 14C (plan v5 U6): draws the registration confirmation PDF. Nothing is stored per person.
 * Same idea as promoters/certificate.ts: pdf-lib, standard fonts only (Latin letters), never fails on a name.
 *
 * LOOK: change RECEIPT_LOOK.lightPage to true for a plain white page (cheaper to print, no backdrop).
 * The backdrop and logo live in asf-backend/assets/receipt/ (see scripts/build-receipt-assets.mjs).
 */
export const RECEIPT_LOOK = { lightPage: false };

export interface ReceiptEvent {
  name: string;
  segment: string;
  mode: "online" | "onsite";
  role: "leader" | "member";
  team: string[]; // names of the other people on the team (not the reader)
  when: string; // "19 March 2027, 10:00 AM" or "Time will be announced"
  submitBy: string; // only for online events with a submission and a deadline
}
export interface ReceiptPayment { what: string; amount: number; method: string; date: string; trxEnd: string }
export interface ReceiptData {
  generatedAt: Date;
  festival: { title: string; datesText: string; venue: string; contactEmail: string };
  participant: { code: string; name: string; email: string; phone: string; studentClass: string; institution: string; division: string; district: string };
  pass: { title: string; how: string; lines: string[]; tshirt: string };
  events: ReceiptEvent[];
  payments: ReceiptPayment[];
  verifyUrl: string;
}
export interface ReceiptResult { bytes: Uint8Array; pageCount: number; nameDrawable: boolean }

// ---- Text safety -------------------------------------------------------------------------------

/** WinAnsi is what the standard fonts can draw: ASCII, Latin-1 and a few punctuation marks. Everything else is dropped. */
const UNDRAWABLE = /[^\x20-\x7E\u00A0-\u00FF\u2013\u2014\u2018\u2019\u201C\u201D\u2022\u2026]/g;
export const drawable = (s: unknown): string =>
  String(s ?? "").normalize("NFC").replace(/[\r\n\t]+/g, " ").replace(UNDRAWABLE, "").replace(/\u00AD/g, "").replace(/\s+/g, " ").trim();

const letters = (s: string) => (s.match(/[A-Za-z]/g) ?? []).length;

/** Asia/Dhaka, for example "11 December 2026, 7:45 pm". */
export const dhakaStamp = (d: Date): string => {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Dhaka", day: "numeric", month: "long", year: "numeric", hour: "numeric", minute: "2-digit", hour12: true,
  }).formatToParts(d);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "";
  return `${get("day")} ${get("month")} ${get("year")}, ${get("hour")}:${get("minute")} ${get("dayPeriod").toLowerCase()}`;
};

// ---- Drawing ------------------------------------------------------------------------------------

const A4: [number, number] = [595.28, 841.89];
const M = 36; // page margin
const W = A4[0] - M * 2;
const FOOT = 58; // space kept free at the bottom for the footer

interface Look { light: boolean }
const ink = rgb(0.16, 0.04, 0.07);
const muted = rgb(0.45, 0.22, 0.27);
const accent = rgb(0.62, 0.08, 0.18);
const cream = rgb(1, 0.96, 0.9);

export const buildReceiptPdf = async (data: ReceiptData, opts: { lightPage?: boolean } = {}): Promise<ReceiptResult> => {
  const look: Look = { light: opts.lightPage ?? RECEIPT_LOOK.lightPage };
  const pdf = await PDFDocument.create();
  const regular = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const backdrop: PDFImage = await pdf.embedJpg(Buffer.from(RECEIPT_BACKDROP_JPG_BASE64, "base64"));
  const logo: PDFImage = await pdf.embedPng(Buffer.from(RECEIPT_LOGO_PNG_BASE64, "base64"));

  let page!: PDFPage;
  let y = 0;
  const pages: PDFPage[] = [];

  const newPage = (first: boolean) => {
    page = pdf.addPage(A4);
    pages.push(page);
    if (look.light) {
      page.drawRectangle({ x: 0, y: 0, width: A4[0], height: A4[1], color: rgb(1, 1, 1) });
    } else {
      page.drawImage(backdrop, { x: 0, y: 0, width: A4[0], height: A4[1] });
      page.drawRectangle({ x: 0, y: 0, width: A4[0], height: A4[1], color: rgb(0.2, 0.01, 0.06), opacity: 0.62 });
    }
    y = A4[1] - M;
    if (!first) {
      const t = `Registration Confirmation (continued)  |  ${drawable(data.participant.code)}`;
      page.drawText(t, { x: M, y: y - 12, size: 10, font: bold, color: look.light ? accent : cream });
      y -= 30;
    }
  };

  const wrap = (text: string, font: PDFFont, size: number, maxW: number): string[] => {
    const out: string[] = [];
    for (const raw of String(text ?? "").split("\n")) {
      const para = drawable(raw);
      let line = "";
      for (let word of para.split(" ")) {
        while (font.widthOfTextAtSize(word, size) > maxW) { // a single very long word is cut
          let cut = word.length - 1;
          while (cut > 1 && font.widthOfTextAtSize(word.slice(0, cut), size) > maxW) cut--;
          if (line) { out.push(line); line = ""; }
          out.push(word.slice(0, cut));
          word = word.slice(cut);
        }
        const next = line ? `${line} ${word}` : word;
        if (line && font.widthOfTextAtSize(next, size) > maxW) { out.push(line); line = word; } else line = next;
      }
      out.push(line);
    }
    return out.length ? out : [""];
  };

  const ensure = (h: number) => { if (y - h < FOOT) newPage(false); };

  const heading = (text: string) => {
    ensure(40);
    y -= 8;
    page.drawRectangle({ x: M, y: y - 12, width: 4, height: 14, color: look.light ? accent : rgb(0.93, 0.22, 0.36) });
    page.drawText(drawable(text).toUpperCase(), { x: M + 11, y: y - 11, size: 10.5, font: bold, color: look.light ? accent : cream });
    y -= 20;
  };

  /** A card made of label/value rows. Measures first, so a card never splits across pages. */
  const kvCard = (rows: Array<[string, string]>, opts2: { labelW?: number; boldValue?: boolean } = {}) => {
    const labelW = opts2.labelW ?? 92;
    const size = 9.5, lead = 13, pad = 9;
    const prepared = rows.filter(([, v]) => drawable(v)).map(([k, v]) => ({ k, lines: wrap(v, opts2.boldValue ? bold : regular, size, W - pad * 2 - labelW) }));
    if (!prepared.length) return;
    const h = pad * 2 + prepared.reduce((s, r) => s + r.lines.length * lead, 0);
    ensure(h + 6);
    page.drawRectangle({ x: M, y: y - h, width: W, height: h, color: rgb(1, 1, 1), opacity: look.light ? 1 : 0.93, ...(look.light ? { borderColor: rgb(0.85, 0.75, 0.77), borderWidth: 0.8 } : {}) });
    page.drawRectangle({ x: M, y: y - h, width: 3, height: h, color: accent });
    let cy = y - pad - 9;
    for (const r of prepared) {
      page.drawText(drawable(r.k), { x: M + pad, y: cy, size: 8.5, font: bold, color: muted });
      r.lines.forEach((ln, i) => page.drawText(ln, { x: M + pad + labelW, y: cy - i * lead, size, font: opts2.boldValue ? bold : regular, color: ink }));
      cy -= r.lines.length * lead;
    }
    y -= h + 8;
  };

  // ---- Page 1 header: festival logo with the festival title beside it, as in the website hero ----
  newPage(true);
  const headInk = look.light ? ink : rgb(1, 1, 1);
  const logoH = 100, logoW = (logo.width / logo.height) * logoH;
  if (look.light) page.drawRectangle({ x: M - 4, y: y - logoH - 4, width: logoW + 8, height: logoH + 8, color: rgb(0.3, 0.03, 0.1) });
  page.drawImage(logo, { x: M, y: y - logoH, width: logoW, height: logoH });

  const qrBox = 84;
  const textX = M + logoW + 18;
  const textW = W - logoW - 18 - qrBox - 14;
  let hy = y - 20;
  // The exact festival title, large, a few lines at most.
  let tsize = 17;
  while (tsize > 11 && wrap(data.festival.title.toUpperCase(), bold, tsize, textW).length > 3) tsize -= 1;
  for (const ln of wrap(data.festival.title.toUpperCase(), bold, tsize, textW)) { page.drawText(ln, { x: textX, y: hy, size: tsize, font: bold, color: headInk }); hy -= tsize + 3; }
  // Ribbon with the document name
  const ribbon = "REGISTRATION CONFIRMATION";
  const rw = bold.widthOfTextAtSize(ribbon, 9.5) + 22;
  hy -= 5;
  page.drawRectangle({ x: textX, y: hy - 6, width: rw, height: 20, color: look.light ? accent : cream });
  page.drawText(ribbon, { x: textX + 11, y: hy, size: 9.5, font: bold, color: look.light ? rgb(1, 1, 1) : rgb(0.3, 0.03, 0.1) });
  hy -= 24;
  page.drawText(`Participant code: ${drawable(data.participant.code)}`, { x: textX, y: hy, size: 10, font: bold, color: headInk });
  hy -= 13;
  page.drawText(`Created: ${drawable(dhakaStamp(data.generatedAt))} (Asia/Dhaka)`, { x: textX, y: hy, size: 8.5, font: regular, color: look.light ? muted : cream });

  // QR: a white square so it scans from a dark page too
  const qx = M + W - qrBox, qy = y - qrBox - 10;
  page.drawRectangle({ x: qx, y: qy, width: qrBox, height: qrBox, color: rgb(1, 1, 1) });
  const qr = qrcode(0, "M");
  qr.addData(data.verifyUrl);
  qr.make();
  const n = qr.getModuleCount(), pad = 5, cell = (qrBox - pad * 2) / n;
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
    if (qr.isDark(r, c)) page.drawRectangle({ x: qx + pad + c * cell, y: qy + qrBox - pad - (r + 1) * cell, width: cell + 0.15, height: cell + 0.15, color: rgb(0, 0, 0) });
  }
  page.drawText("Scan to verify", { x: qx + (qrBox - bold.widthOfTextAtSize("Scan to verify", 7.5)) / 2, y: qy - 10, size: 7.5, font: bold, color: look.light ? muted : cream });
  y -= Math.max(logoH, qrBox + 22) + 8;
  for (let dx = 0; dx + 7 <= W; dx += 12) page.drawRectangle({ x: M + dx, y, width: 7, height: 2.2, color: look.light ? accent : cream, opacity: 0.85 });
  y -= 10;

  // ---- Blocks ---------------------------------------------------------------------------------
  heading("Festival");
  kvCard([["Dates", data.festival.datesText], ["Venue", data.festival.venue]], { boldValue: false });

  heading("Participant");
  const nameOk = letters(drawable(data.participant.name)) > 0;
  const p = data.participant;
  kvCard([
    ["Name", nameOk ? p.name : "(name could not be printed, use the code below)"],
    ["Participant code", p.code],
    ["Email", p.email],
    ["Phone", p.phone],
    ["Class", p.studentClass],
    ["Institution", p.institution],
    ["Division, district", [p.division, p.district].filter(Boolean).join(", ")],
  ]);

  heading("Pass");
  kvCard([
    ["Pass", data.pass.title],
    ["How you got it", data.pass.how],
    ["Includes", data.pass.lines.map((l) => `\u2022 ${l}`).join("\n")],
    ["T-shirt offer", data.pass.tshirt],
  ]);

  if (data.payments.length) {
    heading("Payment");
    for (const pay of data.payments) {
      kvCard([
        ["For", pay.what],
        ["Amount", `BDT ${pay.amount}`],
        ["Method", pay.method],
        ["Date", pay.date],
        ["Transaction ID", pay.trxEnd ? `ends with ${pay.trxEnd}` : ""],
      ]);
    }
  }

  heading(`Your events (${data.events.length})`);
  if (!data.events.length) {
    kvCard([["Events", "No confirmed events yet."]]);
  }
  for (const e of data.events) {
    kvCard([
      ["Event", e.name],
      ["Segment", e.segment],
      ["Mode and role", `${e.mode === "online" ? "Online" : "Onsite"}, ${e.role === "leader" ? "team leader" : "team member"}`],
      ["Team", e.team.join(", ")],
      ["Day and time", e.when],
      ["Submit by", e.submitBy],
    ], { labelW: 86 });
  }

  // ---- Footer on every page -------------------------------------------------------------------
  const total = pages.length;
  pages.forEach((pg, i) => {
    const col = look.light ? muted : cream;
    const lines = [
      `${drawable(data.festival.contactEmail)}  |  Please bring this confirmation (printed or on your phone) to the festival.`,
      "This PDF shows your registrations as they were when it was created.",
    ];
    lines.forEach((t, k) => pg.drawText(t, { x: M, y: 34 - k * 11, size: 8, font: regular, color: col }));
    const pn = `Page ${i + 1} of ${total}`;
    pg.drawText(pn, { x: M + W - regular.widthOfTextAtSize(pn, 8), y: 34, size: 8, font: regular, color: col });
  });

  pdf.setTitle(`Registration Confirmation ${drawable(data.participant.code)} - ${drawable(data.festival.title)}`);
  pdf.setSubject("Registration confirmation");
  pdf.setProducer("NDSC");
  pdf.setCreator("ASF 2026");
  pdf.setCreationDate(data.generatedAt);
  pdf.setModificationDate(data.generatedAt);
  return { bytes: await pdf.save(), pageCount: total, nameDrawable: nameOk };
};
