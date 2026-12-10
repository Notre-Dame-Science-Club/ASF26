import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import AppError from "../../utils/appError.js";
import { isStorageUrl } from "../../utils/uploadRules.js";

/**
 * Step 9d. Draws one name on the admin's template and returns a PDF. Nothing is stored per person.
 * Template: a JPG or a PDF (pdf-lib cannot embed WebP; the admin screen converts images to JPG before upload).
 */
export interface CertificateSettings {
  templateUrl: string;
  nameX: number; nameY: number; fontSize: number; color: string; idX: number; idY: number;
}

export const certificateSettingsFrom = (doc: Record<string, any>): CertificateSettings => {
  const c = doc?.certificate ?? {};
  const num = (v: unknown, d: number) => (typeof v === "number" && Number.isFinite(v) ? v : d);
  return {
    templateUrl: typeof c.templateUrl === "string" ? c.templateUrl : "",
    nameX: num(c.nameX, 50), nameY: num(c.nameY, 55), fontSize: num(c.fontSize, 32),
    color: typeof c.color === "string" && /^#[0-9a-fA-F]{6}$/.test(c.color) ? c.color : "#000000",
    idX: num(c.idX, 50), idY: num(c.idY, 95),
  };
};

export const certificateId = (applicationCode: string) => `NDSC-ASF26-${applicationCode}`;

/** Standard PDF fonts only draw Latin characters. Anything else is removed; an empty result is refused. */
export const drawableName = (name: string): string =>
  name.normalize("NFC").replace(/[^\x20-\x7E\u00A0-\u00FF]/g, "").replace(/\s+/g, " ").trim().slice(0, 80);

export const hexToRgb = (hex: string) => {
  const h = /^#[0-9a-fA-F]{6}$/.test(hex) ? hex.slice(1) : "000000";
  return rgb(parseInt(h.slice(0, 2), 16) / 255, parseInt(h.slice(2, 4), 16) / 255, parseInt(h.slice(4, 6), 16) / 255);
};

let cache: { url: string; at: number; bytes: Uint8Array } | null = null;
const MAX_TEMPLATE_BYTES = 6 * 1024 * 1024;

const loadTemplate = async (url: string): Promise<Uint8Array> => {
  if (!isStorageUrl(url, "admin_content") || !/\.(jpg|pdf)$/.test(url)) {
    throw new AppError("The certificate template is not set up correctly. Ask the organizers.", 409, "CERT_TEMPLATE_INVALID");
  }
  if (cache && cache.url === url && Date.now() - cache.at < 5 * 60_000) return cache.bytes;
  let res: Response;
  try { res = await fetch(url, { signal: AbortSignal.timeout(10_000) }); } catch {
    throw new AppError("The certificate template could not be loaded. Try again in a minute.", 502, "CERT_TEMPLATE_UNREACHABLE");
  }
  if (!res.ok) throw new AppError("The certificate template could not be loaded. Try again in a minute.", 502, "CERT_TEMPLATE_UNREACHABLE");
  const bytes = new Uint8Array(await res.arrayBuffer());
  if (bytes.length > MAX_TEMPLATE_BYTES) throw new AppError("The certificate template is too large.", 409, "CERT_TEMPLATE_INVALID");
  cache = { url, at: Date.now(), bytes };
  return bytes;
};

export const buildCertificatePdf = async (input: { name: string; certId: string; settings: CertificateSettings }): Promise<Uint8Array> => {
  const { settings: s } = input;
  if (!s.templateUrl) throw new AppError("The certificate template has not been uploaded yet.", 409, "CERT_TEMPLATE_MISSING");
  const name = drawableName(input.name);
  if (!name) {
    throw new AppError("The name on your application uses characters the certificate font cannot draw. Please contact the organizers.", 422, "CERT_NAME_UNSUPPORTED");
  }
  const bytes = await loadTemplate(s.templateUrl);

  let pdf: PDFDocument;
  try {
    if (s.templateUrl.endsWith(".pdf")) {
      pdf = await PDFDocument.load(bytes);
      while (pdf.getPageCount() > 1) pdf.removePage(pdf.getPageCount() - 1);
    } else {
      pdf = await PDFDocument.create();
      const img = await pdf.embedJpg(bytes);
      const landscape = img.width >= img.height;
      const w = landscape ? 842 : 595;
      const h = (w * img.height) / img.width;
      const page = pdf.addPage([w, h]);
      page.drawImage(img, { x: 0, y: 0, width: w, height: h });
    }
  } catch {
    throw new AppError("The certificate template could not be read.", 409, "CERT_TEMPLATE_INVALID");
  }

  const page = pdf.getPage(0);
  const { width, height } = page.getSize();
  const scale = Math.max(width, height) / 842;
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const plain = await pdf.embedFont(StandardFonts.Helvetica);

  let size = s.fontSize * scale;
  let textWidth = bold.widthOfTextAtSize(name, size);
  if (textWidth > width * 0.9) { size = (size * width * 0.9) / textWidth; textWidth = bold.widthOfTextAtSize(name, size); }
  page.drawText(name, { x: (width * s.nameX) / 100 - textWidth / 2, y: height * (1 - s.nameY / 100), size, font: bold, color: hexToRgb(s.color) });

  const idText = `Certificate ID: ${input.certId}`;
  const idSize = 9 * scale;
  page.drawText(idText, {
    x: (width * s.idX) / 100 - plain.widthOfTextAtSize(idText, idSize) / 2,
    y: height * (1 - s.idY / 100), size: idSize, font: plain, color: rgb(0.35, 0.35, 0.35),
  });

  pdf.setTitle("Certificate - Notre Dame Annual Science Festival 2026 & 36th GKC");
  pdf.setProducer("NDSC");
  return pdf.save();
};
