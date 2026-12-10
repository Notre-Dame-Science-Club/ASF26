import { useState } from 'react'
import { REACH_LABEL } from '../../lib/applicationsLogic.js'

export function Thumb({ src, large }) {
  const [bad, setBad] = useState('')
  const cls = `adm-thumb${large ? ' adm-thumb--lg' : ''}`
  if (!src || bad === src) return <span className={cls}>No image</span>
  return <img className={cls} src={src} alt="" loading="lazy" onError={() => setBad(src)} />
}

const label = (k) => k.replace(/([A-Z])/g, ' $1').replace(/^./, (c) => c.toUpperCase())

function value(k, v) {
  if (typeof v === 'boolean') return v ? 'Yes' : 'No'
  const s = String(v)
  if (/^https?:\/\//i.test(s)) return <a href={s} target="_blank" rel="noopener noreferrer">{s}</a>
  if (/phone|whatsapp/i.test(k) && /^01\d{9}$/.test(s)) return <>{s} (<a href={`https://wa.me/88${s}`} target="_blank" rel="noopener noreferrer">WhatsApp</a>)</>
  return k === 'reachBand' ? REACH_LABEL[s] || s : s
}

/* Shows every stored field, so nothing the applicant sent is hidden from the reviewer. */
export function Fields({ app }) {
  const rows = Object.entries({
    applicationCode: app.applicationCode, position: app.type, name: app.name, email: app.email,
    clubName: app.clubName, clubEmail: app.clubEmail, institution: app.institution,
    division: app.division, district: app.district, reachBand: app.reachBand, ...app.profile,
  }).filter(([, v]) => v !== null && v !== undefined && v !== '')
  return <dl className="adm-fields">{rows.map(([k, v]) => <div key={k}><dt>{label(k)}</dt><dd>{value(k, v)}</dd></div>)}</dl>
}
