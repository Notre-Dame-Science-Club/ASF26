import '../../styles/crdr.css'
import '../../styles/club.css'
import PageTitle from '../../components/crdr/PageTitle.jsx'
import ClubApply from '../../components/club/ClubApply.jsx'
import StickyApply from '../../components/crdr/StickyApply.jsx'
import { scrollToApply } from '../../components/crdr/scrollToApply.js'
import { CLUB_HERO, CLUB_BENEFITS, CLUB_HOW, CLUB_CTA } from '../../data/clubContent.js'

export default function JoinClub() {
  const b = CLUB_BENEFITS
  return (
    <div className="crdr club">
      <PageTitle title={CLUB_HERO.title} />

      {/* 1. Hero */}
      <section className="wrap crdr__hero" id="club-hero" aria-labelledby="club-h1">
        <div className="crdr__hero-copy">
          <p className="kicker">{CLUB_HERO.label}</p>
          <h1 id="club-h1">{CLUB_HERO.title}</h1>
          <p className="lede">{CLUB_HERO.subtitle}</p>
          <div className="row"><a href="#apply" className="btn" onClick={scrollToApply}>{CLUB_HERO.cta}</a></div>
        </div>
        <figure className="crdr__map" aria-label="Where your club logo appears">
          <img src="/img/ndsc-logo.svg" alt="" width="72" height="72" />
          <ul className="club__glance">
            <li>Official Club Partner recognition</li>
            <li>Logo on the photo booth backdrop</li>
            <li>Logo on the Club Partner banner</li>
            <li>Logo in NDSC Facebook promotion</li>
          </ul>
          <figcaption className="muted">One festival, many clubs. Partner with NDSC and bring your campus along.</figcaption>
        </figure>
      </section>

      {/* 2. Why partner with NDSC: the club's benefits text (Appendix B) */}
      <section className="wrap section" aria-labelledby="club-ben">
        <p className="kicker">Why partner with NDSC</p>
        <h2 className="h2" id="club-ben">{b.title}</h2>
        <p className="lede"><b>{b.festival}</b></p>
        <p className="lede">{b.intro}</p>

        <h3 className="h3 club__sub" id="club-confirmed">{b.confirmedTitle}</h3>
        <ol className="crdr__benefits" aria-labelledby="club-confirmed">
          {b.confirmed.map(([t, text], i) => (
            <li key={t}><span className="crdr__num" aria-hidden="true">{String(i + 1).padStart(2, '0')}</span><h3>{t}</h3><p>{text}</p></li>
          ))}
        </ol>

        <div className="panel crdr__extra club__perf">
          <h3 className="h3">{b.performanceTitle}</h3>
          <p>{b.performanceIntro}</p>
          <ul className="ticks">{b.performance.map((t) => <li key={t}>{t}</li>)}</ul>
          <p className="muted"><em>{b.performanceNote}</em></p>
        </div>
        <p className="lede club__closing">{b.closing}</p>
      </section>

      {/* 3. How it works */}
      <section className="wrap section" aria-labelledby="club-how">
        <p className="kicker">Process</p>
        <h2 className="h2" id="club-how">{CLUB_HOW.title}</h2>
        <ol className="club__steps">
          {CLUB_HOW.steps.map(([t, text], i) => (
            <li key={t}><span className="crdr__num" aria-hidden="true">{i + 1}</span><h3>{t}</h3><p>{text}</p></li>
          ))}
        </ol>
      </section>

      {/* 4. Final call to action */}
      <section className="wrap section" id="club-cta" aria-labelledby="club-cta-h">
        <div className="crdr__cta">
          <h2 className="h2" id="club-cta-h">{CLUB_CTA.title}</h2>
          <p className="lede">{CLUB_CTA.text}</p>
          <div className="row"><a href="#apply" className="btn" onClick={scrollToApply}>{CLUB_CTA.button}</a></div>
        </div>
      </section>

      {/* 5. Application (states: soon, closed, sign in, form, already applied) */}
      <div className="section"><ClubApply /></div>
      <StickyApply heroId="club-hero" ctaId="club-cta" portal="club" />
    </div>
  )
}
