import { CLUB_STATUS } from '../../data/clubContent.js'
import { fmtDhaka } from '../../lib/festTimer.js'

// Pending Review > Shortlisted > Approved | Waitlisted | Not selected (same timeline as the CR/DR card)
const FLOW = ['pending', 'shortlisted']
const END = { approved: 'Approved', waitlisted: 'Waitlisted', rejected: 'Not selected' }

/* The club's own application: summary and status timeline. Used on the join page ("already applied") and in /club/dashboard. */
export default function ClubCard({ app, note = true }) {
  const status = app.status
  const steps = [...FLOW.map((k) => [k, CLUB_STATUS[k]]), [END[status] ? status : 'approved', END[status] || 'Approved']]
  const at = status === 'pending' ? 0 : status === 'shortlisted' ? 1 : 2
  const category = app.clubCategory === 'Other' && app.categoryOther ? `Other: ${app.categoryOther}` : app.clubCategory
  return (
    <section className="panel appcard" aria-labelledby="clubcard-h">
      <p className="kicker">Official Club Partner</p>
      <h2 className="h3" id="clubcard-h">Your application</h2>
      {app.logoUrl && <img className="clubcard__logo" src={app.logoUrl} alt={`${app.clubName || 'Club'} logo`} width="96" height="96" />}
      <dl className="review">
        <div><dt>Application ID</dt><dd><b className="appcard__id">{app.applicationCode}</b></dd></div>
        <div><dt>Club</dt><dd>{app.clubName}</dd></div>
        <div><dt>Institute</dt><dd>{app.institution}</dd></div>
        {category && <div><dt>Category</dt><dd>{category}</dd></div>}
        <div><dt>Representative</dt><dd>{app.representative}{app.designation ? `, ${app.designation}` : ''}</dd></div>
        {app.submittedAt && <div><dt>Submitted</dt><dd>{fmtDhaka(app.submittedAt)}</dd></div>}
        <div><dt>Status</dt><dd><span className={`badge appcard__badge appcard__badge--${status}`}>{CLUB_STATUS[status] || status}</span></dd></div>
      </dl>
      <ol className="atl" aria-label="Application progress">
        {steps.map(([k, label], i) => (
          <li key={k} className={i < at ? 'done' : i === at ? `now now--${status}` : ''} aria-current={i === at ? 'step' : undefined}><span aria-hidden="true">{i < at ? '\u2713' : i + 1}</span>{label}</li>
        ))}
      </ol>
      {note && status !== 'approved' && status !== 'rejected' && <p className="muted">We will email {app.clubEmail || 'your club'} when the organizing team reviews your application.</p>}
      {status === 'rejected' && <p className="muted">Thank you for applying. We could not select your application this time.</p>}
    </section>
  )
}
