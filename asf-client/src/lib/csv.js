/* Step 13: a small CSV reader for the club bulk tool (comma separated, quotes, CRLF, BOM). No library. */

export const BULK_COLUMNS = ['name', 'email', 'phone', 'class', 'gender', 'institution', 'division', 'district', 'events']
export const BULK_MAX_ROWS = 500

export function parseCsv(text) {
  const src = String(text || '').replace(/^\uFEFF/, '')
  const rows = []
  let row = []
  let cell = ''
  let quoted = false
  for (let i = 0; i < src.length; i++) {
    const ch = src[i]
    if (quoted) {
      if (ch === '"' && src[i + 1] === '"') { cell += '"'; i++ }
      else if (ch === '"') quoted = false
      else cell += ch
    } else if (ch === '"') quoted = true
    else if (ch === ',') { row.push(cell); cell = '' }
    else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && src[i + 1] === '\n') i++
      row.push(cell); cell = ''
      rows.push(row); row = []
    } else cell += ch
  }
  if (cell !== '' || row.length) { row.push(cell); rows.push(row) }
  return rows.filter((r) => r.some((c) => c.trim() !== ''))
}

/** Returns { rows } for the API or { error } in plain words. Headers are matched case-insensitively. */
export function csvToBulkRows(text) {
  const table = parseCsv(text)
  if (table.length < 2) return { error: 'The file has no data rows. Use the template and add one student per line.' }
  const header = table[0].map((h) => h.trim().toLowerCase())
  const unknown = header.filter((h) => h && !BULK_COLUMNS.includes(h))
  if (unknown.length) return { error: `Unknown column: ${unknown.slice(0, 3).join(', ')}. Use the template columns exactly.` }
  const missing = BULK_COLUMNS.filter((c) => !header.includes(c))
  if (missing.length) return { error: `Missing column: ${missing.join(', ')}. Use the template columns exactly.` }
  const data = table.slice(1)
  if (data.length > BULK_MAX_ROWS) return { error: `At most ${BULK_MAX_ROWS} students per file. Split it into several files.` }
  const rows = data.map((cells) => {
    const out = {}
    BULK_COLUMNS.forEach((c) => { out[c] = String(cells[header.indexOf(c)] ?? '').trim() })
    return out
  })
  return { rows }
}

const q = (v) => (/[",\n\r]/.test(v) ? `"${String(v).replace(/"/g, '""')}"` : v)

export function templateCsv() {
  return `${BULK_COLUMNS.join(',')}\r\n`
}

export function downloadText(filename, text) {
  const url = URL.createObjectURL(new Blob([`\uFEFF${text}`], { type: 'text/csv;charset=utf-8' }))
  const a = Object.assign(document.createElement('a'), { href: url, download: filename })
  document.body.appendChild(a); a.click(); a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export { q as csvQuote }
