import { useEffect } from 'react'
import { Link } from 'react-router-dom'
import ParticleField from '../components/ParticleField.jsx'
import { CLUB, FEST, SEGMENTS, tba } from '../data/site.js'

/* A small honeycomb. Cells fade in and out in a wave (see .hx in styles.css). */
const R = 14
const CELLS = [[0, 0], [1, 0], [2, 0], [3, 0], [0, 1], [1, 1], [2, 1], [0, 2], [1, 2], [0, 3]]
const hex = (cx, cy) => Array.from({ length: 6 }, (_, k) => {
  const a = (Math.PI / 3) * k
  return `${(cx + R * Math.cos(a)).toFixed(2)},${(cy + R * Math.sin(a)).toFixed(2)}`
}).join(' ')

function Honeycomb({ className }) {
  return (
    <svg className={`hexes ${className}`} viewBox="0 0 100 100" aria-hidden="true">
      {CELLS.map(([q, r], i) => (
        <polygon key={i} className="hx" style={{ animationDelay: `${(q + r) * 0.7}s` }}
          points={hex(14 + R * 1.5 * q, 12.5 + R * Math.sqrt(3) * (r + q / 2))} />
      ))}
    </svg>
  )
}

export default function Home() {
  useEffect(() => { document.title = 'Notre Dame Annual Science Festival' }, [])
  return (
    <>
      <section className="hero">
        <ParticleField />
        <Honeycomb className="hexes--a" />
        <Honeycomb className="hexes--b" />
        <div className="wrap hero__in">
          <p className="kicker">{CLUB.name}</p>
          <h1>Notre Dame Annual Science Festival</h1>
          <p className="lede">{CLUB.motto}.</p>
          <dl className="facts">
            <div><dt>Date</dt><dd>{tba(FEST.date)}</dd></div>
            <div><dt>Venue</dt><dd>{tba(FEST.venue)}</dd></div>
          </dl>
          <div className="row">
            <Link to="/signup" className="btn">Register now</Link>
            <Link to="/events" className="btn btn--ghost">See events</Link>
          </div>
        </div>
      </section>

      <section className="wrap section two">
        <div className="panel">
          <h2 className="h3">Founded in 1955</h2>
          <p className="muted">The club was the first science club in the country. The Annual Science Festival is its flagship event, where students from schools and colleges compete, exhibit and learn together.</p>
          <p><Link to="/story">Read the story</Link></p>
        </div>
        <div className="panel">
          <h2 className="h3">Segments</h2>
          <div className="chips">{SEGMENTS.map((s) => <Link key={s.id} className="chip" to="/events">{s.name}</Link>)}</div>
          <p><Link to="/how-to-join">How to join</Link></p>
        </div>
      </section>
    </>
  )
}
