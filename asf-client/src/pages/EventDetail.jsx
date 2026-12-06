import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import SegmentLogo from '../components/SegmentLogo.jsx'
import { Row, Paras, Cta, catByKey } from '../components/EventInfo.jsx'
import { SEGMENTS, CATEGORIES, CLASS_NOTE, teamLabel, teamSizeText, modeLabel, feeLabel, prizeLabel, matchKey } from '../data/events.js'
import { FEST_TITLE } from '../data/site.js'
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
        <Link to="/segments" className="evp__back"><span aria-hidden="true">←</span> Back to segments</Link>
        <h1 className="evp__title">Event not found</h1>
        <p className="lede">We could not find this event. Pick one from the Segments page.</p>
        <div className="row"><Link to="/segments" className="btn">See all segments</Link></div>
      </section>
    )
  }

  const register = () => {
    setPending(live._id)
    navigate(firebaseUser ? '/dashboard' : '/signup')
  }
  const fee = feeLabel(live ? live.registrationFee : e.fee)
  const cats = CATEGORIES.filter((c) => e.categories.includes(c.key))
  const goRules = () => document.getElementById('rules')?.scrollIntoView({ behavior: 'smooth' })

  return (
    <>
      <section className="wrap evp">
        <Link to={`/segments#${seg.id}`} className="evp__back"><span aria-hidden="true">←</span> Back</Link>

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
            </ul>

            {cats.length > 0 && (
              <div className="evp__cats" aria-label={`Categories, ${CLASS_NOTE}`}>
                <p className="evp__cats-t">Categories <span className="muted">({CLASS_NOTE})</span></p>
                <ul>{cats.map((c) => <li key={c.key}><b>{c.label}</b><span>{c.range}</span></li>)}</ul>
              </div>
            )}

            <p className="evp__fee"><i>Fee</i> <b>{fee}</b></p>
            <p className="evp__prize muted">{prizeLabel(e.prize)}</p>

            <div className="evp__actions">
              <Cta e={e} live={live} loaded={loaded} onRegister={register} />
              {e.rules.length > 0 && <button type="button" className="btn btn--ghost" onClick={goRules}>Rules <span aria-hidden="true">↓</span></button>}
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

      {e.rules.length > 0 && (
        <section className="wrap evp__sec" id="rules" aria-labelledby="rules-h">
          <h2 className="h2 evp__h" id="rules-h">Rules and regulations</h2>
          <ul className="bullets evp__rules">{e.rules.map((r) => <li key={r}>{r}</li>)}</ul>
        </section>
      )}
    </>
  )
}
