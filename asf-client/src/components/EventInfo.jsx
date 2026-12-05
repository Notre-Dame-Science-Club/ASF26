import { Link, useNavigate } from 'react-router-dom'
import { CATEGORIES, teamLabel, modeLabel, feeLabel } from '../data/events.js'
import { useAuth } from '../lib/AuthContext.jsx'
import { setPending } from '../lib/pending.js'

export const catByKey = Object.fromEntries(CATEGORIES.map((c) => [c.key, c]))

export function Row({ label, children }) {
  if (!children || (Array.isArray(children) && !children.length)) return null
  return <div className="ev__row"><dt>{label}</dt><dd>{children}</dd></div>
}

export const Paras = ({ items }) => (Array.isArray(items) ? items : [items]).map((t) => <p key={t}>{t}</p>)

export function Cats({ keys }) {
  return (
    <ul className="catlist">
      {keys.map((k) => <li key={k}><b>{catByKey[k].label}</b> {catByKey[k].range}</li>)}
    </ul>
  )
}

/* live: the matching sub-segment from the API (or undefined). loaded: whether the API answered. */
export function Cta({ e, live, loaded, onRegister }) {
  if (e.reg === 'invite') return <p className="ev__note"><b>By invitation.</b> No web registration for this event.</p>
  if (e.reg === 'onspot') return <p className="ev__note"><b>On-spot registration.</b> Nothing to register in advance.</p>
  if (!loaded) return <p className="ev__note muted">Checking registration status</p>
  if (!live) return <p className="ev__note"><b>Registration opens soon.</b> Create your account now so you are ready.</p>
  if (!live.registrationOpen) return <p className="ev__note"><b>Registration is closed</b> for this event.</p>
  return <button type="button" className="btn btn--sm" onClick={onRegister}>Register for this event</button>
}

/* A short card. "Show details" opens the event's own page. */
export default function EventInfo({ event: e, live, loaded }) {
  const navigate = useNavigate()
  const { firebaseUser } = useAuth()
  const fee = feeLabel(live ? live.registrationFee : e.fee)

  const register = () => {
    setPending(live._id)
    navigate(firebaseUser ? '/dashboard' : '/signup')
  }

  return (
    <li className="ev" id={e.id}>
      {e.sub && <p className="ev__eyebrow">{e.sub}</p>}
      <h3 className="ev__name"><Link to={`/events/${e.id}`} className="ev__link">{e.name}</Link></h3>
      <ul className="badges" aria-label="Event facts">
        <li className={`tag tag--${e.team.solo ? 'solo' : 'group'}`}>{teamLabel(e.team)}</li>
        <li className={`tag tag--${e.mode}`}>{modeLabel(e.mode)}</li>
        <li className="tag tag--fee">{fee}</li>
      </ul>
      {e.categories.length > 0 && (
        <p className="ev__cats">{e.categories.length === 4 ? 'All categories' : e.categories.map((k) => catByKey[k].label).join(', ')}</p>
      )}
      <p className="ev__about clamp">{e.about}</p>
      <Link className="ev__toggle" to={`/events/${e.id}`}>Show details</Link>
      <div className="ev__cta">
        <Cta e={e} live={live} loaded={loaded} onRegister={register} />
      </div>
    </li>
  )
}
