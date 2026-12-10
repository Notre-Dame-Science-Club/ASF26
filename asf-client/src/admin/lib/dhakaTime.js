/*
  Asia/Dhaka is UTC+06:00 all year (no daylight saving). The admin panel shows and edits every
  date in Bangladesh time no matter what time zone the admin's computer is set to.
  Stored values are UTC ISO strings. <input type="datetime-local"> values look like 2027-03-18T10:00.
*/
const OFFSET_MS = 6 * 60 * 60 * 1000
const INPUT_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/

export function isoToDhakaInput(iso) {
  if (!iso) return ''
  const t = new Date(iso).getTime()
  if (Number.isNaN(t)) return ''
  return new Date(t + OFFSET_MS).toISOString().slice(0, 16)
}

export function dhakaInputToIso(value) {
  if (!value || !INPUT_RE.test(value)) return null
  const t = Date.parse(`${value}:00.000Z`)
  if (Number.isNaN(t)) return null
  return new Date(t - OFFSET_MS).toISOString()
}

export const nowDhakaInput = () => isoToDhakaInput(new Date().toISOString())

export function fmtDhakaDateTime(iso) {
  if (!iso) return ''
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  return d.toLocaleString('en-GB', { timeZone: 'Asia/Dhaka', day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit', hour12: true })
}
