import { useState } from 'react'
import { PROMOTER_TYPES } from '../data/site.js'

const label = (v) => PROMOTER_TYPES.find((t) => t.value === v)?.label || v
const mask = (email) => email.replace(/^(.{2}).*(@.*)$/, '$1***$2')

export default function PromoterPanel({ codes, records }) {
  const [copied, setCopied] = useState('')
  const copy = async (code) => {
    try { await navigator.clipboard.writeText(code); setCopied(code); setTimeout(() => setCopied(''), 1800) } catch { /* clipboard blocked */ }
  }
  const people = new Set(records.map((r) => r.participantEmail)).size

  return (
    <>
      {codes.length ? (
        <div className="two">
          {codes.map((c) => (
            <div key={c._id} className="panel">
              <p className="kicker">{label(c.referralType)} promo code</p>
              <p className="idbox"><b>{c.code}</b></p>
              <p className="muted">{c.isActive ? 'Active' : 'Switched off by the organizers'}. Participants enter this code in the Promo code box when they register. Each new participant who uses it counts as a credit for you.</p>
              <div className="row"><button type="button" className="btn btn--ghost btn--sm" onClick={() => copy(c.code)}>{copied === c.code ? 'Copied' : 'Copy code'}</button></div>
            </div>
          ))}
        </div>
      ) : <p className="panel muted">Your promo code will appear here once the organizers approve your application.</p>}

      <div className="stats stats--inline" aria-label="Your credits">
        <div><b>{people}</b><span>Participants credited</span></div>
      </div>

      <h2 className="h3">Referrals</h2>
      {records.length ? (
        <ul className="notices">
          {records.map((r) => (
            <li key={r._id} className="notice">
              <div><b>{mask(r.participantEmail)}</b><span className="muted"> · {r.referralCodeId?.code}</span></div>
              <p className="muted">{new Date(r.createdAt).toLocaleDateString()}</p>
            </li>
          ))}
        </ul>
      ) : <p className="panel muted">No one has used your code yet.</p>}
    </>
  )
}
