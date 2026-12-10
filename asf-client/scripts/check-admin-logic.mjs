// Offline check of the admin date and portal rules (no browser, no network). Run: npm run check:admin
import assert from 'node:assert/strict'
import { dhakaInputToIso, isoToDhakaInput } from '../src/admin/lib/dhakaTime.js'
import { previewPortalState, applyActionPreview, publicLine } from '../src/admin/lib/portalState.js'
import { normalizePage } from '../src/admin/lib/normalizePage.js'
// Dhaka time <-> UTC, independent of machine TZ
assert.equal(dhakaInputToIso('2027-03-18T00:00'), '2027-03-17T18:00:00.000Z')
assert.equal(isoToDhakaInput('2027-03-17T18:00:00.000Z'), '2027-03-18T00:00')
assert.equal(dhakaInputToIso(''), null); assert.equal(dhakaInputToIso('garbage'), null)
const now = Date.parse('2026-12-09T10:00:00Z'), h = 3600e3
const iso = (d) => new Date(now + d * h).toISOString()
// section 4.1 rules
assert.equal(previewPortalState({}, now), 'coming_soon')
assert.equal(previewPortalState({ status: 'coming_soon', opensAt: iso(5) }, now), 'coming_soon')
assert.equal(previewPortalState({ status: 'coming_soon', opensAt: iso(-1) }, now), 'open')
assert.equal(previewPortalState({ status: 'open', closesAt: iso(-1) }, now), 'closed')
assert.equal(previewPortalState({ status: 'open' }, now), 'open')
assert.equal(previewPortalState({ status: 'closed', opensAt: iso(-9) }, now), 'closed')
// extend after close reopens
const closed = { status: 'closed', closesAt: iso(-2) }
assert.equal(previewPortalState(applyActionPreview(closed, 'extend', { closesAt: iso(48) }), now), 'open')
assert.equal(previewPortalState(applyActionPreview({ status: 'open' }, 'reset'), now), 'coming_soon')
assert.equal(publicLine('participant', 'closed', {}), 'Registration is closed.')
assert.equal(publicLine('crdr', 'closed', {}), 'Applications are closed.')
assert.equal(publicLine('crdr', 'open', {}), 'Open now')
assert.match(publicLine('crdr', 'coming_soon', {}), /^Applications will start soon\.$/)
// list shapes
assert.equal(normalizePage({ data: [1, 2], meta: { total: 60, page: 2, limit: 25 } }).totalPages, 3)
assert.equal(normalizePage({ data: { items: [1], total: 1 } }).items.length, 1)
console.log('logic checks passed')
