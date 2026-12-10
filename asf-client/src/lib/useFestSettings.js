import { useEffect, useState } from 'react'
import { FEST_START, FEST_END, REGISTRATION } from '../data/fest.js'
import { getPublicSettings } from './api.js'

/*
  Dates the countdown uses. The values in data/fest.js are the default.
  When the backend serves GET /api/settings/public (admin panel > Settings), its values win.
  If the request fails, the site simply keeps the defaults.
*/
const DEFAULTS = { opens: REGISTRATION.opens, closes: REGISTRATION.closes, festStart: FEST_START, festEnd: FEST_END, paused: false }

let cached = null
export default function useFestSettings() {
  const [s, setS] = useState(cached || DEFAULTS)
  useEffect(() => {
    if (cached) return undefined
    let on = true
    getPublicSettings()
      .then((r) => {
        const d = r?.data || {}
        cached = {
          opens: d.registrationOpensAt || DEFAULTS.opens,
          closes: d.registrationClosesAt || DEFAULTS.closes,
          festStart: d.festStartAt || DEFAULTS.festStart,
          festEnd: d.festEndAt || DEFAULTS.festEnd,
          paused: d.registrationOpenGlobally === false,
        }
        if (on) setS(cached)
      })
      .catch(() => {})
    return () => { on = false }
  }, [])
  return s
}
