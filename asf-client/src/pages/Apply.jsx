import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import PageHead from '../components/PageHead.jsx'
import { useAuth } from '../lib/AuthContext.jsx'
import { createApplication, getMyApplications } from '../lib/api.js'
import { PROMOTER_TYPES } from '../data/site.js'

const label = (v) => PROMOTER_TYPES.find((t) => t.value === v)?.label || v
const STATUS = { pending: 'Waiting for review', approved: 'Approved. Your promo code is in your dashboard.', rejected: 'Not selected this time.' }

export default function Apply() {
  const { profile } = useAuth()
  const [type, setType] = useState('')
  const [f, setF] = useState({ area: '', why: '', experience: '', link: '', clubName: '', clubLink: '', members: '' })
  const [apps, setApps] = useState([])
  const [loaded, setLoaded] = useState(false)
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const [sent, setSent] = useState(false)
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value })
  const club = type === 'club_partner'
  const open = apps.find((a) => a.applicationType === type && a.applicationStatus !== 'rejected')

  const load = () => getMyApplications().then((r) => setApps(r.data || [])).catch((e) => setErr(e.message)).finally(() => setLoaded(true))
  useEffect(() => { load() }, [])

  async function submit(e) {
    e.preventDefault(); setErr('')
    if (!type) return setErr('Choose what you are applying as.')
    if (open) return setErr(`You already have a ${open.applicationStatus} ${label(type)} application.`)
    const formResponses = {
      institution: profile.institution?.name || '', class: profile.studentClass, phone: profile.phone,
      why: f.why.trim(), experience: f.experience.trim(), profileLink: f.link.trim(),
      ...(club ? { clubName: f.clubName.trim(), clubLink: f.clubLink.trim(), approxMembers: f.members } : { area: f.area.trim() }),
    }
    setBusy(true)
    try { await createApplication({ name: profile.name, applicationType: type, formResponses }); setSent(true); await load() }
    catch (x) { setErr(x.message) }
    setBusy(false)
  }

  return (
    <>
      <PageHead kicker="Join the team" title="CR, DR and club partners"
        lede="Bring your campus or club to the festival. Approved applicants get a personal dashboard and a promo code. Participants who enter your code when they register count as your credits." />
      <section className="wrap narrow">
        <div className="panel">
          <h2 className="h3">What you get</h2>
          <ul className="ticks">
            <li>A promo code that credits you for every participant you bring.</li>
            <li>Your own dashboard to see who registered with your code.</li>
            <li>Your selection result delivered by the organizers.</li>
          </ul>
        </div>

        {loaded && apps.length > 0 && (
          <div className="panel">
            <h2 className="h3">Your applications</h2>
            <ul className="notices">
              {apps.map((a) => (
                <li key={a._id} className="notice">
                  <div><b>{label(a.applicationType)}</b><span className="muted"> · {new Date(a.createdAt).toLocaleDateString()}</span></div>
                  <p className={`badge badge--${a.applicationStatus === 'approved' ? 'confirmed' : a.applicationStatus}`}>{a.applicationStatus}</p>
                  <p className="muted">{STATUS[a.applicationStatus]}</p>
                </li>
              ))}
            </ul>
            {apps.some((a) => a.applicationStatus === 'approved') && <div className="row"><Link to="/dashboard" className="btn btn--sm">Open dashboard</Link></div>}
          </div>
        )}

        {sent ? (
          <div className="panel" aria-live="polite">
            <h2 className="h3">Application sent</h2>
            <p className="muted">The organizers will review it and let you know. Watch the Messages tab in your dashboard.</p>
            <div className="row"><button type="button" className="btn btn--ghost btn--sm" onClick={() => setSent(false)}>Apply as something else</button></div>
          </div>
        ) : (
          <form className="panel form" onSubmit={submit}>
            <h2 className="h3">Apply</h2>
            <p className="muted">Applying as <b>{profile.name}</b> from {profile.institution?.name || 'your institution'}. These details come from your profile.</p>
            <label>I am applying as
              <select value={type} onChange={(e) => setType(e.target.value)} required>
                <option value="">Choose</option>
                {PROMOTER_TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
              </select>
            </label>
            {type && (<>
              {club ? (<>
                <label>Club name<input value={f.clubName} onChange={set('clubName')} required /></label>
                <div className="grid2">
                  <label>Club Facebook page or website<input type="url" value={f.clubLink} onChange={set('clubLink')} placeholder="https://" /></label>
                  <label>Approximate number of members<input type="number" min="1" value={f.members} onChange={set('members')} /></label>
                </div>
              </>) : (
                <label>Campus or area you will represent<input value={f.area} onChange={set('area')} required /></label>
              )}
              <label>Why do you want to join?<textarea rows={4} value={f.why} onChange={set('why')} required /></label>
              <label>Relevant experience (optional)<textarea rows={3} value={f.experience} onChange={set('experience')} /></label>
              <label>Your Facebook profile link (optional)<input type="url" value={f.link} onChange={set('link')} placeholder="https://" /></label>
            </>)}
            {open && <p className="muted">You already have a {open.applicationStatus} {label(type)} application.</p>}
            {err && <p className="err" role="alert">{err}</p>}
            <div className="row"><button className="btn" disabled={busy || Boolean(open)}>Send application</button></div>
          </form>
        )}
      </section>
    </>
  )
}
