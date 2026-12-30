import { Link } from 'react-router-dom'
import { ALL_CATEGORIES, teamLabel, modeLabel, feeLabel } from '../data/events.js'
import useRegister from '../lib/useRegister.js'

export const catByKey = Object.fromEntries(ALL_CATEGORIES.map((c) => [c.key, c]))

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
const REASON_TEXT = {
  portal_soon: ['Registration will start soon.', 'Create your account when the participant portal opens.'],
  portal_closed: ['Registration is closed.', ''],
  event_closed: ['Registration is closed for this event.', ''],
  full: ['This event is full.', ''],
  invite: ['By invitation.', 'No web registration for this event.'],
  onspot: ['On-spot registration.', 'Nothing to register in advance.'],
  group: ['Choose a track.', 'Each track is registered separately.'],
}

export function Cta({ e, live, loaded, onRegister }) {
  if (e.reg === 'invite') return <p className="ev__note"><b>By invitation.</b> No web registration for this event.</p>
  if (e.reg === 'onspot') return <p className="ev__note"><b>On-spot registration.</b> Nothing to register in advance.</p>
  if (!loaded) return <p className="ev__note muted">Checking registration status</p>
  if (!live) return <p className="ev__note"><b>Registration opens soon.</b> Create your account now so you are ready.</p>
  if (!live.registrationOpen) {
    const [head, tail] = REASON_TEXT[live.registrationReason] || REASON_TEXT.event_closed
    // A window that has not started yet reads better with its date than a bare "closed".
    const start = live.registrationReason === 'event_closed' && live.registrationStart && new Date(live.registrationStart) > new Date()
    if (start) return <p className="ev__note"><b>Registration opens on {new Date(live.registrationStart).toLocaleDateString('en-GB', { timeZone: 'Asia/Dhaka', day: 'numeric', month: 'long', year: 'numeric' })}.</b></p>
    return <p className="ev__note"><b>{head}</b>{tail ? ` ${tail}` : ''}</p>
  }
  return <button type="button" className="btn btn--sm" onClick={onRegister}>Register for this event</button>
}

/* A short card. "Show details" opens the event's own page. */
export default function EventInfo({ event: e, live, loaded }) {
  const fee = feeLabel(live ? live.registrationFee : e.fee, e)
  const register = useRegister(live)

  return (
    <li className="ev" id={e.id}>
      {e.imageUrl && <img className="af-event-photo" src={e.imageUrl} alt="" loading="lazy" onError={ev=>{ev.currentTarget.hidden=true}} />}
      {e.sub && <p className="ev__eyebrow">{e.sub}</p>}
      <h3 className="ev__name"><Link to={`/events/${e.id}`} className="ev__link">{e.name}</Link></h3>
      <ul className="badges" aria-label="Event facts">
        <li className={`tag tag--${e.team.solo ? 'solo' : 'group'}`}>{teamLabel(e.team)}</li>
        <li className={`tag tag--${e.mode}`}>{modeLabel(e.mode)}</li>
        <li className="tag tag--fee">{fee}</li>
      </ul>
      {e.tracks ? <p className="ev__cats">{e.tracks.length} subject tracks, each with its own categories</p>
        : e.categories.length > 0 && <p className="ev__cats">{e.categories.map((k) => `${catByKey[k].label} ${catByKey[k].range.replace('Class ', '')}`).join(', ')}</p>}
      <p className="ev__about clamp">{e.about}</p>
      <Link className="ev__toggle" to={`/events/${e.id}`}>Show details</Link>
      <div className="ev__cta">
        {e.tracks ? <Link className="btn btn--sm" to={`/events/${e.id}#tracks`}>Choose your tracks</Link>
          : <Cta e={e} live={live} loaded={loaded} onRegister={register} />}
      </div>
    </li>
  )
}

