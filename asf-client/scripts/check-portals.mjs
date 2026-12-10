// Offline check of src/lib/portals.js (no browser, no API). Run: npm run check:portals
import assert from 'node:assert/strict'
import { normalizePortal, displayState, dashboardLinks, portalCopy, UNKNOWN } from '../src/lib/portals.js'

const T = Date.parse('2027-01-10T00:00:00Z')
const P = (state, o = null, c = null) => ({ state, opensAt: o, closesAt: c, message: null })
let n = 0
const t = (name, fn) => { fn(); n++; console.log('ok', name) }

t('bad input becomes unknown', () => { assert.equal(normalizePortal(null), UNKNOWN); assert.equal(normalizePortal({ state: 'weird' }), UNKNOWN) })
t('soon stays soon', () => assert.equal(displayState(P('coming_soon'), T), 'coming_soon'))
t('scheduled opening passes -> open', () => assert.equal(displayState(P('coming_soon', '2027-01-09T00:00:00Z'), T), 'open'))
t('scheduled opening in future -> soon', () => assert.equal(displayState(P('coming_soon', '2027-01-11T00:00:00Z'), T), 'coming_soon'))
t('open with past end -> closed', () => assert.equal(displayState(P('open', null, '2027-01-09T00:00:00Z'), T), 'closed'))
t('open with future end -> open', () => assert.equal(displayState(P('open', null, '2027-01-11T00:00:00Z'), T), 'open'))
t('closed stays closed', () => assert.equal(displayState(P('closed', '2027-01-01T00:00:00Z'), T), 'closed'))
t('unknown stays unknown', () => assert.equal(displayState(UNKNOWN, T), 'unknown'))
t('dashboards in plan order', () => assert.deepEqual(dashboardLinks({ participant: true, crdr: { status: 'x' }, club: { status: 'y' }, admin: 'super' }).map((d) => d.to), ['/dashboard', '/cr-dr/dashboard', '/club/dashboard', '/admin']))
t('no memberships -> no links', () => { assert.deepEqual(dashboardLinks(null), []); assert.deepEqual(dashboardLinks({ participant: false, crdr: null, club: null, admin: null }), []) })
const fmt = () => 'DATE'
t('copy: soon / open / closed / unknown', () => {
  assert.deepEqual(portalCopy('crdr', 'coming_soon', P('coming_soon'), fmt), { tag: 'Soon', line: 'Applications will start soon.', button: 'Opening soon', disabled: true })
  assert.equal(portalCopy('participant', 'coming_soon', P('coming_soon', 'x'), fmt).line, 'Registration will start soon. Opens on DATE.')
  assert.equal(portalCopy('club', 'open', P('open'), fmt).line, 'Open now.')
  assert.equal(portalCopy('club', 'open', P('open', null, 'x'), fmt).line, 'Open until DATE.')
  assert.equal(portalCopy('participant', 'open', P('open'), fmt).button, 'Register Now \u2192')
  assert.equal(portalCopy('club', 'closed', P('closed'), fmt).button, 'Closed')
  assert.equal(portalCopy('crdr', 'unknown', UNKNOWN, fmt).disabled, false)
})
console.log(`All ${n} checks passed.`)
