import { useEffect } from 'react'
import { Link } from 'react-router-dom'
import SegmentLogo from '../components/SegmentLogo.jsx'
import { CLUB, FEST, FEST_TITLE, tba, SEGMENTS, ALL_EVENTS, PROMO_VIDEOS, SPONSORS } from '../data/site.js'

const TEASERS = [
  { to: '/story', t: 'Story', d: 'How a 1955 club became the festival.' },
  { to: '/events', t: 'Events', d: `${ALL_EVENTS.length} events across ${SEGMENTS.length} segments.` },
  { to: '/how-to-join', t: 'How to join', d: 'From form to participation card.' },
  { to: '/rules', t: 'Rules', d: 'For participants and visitors.' },
  { to: '/faq', t: 'FAQ', d: 'Quick answers before you register.' },
  { to: '/apply', t: 'Join the team', d: 'Become a CR, DR or club partner.' },
]

// The dots take a new shape for each segment, in order, flipping sides each time.
const SEGMENT_SHAPES = ['atom', 'helix', 'gear', 'atom', 'helix', 'gear', 'atom', 'helix', 'gear']

export default function Home() {
  useEffect(() => { document.title = FEST_TITLE }, [])
  return (
    <>
      <section className="scene hero" id="home" data-shape="logo">
        <div className="wrap hero__in">
          <div className="copy">
            <p className="kicker">{CLUB.name} presents</p>
            <h1 className="hero__title" aria-label={FEST_TITLE}>Notre Dame<br />Annual Science<br />Festival 2026<br /><span className="hero__year">&amp; 36th GKC</span></h1>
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
        <div><b>{ALL_EVENTS.length}</b><span>Events</span></div>
        <div><b>{ALL_EVENTS.filter((e) => e.mode === 'online').length}</b><span>Online events</span></div>
        <p className="note">Dates, venue and fees will be announced soon.</p>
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
              <SegmentLogo segment={s} number={i + 1} />
              <h2>{s.name}</h2>
              <p>{s.tagline}</p>
              <h3 className="scene__sub">{s.sub}</h3>
              <ul className="tags">
                {s.events.map((e) => <li key={e.id}><Link to={`/events/${e.id}`}>{e.name}</Link></li>)}
              </ul>
            </div>
          </div>
        </section>
      ))}

      {PROMO_VIDEOS.length > 0 && (
        <section className="wrap section" data-shape="dust" aria-labelledby="promo-h">
          <h2 className="h2" id="promo-h">Watch</h2>
          <ul className="teasers">
            {PROMO_VIDEOS.map((v) => (
              <li key={v.url}><a className="teaser" href={v.url} target="_blank" rel="noopener noreferrer"><strong>{v.title}</strong><span className="muted">Watch the promo</span></a></li>
            ))}
          </ul>
        </section>
      )}

      {SPONSORS.length > 0 && (
        <section className="wrap section" data-shape="dust" aria-labelledby="sponsors-h">
          <h2 className="h2" id="sponsors-h">Our partners</h2>
          <ul className="sponsors">
            {SPONSORS.map((s) => {
              const inner = <>{s.logo && <img src={s.logo} alt="" loading="lazy" />}<span>{s.name}</span></>
              return <li key={s.name}>{s.url ? <a href={s.url} target="_blank" rel="noopener noreferrer">{inner}</a> : <div>{inner}</div>}</li>
            })}
          </ul>
        </section>
      )}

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
