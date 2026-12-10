import { useEffect, useState } from 'react'
import { getMyCredits, downloadMyCertificate, getAnnouncements } from '../../lib/api.js'

const when = (d) => (d ? new Date(d).toLocaleDateString() : '')

function useCopy() {
  const [copied, setCopied] = useState('')
  const copy = async (text, key) => {
    try { await navigator.clipboard.writeText(text); setCopied(key); setTimeout(() => setCopied(''), 1800) } catch { /* clipboard blocked */ }
  }
  return [copied, copy]
}

/* Promo code with Copy, the share link and the two numbers (signed up, credited). */
export function PromoCard({ promo }) {
  const [copied, copy] = useCopy()
  return (
    <section className="panel" aria-labelledby="pm-h">
      <p className="kicker">Your promo code</p>
      <h2 className="h3" id="pm-h">Share it with students</h2>
      <p className="idbox"><b>{promo.code}</b></p>
      <p className="muted">{promo.isActive ? 'Active.' : 'Switched off by the organizers: it no longer accepts new sign-ups.'} Students enter it on their profile, or open your share link.</p>
      <div className="row">
        <button type="button" className="btn btn--ghost btn--sm" onClick={() => copy(promo.code, 'code')}>{copied === 'code' ? 'Copied' : 'Copy code'}</button>
        <button type="button" className="btn btn--ghost btn--sm" onClick={() => copy(promo.shareLink, 'link')}>{copied === 'link' ? 'Copied' : 'Copy share link'}</button>
      </div>
      <p className="muted" style={{ overflowWrap: 'anywhere' }}>{promo.shareLink}</p>
      <div className="stats stats--inline" aria-label="Your numbers">
        <div><b>{promo.signedUp}</b><span>Signed up with your code</span></div>
        <div><b>{promo.credited}</b><span>Credited (confirmed registration)</span></div>
      </div>
      <p className="muted">A student counts as one credit once they have at least one confirmed registration. Credits are never promised as rewards.</p>
    </section>
  )
}

/* Credited participants: name, institution, class and date only. Never contact details. */
export function CreditsList({ portal }) {
  const [page, setPage] = useState(1)
  const [data, setData] = useState(null)
  const [err, setErr] = useState('')
  useEffect(() => {
    let live = true
    setErr('')
    getMyCredits(portal, page).then((r) => live && setData(r.data)).catch((e) => live && setErr(e.message))
    return () => { live = false }
  }, [portal, page])
  const pages = data ? Math.max(1, Math.ceil(data.total / (data.limit || 20))) : 1
  return (
    <section aria-labelledby="cr-h">
      <h2 className="h3" id="cr-h">Participants credited to you</h2>
      {err && <p className="err" role="alert">{err}</p>}
      {!data && !err && <p className="panel muted" role="status">Loading</p>}
      {data && (data.items.length ? (
        <>
          <ul className="notices">
            {data.items.map((c, i) => (
              <li key={`${page}-${i}`} className="notice">
                <div><b>{c.name}</b></div>
                <p className="muted">{c.institution} · {c.studentClass} · {when(c.date)}</p>
              </li>
            ))}
          </ul>
          {pages > 1 && (
            <div className="row">
              <button type="button" className="btn btn--ghost btn--sm" disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</button>
              <span className="muted">Page {page} of {pages}</span>
              <button type="button" className="btn btn--ghost btn--sm" disabled={page >= pages} onClick={() => setPage(page + 1)}>Next</button>
            </div>
          )}
        </>
      ) : <p className="panel muted">No credited participants yet. A credit appears after a student who used your code has a confirmed registration.</p>)}
    </section>
  )
}

/* Recognition set by the admin, and the certificate download (only when issued). */
export function RecognitionCard({ block, portal }) {
  const r = block.recognition || {}
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const rows = [['Certificate', r.certificateIssued ? 'Issued' : 'Not issued yet'], ['Festival T-shirt', r.tshirt ? 'Yes' : 'Not yet'], ['Social media shout-out', r.shoutout ? 'Yes' : 'Not yet']]
  async function download() {
    setErr(''); setBusy(true)
    try { await downloadMyCertificate(portal) } catch (x) { setErr(x.message) }
    setBusy(false)
  }
  return (
    <section className="panel" aria-labelledby="rc-h">
      <h2 className="h3" id="rc-h">Recognition</h2>
      <dl className="review">{rows.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
      {r.note && <p>{r.note}</p>}
      {block.certificateAvailable && <div className="row"><button type="button" className="btn btn--sm" disabled={busy} onClick={download}>{busy ? 'Preparing' : 'Download certificate (PDF)'}</button></div>}
      {err && <p className="err" role="alert">{err}</p>}
      <p className="muted">Additional recognition is performance-based and is not guaranteed.</p>
    </section>
  )
}

export function PromoterAnnouncements() {
  const [news, setNews] = useState([])
  useEffect(() => { getAnnouncements().then((r) => setNews(r.data || [])).catch(() => {}) }, [])
  if (!news.length) return null
  return (
    <section aria-labelledby="an-h">
      <h2 className="h3" id="an-h">Announcements</h2>
      <ul className="notices">{news.map((a) => <li key={a._id} className="notice"><b>{a.title}</b><p>{a.content}</p><p className="muted">{when(a.publishedAt)}</p></li>)}</ul>
    </section>
  )
}
