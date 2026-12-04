import PageHead from '../components/PageHead.jsx'
import { SEGMENTS } from '../data/site.js'

export default function Events() {
  return (
    <>
      <PageHead kicker="Events" title="Choose your orbit"
        lede="Segments and events follow last year's festival. The final list will be announced." />
      {SEGMENTS.map((s, i) => (
        <section key={s.id} id={s.id} className="wrap seg" aria-labelledby={`${s.id}-h`}>
          <div className="seg__head">
            <span className="seg__n" aria-hidden="true">{String(i + 1).padStart(2, '0')}</span>
            <div>
              <h2 id={`${s.id}-h`} className="h2">{s.name}</h2>
              <p className="kicker">{s.sub}</p>
              <p className="lede">{s.tagline}</p>
            </div>
          </div>
          <ul className="cards">
            {s.events.map((e) => (
              <li key={e} className="card"><strong>{e}</strong><span className="muted">{s.name}</span></li>
            ))}
          </ul>
        </section>
      ))}
    </>
  )
}
