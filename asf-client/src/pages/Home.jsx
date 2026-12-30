import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import Hero, { Symbol } from '../components/hero/Hero.jsx'
import FxField from '../components/fx/FxField.jsx'
import Campus from '../components/home/Campus.jsx'
import PortalCards from '../components/portal/PortalCards.jsx'
import RegistrationTimer from '../components/home/RegistrationTimer.jsx'
import OrbitSection from '../components/orbit/OrbitSection.jsx'
import FaqPreview from '../components/faq/FaqPreview.jsx'
import useFestSegments from '../lib/useFestSegments.js'
import { FEST_TITLE, SPONSORS } from '../data/site.js'
import { FEST_SINCE, LEGACY_YEARS } from '../data/fest.js'

export default function Home() {
  const { segments, count, loaded } = useFestSegments()
  const journal=useRef(null)
  const [sky,setSky]=useState(false)
  useEffect(()=>{
    if(!window.IntersectionObserver || navigator.connection?.saveData || matchMedia('(prefers-reduced-motion: reduce)').matches)return
    const observer=new IntersectionObserver(([entry])=>setSky(entry.isIntersecting),{rootMargin:'220px'})
    observer.observe(journal.current)
    return ()=>observer.disconnect()
  },[])
  useEffect(() => {
    document.title = FEST_TITLE
    if (!('IntersectionObserver' in window) || matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const observer = new IntersectionObserver(entries=>{
      for(const entry of entries) if(entry.isIntersecting) {
        entry.target.classList.add('af-arrive')
        observer.unobserve(entry.target)
      }
    },{rootMargin:'0px 0px -4% 0px'})
    journal.current.querySelectorAll('section, .pcard, .af-facts, .af-end').forEach(el=>observer.observe(el))
    return ()=>observer.disconnect()
  }, [])
  return (
    <>
      {sky && <FxField />}
      <Hero />
      <Campus />
      <div className="af-journal" ref={journal}>
        <div className="af-entry"><PortalCards /></div>
        <section data-fx="legacy:left" className="wrap af-legacy" aria-labelledby="legacy-heading">
          <div className="chronicle">
            <div><p className="af-label">Notre Dame Science Club</p>
             <h2 id="legacy-heading">New edition.<br/><em>Same obsession.</em></h2></div>
            <div className="af-lineage">
             <p>A legacy in motion <strong>since 1955</strong></p>
             <p>A festival in evolution <strong>since {FEST_SINCE}</strong></p>
            </div>
          </div>
          <p className="story-note">For {LEGACY_YEARS} years, students from across Bangladesh have brought their inventions, questions and quiz teams to Notre Dame College.</p>
          <Link className="af-more" to="/about">About the festival <Symbol name="arrow" size={16} /></Link>
        </section>
        <div className="wrap af-facts" data-fx="stats" aria-label="Festival at a glance">
          <div><b>{FEST_SINCE}</b><span>First festival</span></div>
          <div><b>{String(segments.length).padStart(2,'0')}</b><span>Segments</span></div>
          <div><b>{count}</b><span>Events</span></div>
          <div><b>{String(segments.reduce((n,s)=>n+s.events.filter(e=>e.mode==='online').length,0)).padStart(2,'0')}</b><span>Online events</span></div>
        </div>
        <RegistrationTimer />
        <OrbitSection segments={segments} loaded={loaded} />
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
        <div className="af-end">
          <p className="af-label">Notre Dame Science Club</p>
          <p className="af-hash">Science in <em>Human Welfare</em></p>
          <Link to="/#join" className="af-link">Join the festival <Symbol name="arrow" /></Link>
        </div>
      </div>
    </>
  )
}

