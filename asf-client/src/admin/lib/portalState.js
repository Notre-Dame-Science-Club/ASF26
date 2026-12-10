/*
  The three portals and their rules (plan section 4).

  previewPortalState is a MIRROR of the server rule, used only to draw badges and previews in the
  admin panel. The server (its own clock) is the authority: it decides what visitors can do.
*/
import { fmtDhakaDateTime } from './dhakaTime.js'

export const PORTALS = [
  { key: 'crdr', name: 'CR & DR', full: 'CR & DR applications', noun: 'Applications', page: '/join/cr-dr' },
  { key: 'club', name: 'Club Partner', full: 'Club Partner applications', noun: 'Applications', page: '/join/club-partner' },
  { key: 'participant', name: 'Participant', full: 'Participant registration', noun: 'Registration', page: '/signup' },
]

export const STATE_LABEL = { coming_soon: 'Soon', open: 'Open', closed: 'Closed' }

const ms = (iso) => (iso ? new Date(iso).getTime() : NaN)

export function previewPortalState(p, now = Date.now()) {
  const status = p?.status || 'coming_soon'
  const opens = ms(p?.opensAt)
  const closes = ms(p?.closesAt)
  if (status === 'closed') return 'closed'
  if (Number.isFinite(closes) && now > closes) return 'closed'
  if (status === 'open') return 'open'
  if (status === 'coming_soon' && Number.isFinite(opens) && now >= opens) return 'open'
  return 'coming_soon'
}

/* The line a visitor reads on the home card (plan section 3.2). */
export function publicLine(key, state, p) {
  const noun = PORTALS.find((x) => x.key === key)?.noun || 'Applications'
  if (state === 'open') return p?.closesAt ? `Open until ${fmtDhakaDateTime(p.closesAt)}` : 'Open now'
  if (state === 'closed') return `${noun} are closed.`.replace('Registration are', 'Registration is')
  const base = noun === 'Registration' ? 'Registration will start soon.' : 'Applications will start soon.'
  return p?.opensAt ? `${base} Opens on ${fmtDhakaDateTime(p.opensAt)}.` : base
}

/*
  What the stored fields would become after an admin action (section 4.1). Used for the
  "what visitors will see" preview inside the confirm dialog. The server applies the real change.
*/
export function applyActionPreview(p, action, v = {}) {
  const next = { ...(p || {}), message: v.message ?? p?.message ?? '' }
  switch (action) {
    case 'open': next.status = 'open'; next.closesAt = v.closesAt || null; break
    case 'close': next.status = 'closed'; break
    case 'extend': next.closesAt = v.closesAt || null; if (next.status === 'closed') next.status = 'open'; break
    case 'schedule': next.status = 'coming_soon'; next.opensAt = v.opensAt || null; next.closesAt = v.closesAt || null; break
    case 'reset': next.status = 'coming_soon'; next.opensAt = null; next.closesAt = null; break
    default: break
  }
  return next
}
