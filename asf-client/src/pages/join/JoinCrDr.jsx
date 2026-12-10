import '../../styles/crdr.css'
import PageTitle from '../../components/crdr/PageTitle.jsx'
import CrdrApply from '../../components/crdr/CrdrApply.jsx'
import StickyApply from '../../components/crdr/StickyApply.jsx'
import { scrollToApply } from '../../components/crdr/scrollToApply.js'
import { DIVISIONS } from '../../data/bdGeo.js'
import {
  CRDR_HERO, CRDR_ROLES, CRDR_DISTINCTION, CRDR_BENEFITS, CRDR_DUTIES, CRDR_ELIGIBILITY, CRDR_CTA,
} from '../../data/crdrContent.js'

const ICONS = [
  <path key="1" d="M12 2l3 7h7l-5.5 4.5L18.5 21 12 16.8 5.5 21 7.5 13.5 2 9h7z" />,
  <g key="2"><circle cx="6" cy="12" r="2.5" /><circle cx="18" cy="6" r="2.5" /><circle cx="18" cy="18" r="2.5" /><path d="M8.2 11l7.6-4M8.2 13l7.6 4" /></g>,
  <path key="3" d="M4 5h16v11H9l-5 4z" />,
  <g key="4"><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M3 10h18M8 3v4M16 3v4" /></g>,
  <g key="5"><circle cx="12" cy="9" r="5" /><path d="M8.5 13.5 7 22l5-3 5 3-1.5-8.5" /></g>,
]
const Icon = ({ n }) => <svg className="crdr__icon" width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">{ICONS[n]}</svg>

export default function JoinCrDr() {
  return (
    <div className="crdr">
      <PageTitle title={CRDR_HERO.title} />

      {/* 1. Hero */}
      <section className="wrap crdr__hero" id="crdr-hero" aria-labelledby="crdr-h1">
        <div className="crdr__hero-copy">
          <p className="kicker">{CRDR_HERO.label}</p>
          <h1 id="crdr-h1">{CRDR_HERO.title}</h1>
          <p className="lede">{CRDR_HERO.subtitle}</p>
          <div className="row"><a href="#apply" className="btn" onClick={scrollToApply}>{CRDR_HERO.cta}</a></div>
        </div>
        <figure className="crdr__map" aria-label="Eight divisions: Dhaka for CR, seven others for DR">
          <img src="/img/ndsc-logo.svg" alt="" width="72" height="72" />
          <ul className="crdr__divs">
            {DIVISIONS.map((d) => <li key={d} className={d === 'Dhaka' ? 'is-cr' : 'is-dr'}><b>{d === 'Dhaka' ? 'CR' : 'DR'}</b>{d}</li>)}
          </ul>
          <figcaption className="muted">One festival, eight divisions. Representatives link every campus and division to it.</figcaption>
        </figure>
      </section>

      {/* 2. What is a CR / What is a DR */}
      <section className="wrap section" aria-labelledby="crdr-what">
        <p className="kicker">Two positions</p>
        <h2 className="h2" id="crdr-what">What is a CR &amp; What is a DR?</h2>
        <div className="crdr__roles">
          {CRDR_ROLES.map((r) => (
            <article key={r.key} className={`crdr__role crdr__role--${r.accent}`}>
              <p className="crdr__cat">{r.category}</p>
              <h3 className="h3">{r.name}</h3>
              <p>{r.text}</p>
              <h4>Who can apply?</h4>
              <ul className="ticks">{r.who.map((w) => <li key={w}>{w}</li>)}</ul>
              <p className="crdr__primary"><b>Primary Responsibility:</b> {r.primary}</p>
            </article>
          ))}
        </div>
        <aside className="panel crdr__distinction" aria-labelledby="crdr-dist">
          <h3 className="h3" id="crdr-dist">{CRDR_DISTINCTION.title}</h3>
          <ul className="ticks">{CRDR_DISTINCTION.items.map((t) => <li key={t}>{t}</li>)}</ul>
        </aside>
      </section>

      {/* 3. Benefits */}
      <section className="wrap section" aria-labelledby="crdr-ben">
        <p className="kicker">Benefits</p>
        <h2 className="h2" id="crdr-ben">{CRDR_BENEFITS.title}</h2>
        <p className="lede">{CRDR_BENEFITS.intro}</p>
        <ol className="crdr__benefits">
          {CRDR_BENEFITS.items.map(([t, text], i) => (
            <li key={t}><span className="crdr__num" aria-hidden="true">{String(i + 1).padStart(2, '0')}</span><Icon n={i} /><h3>{t}</h3><p>{text}</p></li>
          ))}
        </ol>
        <div className="panel crdr__extra">
          <h3 className="h3">{CRDR_BENEFITS.extraTitle}</h3>
          <p>{CRDR_BENEFITS.extraIntro}</p>
          <ul className="ticks">{CRDR_BENEFITS.extra.map((t) => <li key={t}>{t}</li>)}</ul>
          <p className="muted"><em>{CRDR_BENEFITS.note}</em></p>
        </div>
      </section>

      {/* 4. Duties */}
      <section className="wrap section" aria-labelledby="crdr-duty">
        <p className="kicker">Responsibilities</p>
        <h2 className="h2" id="crdr-duty">{CRDR_DUTIES.title}</h2>
        <div className="crdr__duties">
          {CRDR_DUTIES.groups.map((g) => (
            <section key={g.key} className={`panel crdr__duty crdr__duty--${g.key}`} aria-label={g.title}>
              <span className="crdr__tag">{g.tag}</span>
              <h3 className="h3">{g.title}</h3>
              <ol className="crdr__list">{g.items.map(([n, t]) => <li key={n} value={n}>{t}</li>)}</ol>
            </section>
          ))}
        </div>
      </section>

      {/* 5. Eligibility */}
      <section className="wrap section" aria-labelledby="crdr-elig">
        <p className="kicker">Eligibility</p>
        <h2 className="h2" id="crdr-elig">{CRDR_ELIGIBILITY.title}</h2>
        <div className="crdr__roles">
          {['cr', 'dr'].map((k) => (
            <article key={k} className={`panel crdr__elig crdr__role--${k}`}>
              <h3 className="h3">{CRDR_ELIGIBILITY[k].title}</h3>
              <ul className="ticks">{CRDR_ELIGIBILITY[k].items.map((t) => <li key={t}>{t}</li>)}</ul>
            </article>
          ))}
        </div>
        <p className="muted crdr__adv">{CRDR_ELIGIBILITY.note}</p>
      </section>

      {/* 6. Final call to action */}
      <section className="wrap section" id="crdr-cta" aria-labelledby="crdr-cta-h">
        <div className="crdr__cta">
          <h2 className="h2" id="crdr-cta-h">{CRDR_CTA.title}</h2>
          <p className="lede">{CRDR_CTA.text}</p>
          <div className="row"><a href="#apply" className="btn" onClick={scrollToApply}>{CRDR_CTA.button}</a></div>
        </div>
      </section>

      {/* 7. Application form (states: soon, closed, sign in, form, already applied) */}
      <div className="section"><CrdrApply /></div>
      <StickyApply />
    </div>
  )
}
