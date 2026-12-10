import { createHmac } from "node:crypto";
const IMG = ["image/jpeg", "image/png", "image/webp"];
const MB = 1024 * 1024;
// Plan section 13A table.
export const PURPOSES = {
  crdr_photo: { folder: "crdr-photos", mimes: IMG, image: 10 * MB, pdf: 0 },
  club_logo: { folder: "club-logos", mimes: IMG, image: 2 * MB, pdf: 0 },
  submission_file: { folder: "submissions", mimes: [...IMG, "application/pdf"], image: 5 * MB, pdf: 10 * MB },
  admin_content: { folder: "content", mimes: [...IMG, "application/pdf"], image: 5 * MB, pdf: 5 * MB },
};
export type Purpose = keyof typeof PURPOSES;
export const maxBytesFor = (p: Purpose, mime: string) =>
  !PURPOSES[p].mimes.includes(mime) ? 0 : mime === "application/pdf" ? PURPOSES[p].pdf : PURPOSES[p].image;
export const signTicket = (payload: object, secret: string) => {
  const body = Buffer.from(JSON.stringify(payload)).toString("base64url");
  return `${body}.${createHmac("sha256", secret).update(body).digest("base64url")}`;
};
export const isStorageUrl = (url: string, p: Purpose, base = process.env.ASF_UPLOAD_BASE_URL ?? "") => {
  const prefix = `${base.replace(/\/+$/, "")}/${PURPOSES[p].folder}/`;
  return !!base && url.startsWith(prefix) && /^[a-f0-9]{32}\.(jpg|png|webp|pdf)$/.test(url.slice(prefix.length));
};
