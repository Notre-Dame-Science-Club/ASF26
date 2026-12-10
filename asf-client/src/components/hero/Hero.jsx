import { useEffect, useRef } from 'react'
import { Link, useLocation } from 'react-router-dom'
import '../../styles/hero.css'
import logoMarkup from './logoMarkup.js'
import initHeroFx from './heroFx.js'
import useNow from '../../lib/useNow.js'
import useFestSettings from '../../lib/useFestSettings.js'
import { split } from '../../lib/festTimer.js'
import { CLUB, FEST, FEST_TITLE, tba } from '../../data/site.js'

/*
  Home hero. Copy on the left, the festival logo (animated, never still) on the right.
  The logo SVG is generated from FInal_Logo.svg (see logoMarkup.js) with its parts tagged for animation.
  Look and timing live in styles/hero.css. Pointer, robot gaze, typing and glitch live in heroFx.js.
*/

const RING = 'NOTRE DAME + ANNUAL SCIENCE FESTIVAL + CREATE + COMPETE + CONQUER + '.repeat(2)

/* "99 days 01:58:41 to go". Own component so only it re-renders every second. */
function Clock() {
  const now = useNow(1000)
  const { festStart, festEnd } = useFestSettings()
  const start = new Date(festStart).getTime(), end = new Date(festEnd).getTime()
  if (Number.isFinite(start) && now < start) {
    const t = split(start - now), p = (n) => String(n).padStart(2, '0')
    return <>{t.days} {t.days === 1 ? 'day' : 'days'} {p(t.hours)}:{p(t.minutes)}:{p(t.seconds)} to go</>
  }
  if (Number.isFinite(end) && now < end) return <>The festival is on</>
  return <>See you at the next festival</>
}

const Ico = ({ d, extra }) => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} />{extra}</svg>

function RibbonSvg() {
  return (
    <svg viewBox="0 0 1000 1000" aria-hidden="true">
      <defs><path id="hxRingPath" d="M60 500a440 440 0 1 1 880 0a440 440 0 1 1-880 0" /></defs>
      <circle cx="500" cy="500" r="472" /><circle cx="500" cy="500" r="408" />
      <text><textPath href="#hxRingPath" textLength="2750" lengthAdjust="spacing">{RING}</textPath></text>
    </svg>
  )
}

export default function Hero() {
  const root = useRef(null)
  const { hash } = useLocation()
  useEffect(() => initHeroFx(root.current), [])
  // The hero button goes to the three registrations. Clicking it again while the address already ends in #join must still scroll.
  const toJoin = (e) => { if (hash === '#join') { e.preventDefault(); document.getElementById('join')?.scrollIntoView() } }

  return (
    <section className="scene hero hx" id="home" data-shape="dust" ref={root}>
      <div className="hx__bg" aria-hidden="true">
        <div className="hx__aurora"><i /><i /><i /></div>
        <div className="hx__halftone" />
        <div className="hx__floor" />
        <div className="hx__streams"><i /><i /><i /><i /><i /></div>
        <div className="hx__spot" />
      </div>

      <div className="wrap hero__in hx__grid">
        <div className="copy">
          <p className="kicker">{CLUB.name} presents</p>
          <h1 className="hero__title" aria-label={FEST_TITLE}>
            <span className="tl" aria-hidden="true"><i style={{ '--i': 0 }}>Notre Dame</i></span>
            <span className="tl" aria-hidden="true"><i style={{ '--i': 1 }}>Annual Science</i></span>
            <span className="tl" aria-hidden="true"><i style={{ '--i': 2 }}>Festival 2026</i></span>
            <span className="tl" aria-hidden="true"><i style={{ '--i': 3 }} className="hero__year">&amp; 36th GKC</i></span>
          </h1>
          <dl className="facts">
            <div><dt><Ico d="M7 3v3M17 3v3M4 9h16M5 5h14a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1z" />Date</dt><dd>{tba(FEST.date)}</dd></div>
            <div><dt><Ico d="M12 22s7-6.2 7-12a7 7 0 0 0-14 0c0 5.8 7 12 7 12z" extra={<circle cx="12" cy="10" r="2.6" />} />Venue</dt><dd>{tba(FEST.venue)}</dd></div>
            <div><dt><Ico d="M3 9a2 2 0 0 0 0 6v3h18v-3a2 2 0 0 1 0-6V6H3z" />Fee</dt><dd>{tba(FEST.fee)}</dd></div>
          </dl>
          <div className="row">
            <Link to="/#join" className="btn" onClick={toJoin}>Register now</Link>
            <Link to="/#orbit" className="btn btn--ghost">Choose your orbit</Link>
          </div>
          <p className="hint"><b><Clock /></b><span>Tap the robot to say hi.</span></p>
        </div>

        <div className="hx__stage">
          <div className="hx__ribbon" aria-hidden="true"><RibbonSvg /></div>
          <div className="hx__ribbon hx__ribbon--b" aria-hidden="true"><RibbonSvg /></div>
          <div className="hx__hud" aria-hidden="true">
            <svg viewBox="0 0 1000 1000" fill="none">
              <g className="h1"><circle cx="500" cy="500" r="486" stroke="#ff8a92" strokeOpacity=".35" strokeWidth="10" strokeDasharray="1.5 16" /></g>
              <g className="h2"><circle cx="500" cy="500" r="452" stroke="#ff5a67" strokeOpacity=".45" strokeWidth="1.2" strokeDasharray="5 11" /></g>
              <g className="h3"><circle cx="500" cy="500" r="470" stroke="#ffb3b9" strokeWidth="2.2" strokeLinecap="round" strokeDasharray="300 2653" /><circle cx="970" cy="500" r="6" fill="#fff" /></g>
              <g className="h4"><circle cx="500" cy="500" r="430" stroke="#ff5a67" strokeWidth="2" strokeLinecap="round" strokeDasharray="130 2572" /><circle cx="930" cy="500" r="4" fill="#ff8a92" /></g>
              <circle className="draw" cx="500" cy="500" r="498" stroke="#ff5a67" strokeOpacity=".22" strokeWidth="1" />
            </svg>
          </div>
          <div className="hx__pad" aria-hidden="true">
            <svg viewBox="0 0 1000 220" fill="none"><ellipse cx="500" cy="110" rx="480" ry="90" /><ellipse cx="500" cy="110" rx="480" ry="90" /><ellipse cx="500" cy="110" rx="480" ry="90" /></svg>
          </div>
          <div className="hx__logo" dangerouslySetInnerHTML={{ __html: logoMarkup }} />
        </div>
      </div>
    </section>
  )
}
