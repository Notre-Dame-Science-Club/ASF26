import { useEffect } from 'react'
import { Link } from 'react-router-dom'
import Hero from '../components/hero/Hero.jsx'
import PortalCards from '../components/portal/PortalCards.jsx'
import RegistrationTimer from '../components/home/RegistrationTimer.jsx'
import OrbitSection from '../components/orbit/OrbitSection.jsx'
import FaqPreview from '../components/faq/FaqPreview.jsx'
import useFestSegments from '../lib/useFestSegments.js'
import { FEST_TITLE, SPONSORS } from '../data/site.js'
import { FEST_SINCE, LEGACY_YEARS } from '../data/fest.js'

export default function Home() {
  const { segments, count } = useFestSegments()
  useEffect(() => { document.title = FEST_TITLE }, [])
  return (
    <>
      <Hero />

      <PortalCards />

      <section className="wrap stats" data-fx="stats" aria-label="At a glance">
        <div><b>{FEST_SINCE}</b><span>First festival</span></div>
        <div><b>{segments.length}</b><span>Segments</span></div>
        <div><b>{count}</b><span>Events</span></div>
        <div><b>{segments.reduce((n, s) => n + s.events.filter((e) => e.mode === 'online').length, 0)}</b><span>Online events</span></div>
      </section>

      <section className="scene flip" data-fx="legacy:left">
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
      <FaqPreview />

      {SPONSORS.length > 0 && (
        <section className="wrap section" data-fx="partners" aria-labelledby="sponsors-h">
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