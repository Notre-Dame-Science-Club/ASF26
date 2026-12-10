/* Club Partner application form: constants, validation and payload. Pure JS (no React), checked by scripts/check-club.mjs.
   The server repeats every rule in asf-backend/src/modules/applications/club.validation.ts; only the server counts. */
import { normalizeBdPhone, isFacebookUrl, isHttpUrl } from './validators.js'

export const CLUB_CATEGORIES = [
  'Science & Technology', 'Robotics & Engineering', 'Programming & IT', 'Business & Entrepreneurship',
  'Cultural & Creative', 'Debate & Literature', 'Other',
]
export const YES_NO = [{ value: 'yes', label: 'Yes' }, { value: 'no', label: 'No' }]

export const STEPS = [
  { key: 'club', label: 'Club information' },
  { key: 'rep', label: 'Representative' },
  { key: 'promo', label: 'Participation and promotion' },
]

// Which step each field lives in (to jump to the right step after a server error).
export const FIELD_STEP = {
  clubName: 0, instituteName: 0, clubCategory: 0, categoryOther: 0, logoUrl: 0, facebookPageUrl: 0, clubEmail: 0, location: 0, websiteUrl: 0,
  repName: 1, repDesignation: 1, repEmail: 1, repPhone: 1,
  participantsCount: 2, promotionPlan: 2, offlineBooth: 2, socialPostsCount: 2, establishedYear: 2, memberCount: 2, previousExperience: 2, consentAccurate: 2,
}

export const emptyDraft = () => ({
  clubName: '', instituteName: '', clubCategory: '', categoryOther: '', logoUrl: '', facebookPageUrl: '', clubEmail: '', location: '', websiteUrl: '',
  repName: '', repDesignation: '', repEmail: '', repPhone: '',
  participantsCount: '', promotionPlan: '', offlineBooth: '', socialPostsCount: '', establishedYear: '', memberCount: '', previousExperience: '',
  consentAccurate: false,
})

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const req = (v) => !String(v ?? '').trim()
const len = (v, min, max, label) => {
  const s = String(v ?? '').trim()
  if (!s) return `${label} is required`
  if (s.length < min) return `${label} must be at least ${min} characters`
  if (s.length > max) return `${label} must be at most ${max} characters`
  return ''
}
const email = (v, label) => {
  const s = String(v ?? '').trim()
  if (!s) return `${label} is required`
  return EMAIL.test(s) && s.length <= 120 ? '' : `${label} must be a valid email address`
}
// Whole number between min and max. Empty is allowed only when `optional`.
const whole = (v, min, max, label, optional = false) => {
  const s = String(v ?? '').trim()
  if (!s) return optional ? '' : `${label} is required`
  if (!/^\d+$/.test(s)) return `${label} must be a whole number`
  const n = Number(s)
  return n < min || n > max ? `${label} must be between ${min} and ${max}` : ''
}

