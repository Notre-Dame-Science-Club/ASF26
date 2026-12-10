// Offline check of src/lib/crdrForm.js. Run: npm run check:crdr
import assert from 'node:assert/strict'
import { emptyDraft, validateStep, validateAll, toPayload, loadDraft, saveDraft, DR_DIVISIONS } from '../src/lib/crdrForm.js'

let n = 0
const t = (name, fn) => { fn(); n++; console.log('ok', name) }
const good = () => ({
  ...emptyDraft(), position: 'cr', fullName: 'Rahim Uddin', phone: '+8801712345678', facebookUrl: 'https://www.facebook.com/rahim',
  photoUrl: 'https://u.test/p.jpg', institutionName: 'Notre Dame College', institutionType: 'College', classLevel: 'Class 11', group: 'Science', district: 'Dhaka',
  hasVolunteered: 'no', hasEventExperience: 'yes', reachBand: '100_200', promotionPlan: 'I will talk to my class and share posts.', motivation: 'I love science and want to help.',
  consentAccurate: true, consentDuties: true, consentPromote: true, consentGuidelines: true,
})

t('a complete CR form is valid', () => assert.deepEqual(validateAll(good()), {}))
t('empty form lists required fields', () => { const e = validateAll(emptyDraft()); for (const k of ['position', 'fullName', 'phone', 'facebookUrl', 'photoUrl', 'district', 'consentAccurate']) assert.ok(e[k], k) })
t('Dhaka is not a DR division', () => assert.ok(!DR_DIVISIONS.includes('Dhaka')))
t('DR cannot pick Dhaka', () => assert.ok(validateStep(1, { ...good(), position: 'dr', division: 'Dhaka', district: 'Dhaka', drParticipationPlan: 'x' }).division))
t('DR district must belong to the division', () => assert.ok(validateStep(1, { ...good(), position: 'dr', division: 'Sylhet', district: 'Dhaka' }).district))
t('DR from Sylhet is valid', () => assert.deepEqual(validateAll({ ...good(), position: 'dr', division: 'Sylhet', district: 'Sylhet', drParticipationPlan: 'I will contact schools in my division.' }), {}))
t('CR outside Dhaka Division is refused', () => assert.ok(validateStep(1, { ...good(), district: 'Sylhet' }).district))
t('DR needs the DR-only answer', () => assert.ok(validateStep(2, { ...good(), position: 'dr' }).drParticipationPlan))
t('photo can be optional by setting', () => assert.equal(validateStep(0, { ...good(), photoUrl: '' }, { photoRequired: false }).photoUrl, undefined))
t('bad phone and facebook host', () => { const e = validateStep(0, { ...good(), phone: '123', facebookUrl: 'https://evil.test/x' }); assert.ok(e.phone && e.facebookUrl) })
t('school needs Class 1 to 12', () => assert.ok(validateStep(1, { ...good(), institutionType: 'School', classLevel: '2nd year' }).classLevel))
t('university may use free text', () => assert.deepEqual(validateStep(1, { ...good(), institutionType: 'University', classLevel: '2nd year' }), {}))
t('payload for CR has no DR-only fields', () => { const p = toPayload(good()); assert.equal(p.hasVolunteered, false); assert.equal(p.hasEventExperience, true); assert.ok(!('division' in p) && !('drParticipationPlan' in p)); assert.equal(p.whatsapp, null) })
t('payload for DR has them', () => { const p = toPayload({ ...good(), position: 'dr', division: 'Sylhet', district: 'Sylhet', drParticipationPlan: ' plan ' }); assert.equal(p.division, 'Sylhet'); assert.equal(p.drParticipationPlan, 'plan') })
t('draft never keeps the photo', () => { const s = new Map(); const st = { getItem: (k) => s.get(k) ?? null, setItem: (k, v) => s.set(k, v), removeItem: (k) => s.delete(k) }; saveDraft(good(), st); const d = loadDraft(st); assert.equal(d.photoUrl, ''); assert.equal(d.fullName, 'Rahim Uddin') })
console.log(`${n} checks passed`)
