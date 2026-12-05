import { useEffect } from 'react'
import { Link } from 'react-router-dom'
import { CLUB, FEST, tba, SEGMENTS, ALL_EVENTS } from '../data/site.js'

const TEASERS = [
  { to: '/story', t: 'Story', d: 'How a 1955 club became the festival.' },
  { to: '/events', t: 'Events', d: `${ALL_EVENTS.length} events across ${SEGMENTS.length} segments.` },
  { to: '/how-to-join', t: 'How to join', d: 'From form to participation card.' },
  { to: '/rules', t: 'Rules', d: 'For participants and visitors.' },
  { to: '/faq', t: 'FAQ', d: 'Quick answers before you register.' },
]

// The dots take a new shape for each segment, in order, flipping sides each time.
const SEGMENT_SHAPES = ['atom', 'helix', 'gear']

export default function Home() {
  useEffect(() => { document.title = 'Notre Dame Annual Science Festival' }, [])
  return (
    <>
      <section className="scene hero" id="home" data-shape="logo">
        <div className="wrap hero__in">
          <div className="copy">
            <p className="kicker">{CLUB.name} presents</p>
            <h1 className="hero__title">Annual<br />Science<br />Festival</h1>
            <dl className="facts">
              <div><dt>Date</dt><dd>{tba(FEST.date)}</dd></div>
              <div><dt>Venue</dt><dd>{tba(FEST.venue)}</dd></div>
              <div><dt>Fee</dt><dd>{tba(FEST.fee)}</dd></div>
            </dl>
            <div className="row">
              <Link to="/signup" className="btn">Register now</Link>
              <Link to="/events" className="btn btn--ghost">Start exploring</Link>
            </div>
            <p className="hint">Move your cursor or tap through the dots. Click to set off a reaction.</p>
          </div>
        </div>
      </section>

      <section className="wrap stats" data-shape="dust" aria-label="At a glance">
        <div><b>{CLUB.founded}</b><span>Club founded</span></div>
        <div><b>{SEGMENTS.length}</b><span>Segments</span></div>
        <div><b>{ALL_EVENTS.length}</b><span>Events listed</span></div>
        <div><b>3</b><span>Festival days last year</span></div>
        <p className="note">Segments and events follow last year's festival. The final list will be announced.</p>
      </section>

      <section className="scene flip" data-shape="year">
        <div className="wrap scene__in">
          <div className="copy">
            <h2 className="h2 scene__h">It started in 1955</h2>
            <p>On 18 September 1955, biologist Father R.W. Timm, C.S.C., established the Notre Dame Science Club. It was the country's first science club and the pioneer of the science club movement in Bangladesh.</p>
            <p>Its goal was <q>{CLUB.motto}</q>.</p>
            <div className="row"><Link to="/story" className="btn btn--ghost">Read the story</Link></div>
          </div>
        </div>
      </section>

      {SEGMENTS.map((s, i) => (
        <section key={s.id} className={`scene${i % 2 ? ' flip' : ''}`} data-shape={SEGMENT_SHAPES[i % SEGMENT_SHAPES.length]}>
          <div className="wrap scene__in">
            <div className="copy motto">
              <h2>{s.name}</h2>
              {s.tagline && <p>{s.tagline}</p>}
              {s.sub && <h3 className="scene__sub">{s.sub}</h3>}
              <ul className="tags">
                {s.events.map((e) => <li key={e}><Link to={`/events#${s.id}`}>{e}</Link></li>)}
              </ul>
            </div>
          </div>
        </section>
      ))}

      <section className="wrap section" data-shape="dust">
        <h2 className="h2">Choose your orbit</h2>
        <ul className="teasers">
          {TEASERS.map((t, i) => (
            <li key={t.to}>
              <Link to={t.to} className="teaser">
                <span className="teaser__n">{String(i + 1).padStart(2, '0')}</span>
                <strong>{t.t}</strong><span className="muted">{t.d}</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </>
  )
}