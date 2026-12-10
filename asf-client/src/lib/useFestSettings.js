import { useEffect, useSyncExternalStore } from 'react'
import { FEST_START, FEST_END, REGISTRATION } from '../data/fest.js'
import { getPublicSettings } from './api.js'

/*
  Dates the countdown uses. The values in data/fest.js are the default.
  The festival dates set in the admin panel (Settings) come from GET /api/settings/public and win over the defaults.
  The answer is refreshed in the background (about once a minute, and when the tab comes back), so a change made in the
  admin panel reaches an open home page without a reload. If a request fails the site keeps the last good values.
  Registration open / close times and state come from usePortals (GET /api/portals), not from here.
*/
const DEFAULTS = { opens: REGISTRATION.opens, closes: REGISTRATION.closes, festStart: FEST_START, festEnd: FEST_END, paused: false }
const REFRESH_AFTER = 60_000

let snap = DEFAULTS
let fetchedAt = 0
let inflight = null
let refs = 0
let timer = null
const listeners = new Set()

function load() {
  if (inflight) return inflight
  inflight = getPublicSettings()
    .then((r) => {
      const d = r?.data || {}
      snap = {
        opens: d.registrationOpensAt || DEFAULTS.opens,
        closes: d.registrationClosesAt || DEFAULTS.closes,
        festStart: d.festStartAt || DEFAULTS.festStart,
        festEnd: d.festEndAt || DEFAULTS.festEnd,
        paused: d.registrationOpenGlobally === false,
      }
      listeners.forEach((l) => l())
    })
    .catch(() => {})
    .finally(() => { fetchedAt = Date.now(); inflight = null })
  return inflight
}
const ensureFresh = () => { if (!inflight && Date.now() - fetchedAt >= REFRESH_AFTER) load() }
const onVisible = () => { if (document.visibilityState === 'visible') ensureFresh() }

function subscribe(cb) {
  listeners.add(cb)
  if (refs++ === 0) {
    timer = setInterval(ensureFresh, 15_000)
    document.addEventListener('visibilitychange', onVisible)
  }
  return () => {
    listeners.delete(cb)
    if (--refs === 0) { clearInterval(timer); document.removeEventListener('visibilitychange', onVisible) }
  }
}

export default function useFestSettings() {
  const s = useSyncExternalStore(subscribe, () => snap)
  useEffect(() => { ensureFresh() }, [])
  return s
}
