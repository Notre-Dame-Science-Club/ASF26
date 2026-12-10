/* CR & DR application form: constants, validation and payload. Pure JS (no React), checked by scripts/check-crdr.mjs.
   The server repeats every rule in asf-backend/src/modules/applications/crdr.validation.ts; only the server counts. */
import { DISTRICTS_BY_DIVISION, DR_DIVISIONS, divisionOfDistrict } from '../data/bdGeo.js'
import { normalizeBdPhone, isFacebookUrl } from './validators.js'
import { countWords } from './formErrors.js'

export const INSTITUTION_TYPES = ['School', 'College', 'University']
export const GROUPS = ['Science', 'Business Studies', 'Humanities', 'Other']
export const REACH_OPTIONS = [
  { value: 'below_50', label: 'Below 50' }, { value: '50_100', label: '50\u2013100' }, { value: '100_200', label: '100\u2013200' },
  { value: '200_500', label: '200\u2013500' }, { value: '500_plus', label: '500+' },
]
export const CLASS_OPTIONS = Array.from({ length: 12 }, (_, i) => `Class ${i + 1}`)
export const POSITION_OPTIONS = [{ value: 'cr', label: 'Campus Representative (CR)' }, { value: 'dr', label: 'Divisional Representative (DR)' }]
export const YES_NO = [{ value: 'yes', label: 'Yes' }, { value: 'no', label: 'No' }]
export const DHAKA_DISTRICTS = DISTRICTS_BY_DIVISION.Dhaka
export { DR_DIVISIONS, DISTRICTS_BY_DIVISION }

export const STEPS = [
  { key: 'personal', label: 'Personal' },
  { key: 'academic', label: 'Academic' },
  { key: 'experience', label: 'Experience and motivation' },
  { key: 'commitment', label: 'Commitment' },
]

// Which step each field lives in (to jump to the right step after a server error).
export const FIELD_STEP = {
  fullName: 0, phone: 0, whatsapp: 0, facebookUrl: 0, photoUrl: 0,
  institutionName: 1, institutionType: 1, classLevel: 1, group: 1, division: 1, district: 1,
  hasVolunteered: 2, experienceDescription: 2, hasEventExperience: 2, reachBand: 2, promotionPlan: 2, motivation: 2, drParticipationPlan: 2,
  consentAccurate: 3, consentDuties: 3, consentPromote: 3, consentGuidelines: 3,
}

export const emptyDraft = () => ({
  position: '', fullName: '', phone: '', whatsapp: '', sameWhatsapp: false, facebookUrl: '', photoUrl: '',
  institutionName: '', institutionType: '', classLevel: '', group: '', division: '', district: '',
  hasVolunteered: '', experienceDescription: '', hasEventExperience: '', reachBand: '', promotionPlan: '', motivation: '', drParticipationPlan: '',
  consentAccurate: false, consentDuties: false, consentPromote: false, consentGuidelines: false,
})

const req = (v) => !String(v ?? '').trim()
const len = (v, min, max, label) => {
  const s = String(v ?? '').trim()
  if (!s) return `${label} is required`
  if (s.length < min) return `${label} must be at least ${min} characters`
  if (s.length > max) return `${label} must be at most ${max} characters`
  return ''
}

