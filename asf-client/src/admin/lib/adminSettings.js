/*
  ONE place that knows the shape of GET/PATCH /api/admin/settings and the portal actions.
  Built from plan section 11 and Step 1 (the Step 1 code was not in the zip this step started from).
  If the real Step 1 API differs, change ONLY this file.

  Assumed stored shape (settings document):
    portals.{crdr,club,participant}: { status, opensAt, closesAt, message, updatedBy, updatedAt }
    fest: { title, startAt, endAt, venue, datesText }     (flat festStartAt / festEndAt are also read)
    contact: { email, phone, address }
    socials: { facebook, instagram, youtube, linkedin }
  Assumed PATCH /api/admin/settings body: { fest: { startAt, endAt, venue, datesText }, contact: {...}, socials: {...} }
  Assumed PATCH /api/admin/portals/:key body: { action: 'open'|'close'|'extend'|'schedule'|'reset', opensAt?, closesAt?, message? }
*/
import { PORTALS } from './portalState.js'

const str = (v) => (typeof v === 'string' ? v : '')

function readPortal(p) {
  return {
    status: ['open', 'closed', 'coming_soon'].includes(p?.status) ? p.status : 'coming_soon',
    opensAt: p?.opensAt || null,
    closesAt: p?.closesAt || null,
    message: str(p?.message),
    updatedBy: str(p?.updatedBy),
    updatedAt: p?.updatedAt || null,
  }
}

/* Step 14A: pass settings with the same defaults as the server (settings are read-only here; the Passes screen sends the patch). */
const strList = (a) => (Array.isArray(a) ? a.filter((x) => typeof x === 'string') : [])
function readPasses(p) {
  const f = p?.full || {}
  const l = p?.limited || {}
  return {
    full: {
      enabled: f.enabled === true, fee: Number.isFinite(Number(f.fee)) ? Number(f.fee) : 0, title: str(f.title) || 'Full Pass',
      lines: strList(f.lines), note: str(f.note), salesOpen: f.salesOpen === true,
      opensAt: f.opensAt || null, closesAt: f.closesAt || null, capacity: Number.isFinite(Number(f.capacity)) && Number(f.capacity) > 0 ? Number(f.capacity) : null,
    },
    limited: { enabled: l.enabled !== false, title: str(l.title) || 'Limited Pass', lines: strList(l.lines), note: str(l.note) },
  }
}
const readOffers = (o) => ({
  mode: ['first_n', 'lucky_draw'].includes(o?.mode) ? o.mode : 'off',
  firstN: Number.isFinite(Number(o?.firstN)) && Number(o?.firstN) > 0 ? Number(o.firstN) : 1000,
  visibleToPublic: o?.visibleToPublic === true,
  publicText: str(o?.publicText),
})

export function readSettings(res) {
  const raw = res?.data?.settings ?? res?.data ?? {}
  const portals = {}
  PORTALS.forEach(({ key }) => { portals[key] = readPortal(raw.portals?.[key]) })
  return {
    portals,
    fest: {
      title: str(raw.fest?.title),
      startAt: raw.fest?.startAt || raw.festStartAt || null,
      endAt: raw.fest?.endAt || raw.festEndAt || null,
      venue: str(raw.fest?.venue ?? raw.venue),
      datesText: str(raw.fest?.datesText ?? raw.datesText),
    },
    contact: { email: str(raw.contact?.email), phone: str(raw.contact?.phone), whatsapp: str(raw.contact?.whatsapp) },
    socials: {
      facebook: str(raw.socials?.facebook), instagram: str(raw.socials?.instagram),
      youtube: str(raw.socials?.youtube), linkedin: str(raw.socials?.linkedin),
    },
    selection: { crdr: toCount(raw.selection?.crdr), club: toCount(raw.selection?.club) },
    passes: readPasses(raw.passes),
    offers: readOffers(raw.offers),
    paymentMode: ['manual', 'gateway', 'both'].includes(raw.payments?.activeMode) ? raw.payments.activeMode : 'off',
    payments: raw.payments || {},
    certificate: {
      templateUrl: str(raw.certificate?.templateUrl),
      nameX: num(raw.certificate?.nameX, 50), nameY: num(raw.certificate?.nameY, 55), fontSize: num(raw.certificate?.fontSize, 32),
      color: /^#[0-9a-fA-F]{6}$/.test(raw.certificate?.color || '') ? raw.certificate.color : '#000000',
      idX: num(raw.certificate?.idX, 50), idY: num(raw.certificate?.idY, 95),
    },
  }
}

/* Selection target: a whole number 0 to 10000 (the API refuses anything else). 0 = no target. */
const num = (v, d) => (Number.isFinite(Number(v)) && v !== null && v !== '' && v !== undefined ? Number(v) : d)
const toCount = (v) => (Number.isInteger(Number(v)) && Number(v) >= 0 ? Number(v) : 0)

export function buildSettingsPatch({ fest, contact, socials, selection }) {
  return {
    ...(selection ? { selection: { crdr: Number(selection.crdr), club: Number(selection.club) } } : {}),
    fest: { startAt: fest.startAt, endAt: fest.endAt, venue: fest.venue.trim(), datesText: fest.datesText.trim() },
    contact: { email: contact.email.trim(), phone: contact.phone.trim(), whatsapp: contact.whatsapp.trim() },
    socials: {
      facebook: socials.facebook.trim(), instagram: socials.instagram.trim(),
      youtube: socials.youtube.trim(), linkedin: socials.linkedin.trim(),
    },
  }
}

/* GET /api/portals (public): { data: { crdr: { state, opensAt, closesAt, message }, ... } } */
export function readPublicPortals(res) {
  const d = res?.data?.portals ?? res?.data ?? {}
  const out = {}
  PORTALS.forEach(({ key }) => {
    const p = d[key] || {}
    const state = p.state ?? p.effective ?? p.effectiveState ?? p.status
    out[key] = ['open', 'closed', 'coming_soon'].includes(state) ? state : null
  })
  return out
}