/* Validate one step (0 to 2). */
export function validateStep(step, d) {
  const e = {}
  const add = (k, m) => { if (m) e[k] = m }
  if (step === 0) {
    add('clubName', len(d.clubName, 2, 100, 'Club name'))
    add('instituteName', len(d.instituteName, 2, 120, 'Institute name'))
    if (!d.clubCategory) add('clubCategory', 'Choose a club category')
    else if (!CLUB_CATEGORIES.includes(d.clubCategory)) add('clubCategory', 'Choose a club category')
    if (d.clubCategory === 'Other') add('categoryOther', req(d.categoryOther) ? 'Please specify the category' : d.categoryOther.trim().length > 60 ? 'Category must be at most 60 characters' : '')
    if (!d.logoUrl) add('logoUrl', 'A club logo is required')
    if (req(d.facebookPageUrl)) add('facebookPageUrl', 'Official Facebook page is required')
    else if (!isFacebookUrl(d.facebookPageUrl.trim())) add('facebookPageUrl', 'Enter a facebook.com page link')
    add('clubEmail', email(d.clubEmail, 'Club email'))
    add('location', len(d.location, 2, 120, 'Location'))
    if (!req(d.websiteUrl) && !isHttpUrl(d.websiteUrl.trim())) add('websiteUrl', 'Enter a link starting with http:// or https://')
  }
  if (step === 1) {
    add('repName', len(d.repName, 2, 80, 'Representative full name'))
    add('repDesignation', len(d.repDesignation, 2, 60, 'Current designation'))
    add('repEmail', email(d.repEmail, 'Representative email'))
    if (req(d.repPhone)) add('repPhone', 'Contact number is required')
    else if (!normalizeBdPhone(d.repPhone.trim())) add('repPhone', 'Contact number must be a Bangladesh mobile number like 01XXXXXXXXX')
  }
  if (step === 2) {
    add('participantsCount', whole(d.participantsCount, 1, 10000, 'Number of participants'))
    add('promotionPlan', len(d.promotionPlan, 30, 1500, 'Promotion plan'))
    if (!d.offlineBooth) add('offlineBooth', 'Choose Yes or No')
    add('socialPostsCount', whole(d.socialPostsCount, 0, 100, 'Number of social media posts'))
    add('establishedYear', whole(d.establishedYear, 1900, 2026, 'Established year', true))
    add('memberCount', whole(d.memberCount, 0, 100000, 'Number of members', true))
    if (d.previousExperience.length > 1000) add('previousExperience', 'Previous promotional experience must be at most 1000 characters')
    if (!d.consentAccurate) add('consentAccurate', 'You must confirm the information is accurate and that you are authorised')
  }
  return e
}

export const validateAll = (d) => STEPS.reduce((all, _s, i) => ({ ...all, ...validateStep(i, d) }), {})

/* The body sent to POST /api/applications/club. Numbers are sent as numbers, empty optional fields as null. */
export function toPayload(d) {
  const num = (v) => (String(v).trim() === '' ? null : Number(v))
  const body = {
    clubName: d.clubName.trim(), instituteName: d.instituteName.trim(), clubCategory: d.clubCategory,
    logoUrl: d.logoUrl, facebookPageUrl: d.facebookPageUrl.trim(), clubEmail: d.clubEmail.trim(), location: d.location.trim(),
    websiteUrl: d.websiteUrl.trim() || null,
    repName: d.repName.trim(), repDesignation: d.repDesignation.trim(), repEmail: d.repEmail.trim(), repPhone: d.repPhone.trim(),
    participantsCount: Number(d.participantsCount), promotionPlan: d.promotionPlan.trim(), offlineBooth: d.offlineBooth === 'yes',
    socialPostsCount: Number(d.socialPostsCount), establishedYear: num(d.establishedYear), memberCount: num(d.memberCount),
    previousExperience: d.previousExperience.trim() || null,
    consentAccurate: d.consentAccurate,
  }
  // The server accepts the specify-text only for "Other".
  body.categoryOther = d.clubCategory === 'Other' ? d.categoryOther.trim() : null
  return body
}

/* Draft kept in sessionStorage (never the logo: it is an uploaded file). */
const KEY = 'asf.club.draft'
export function loadDraft(storage = globalThis.sessionStorage) {
  try { const raw = JSON.parse(storage?.getItem(KEY) || 'null'); return raw && typeof raw === 'object' ? { ...emptyDraft(), ...raw, logoUrl: '' } : emptyDraft() }
  catch { return emptyDraft() }
}
export function saveDraft(d, storage = globalThis.sessionStorage) {
  try { storage?.setItem(KEY, JSON.stringify({ ...d, logoUrl: '' })) } catch { /* private mode: no draft */ }
}
export function clearDraft(storage = globalThis.sessionStorage) { try { storage?.removeItem(KEY) } catch { /* ignore */ } }
