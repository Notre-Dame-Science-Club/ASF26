import { CRDR_STATUS } from '../../data/crdrContent.js'
import { fmtDhaka } from '../../lib/festTimer.js'

const REACH = { '1-50': '1 to 50 students', '51-100': '51 to 100 students', '101-250': '101 to 250 students', '251+': 'More than 250 students' }
const PROFILE_ROWS = [
  ['phone', 'Phone'], ['whatsapp', 'WhatsApp'], ['facebookUrl', 'Facebook profile'], ['classLevel', 'Class / level'], ['group', 'Group'],
  ['hasVolunteered', 'Volunteer experience'], ['experienceDescription', 'Previous experience'], ['hasEventExperience', 'Festival or competition experience'],
  ['reachBand', 'Students you can reach'], ['promotionPlan', 'Promotion plan'], ['motivation', 'Why you want to be a CR/DR'], ['drParticipationPlan', 'Online Divisional Round plan'],
]
const show = (k, v) => {
  if (typeof v === 'boolean') return v ? 'Yes' : 'No'
  if (k === 'reachBand') return REACH[v] || v
  if (k === 'facebookUrl' && /^https?:\/\//i.test(v)) return <a href={v} target="_blank" rel="noopener noreferrer">{v}</a>
  return String(v)
}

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
      {(app.photoUrl || app.profile) && (
        <div className="appcard__profile">
          <h3 className="h3">Your profile</h3>
          {app.photoUrl && <img className="appcard__photo" src={app.photoUrl} alt={`Photo of ${app.name}`} width="160" height="200" loading="lazy" />}
          <dl className="review">
            <div><dt>Email</dt><dd>{app.email}</dd></div>
            {app.institutionType && <div><dt>Institution type</dt><dd>{app.institutionType}</dd></div>}
            {PROFILE_ROWS.filter(([k]) => app.profile && app.profile[k] !== undefined).map(([k, label]) => <div key={k}><dt>{label}</dt><dd className="appcard__long">{show(k, app.profile[k])}</dd></div>)}
          </dl>
        </div>
      )}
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
