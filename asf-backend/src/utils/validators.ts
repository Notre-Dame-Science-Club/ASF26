export const normalizeBdPhone = (v: string): string | null =>
  /^(?:\+?88)?(01[3-9]\d{8})$/.exec(v.replace(/[\s-]/g, ""))?.[1] ?? null;
const parse = (v: string) => { try { const u = new URL(v); return /^https?:$/.test(u.protocol) && !u.username && !u.password ? u : null; } catch { return null; } };
export const isHttpUrl = (v: string) => parse(v) !== null;
export const isFacebookUrl = (v: string) =>
  ["facebook.com", "www.facebook.com", "m.facebook.com", "web.facebook.com", "fb.com"].includes(parse(v)?.hostname ?? "");
