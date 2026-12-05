import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { CATEGORIES, CLASS_NOTE, teamLabel, modeLabel } from '../data/events.js'
import { useAuth } from '../lib/AuthContext.jsx'
import { setPending } from '../lib/pending.js'

const catByKey = Object.fromEntries(CATEGORIES.map((c) => [c.key, c]))

function Row({ label, children }) {
  if (!children || (Array.isArray(children) && !children.length)) return null
  return <div className="ev__row"><dt>{label}</dt><dd>{children}</dd></div>
}

const Paras = ({ items }) => (Array.isArray(items) ? items : [items]).map((t) => <p key={t}>{t}</p>)

function Cats({ keys }) {
  return (
    <ul className="catlist">
      {keys.map((k) => <li key={k}><b>{catByKey[k].label}</b> {catByKey[k].range}</li>)}
    </ul>
  )
}

/* live: the matching sub-segment from the API (or undefined). loaded: whether the API answered. */
function Cta({ e, live, loaded, onRegister }) {
  if (e.reg === 'invite') return <p className="ev__note"><b>By invitation.</b> No web registration for this event.</p>
  if (e.reg === 'onspot') return <p className="ev__note"><b>On-spot registration.</b> Nothing to register in advance.</p>
  if (!loaded) return <p className="ev__note muted">Checking registration status</p>
  if (!live) return <p className="ev__note"><b>Registration opens soon.</b> Create your account now so you are ready.</p>
  if (!live.registrationOpen) return <p className="ev__note"><b>Registration is closed</b> for this event.</p>
  return <button type="button" className="btn btn--sm" onClick={onRegister}>Register for this event</button>
}

export default function EventInfo({ event: e, live, loaded, openByDefault }) {
  const [open, setOpen] = useState(Boolean(openByDefault))
  const ref = useRef(null)
  const navigate = useNavigate()
  const { firebaseUser } = useAuth()
  const fee = live ? (live.registrationFee > 0 ? `${live.registrationFee} BDT` : 'Free') : ''

  useEffect(() => { if (openByDefault) setOpen(true) }, [openByDefault])

  const register = () => {
    setPending(live._id)
    navigate(firebaseUser ? '/dashboard' : '/signup')
  }

  return (
    <li className={`ev${open ? ' is-open' : ''}`} id={e.id} ref={ref}>
      {e.sub && <p className="ev__eyebrow">{e.sub}</p>}
      <h3 className="ev__name">{e.name}</h3>
      <ul className="badges" aria-label="Event facts">
        <li className={`tag tag--${e.team.solo ? 'solo' : 'group'}`}>{teamLabel(e.team)}</li>
        <li className={`tag tag--${e.mode}`}>{modeLabel(e.mode)}</li>
        {fee && <li className="tag tag--fee">{fee}</li>}
      </ul>
      {e.categories.length > 0 && (
        <p className="ev__cats">{e.categories.length === 4 ? 'All categories' : e.categories.map((k) => catByKey[k].label).join(', ')}</p>
      )}
      <p className={`ev__about${open ? '' : ' clamp'}`}>{e.about}</p>

      <button type="button" className="ev__toggle" aria-expanded={open} aria-controls={`${e.id}-more`} onClick={() => setOpen((v) => !v)}>
        {open ? 'Hide details' : 'Show details'}
      </button>

      {open && (
        <dl className="ev__more" id={`${e.id}-more`}>
          {e.notice && <div className="ev__alert">{e.notice}</div>}
          <Row label="Participation">{teamLabel(e.team)}{e.team.scope ? `. Maximum ${e.team.max} members per team from the ${e.team.scope}.` : e.team.max ? `. Maximum ${e.team.max} members per team.` : e.team.exact ? `. ${e.team.exact} members per team.` : ''}</Row>
          <Row label="Mode and rounds">{e.rounds}</Row>
          <Row label="Language">{e.language}</Row>
          <Row label={`Categories (${CLASS_NOTE})`}>{e.categories.length ? <Cats keys={e.categories} /> : null}</Row>
          <Row label="Tracks">
            {e.tracks && (
              <ul className="tracks">
                {e.tracks.map((t) => (
                  <li key={t.name}><b>{t.name}</b> <span className="muted">{t.cats.map((k) => catByKey[k].label).join(', ')}</span><br /><span className="muted">{t.note}</span></li>
                ))}
              </ul>
            )}
          </Row>
          <Row label="Syllabus">{e.syllabus && <ul className="bullets">{e.syllabus.map((s) => <li key={s}>{s}</li>)}</ul>}</Row>
          <Row label="Submission process">{e.submission && <Paras items={e.submission} />}</Row>
          <Row label="Submission deadline">{e.deadline}</Row>
          <Row label="What you may bring">{e.bring}</Row>
          <Row label="What is prohibited">{e.prohibited}</Row>
          <Row label="What may be provided">{e.provided}</Row>
          <Row label="Judging criteria">{e.judging}</Row>
          <Row label="Rules">{e.rules.length ? <ul className="bullets">{e.rules.map((r) => <li key={r}>{r}</li>)}</ul> : null}</Row>
        </dl>
      )}

      <div className="ev__cta">
        <Cta e={e} live={live} loaded={loaded} onRegister={register} />
        {e.submit === 'portal' && live?.registrationOpen && <p className="muted ev__small">After registering, submit your link from the Submissions tab of your <Link to="/dashboard">dashboard</Link>.</p>}
      </div>
    </li>
  )
}
