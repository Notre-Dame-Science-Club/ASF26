import Rich from './Rich.jsx'
import { LEGACY } from '../../data/about.js'

/* The festival's history: since 2001, and the club that started it in 1955. */
export default function Legacy() {
  return (
    <article className="about__legacy">
      <p className="kicker">Our legacy</p>
      <h2 className="about__title about__title--sm">A legacy of scientific excellence</h2>
      <ul className="legacy__stats">
        {LEGACY.stats.map((s) => <li key={s.label}><b>{s.value}</b><span>{s.label}</span></li>)}
      </ul>
      <div className="about__text">
        {LEGACY.paragraphs.map((p) => <p key={p}><Rich text={p} /></p>)}
      </div>
    </article>
  )
}
