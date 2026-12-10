/* Pure helpers for the home page countdown. No React in here, so it is easy to test. */

const toMs = (iso) => (iso ? new Date(iso).getTime() : NaN)

/*
  Which countdown to show right now.
    before-open : counting down to the start of registration
    open        : registration is on, counting down to its end
    before-fest : registration is over (or has no dates yet), counting down to day 1
    live        : the festival is on
    over        : the festival has ended
*/
export function getPhase(now, { opens, closes, festStart, festEnd, paused, state }) {
  const o = toMs(opens), c = toMs(closes), s = toMs(festStart), e = toMs(festEnd)
  const beforeFest = Number.isFinite(s) && now < s

  /* The live portal state (from GET /api/portals) wins when it is known. It already follows the admin panel:
     scheduled, opened by hand, closed by hand, extended. */
  if (state === 'coming_soon' || state === 'open' || state === 'closed') {
    if (state === 'coming_soon') {
      if (Number.isFinite(o) && now < o) return { key: 'before-open', label: 'Registration opens in', target: o, caption: `Opens ${fmtDhaka(opens)}` }
      if (beforeFest) return { key: 'before-fest', label: 'The festival begins in', target: s, caption: 'Registration dates will be announced soon.' }
    } else if (state === 'open') {
      if (Number.isFinite(c) && now < c) return { key: 'open', label: 'Registration closes in', target: c, caption: `Closes ${fmtDhaka(closes)}` }
      if (beforeFest) return { key: 'open', label: 'Registration is open', target: s, caption: 'Counting down to the festival.' }
    } else if (beforeFest) {
      return { key: 'before-fest', label: 'The festival begins in', target: s, caption: 'Registration is closed.' }
    }
  } else {
    if (Number.isFinite(o) && now < o) return { key: 'before-open', label: 'Registration opens in', target: o, caption: `Opens ${fmtDhaka(opens)}` }
    if (Number.isFinite(c) && now < c) {
      if (paused) return { key: 'paused', label: 'Registration is paused for now', target: null, caption: 'The organizers will reopen it soon.' }
      return { key: 'open', label: 'Registration closes in', target: c, caption: `Closes ${fmtDhaka(closes)}` }
    }
    if (beforeFest) {
      const noDates = !Number.isFinite(o) && !Number.isFinite(c)
      return { key: 'before-fest', label: 'The festival begins in', target: s, caption: noDates ? 'Registration dates will be announced soon.' : 'Registration is closed.' }
    }
  }
  if (Number.isFinite(e) && now < e) return { key: 'live', label: 'The festival is on', target: null, caption: 'Come and see it at Notre Dame College.' }
  return { key: 'over', label: 'The festival has ended', target: null, caption: 'See you at the next one.' }
}

export function split(ms) {
  const total = Math.max(0, Math.floor(ms / 1000))
  return {
    days: Math.floor(total / 86400),
    hours: Math.floor((total % 86400) / 3600),
    minutes: Math.floor((total % 3600) / 60),
    seconds: total % 60,
  }
}

export function fmtDhaka(iso) {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  return d.toLocaleString('en-GB', { timeZone: 'Asia/Dhaka', day: 'numeric', month: 'long', year: 'numeric', hour: 'numeric', minute: '2-digit', hour12: true })
}

export function fmtDhakaDate(iso) {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  return d.toLocaleDateString('en-GB', { timeZone: 'Asia/Dhaka', weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
}
