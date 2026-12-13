import type { Request, Response } from "express";
import { gatewayStatus, mock } from "./client.js";

/**
 * A fake bKash page for BKASH_ENV=mock (local runs and drills). It lets you press Pay, Fail or Cancel and sends the browser to the
 * real callback URL exactly like bKash does. It answers only when the mock is on and this is not the production deployment.
 */
const allowed = () => {
  const s = gatewayStatus();
  return s.env === "mock" && s.usable;
};
const esc = (v: string) => v.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

export const mockCheckoutPage = (req: Request, res: Response) => {
  const id = String(req.params.paymentID ?? "");
  const p = allowed() ? mock.store.get(id) : undefined;
  if (!p) { res.status(404).send("Not found"); return; }
  res.type("html").send(`<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Mock bKash</title>
<body style="font-family:system-ui;max-width:420px;margin:40px auto;padding:0 16px"><h1 style="color:#e2136e">Mock bKash</h1>
<p>Test page, no real money. Pay <b>${esc(p.amount)} BDT</b> for <b>${esc(p.invoice)}</b>.</p>
<p><a href="${esc(id)}/go?status=success">Pay (success)</a></p><p><a href="${esc(id)}/go?status=failure">Wrong PIN (failure)</a></p><p><a href="${esc(id)}/go?status=cancel">Cancel</a></p></body>`);
};

export const mockCheckoutGo = (req: Request, res: Response) => {
  const id = String(req.params.paymentID ?? "");
  const p = allowed() ? mock.store.get(id) : undefined;
  if (!p) { res.status(404).send("Not found"); return; }
  const status = req.query.status === "success" ? "success" : req.query.status === "cancel" ? "cancel" : "failure";
  if (status === "success") mock.authorize(id);
  else p.state = status === "cancel" ? "cancelled" : "failed";
  const url = new URL(p.callbackURL);
  url.searchParams.set("paymentID", id);
  url.searchParams.set("status", status);
  res.redirect(302, url.toString());
};
