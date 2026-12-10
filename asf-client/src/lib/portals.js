/* Pure helpers for the three portals (no React). Used by usePortals and covered by scripts/check-portals.mjs. */

export const PORTAL_KEYS = ['crdr', 'club', 'participant']

export const PORTAL_INFO = {
  crdr: { key: 'crdr', short: 'CR & DR', noun: 'Applications', chip: 'FOR CR & DR', title: 'CR & DR Application', join: '/join/cr-dr', login: '/login/cr-dr', dashboard: '/cr-dr/dashboard', applyLabel: 'Apply as CR & DR', loginLabel: 'Login as CR & DR' },
  club: { key: 'club', short: 'Club Partner', noun: 'Applications', chip: 'FOR CLUBS', title: 'Club Partnership', join: '/join/club-partner', login: '/login/club-partner', dashboard: '/club/dashboard', applyLabel: 'Apply as Club Partner', loginLabel: 'Login as Club Partner' },
  participant: { key: 'participant', short: 'Participant', noun: 'Registration', chip: 'FOR PARTICIPANTS', title: 'Participant Registration', join: '/signup', login: '/login', dashboard: '/dashboard', applyLabel: 'Register as Participant', loginLabel: 'Login as Participant' },
}

const STATES = ['coming_soon', 'open', 'closed']
export const UNKNOWN = Object.freeze({ state: 'unknown', opensAt: null, closesAt: null, message: null })

const ms = (iso) => { const t = iso ? Date.parse(iso) : NaN; return Number.isFinite(t) ? t : null }

/* One portal from the API (`{ state, opensAt, closesAt, message }`) to a safe object. Anything odd becomes "unknown". */
export function normalizePortal(p) {
  if (!p || !STATES.includes(p.state)) return UNKNOWN
  return { state: p.state, opensAt: p.opensAt || null, closesAt: p.closesAt || null, message: typeof p.message === 'string' && p.message.trim() ? p.message.trim() : null }
}

/*
  The state to SHOW at time `now` (ms, already corrected to server time).
  The server sends its effective state with the dates; between two refreshes a scheduled opening or closing can pass,
  so the page applies the same rule as the server (plan section 4.1) to the dates it already has. This is display only:
  the server decides every submission with its own clock.
*/
export function displayState(p, now) {
  if (!p || p.state === 'unknown') return 'unknown'
  const closes = ms(p.closesAt), opens = ms(p.opensAt)
  if (p.state === 'closed') return 'closed'
  if (closes !== null && now > closes) return 'closed'
  if (p.state === 'open') return 'open'
  if (opens !== null && now >= opens) return 'open'
  return 'coming_soon'
}

/* Which dashboards this account can open, in the plan's order: Participant, CR/DR, Club Partner, Admin. */
export function dashboardLinks(memberships) {
  if (!memberships) return []
  const out = []
  if (memberships.participant) out.push({ key: 'participant', label: 'Participant', to: '/dashboard' })
  if (memberships.crdr) out.push({ key: 'crdr', label: 'CR & DR', to: '/cr-dr/dashboard' })
  if (memberships.club) out.push({ key: 'club', label: 'Club Partner', to: '/club/dashboard' })
  if (memberships.admin) out.push({ key: 'admin', label: 'Admin', to: '/admin' })
  return out
}

export const STATE_TAG = { coming_soon: 'Soon', open: 'Open', closed: 'Closed' }

/*
  The words a card or page shows for a portal in a state (plan sections 3.2 and 4.2).
  Returns { tag, line, button, disabled }. For "unknown" the button stays active and the line is neutral.
*/
export function portalCopy(key, state, p, fmt) {
  const info = PORTAL_INFO[key]
  const applying = key !== 'participant'
  const go = applying ? 'Apply Now' : 'Register Now'
  const soonLine = applying ? 'Applications will start soon.' : 'Registration will start soon.'
  if (state === 'coming_soon') {
    return { tag: 'Soon', line: p?.opensAt ? `${soonLine} Opens on ${fmt(p.opensAt)}.` : soonLine, button: 'Opening soon', disabled: true }
  }
  if (state === 'open') {
    return { tag: 'Open', line: p?.closesAt ? `Open until ${fmt(p.closesAt)}.` : 'Open now.', button: `${go} \u2192`, disabled: false }
  }
  if (state === 'closed') {
    return { tag: 'Closed', line: applying ? 'Applications are closed.' : 'Registration is closed.', button: 'Closed', disabled: true }
  }
  return { tag: null, line: 'Open the page for the latest status.', button: `${go} \u2192`, disabled: false, info }
}