/* Validate one step (0 to 3). `photoRequired` follows the admin setting; the form assumes true. */
export function validateStep(step, d, { photoRequired = true } = {}) {
  const e = {}
  const add = (k, m) => { if (m) e[k] = m }
  if (step === 0) {
    if (!d.position) add('position', 'Choose CR or DR')
    add('fullName', len(d.fullName, 2, 80, 'Full name'))
    if (req(d.phone)) add('phone', 'Phone number is required')
    else if (!normalizeBdPhone(d.phone.trim())) add('phone', 'Phone number must be a Bangladesh mobile number like 01XXXXXXXXX')
    if (!req(d.whatsapp) && !normalizeBdPhone(d.whatsapp.trim())) add('whatsapp', 'WhatsApp number must be a Bangladesh mobile number like 01XXXXXXXXX')
    if (req(d.facebookUrl)) add('facebookUrl', 'Facebook profile link is required')
    else if (!isFacebookUrl(d.facebookUrl.trim())) add('facebookUrl', 'Enter a facebook.com profile link')
    if (photoRequired && !d.photoUrl) add('photoUrl', 'A profile photograph is required')
  }
  if (step === 1) {
    if (d.position === 'dr') {
      if (!d.division) add('division', 'Choose your division')
      else if (!DR_DIVISIONS.includes(d.division)) add('division', 'Choose one of the seven divisions outside Dhaka')
    }
    if (!d.district) add('district', 'Choose your district')
    else if (d.position === 'cr' && divisionOfDistrict(d.district) !== 'Dhaka') add('district', 'A CR institution must be in a district of Dhaka Division')
    else if (d.position === 'dr' && d.division && !DISTRICTS_BY_DIVISION[d.division]?.includes(d.district)) add('district', 'This district does not belong to the chosen division')
    add('institutionName', len(d.institutionName, 2, 120, 'Institution name'))
    if (!d.institutionType) add('institutionType', 'Choose School, College or University')
    if (req(d.classLevel)) add('classLevel', 'Current class or level is required')
    else if (d.institutionType === 'School' && !CLASS_OPTIONS.includes(d.classLevel)) add('classLevel', 'Choose a class from Class 1 to Class 12')
    else if (d.classLevel.length > 40) add('classLevel', 'Too long')
    if (!d.group) add('group', 'Choose a group')
  }
  if (step === 2) {
    if (!d.hasVolunteered) add('hasVolunteered', 'Choose Yes or No')
    if (d.experienceDescription.length > 1000) add('experienceDescription', 'Experience description must be at most 1000 characters')
    if (!d.hasEventExperience) add('hasEventExperience', 'Choose Yes or No')
    if (!d.reachBand) add('reachBand', 'Choose how many students you can reach')
    add('promotionPlan', len(d.promotionPlan, 30, 1500, 'Promotion plan'))
    add('motivation', len(d.motivation, 20, 1500, 'Your answer'))
    if (d.position === 'dr') add('drParticipationPlan', len(d.drParticipationPlan, 20, 1500, 'Your answer'))
  }
  if (step === 3) {
    const no = {
      consentAccurate: 'You must confirm the information is accurate', consentDuties: 'You must confirm you understand the duties',
      consentPromote: 'You must confirm you will promote the festival', consentGuidelines: 'You must agree to follow NDSC guidelines',
    }
    for (const k of Object.keys(no)) if (!d[k]) add(k, no[k])
  }
  return e
}

export const validateAll = (d, opts) => STEPS.reduce((all, _s, i) => ({ ...all, ...validateStep(i, d, opts) }), {})

/* The body sent to POST /api/applications/crdr. Fields of the other position are never sent (the API rejects unknown fields). */
export function toPayload(d) {
  const body = {
    position: d.position, fullName: d.fullName.trim(), phone: d.phone.trim(), whatsapp: d.whatsapp.trim() || null,
    facebookUrl: d.facebookUrl.trim(), photoUrl: d.photoUrl || null,
    institutionName: d.institutionName.trim(), institutionType: d.institutionType, classLevel: d.classLevel.trim(), group: d.group, district: d.district,
    hasVolunteered: d.hasVolunteered === 'yes', experienceDescription: d.experienceDescription.trim() || null,
    hasEventExperience: d.hasEventExperience === 'yes', reachBand: d.reachBand, promotionPlan: d.promotionPlan.trim(), motivation: d.motivation.trim(),
    consentAccurate: d.consentAccurate, consentDuties: d.consentDuties, consentPromote: d.consentPromote, consentGuidelines: d.consentGuidelines,
  }
  if (d.position === 'dr') { body.division = d.division; body.drParticipationPlan = d.drParticipationPlan.trim() }
  return body
}

/* Draft kept in sessionStorage (never the photo: it is an uploaded file). */
const KEY = 'asf.crdr.draft'
export function loadDraft(storage = globalThis.sessionStorage) {
  try { const raw = JSON.parse(storage?.getItem(KEY) || 'null'); return raw && typeof raw === 'object' ? { ...emptyDraft(), ...raw, photoUrl: '' } : emptyDraft() }
  catch { return emptyDraft() }
}
export function saveDraft(d, storage = globalThis.sessionStorage) {
  try { storage?.setItem(KEY, JSON.stringify({ ...d, photoUrl: '' })) } catch { /* private mode: no draft */ }
}
export function clearDraft(storage = globalThis.sessionStorage) { try { storage?.removeItem(KEY) } catch { /* ignore */ } }

export { countWords }
