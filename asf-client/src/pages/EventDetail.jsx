import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import SegmentLogo from '../components/SegmentLogo.jsx'
import { Row, Paras, Cats, Cta, catByKey } from '../components/EventInfo.jsx'
import { SEGMENTS, CLASS_NOTE, teamLabel, teamSizeText, modeLabel, matchKey } from '../data/events.js'
import { FEST_TITLE, tba } from '../data/site.js'
import { getSegments } from '../lib/api.js'
import { useAuth } from '../lib/AuthContext.jsx'
import { setPending } from '../lib/pending.js'

export default function EventDetail() {
  const { eventId } = useParams()
  const navigate = useNavigate()
  const { firebaseUser } = useAuth()
  const segIndex = SEGMENTS.findIndex((s) => s.events.some((x) => x.id === eventId))
  const seg = SEGMENTS[segIndex]
  const e = seg?.events.find((x) => x.id === eventId)
  const [live, setLive] = useState(undefined)
  const [loaded, setLoaded] = useState(false)

  useEffect(() => { document.title = e ? `${e.name} | ${FEST_TITLE}` : FEST_TITLE }, [e])

  // Live registration state (fee, open or closed) comes from the backend. The page text never depends on it.
  useEffect(() => {
    if (!e) return undefined
    let on = true
    setLive(undefined); setLoaded(false)
    getSegments()
      .then((r) => {
        if (!on) return
        for (const sg of r.data || []) for (const sub of sg.subSegments || []) if (matchKey(sub.name) === matchKey(e.name)) setLive(sub)
      })
      .catch(() => {})
      .finally(() => { if (on) setLoaded(true) })
    return () => { on = false }
  }, [e])

  if (!e) {
    return (
      <section className="wrap evp">
        <Link to="/events" className="evp__back"><span aria-hidden="true">←</span> Back to events</Link>
        <h1 className="evp__title">Event not found</h1>
        <p className="lede">We could not find this event. Pick one from the events page.</p>
        <div className="row"><Link to="/events" className="btn">See all events</Link></div>
      </section>
    )
  }

  const register = () => {
    setPending(live._id)
    navigate(firebaseUser ? '/dashboard' : '/signup')
  }
  const fee = live ? (live.registrationFee > 0 ? `${live.registrationFee} BDT` : 'Free') : tba('')
  const prize = e.prize || {}
  const goRules = () => document.getElementById('rules')?.scrollIntoView({ behavior: 'smooth' })
  const siblings = seg.events.filter((x) => x.id !== e.id)

  return (
    <>
      <section className="wrap evp">
        <Link to={`/events#${seg.id}`} className="evp__back"><span aria-hidden="true">←</span> Back</Link>

        <div className="evp__hero">
          <div className="evp__visual">
            <SegmentLogo segment={seg} number={segIndex + 1} size="xl" />
            <p className="evp__seg">{seg.name}</p>
          </div>

          <div className="evp__info">
            <p className="kicker">{seg.name}{e.sub ? ` · ${e.sub}` : ''}</p>
            <h1 className="evp__title">{e.name}</h1>

            <ul className="evp__pills" aria-label="Event facts">
              <li className={`evp__pill evp__pill--${e.mode}`}>{modeLabel(e.mode)}</li>
              <li className="evp__pill">{teamLabel(e.team)}</li>
              {e.categories.length > 0 && <li className="evp__pill">{e.categories.length === 4 ? 'All categories' : e.categories.map((k) => catByKey[k].label).join(', ')}</li>}
            </ul>

            <div className="evp__prize" aria-label="Prize">
              <span className="evp__prize-l">Prize <b>BDT</b></span>
              <span><i>1st</i>{tba(prize.first)}</span>
              <span><i>2nd</i>{tba(prize.second)}</span>
              <span><i>3rd</i>{tba(prize.third)}</span>
            </div>

            <p className="evp__fee"><i>Fee</i> <b>{fee}</b></p>

            <div className="evp__actions">
              <Cta e={e} live={live} loaded={loaded} onRegister={register} />
              <button type="button" className="btn btn--ghost" onClick={goRules}>Rules <span aria-hidden="true">↓</span></button>
            </div>
            {e.submit === 'portal' && live?.registrationOpen && <p className="muted ev__small">After registering, submit your link from the Submissions tab of your <Link to="/dashboard">dashboard</Link>.</p>}
          </div>
        </div>
      </section>

      <section className="wrap evp__sec" aria-labelledby="about-h">
        <h2 className="h2 evp__h" id="about-h">About event</h2>
        {e.notice && <div className="ev__alert">{e.notice}</div>}
        <p className="evp__about">{e.about}</p>
      </section>

      <section className="wrap evp__sec" aria-labelledby="details-h">
        <h2 className="h2 evp__h" id="details-h">Event details</h2>
        <dl className="ev__more evp__dl">
          <Row label="Participation">{teamLabel(e.team)}{teamSizeText(e.team)}</Row>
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
        </dl>
        {seg.policy && <div className="panel ev__policy"><h3 className="h3">General materials policy</h3><p className="muted">{seg.policy}</p></div>}
      </section>

      <section className="wrap evp__sec" id="rules" aria-labelledby="rules-h">
        <h2 className="h2 evp__h" id="rules-h">Rules and regulations</h2>
        {e.rules.length > 0
          ? <ul className="bullets evp__rules">{e.rules.map((r) => <li key={r}>{r}</li>)}</ul>
          : <p className="muted">No extra rules for this event. Everything above applies, and all participants must follow the decisions of the Notre Dame Science Club authority.</p>}
      </section>

      {siblings.length > 0 && (
        <section className="wrap evp__sec" aria-labelledby="more-h">
          <h2 className="h2 evp__h" id="more-h">More in {seg.name}</h2>
          <ul className="tags">
            {siblings.map((x) => <li key={x.id}><Link to={`/events/${x.id}`}>{x.name}</Link></li>)}
          </ul>
        </section>
      )}
    </>
  )
}
