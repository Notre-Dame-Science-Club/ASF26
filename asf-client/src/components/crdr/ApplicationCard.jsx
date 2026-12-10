import { CRDR_STATUS } from '../../data/crdrContent.js'
import { fmtDhaka } from '../../lib/festTimer.js'

// Pending Review > Shortlisted > Approved | Waitlisted | Not selected
const FLOW = ['pending', 'shortlisted']
const END = { approved: 'Approved', waitlisted: 'Waitlisted', rejected: 'Not selected' }

/* The applicant's own application: summary and status timeline. Used on the join page ("already applied") and in /cr-dr/dashboard. */
export default function ApplicationCard({ app, note = true }) {
  const status = app.status
  const steps = [...FLOW.map((k) => [k, CRDR_STATUS[k]]), [END[status] ? status : 'approved', END[status] || 'Approved']]
  const at = status === 'pending' ? 0 : status === 'shortlisted' ? 1 : 2
  return (
    <section className="panel appcard" aria-labelledby="appcard-h">
      <p className="kicker">{app.position === 'dr' ? 'Divisional Representative (DR)' : 'Campus Representative (CR)'}</p>
      <h2 className="h3" id="appcard-h">Your application</h2>
      <dl className="review">
        <div><dt>Application ID</dt><dd><b className="appcard__id">{app.applicationCode}</b></dd></div>
        <div><dt>Name</dt><dd>{app.name}</dd></div>
        <div><dt>Institution</dt><dd>{app.institution}</dd></div>
        <div><dt>{app.position === 'dr' ? 'Division' : 'District'}</dt><dd>{app.position === 'dr' ? `${app.division}, ${app.district}` : app.district}</dd></div>
        {app.submittedAt && <div><dt>Submitted</dt><dd>{fmtDhaka(app.submittedAt)}</dd></div>}
        <div><dt>Status</dt><dd><span className={`badge appcard__badge appcard__badge--${status}`}>{CRDR_STATUS[status] || status}</span></dd></div>
      </dl>
      <ol className="atl" aria-label="Application progress">
        {steps.map(([k, label], i) => (
          <li key={k} className={i < at ? 'done' : i === at ? `now now--${status}` : ''} aria-current={i === at ? 'step' : undefined}><span aria-hidden="true">{i < at ? '\u2713' : i + 1}</span>{label}</li>
        ))}
      </ol>
      {note && status !== 'approved' && status !== 'rejected' && <p className="muted">We will email you at {app.email} when the organizing team reviews your application.</p>}
      {status === 'rejected' && <p className="muted">Thank you for applying. We could not select your application this time.</p>}
    </section>
  )
}
