/* Step 11d: checks the merge layer with an API answer shaped like GET /api/segments in content mode.
   Run: npm run check:content */
import assert from 'node:assert/strict'
import { SEGMENTS, ALL_CATEGORIES } from '../src/data/events.js'
import { mergeSegments } from '../src/lib/mergeSegments.js'

const catObj = (keys) => keys.map((k) => { const c = ALL_CATEGORIES.find((x) => x.key === k); return { key: c.key, label: c.label, range: c.range, classes: c.classes } })
let n = 0
const toApiEvent = (e, seg, extra = {}) => ({
  _id: `id${++n}`, slug: e.id, name: e.name, subtitle: e.sub || '', kind: 'event', registrationMode: e.reg || 'web', mode: e.mode,
  registrationType: e.team.solo ? 'solo' : 'team', teamMin: e.team.exact || e.team.min || 1, teamMax: e.team.exact || e.team.max || 1, teamScope: 'institution',
  categories: catObj(e.categories), registrationFee: e.fee, feeMode: e.feePer === 'head' ? 'per_head' : 'per_registration', sameGender: Boolean(e.sameGender),
  prizeType: e.prize, prizePlaces: e.places, about: e.about || '', rules: e.rules, syllabus: e.syllabus || [], submissionProcess: e.submission || [],
  submissionDeadline: e.deadline || '', submissionKind: e.submit ? 'file' : 'none', isVisible: true, registrationOpen: true, registrationReason: null, order: 1, segmentName: seg.name, ...extra,
})
const api = SEGMENTS.map((s, i) => ({
  _id: `s${i}`, slug: s.id, name: s.name, subtitle: s.sub || '', tagline: s.tagline || '', logoUrl: i === 0 ? 'https://uploads.example/uploads/asf/content/x.webp' : '', order: i + 1, isVisible: true,
  events: s.events.map((e, j) => {
    const ev = toApiEvent(e, s, { order: j + 1 })
    if (e.tracks) {
      ev.kind = 'group'; ev.registrationOpen = false; ev.registrationReason = 'group'
      ev.children = e.tracks.map((t) => ({ _id: `t${++n}`, name: t.regName, slug: `fr-timm-${t.name.toLowerCase().replace(/[^a-z]+/g, '-')}`, kind: 'event', groupName: e.name, categories: catObj(t.cats), note: t.note, registrationOpen: true, registrationReason: null }))
    }
    return ev
  }),
  subSegments: [],
}))

// 1. every static event survives the round trip with the same shape
let merged = mergeSegments(SEGMENTS, api)
assert.equal(merged.length, SEGMENTS.length, 'segment count')
assert.equal(merged.reduce((a, s) => a + s.events.length, 0), SEGMENTS.reduce((a, s) => a + s.events.length, 0), 'event count')
assert.equal(merged[0].logoUrl, 'https://uploads.example/uploads/asf/content/x.webp', 'logo from API')
const hunt = merged.flatMap((s) => s.events).find((e) => e.id === 'hunt-the-hidden')
assert.deepEqual(hunt.team, { exact: 2, scope: 'same school/college' }, 'Hunt the Hidden team')
assert.equal(hunt.feePer, 'head'); assert.equal(hunt.fee, 100); assert.equal(hunt.live._id.startsWith('id'), true)
const frt = merged.flatMap((s) => s.events).find((e) => e.id === 'fr-timm-memorial-science-olympiad')
assert.equal(frt.tracks.length, 5, 'five tracks'); assert.equal(frt.tracks[0].name, 'General Science'); assert.deepEqual(frt.tracks[0].cats, ['primary', 'junior'])
assert.ok(frt.liveTracks['Physics']._id, 'live track'); assert.equal(frt.live, undefined, 'group has no live of its own')
for (const e of merged.flatMap((s) => s.events)) { assert.ok(Array.isArray(e.categories)); assert.ok(e.team && Array.isArray(e.rules)); for (const k of e.categories) assert.ok(ALL_CATEGORIES.some((c) => c.key === k), `known category ${k}`) }

// 2. admin edits win over events.js (fee changed, per_registration, notice cleared, hidden event gone)
const edited = structuredClone(api)
const huntApi = edited.flatMap((s) => s.events).find((e) => e.slug === 'hunt-the-hidden')
huntApi.registrationFee = 150; huntApi.feeMode = 'per_registration'; huntApi.notice = ''
const sci = edited.flatMap((s) => s.events).find((e) => e.slug === 'rubiks-cube-solving' || e.slug === 'sci-memes')
sci.isVisible = false
merged = mergeSegments(SEGMENTS, edited)
const h2 = merged.flatMap((s) => s.events).find((e) => e.id === 'hunt-the-hidden')
assert.equal(h2.fee, 150); assert.equal(h2.feePer, undefined, 'feePer follows the API, not events.js'); assert.equal(h2.notice, '')
assert.equal(merged.flatMap((s) => s.events).some((e) => e.id === sci.slug), false, 'hidden event removed')

// 3. a brand new event with no entry in events.js, and a hidden segment
edited[1].events.push({ _id: 'new1', slug: 'new-thing', name: 'New Thing', subtitle: 'Sub', kind: 'event', registrationMode: 'web', mode: 'online', registrationType: 'team', teamMin: 1, teamMax: 3, teamScope: 'none', categories: catObj(['primary']), registrationFee: 0, about: 'Hello', rules: [], isVisible: true, registrationOpen: false, registrationReason: 'portal_soon', order: 99 })
edited[2].isVisible = false
merged = mergeSegments(SEGMENTS, edited)
const nt = merged.flatMap((s) => s.events).find((e) => e.id === 'new-thing')
assert.ok(nt, 'new event shows'); assert.deepEqual(nt.team, { min: undefined, max: 3, scope: undefined }); assert.deepEqual(nt.categories, ['primary']); assert.equal(nt.live.registrationReason, 'portal_soon')
assert.equal(merged.some((s) => s.id === SEGMENTS[2].id), false, 'hidden segment removed')

// 4. API down or old API (no slugs): static content with live state by name, as before
assert.equal(mergeSegments(SEGMENTS, []).length, SEGMENTS.length)
assert.equal(mergeSegments(SEGMENTS, [{ name: 'x', subSegments: [] }]).length, SEGMENTS.length)
console.log('check-content-merge: all checks passed')
