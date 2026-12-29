import { ALL_CATEGORIES } from '../../../data/events.js'
import { isoToDhakaInput, dhakaInputToIso } from '../../lib/dhakaTime.js'

/*
  Converts between the API event and the flat form state of the event editor.
  Update requests send only the fields that changed (buildPatch), so an edit never overwrites
  something the admin did not touch.
*/
const lines = (a) => (Array.isArray(a) ? a.join('\n') : '')
const unlines = (s) => String(s || '').split('\n').map((x) => x.trim()).filter(Boolean)
const num = (s) => { const t = String(s ?? '').trim(); return t === '' ? null : Number(t) }

export const CATEGORY_PRESETS = ALL_CATEGORIES.map((c) => ({ key: c.key, label: c.label, range: c.range, classes: c.classes }))
const presetByKey = Object.fromEntries(CATEGORY_PRESETS.map((c) => [c.key, c]))

export const BLANK_EVENT = {
  name: '', imageUrl: '', subtitle: '', segmentId: '', slug: '', kind: 'event', groupName: '', isVisible: true, isActive: true,
  registrationMode: 'web', mode: 'onsite', registrationType: 'solo', teamMin: '2', teamMax: '3', teamScope: 'institution', sameGender: false,
  categories: [],
  about: '', notice: '', language: '', roundsText: '', stages: [], bring: '', provided: '', prohibited: '', judging: '', policy: '', note: '',
  syllabus: '', rules: '',
  submissionKind: 'none', submissionProcess: '', submissionDeadline: '', submissionLinks: '',
  registrationFee: '0', feeMode: 'per_registration', feeExempt: false, grantsFullPass: false, coveredByFullPass: false, capacity: '', registrationStart: '', registrationEnd: '',
  prizeType: 'crest', prizePlaces: '3', podiums: '1', pFirst: '', pSecond: '', pThird: '',
  rounds: [],
}

export function toForm(e, segments) {
  const segId = e.segment ? String(e.segment) : (segments.find((s) => s.name === e.segmentName)?._id || '')
  const p = e.prizeAmounts || {}
  return {
    name: e.name || '', imageUrl: e.imageUrl || '', subtitle: e.subtitle || '', segmentId: segId, slug: e.slug || '', kind: e.kind || 'event', groupName: e.groupName || '',
    isVisible: e.isVisible !== false, isActive: e.isActive !== false,
    registrationMode: e.registrationMode || 'web', mode: e.mode || 'onsite', registrationType: e.registrationType || 'solo',
    teamMin: String(e.teamMin ?? 1), teamMax: String(e.teamMax ?? 1), teamScope: e.teamScope || 'institution', sameGender: Boolean(e.sameGender),
    categories: (e.categories || []).map((c) => ({ key: c.key, label: c.label || '', range: c.range || '', classes: c.classes || [] })),
    about: e.about || '', notice: e.notice || '', language: e.language || '', roundsText: e.roundsText || '',
    stages: (e.stages || []).map((s) => ({ name: s.name || '', text: s.text || '' })),
    bring: e.bring || '', provided: e.provided || '', prohibited: e.prohibited || '', judging: e.judging || '', policy: e.policy || '', note: e.note || '',
    syllabus: lines(e.syllabus), rules: lines(e.rules),
    submissionKind: e.submissionKind || 'none', submissionProcess: lines(e.submissionProcess), submissionDeadline: e.submissionDeadline || '', submissionLinks: lines(e.submissionLinks),
    registrationFee: String(e.registrationFee ?? 0), feeMode: e.feeMode || 'per_registration', feeExempt: Boolean(e.feeExempt),
    grantsFullPass: Boolean(e.grantsFullPass), coveredByFullPass: Boolean(e.coveredByFullPass),
    capacity: e.capacity ? String(e.capacity) : '', registrationStart: isoToDhakaInput(e.registrationStart), registrationEnd: isoToDhakaInput(e.registrationEnd),
    prizeType: e.prizeType || 'crest', prizePlaces: String(e.prizePlaces ?? 3), podiums: String(e.podiums ?? 1),
    pFirst: p.first ?? '', pSecond: p.second ?? '', pThird: p.third ?? '',
    rounds: (e.rounds || []).map((r) => ({ key: r.key || '', label: r.label || '', mode: r.mode || 'onsite', requiresSubmission: Boolean(r.requiresSubmission), eligibility: r.eligibility || '' })),
  }
}

