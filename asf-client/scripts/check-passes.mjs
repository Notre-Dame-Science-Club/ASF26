// Step 14A client check: the pure helpers of the admin Passes tab (form <-> PATCH body, validation, Dhaka time).
import assert from 'node:assert/strict'
import { toPassForm, toPassPatch, validatePassForm, textToLines } from '../src/admin/pages/passes/passForm.js'
import { readSettings } from '../src/admin/lib/adminSettings.js'
import { toForm, toBody, buildPatch } from '../src/admin/pages/content/eventModel.js'

let n = 0
const ok = (name, fn) => { fn(); n++; console.log('ok', name) }

const base = {
  full: { enabled: false, fee: 0, title: 'Full Pass', lines: [], note: '', salesOpen: false, opensAt: null, closesAt: null, capacity: null },
  limited: { enabled: true, title: 'Limited Pass', lines: ['No lunch or snacks'], note: '' },
}

ok('defaults: nothing enabled, fee 0, form is valid', () => {
  const f = toPassForm(base)
  assert.deepEqual(validatePassForm(f), {})
  const p = toPassPatch(f).passes
  assert.equal(p.full.enabled, false); assert.equal(p.full.fee, 0); assert.equal(p.full.capacity, null)
  assert.equal(p.full.opensAt, null); assert.deepEqual(p.limited.lines, ['No lunch or snacks'])
})

ok('enabling the Full Pass with fee 0 is refused before sending', () => {
  const f = toPassForm(base); f.full.enabled = true
  assert.ok(validatePassForm(f).fee)
  f.full.fee = '600'
  assert.equal(validatePassForm(f).fee, undefined)
})

ok('fee must be whole taka', () => {
  const f = toPassForm(base)
  for (const bad of ['', '12.5', '-1', 'abc', '100001']) { f.full.fee = bad; assert.ok(validatePassForm(f).fee, bad) }
})

ok('lines: blank lines are dropped, trimmed, max 12 of 120 characters', () => {
  assert.deepEqual(textToLines(' a \n\n  b\n'), ['a', 'b'])
  const f = toPassForm(base)
  f.full.lines = Array.from({ length: 13 }, (_, i) => `l${i}`).join('\n'); assert.ok(validatePassForm(f).fullLines)
  f.full.lines = 'x'.repeat(121); assert.ok(validatePassForm(f).fullLines)
  f.full.lines = Array.from({ length: 12 }, (_, i) => `l${i}`).join('\n'); assert.equal(validatePassForm(f).fullLines, undefined)
})

ok('sales window: close must be after open; times go out as UTC from Dhaka time', () => {
  const f = toPassForm(base)
  f.full.opensAt = '2027-01-10T10:00'; f.full.closesAt = '2027-01-10T09:00'
  assert.ok(validatePassForm(f).closesAt)
  f.full.closesAt = '2027-02-01T18:00'
  assert.equal(validatePassForm(f).closesAt, undefined)
  const p = toPassPatch(f).passes.full
  assert.equal(p.opensAt, '2027-01-10T04:00:00.000Z') // 10:00 in Dhaka (UTC+6)
  assert.equal(p.closesAt, '2027-02-01T12:00:00.000Z')
})

ok('capacity: empty = null, otherwise a whole number of at least 1', () => {
  const f = toPassForm(base)
  assert.equal(toPassPatch(f).passes.full.capacity, null)
  f.full.capacity = '300'; assert.equal(toPassPatch(f).passes.full.capacity, 300)
  for (const bad of ['0', '1.5', 'x']) { f.full.capacity = bad; assert.ok(validatePassForm(f).capacity, bad) }
})

ok('round trip: form built from stored settings sends the same values back', () => {
  const stored = { ...base, full: { ...base.full, enabled: true, fee: 600, lines: ['Lunch on Friday', 'Snacks and coffee'], note: 'n', salesOpen: true, opensAt: '2027-01-10T04:00:00.000Z', closesAt: '2027-02-01T12:00:00.000Z', capacity: 500 } }
  const p = toPassPatch(toPassForm(stored)).passes
  assert.deepEqual(p.full, { enabled: true, fee: 600, title: 'Full Pass', lines: ['Lunch on Friday', 'Snacks and coffee'], note: 'n', salesOpen: true, opensAt: '2027-01-10T04:00:00.000Z', closesAt: '2027-02-01T12:00:00.000Z', capacity: 500 })
})

ok('the Limited Pass has no enabled switch in the patch (it is always on)', () => {
  assert.equal('enabled' in toPassPatch(toPassForm(base)).passes.limited, false)
})

ok('readSettings fills pass, offer and payment-mode defaults when the server sends nothing', () => {
  const s = readSettings({ data: {} })
  assert.equal(s.passes.full.enabled, false); assert.equal(s.passes.full.fee, 0); assert.equal(s.passes.limited.enabled, true)
  assert.equal(s.offers.mode, 'off'); assert.equal(s.offers.visibleToPublic, false); assert.equal(s.paymentMode, 'off')
})

ok('event form carries the two pass flags both ways and a patch sends only what changed', () => {
  const ev = { name: 'Wall Magazine', segment: 's1', grantsFullPass: true, coveredByFullPass: false }
  const f = toForm(ev, [])
  assert.equal(f.grantsFullPass, true); assert.equal(f.coveredByFullPass, false)
  assert.equal(toBody(f).grantsFullPass, true)
  const g = { ...f, coveredByFullPass: true }
  assert.deepEqual(buildPatch(f, g), { coveredByFullPass: true })
  assert.equal(toForm({ name: 'x' }, []).grantsFullPass, false) // old events without the field
})

console.log(`${n} checks passed`)
