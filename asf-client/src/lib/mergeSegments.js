import { matchKey } from '../data/events.js'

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
  for (const seg of api) for (const sub of seg.subSegments || []) live.set(matchKey(sub.name), sub)
  return staticList.map((s) => ({ ...s, events: s.events.map((e) => ({ ...e, live: live.get(matchKey(e.name)) })) }))
}

function teamFrom(sub, base) {
  if (sub.participation === 'solo') return { solo: true, open: base.team?.open }
  if (sub.participation === undefined) return base.team || { solo: true }
  return { min: sub.teamMin > 1 ? sub.teamMin : undefined, max: pick(sub.teamMax, base.team?.max), scope: pick(sub.teamScope, base.team?.scope, '') }
}

function eventFromApi(sub, seg, staticEvents) {
  const base = staticEvents.get(sub.slug) || {}
  return {
    ...base,
    id: pick(sub.slug, base.id),
    name: pick(sub.name, base.name),
    sub: pick(sub.subtitle, base.sub),
    about: pick(sub.about, sub.description, base.about, ''),
    mode: pick(sub.mode, base.mode, 'onsite'),
    team: teamFrom(sub, base),
    categories: pick(sub.categories, base.categories, []),
    fee: pick(sub.registrationFee, base.fee, 0),
    prize: pick(sub.prizeType, base.prize, 'crest'),
    reg: pick(sub.registrationMode, base.reg, 'web'),
    rules: pick(sub.rules, base.rules, []),
    judging: pick(sub.judging, base.judging),
    bring: pick(sub.bring, base.bring),
    provided: pick(sub.provided, base.provided),
    prohibited: pick(sub.prohibited, base.prohibited),
    notice: pick(sub.notice, base.notice),
    language: pick(sub.language, base.language),
    rounds: pick(sub.roundsText, base.rounds),
    segmentId: seg.slug,
    segmentName: seg.name,
    live: sub._id ? sub : undefined,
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
      policy: pick(seg.generalPolicy, base.policy),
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
