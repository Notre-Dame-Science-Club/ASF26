import { useEffect } from 'react'
import { Link } from 'react-router-dom'
import ParticleField from '../components/ParticleField.jsx'
import { CLUB, FEST, tba, SEGMENTS, ALL_EVENTS } from '../data/site.js'

const TEASERS = [
  { to: '/story', t: 'Story', d: 'How a 1955 club became the festival.' },
  { to: '/events', t: 'Events', d: `${ALL_EVENTS.length} events across three segments.` },
  { to: '/how-to-join', t: 'How to join', d: 'From form to participation card.' },
  { to: '/rules', t: 'Rules', d: 'For participants and visitors.' },
  { to: '/faq', t: 'FAQ', d: 'Quick answers before you register.' },
]

export default function Home() {
  useEffect(() => { document.title = 'Notre Dame Annual Science Festival' }, [])
  return (
    <>
      <section className="hero" id="home">
        <ParticleField />
        <div className="wrap hero__in">
          <p className="kicker">{CLUB.name} presents</p>
          <h1 className="hero__title">Annual<br />Science<br />Festival</h1>
          <dl className="facts">
            <div><dt>Date</dt><dd>{tba(FEST.date)}</dd></div>
            <div><dt>Venue</dt><dd>{tba(FEST.venue)}</dd></div>
            <div><dt>Fee</dt><dd>{tba(FEST.fee)}</dd></div>
          </dl>
          <div className="row">
            <Link to="/register" className="btn">Register now</Link>
            <Link to="/events" className="btn btn--ghost">Start exploring</Link>
          </div>
          <p className="hint">Move your cursor or tap through the particles. Click to set off a reaction.</p>
        </div>
      </section>

      <section className="wrap stats" aria-label="At a glance">
        <div><b>{CLUB.founded}</b><span>Club founded</span></div>
        <div><b>{SEGMENTS.length}</b><span>Segments</span></div>
        <div><b>{ALL_EVENTS.length}</b><span>Events listed</span></div>
        <div><b>3</b><span>Festival days last year</span></div>
        <p className="note">Segments and events follow last year's festival. The final list will be announced.</p>
      </section>

      <section className="wrap section">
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
