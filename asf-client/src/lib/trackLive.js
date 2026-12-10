import { matchKey } from '../data/events.js'

/*
  Fr. Timm has five tracks, and each track is its own sub-segment in the admin panel ("Fr. Timm: Physics" and so on).
  This finds the live record of every track of an event, by name. Returns { 'Physics': subSegment, ... }.
*/
export function trackLiveMap(event, subs) {
  const out = {}
  if (!event?.tracks) return out
  const byName = new Map((subs || []).map((s) => [matchKey(s.name), s]))
  for (const t of event.tracks) {
    const hit = byName.get(matchKey(t.regName))
    if (hit) out[t.name] = hit
  }
  return out
}
