import { useEffect, useState, useSyncExternalStore } from 'react'
import { getPortals } from './api.js'
import { PORTAL_KEYS, UNKNOWN, normalizePortal, displayState } from './portals.js'

/*
  One shared request to GET /api/portals for the whole page (navbar, home cards, join pages, signup).
  - while any component uses the hook it is refreshed in the background (the API answers from a 30 second edge cache)
  - safe fallback: before the first answer, or if the request fails, every portal is "unknown": cards stay neutral and links still work
  - serverTime from the API corrects a wrong device clock, so countdowns and "opens at" flips follow the server
*/
const REFRESH_AFTER = 45_000   // refresh in the background when the answer is older than this (the plan's cache is 60 seconds)

const fallback = Object.fromEntries(PORTAL_KEYS.map((k) => [k, UNKNOWN]))
let snap = { portals: fallback, loaded: false, offset: 0, fetchedAt: 0 }
let inflight = null
let refs = 0
let timer = null
const listeners = new Set()

const emit = () => listeners.forEach((l) => l())

async function load() {
  if (inflight) return inflight
  inflight = getPortals()
    .then((r) => {
      const d = r?.data || {}
      const server = Date.parse(d.serverTime)
      const portals = Object.fromEntries(PORTAL_KEYS.map((k) => [k, normalizePortal(d.portals?.[k])]))
      snap = { portals, loaded: true, offset: Number.isFinite(server) ? server - Date.now() : snap.offset, fetchedAt: Date.now() }
      emit()
    })
    .catch(() => {
      // Keep the last good answer if there is one; otherwise stay "unknown". Try again in about 10 seconds.
      snap = { ...snap, fetchedAt: Date.now() - REFRESH_AFTER + 10_000 }
    })
    .finally(() => { inflight = null })
  return inflight
}

function ensureFresh() { if (!inflight && Date.now() - snap.fetchedAt >= REFRESH_AFTER) load() }
const onVisible = () => { if (document.visibilityState === 'visible') ensureFresh() }

function subscribe(cb) {
  listeners.add(cb)
  if (refs++ === 0) {
    timer = setInterval(ensureFresh, 10_000)
    document.addEventListener('visibilitychange', onVisible)
  }
  return () => {
    listeners.delete(cb)
    if (--refs === 0) { clearInterval(timer); document.removeEventListener('visibilitychange', onVisible) }
  }
}

/* For tests and for the rare "refresh now" case. */
export const refreshPortals = () => load()

/* Server-corrected "now" in ms. */
export const serverNow = () => Date.now() + snap.offset

export default function usePortals() {
  const s = useSyncExternalStore(subscribe, () => snap)
  const [ticks, setTicks] = useState(0)
  useEffect(() => { if (!snap.loaded && !inflight) load(); else ensureFresh() }, [])
  // Re-render at the next opening or closing time, so a scheduled change shows on an open page without a reload.
  useEffect(() => {
    const now = Date.now() + s.offset
    let next = Infinity
    for (const p of Object.values(s.portals)) {
      for (const iso of [p.opensAt, p.closesAt]) {
        const t = iso ? Date.parse(iso) : NaN
        if (Number.isFinite(t) && t > now && t < next) next = t
      }
    }
    if (next === Infinity) return undefined
    const id = setTimeout(() => setTicks((n) => n + 1), Math.min(next - now + 250, 2 ** 31 - 1))
    return () => clearTimeout(id)
  }, [s.portals, s.offset, ticks])
  return {
    loaded: s.loaded,
    offset: s.offset,
    /* portals[key] = { state (as the server said), opensAt, closesAt, message } */
    portals: s.portals,
    /* stateOf(key, now?) = 'coming_soon' | 'open' | 'closed' | 'unknown', corrected for dates that passed since the last answer */
    stateOf: (key, now = Date.now() + s.offset) => displayState(s.portals[key], now),
  }
}
