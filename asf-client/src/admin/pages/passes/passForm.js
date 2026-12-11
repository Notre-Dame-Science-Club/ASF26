import { dhakaInputToIso, isoToDhakaInput } from '../../lib/dhakaTime.js'

/* Pure helpers for the Passes tab (settings.passes <-> form state <-> PATCH body). Kept free of React so they can be checked in node. */
export const MAX_LINES = 12
export const MAX_LINE_LEN = 120

const linesToText = (a) => (Array.isArray(a) ? a.join('\n') : '')
export const textToLines = (s) => String(s || '').split('\n').map((x) => x.trim()).filter(Boolean)

export function toPassForm(p) {
  return {
    full: {
      enabled: p.full.enabled, fee: String(p.full.fee), title: p.full.title, lines: linesToText(p.full.lines), note: p.full.note,
      salesOpen: p.full.salesOpen, opensAt: isoToDhakaInput(p.full.opensAt), closesAt: isoToDhakaInput(p.full.closesAt),
      capacity: p.full.capacity ? String(p.full.capacity) : '',
    },
    limited: { title: p.limited.title, lines: linesToText(p.limited.lines), note: p.limited.note },
  }
}

export function validatePassForm(f) {
  const e = {}
  const fee = f.full.fee.trim()
  if (!/^\d{1,6}$/.test(fee) || Number(fee) > 100000) e.fee = 'Enter whole taka from 0 to 100000.'
  else if (f.full.enabled && Number(fee) <= 0) e.fee = 'Set a fee above 0 before the Full Pass is enabled.'
  if (!f.full.title.trim()) e.fullTitle = 'Give the pass a name.'
  if (f.full.title.length > 40) e.fullTitle = 'Keep the name under 40 characters.'
  const fullLines = textToLines(f.full.lines)
  if (fullLines.length > MAX_LINES) e.fullLines = `At most ${MAX_LINES} lines.`
  else if (fullLines.some((l) => l.length > MAX_LINE_LEN)) e.fullLines = `Keep each line under ${MAX_LINE_LEN} characters.`
  if (f.full.note.length > 300) e.fullNote = 'Keep the note under 300 characters.'
  const o = dhakaInputToIso(f.full.opensAt)
  const c = dhakaInputToIso(f.full.closesAt)
  if (o && c && Date.parse(c) <= Date.parse(o)) e.closesAt = 'Sales must close after they open.'
  if (f.full.capacity.trim() !== '' && (!/^\d{1,6}$/.test(f.full.capacity.trim()) || Number(f.full.capacity) < 1 || Number(f.full.capacity) > 100000)) e.capacity = 'Leave empty, or a whole number from 1 to 100000.'
  if (!f.limited.title.trim() || f.limited.title.length > 40) e.limitedTitle = 'Give the pass a name of up to 40 characters.'
  const limLines = textToLines(f.limited.lines)
  if (limLines.length > MAX_LINES) e.limitedLines = `At most ${MAX_LINES} lines.`
  else if (limLines.some((l) => l.length > MAX_LINE_LEN)) e.limitedLines = `Keep each line under ${MAX_LINE_LEN} characters.`
  if (f.limited.note.length > 300) e.limitedNote = 'Keep the note under 300 characters.'
  return e
}

export function toPassPatch(f) {
  return {
    passes: {
      full: {
        enabled: f.full.enabled, fee: Number(f.full.fee), title: f.full.title.trim(), lines: textToLines(f.full.lines), note: f.full.note.trim(),
        salesOpen: f.full.salesOpen, opensAt: dhakaInputToIso(f.full.opensAt), closesAt: dhakaInputToIso(f.full.closesAt),
        capacity: f.full.capacity.trim() === '' ? null : Number(f.full.capacity),
      },
      // The Limited Pass is always on: a person without a Full Pass is Limited. Only its text is editable.
      limited: { title: f.limited.title.trim(), lines: textToLines(f.limited.lines), note: f.limited.note.trim() },
    },
  }
}
