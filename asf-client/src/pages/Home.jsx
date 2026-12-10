import { useEffect } from 'react'
import { Link, useLocation } from 'react-router-dom'
import PortalCards, { PortalLinks } from '../components/portal/PortalCards.jsx'
import RegistrationTimer from '../components/home/RegistrationTimer.jsx'
import OrbitSection from '../components/orbit/OrbitSection.jsx'
import useFestSegments from '../lib/useFestSegments.js'
import { CLUB, FEST, FEST_TITLE, tba, SPONSORS } from '../data/site.js'
import { FEST_SINCE, LEGACY_YEARS } from '../data/fest.js'

export default function Home() {
  const { segments, count } = useFestSegments()
  const { hash } = useLocation()
  useEffect(() => { document.title = FEST_TITLE }, [])
  // The hero button goes to the three registrations. Clicking it again while the address already ends in #join must still scroll.
  const toJoin = (e) => { if (hash === '#join') { e.preventDefault(); document.getElementById('join')?.scrollIntoView() } }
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
              <Link to="/#join" className="btn" onClick={toJoin}>Register now</Link>
              <Link to="/#orbit" className="btn btn--ghost">Choose your orbit</Link>
            </div>
            <p className="hint">Move your cursor or tap through the dots. Click to set off a reaction.</p>
          </div>
        </div>
      </section>

      <PortalCards />

      <section className="wrap stats" data-shape="dust" aria-label="At a glance">
        <div><b>{FEST_SINCE}</b><span>First festival</span></div>
        <div><b>{segments.length}</b><span>Segments</span></div>
        <div><b>{count}</b><span>Events</span></div>
        <div><b>{segments.reduce((n, s) => n + s.events.filter((e) => e.mode === 'online').length, 0)}</b><span>Online events</span></div>
      </section>

      <section className="scene flip" data-shape="year">
        <div className="wrap scene__in">
          <div className="copy">
            <h2 className="h2 scene__h">{LEGACY_YEARS} years of the festival</h2>
            <p>Since {FEST_SINCE}, the Notre Dame Annual Science Festival has been the largest college-level festival in Bangladesh, and the pioneer of science festivals in the country.</p>
            <div className="row"><Link to="/about" className="btn btn--ghost">About the festival</Link></div>
          </div>
        </div>
      </section>

      <RegistrationTimer />
      <OrbitSection />
      <PortalLinks />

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
    </>
  )
}