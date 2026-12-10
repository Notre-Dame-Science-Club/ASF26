import assert from "node:assert/strict";
import { DEFAULT_TEMPLATES, FEST, render } from "../src/mail/templates.js";

for (const [key, tpl] of Object.entries(DEFAULT_TEMPLATES)) {
  const out = render(tpl, { name: "<b>x</b>", title: "a\r\nBcc: y" });
  assert(out.text.includes(FEST), key);
  assert(!out.html.includes("<b>x</b>"), key);
  assert(!/[\r\n]/.test(out.subject), key);
}
console.log("Step 3 template checks passed.");
