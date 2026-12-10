// Offline check of src/lib/clubForm.js. Run: npm run check:club
import assert from 'node:assert/strict'
import { emptyDraft, validateStep, validateAll, toPayload, loadDraft, saveDraft } from '../src/lib/clubForm.js'

let n = 0
const t = (name, fn) => { fn(); n++; console.log('ok', name) }
const good = () => ({
  ...emptyDraft(), clubName: 'Notre Dame Robotics Club', instituteName: 'Notre Dame College', clubCategory: 'Robotics & Engineering',
  logoUrl: 'https://u.test/l.png', facebookPageUrl: 'https://www.facebook.com/ndrc', clubEmail: 'club@example.com', location: 'Motijheel, Dhaka',
  repName: 'Karim Hasan', repDesignation: 'President', repEmail: 'karim@example.com', repPhone: '+8801712345678',
  participantsCount: '120', promotionPlan: 'We will promote in our campus and on our page for a month.', offlineBooth: 'yes', socialPostsCount: '5',
  consentAccurate: true,
})

t('a complete club form is valid', () => assert.deepEqual(validateAll(good()), {}))
t('empty form lists required fields', () => { const e = validateAll(emptyDraft()); for (const k of ['clubName', 'instituteName', 'clubCategory', 'logoUrl', 'facebookPageUrl', 'clubEmail', 'location', 'repName', 'repDesignation', 'repEmail', 'repPhone', 'participantsCount', 'promotionPlan', 'offlineBooth', 'socialPostsCount', 'consentAccurate']) assert.ok(e[k], k) })
t('optional fields may stay empty', () => { const e = validateAll(good()); for (const k of ['websiteUrl', 'establishedYear', 'memberCount', 'previousExperience']) assert.equal(e[k], undefined) })
t('Other needs a text', () => assert.ok(validateStep(0, { ...good(), clubCategory: 'Other' }).categoryOther))
t('Other with text is valid', () => assert.deepEqual(validateStep(0, { ...good(), clubCategory: 'Other', categoryOther: 'Chess' }), {}))
t('logo is required', () => assert.ok(validateStep(0, { ...good(), logoUrl: '' }).logoUrl))
t('facebook host and email are checked', () => { const e = validateStep(0, { ...good(), facebookPageUrl: 'https://evil.test/x', clubEmail: 'nope' }); assert.ok(e.facebookPageUrl && e.clubEmail) })
t('website must be http(s)', () => assert.ok(validateStep(0, { ...good(), websiteUrl: 'ftp://x.test' }).websiteUrl))
t('representative phone is Bangladesh mobile', () => assert.ok(validateStep(1, { ...good(), repPhone: '123' }).repPhone))
t('participants 1 to 10000, whole number', () => { for (const v of ['0', '10001', '1.5', 'abc']) assert.ok(validateStep(2, { ...good(), participantsCount: v }).participantsCount, v) })
t('posts 0 to 100', () => { assert.deepEqual(validateStep(2, { ...good(), socialPostsCount: '0' }), {}); assert.ok(validateStep(2, { ...good(), socialPostsCount: '101' }).socialPostsCount) })
t('established year 1900 to 2026', () => { assert.ok(validateStep(2, { ...good(), establishedYear: '1899' }).establishedYear); assert.ok(validateStep(2, { ...good(), establishedYear: '2027' }).establishedYear); assert.deepEqual(validateStep(2, { ...good(), establishedYear: '2015' }), {}) })
t('confirmation must be ticked', () => assert.ok(validateStep(2, { ...good(), consentAccurate: false }).consentAccurate))
t('payload sends numbers and nulls', () => {
  const p = toPayload(good())
  assert.equal(p.participantsCount, 120); assert.equal(p.socialPostsCount, 5); assert.equal(p.offlineBooth, true)
  assert.equal(p.establishedYear, null); assert.equal(p.memberCount, null); assert.equal(p.websiteUrl, null); assert.equal(p.previousExperience, null); assert.equal(p.categoryOther, null)
})
t('payload drops the specify text unless category is Other', () => { assert.equal(toPayload({ ...good(), categoryOther: 'x' }).categoryOther, null); assert.equal(toPayload({ ...good(), clubCategory: 'Other', categoryOther: ' Chess ' }).categoryOther, 'Chess') })
t('draft never keeps the logo', () => { const s = new Map(); const st = { getItem: (k) => s.get(k) ?? null, setItem: (k, v) => s.set(k, v), removeItem: (k) => s.delete(k) }; saveDraft(good(), st); const d = loadDraft(st); assert.equal(d.logoUrl, ''); assert.equal(d.clubName, 'Notre Dame Robotics Club') })
console.log(`${n} checks passed`)
