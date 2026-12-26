import { useEffect, useRef } from 'react'
import { Link, useLocation } from 'react-router-dom'
import '../../styles/hero.css'
import logoMarkup from './logoMarkup.js'
import initHeroFx from './heroFx.js'
import { CALENDAR, CLUB, FEST, FEST_TITLE, tba } from '../../data/site.js'

/*
  Home hero. The festival logo on the left, the title, date and buttons on the right.
  The background is the event banner (public/img/hero/), split into layers so the dragon rings and the cyborg can drift slowly.
  The logo SVG is generated from FInal_Logo.svg (see logoMarkup.js) with its parts tagged for animation.
  Look and timing live in styles/hero.css. Pointer parallax and the robot's gaze live in heroFx.js.
*/

const Ico = ({ d, extra }) => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} />{extra}</svg>

export default function Hero() {
  const root = useRef(null)
  const { hash } = useLocation()
  useEffect(() => initHeroFx(root.current), [])
  // The hero is exactly one screen tall: the window height minus the sticky header. The header's real height depends on the
  // screen, zoom and fonts, so measure it and publish it as --nav-h (hero.css uses it). Re-measured on every resize.
  useEffect(() => {
    const nav = document.querySelector('header.nav')
    if (!nav) return
    const set = () => document.documentElement.style.setProperty('--nav-h', `${Math.round(nav.getBoundingClientRect().height)}px`)
    set()
    const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(set) : null
    ro?.observe(nav)
    window.addEventListener('resize', set)
    if (document.fonts?.ready) document.fonts.ready.then(set)
    return () => { ro?.disconnect(); window.removeEventListener('resize', set) }
  }, [])
  // The hero button goes to the three registrations. Clicking it again while the address already ends in #join must still scroll.
  const toJoin = (e) => { if (hash === '#join') { e.preventDefault(); document.getElementById('join')?.scrollIntoView() } }

  return (
    <section className="scene hero hx" id="home" data-fx="hero" ref={root}>
      <div className="hx__bg" aria-hidden="true">
        <div className="hx__art">
          <img className="hx__img" src="/img/hero/hero-bg.webp" alt="" width="1920" height="1005" fetchpriority="high" decoding="async" />
          <img className="hx__arc hx__arc--1" src="/img/hero/hero-arc1.webp" alt="" decoding="async" />
          <img className="hx__arc hx__arc--2" src="/img/hero/hero-arc2.webp" alt="" decoding="async" />
          <img className="hx__arc hx__arc--3" src="/img/hero/hero-arc3.webp" alt="" decoding="async" />
          <div className="hx__fig">
            <img src="/img/hero/hero-fig.webp" alt="" decoding="async" />
            <i className="hx__eye" />
          </div>
        </div>
        <div className="hx__scrim" />
      </div>

      <div className="wrap hero__in hx__grid">
        <div className="hx__stage">
          <div className="hx__logo" dangerouslySetInnerHTML={{ __html: logoMarkup }} />
        </div>

        <div className="copy">
          <p className="kicker">{CLUB.name} presents</p>
          <h1 className="hero__title" aria-label={FEST_TITLE}>
            <span className="tl" aria-hidden="true"><i style={{ '--i': 0 }}>Notre Dame</i></span>
            <span className="tl" aria-hidden="true"><i style={{ '--i': 1 }}>Annual Science</i></span>
            <span className="tl" aria-hidden="true"><i style={{ '--i': 2 }}>Festival 2026</i></span>
            <span className="tl" aria-hidden="true"><i style={{ '--i': 3 }} className="hero__year">&amp; 36th GKC</i></span>
          </h1>
          <dl className="facts">
            <div><dt><Ico d="M7 3v3M17 3v3M4 9h16M5 5h14a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1z" />Date</dt><dd className="facts__date"><a href={CALENDAR.google} target="_blank" rel="noopener noreferrer">{tba(FEST.date)}</a></dd></div>
            <div><dt><Ico d="M12 22s7-6.2 7-12a7 7 0 0 0-14 0c0 5.8 7 12 7 12z" extra={<circle cx="12" cy="10" r="2.6" />} />Venue</dt><dd><a href={FEST.venueUrl} target="_blank" rel="noopener noreferrer">{tba(FEST.venue)}</a></dd></div>
          </dl>
          <div className="row hx__cta">
            <Link to="/#join" className="btn" onClick={toJoin}>Register now</Link>
            <Link to="/#orbit" className="btn btn--ghost">Choose your orbit</Link>
          </div>
        </div>
      </div>
    </section>
  )
}
