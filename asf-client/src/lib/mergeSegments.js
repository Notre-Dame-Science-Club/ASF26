import { matchKey, ALL_CATEGORIES } from '../data/events.js'
import { trackLiveMap } from './trackLive.js'

/*
  Builds the list of segments the public pages show.

  1. Today the API only knows names, fees and "is registration open", so the descriptions come from
     data/events.js and the API adds live registration state by matching names.
  2. Once the admin panel owns the content (backend plan, section 5), the API sends segments that have a
     `slug`. Those are then the single source of truth, and events.js is only used to fill any field the
     API did not send yet.

  Every event in the result has the same shape as the events in data/events.js, plus `live`
  (the API record with _id, registrationOpen, registrationFee) when the API knows it.
*/

const pick = (...vals) => vals.find((v) => v !== undefined && v !== null)

function withLive(staticList, api) {
  const live = new Map()
  const all = []
  for (const seg of api) for (const sub of seg.subSegments || []) { live.set(matchKey(sub.name), sub); all.push(sub) }
  return staticList.map((s) => ({ ...s, events: s.events.map((e) => ({ ...e, live: live.get(matchKey(e.name)), liveTracks: trackLiveMap(e, all) })) }))
}

const KNOWN_CATS = new Set(ALL_CATEGORIES.map((c) => c.key))
/* The API sends categories as objects {key,label,range,classes}; the pages use the keys. Unknown keys are dropped. */
const catKeys = (cats) => (Array.isArray(cats) ? cats.map((c) => (typeof c === 'string' ? c : c?.key)).filter((k) => KNOWN_CATS.has(k)) : undefined)

function teamFrom(sub, base) {
  const type = sub.registrationType
  if (type === undefined) return base.team || { solo: true }
  if (type === 'solo') return { solo: true, open: base.team?.open }
  const scope = sub.teamScope === 'none' ? undefined : 'same school/college'
  if (sub.teamMin > 1 && sub.teamMin === sub.teamMax) return { exact: sub.teamMax, scope }
  return { min: sub.teamMin > 1 ? sub.teamMin : undefined, max: sub.teamMax, scope }
}

/* A group event (Fr. Timm) carries its tracks as `children`. The page wants { name, cats, note, regName } and a live map by track name. */
function tracksFrom(sub, base) {
  const kids = Array.isArray(sub.children) ? sub.children : []
  if (!kids.length) return { tracks: base.tracks, liveTracks: trackLiveMap(base, []) }
  const tracks = kids.map((c) => ({
    name: String(c.name).includes(': ') ? String(c.name).split(': ').slice(1).join(': ') : c.name,
    cats: catKeys(c.categories) || [],
    note: c.note || '',
    regName: c.name,
  }))
  const liveTracks = Object.fromEntries(tracks.map((t, i) => [t.name, kids[i]]))
  return { tracks, liveTracks }
}

function eventFromApi(sub, seg, staticEvents) {
  const base = staticEvents.get(sub.slug) || {}
  const { tracks, liveTracks } = sub.kind === 'group' ? tracksFrom(sub, base) : { tracks: undefined, liveTracks: {} }
  const cats = sub.kind === 'group' && tracks ? ALL_CATEGORIES.map((c) => c.key).filter((k) => tracks.some((t) => t.cats.includes(k))) : catKeys(sub.categories)
  return {
    ...base,
    id: pick(sub.slug, base.id),
    name: pick(sub.name, base.name),
    imageUrl: sub.imageUrl || undefined,
    sub: pick(sub.subtitle, base.sub),
    about: pick(sub.about, sub.description, base.about, ''),
    mode: pick(sub.mode, base.mode, 'onsite'),
    team: teamFrom(sub, base),
    categories: pick(cats, base.categories, []),
    fee: pick(sub.registrationFee, base.fee, 0),
    prize: pick(sub.prizeType, base.prize, 'crest'),
    places: pick(sub.prizePlaces, base.places, 3),
    reg: pick(sub.registrationMode, base.reg, 'web'),
    rules: pick(sub.rules, base.rules, []),
    judging: pick(sub.judging, base.judging),
    policy: pick(sub.policy, base.policy),
    stages: pick(sub.stages, base.stages),
    syllabus: pick(sub.syllabus, base.syllabus),
    submission: pick(sub.submissionProcess, base.submission),
    deadline: pick(sub.submissionDeadline, base.deadline),
    submit: sub.submissionKind ? (sub.submissionKind === 'none' ? undefined : 'portal') : base.submit,
    feePer: sub.feeMode ? (sub.feeMode === 'per_head' ? 'head' : undefined) : base.feePer,
    sameGender: pick(sub.sameGender, base.sameGender),
    bring: pick(sub.bring, base.bring),
    provided: pick(sub.provided, base.provided),
    prohibited: pick(sub.prohibited, base.prohibited),
    notice: pick(sub.notice, base.notice),
    language: pick(sub.language, base.language),
    rounds: pick(sub.roundsText, base.rounds),
    segmentId: seg.slug,
    segmentName: seg.name,
    tracks,
    liveTracks,
    live: sub._id && sub.kind !== 'group' ? sub : undefined,
  }
}

function fromContentApi(api, staticList) {
  const staticEvents = new Map(staticList.flatMap((s) => s.events.map((e) => [e.id, e])))
  const staticSegs = new Map(staticList.map((s) => [s.id, s]))
  const visible = (x) => x.isVisible !== false && !x.deletedAt
  const byOrder = (a, b) => (a.order ?? 0) - (b.order ?? 0)
  return api.filter(visible).sort(byOrder).map((seg) => {
    const base = staticSegs.get(seg.slug) || {}
    return {
      id: seg.slug,
      name: pick(seg.name, base.name),
      sub: pick(seg.subtitle, base.sub),
      tagline: pick(seg.tagline, base.tagline),
      logoUrl: seg.logoUrl || undefined,
      events: (seg.events || seg.subSegments || []).filter(visible).sort(byOrder).map((sub) => eventFromApi(sub, seg, staticEvents)),
    }
  }).filter((s) => s.events.length)
}

export function mergeSegments(staticList, apiList) {
  const api = Array.isArray(apiList) ? apiList : []
  if (api.some((s) => s.slug)) {
    const fromApi = fromContentApi(api, staticList)
    if (fromApi.length) return fromApi
  }
  return withLive(staticList, api)
}
