"""
Step 15 (plan item 3): sideways-scroll and accessibility audit of the public pages at 360 px and 1280 px, in a real Chromium.
It needs: python3 + playwright (pip install playwright; playwright install chromium) and axe-core (npm i axe-core in any folder).
The API is replaced by empty answers, so it checks layout and markup, not data. Signed-in pages (dashboard, admin) need a Google
login and are covered by the manual sheet docs/MANUAL_TEST_SHEET.md.

  1. cd asf-client
     VITE_API_URL=http://127.0.0.1:5000 VITE_FIREBASE_API_KEY=dummy VITE_FIREBASE_AUTH_DOMAIN=dummy.firebaseapp.com \
     VITE_FIREBASE_PROJECT_ID=dummy VITE_FIREBASE_APP_ID=1:1:web:1 npm run build        (dummy values only, never a real key)
  2. npx vite preview --port 4173 &
  3. AXE=/path/to/node_modules/axe-core/axe.min.js python3 scripts/ui-audit.py

Fails (exit 1) on: a page that scrolls sideways, or a serious/critical axe violation (WCAG 2 A and AA).
The outlined decorative numbers (.crdr__num, .seg__n) are left out of the contrast rule: they are aria-hidden, have no text fill by
design, and axe cannot measure an outline.
"""
import json, os, sys
from playwright.sync_api import sync_playwright

AXE = open(os.environ.get("AXE", "node_modules/axe-core/axe.min.js")).read()
BASE = os.environ.get("BASE", "http://127.0.0.1:4173")
PAGES = ["/", "/about", "/schedule", "/segments", "/faq", "/committee", "/how-to-join", "/join/cr-dr", "/join/club-partner", "/login", "/signup", "/verify/ASF26-00001"]
STUB = {"settings/public": {"passes": {"full": {"enabled": True, "fee": 500, "title": "Full Pass", "lines": ["Lunch on Friday"]}, "limited": {"title": "Limited Pass", "lines": ["Entry to the festival"]}}, "offer": None, "paymentMode": "manual", "fest": {}},
        "portals": {"crdr": {"state": "not_open"}, "club": {"state": "not_open"}, "participant": {"state": "not_open"}}}

def stub(route):
    url = route.request.url
    if "/api/" not in url:
        return route.continue_()
    key = url.split("/api/")[1].split("?")[0]
    route.fulfill(status=200, content_type="application/json", body=json.dumps({"success": True, "data": STUB.get(key, [])}))

problems = 0
with sync_playwright() as p:
    browser = p.chromium.launch()
    for width in (360, 1280):
        ctx = browser.new_context(viewport={"width": width, "height": 800})
        ctx.route("**/*", stub)
        page = ctx.new_page()
        for path in PAGES:
            page.goto(BASE + path, wait_until="networkidle")
            page.wait_for_timeout(1000)
            sw, iw = page.evaluate("() => [document.documentElement.scrollWidth, window.innerWidth]")
            page.add_script_tag(content=AXE)
            bad = page.evaluate("""async () => {
              const r = await axe.run({ exclude: [['.crdr__num'], ['.seg__n']] }, { runOnly: ['wcag2a', 'wcag2aa'], resultTypes: ['violations'] });
              return r.violations.filter(v => v.impact === 'serious' || v.impact === 'critical').map(v => v.id + ' x' + v.nodes.length + ' ' + v.nodes[0].target.join(' ').slice(0, 60));
            }""")
            status = "ok" if sw <= iw and not bad else "PROBLEM"
            if status != "ok":
                problems += 1
            print(f"{width:5}px {path:28} {status:8}{'  sideways scroll ' + str(sw) + '>' + str(iw) if sw > iw else ''} {'; '.join(bad)}")
        ctx.close()
    browser.close()
print(f"{problems} problem page(s)")
sys.exit(1 if problems else 0)
