// Writes an audit entry after a successful admin write, before the response leaves (safe on serverless).
import type { RequestHandler } from "express";
import { audit } from "../utils/audit.js";

export const auditWrite = (entity: string, pick: (body: any) => unknown = (b) => b): RequestHandler => (req, res, next) => {
  const send = res.json.bind(res);
  res.json = (payload: any) => {
    if (!payload?.success) return send(payload);
    const action = req.method === "POST" ? "create" : req.method === "DELETE" ? "delete" : "edit";
    const id = String(req.params.id ?? payload.data?._id ?? entity);
    audit(res.locals.email, `${entity}.${action}`, entity, id, null, action === "delete" ? null : pick(req.body))
      .catch((e) => console.error("audit failed", e?.message))
      .finally(() => send(payload));
    return res;
  };
  next();
};