/* Form state -> API body. Throws a plain Error for things the server cannot be told clearly about. */
export function toBody(f) {
  const body = {
    name: f.name.trim(), imageUrl: f.imageUrl, subtitle: f.subtitle.trim(), kind: f.kind, groupName: f.groupName.trim(), isVisible: f.isVisible, isActive: f.isActive,
    registrationMode: f.registrationMode, mode: f.mode, registrationType: f.registrationType, teamScope: f.teamScope, sameGender: f.sameGender,
    categories: f.categories.map((c) => ({ key: c.key, label: c.label, range: c.range, classes: c.classes })),
    about: f.about.trim(), notice: f.notice.trim(), language: f.language.trim(), roundsText: f.roundsText.trim(),
    stages: f.stages.filter((s) => s.name.trim() || s.text.trim()).map((s) => ({ name: s.name.trim(), text: s.text.trim() })),
    bring: f.bring.trim(), provided: f.provided.trim(), prohibited: f.prohibited.trim(), judging: f.judging.trim(), policy: f.policy.trim(), note: f.note.trim(),
    syllabus: unlines(f.syllabus), rules: unlines(f.rules),
    submissionKind: f.submissionKind, submissionProcess: unlines(f.submissionProcess), submissionDeadline: f.submissionDeadline.trim(), submissionLinks: unlines(f.submissionLinks),
    registrationFee: num(f.registrationFee) ?? 0, feeMode: f.feeMode, feeExempt: f.feeExempt, grantsFullPass: f.grantsFullPass, coveredByFullPass: f.coveredByFullPass,
    capacity: num(f.capacity), registrationStart: dhakaInputToIso(f.registrationStart) || null, registrationEnd: dhakaInputToIso(f.registrationEnd) || null,
    prizeType: f.prizeType, prizePlaces: num(f.prizePlaces) ?? 3, podiums: num(f.podiums) ?? 1,
    prizeAmounts: Object.fromEntries([['first', f.pFirst], ['second', f.pSecond], ['third', f.pThird]].filter(([, v]) => String(v).trim() !== '').map(([k, v]) => [k, Number(v)])),
    rounds: f.rounds.filter((r) => r.key.trim()).map((r) => ({ key: r.key.trim().toLowerCase(), label: r.label.trim(), mode: r.mode, requiresSubmission: r.requiresSubmission, eligibility: r.eligibility.trim() })),
  }
  if (f.registrationType !== 'solo') { body.teamMin = num(f.teamMin) ?? 1; body.teamMax = num(f.teamMax) ?? 2 }
  if (f.groupName === '') delete body.groupName
  return body
}

/* Union of the classes of the chosen categories (what the server checks on registration). Empty = no class limit. */
export const classesOf = (cats) => [...new Set(cats.flatMap((c) => c.classes))]

/* Only what changed against the loaded event. */
export function buildPatch(initial, current) {
  const a = toBody(initial)
  const b = toBody(current)
  const patch = {}
  for (const k of Object.keys(b)) if (JSON.stringify(a[k]) !== JSON.stringify(b[k])) patch[k] = b[k]
  if (patch.categories) patch.applicabilityTags = classesOf(current.categories)
  if (current.segmentId !== initial.segmentId) patch.segmentId = current.segmentId
  return patch
}

export const toggleCategory = (cats, key) => (cats.some((c) => c.key === key) ? cats.filter((c) => c.key !== key) : [...cats, { ...presetByKey[key] }])

/* The one-click preset for Hunt the Hidden (plan section 7.2). */
export const HUNT_PRESET = { registrationType: 'team', teamMin: '2', teamMax: '2', registrationFee: '100', feeMode: 'per_head', sameGender: true, prizeType: 'money', teamScope: 'institution' }

export function clientChecks(f, isNew) {
  const err = {}
  if (f.name.trim().length < 2) err.name = 'Give the event a name.'
  if (isNew && !f.segmentId) err.segmentId = 'Choose a segment.'
  if (f.registrationType !== 'solo') {
    const mn = Number(f.teamMin); const mx = Number(f.teamMax)
    if (!Number.isInteger(mn) || mn < 1) err.teamMin = 'Whole number, at least 1.'
    if (!Number.isInteger(mx) || mx < 2) err.teamMax = 'Whole number, at least 2.'
    else if (Number.isInteger(mn) && mx < mn) err.teamMax = 'Cannot be smaller than the minimum.'
  }
  const fee = Number(f.registrationFee)
  if (f.registrationFee.trim() === '' || !Number.isFinite(fee) || fee < 0) err.registrationFee = 'Enter 0 or more.'
  if (f.capacity.trim() !== '' && (!Number.isInteger(Number(f.capacity)) || Number(f.capacity) < 1)) err.capacity = 'Leave empty, or a whole number of at least 1.'
  const s = dhakaInputToIso(f.registrationStart); const e = dhakaInputToIso(f.registrationEnd)
  if (s && e && e <= s) err.registrationEnd = 'The end must be after the start.'
  for (const [k, v] of [['pFirst', f.pFirst], ['pSecond', f.pSecond], ['pThird', f.pThird]]) if (String(v).trim() !== '' && (!Number.isInteger(Number(v)) || Number(v) < 0)) err[k] = 'Whole number of 0 or more.'
  return err
}
