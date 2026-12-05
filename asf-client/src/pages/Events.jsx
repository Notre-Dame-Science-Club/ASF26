import PageHead from '../components/PageHead.jsx'
import { SEGMENTS } from '../data/site.js'

/* One detail: a label with text or a list. A detail with `tracks` shows its sub-sections. */
function Detail({ d }) {
  const List = d.ordered ? 'ol' : 'ul'
  return (
    <div>
      {d.label && <dt>{d.label}</dt>}
      <dd>
        {d.text && d.text.split('\n\n').map((p) => <p key={p}>{p}</p>)}
        {d.list && <List>{d.list.map((x) => <li key={x}>{x}</li>)}</List>}
        {d.tracks && d.tracks.map((t) => (
          <section key={t.name} className="ev__track">
            <h4 className="ev__trackname">{t.name}</h4>
            <Details items={t.details} />
          </section>
        ))}
      </dd>
    </div>
  )
}

function Details({ items }) {
  return <dl className="ev__dl">{items.map((d, i) => <Detail key={d.label || i} d={d} />)}</dl>
}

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
              {s.sub && <p className="kicker">{s.sub}</p>}
              {s.tagline && <p className="lede">{s.tagline}</p>}
            </div>
          </div>
          {s.details && (
            <div className="panel ev__shared">
              <h3 className="h3">For all {s.name} events</h3>
              <Details items={s.details} />
            </div>
          )}
          {s.items.map((e) => (
            <details key={e.name} className="ev">
              <summary>
                <span><strong>{e.name}</strong>{e.subtitle && <span className="muted"> · {e.subtitle}</span>}</span>
              </summary>
              <div className="ev__body"><Details items={e.details} /></div>
            </details>
          ))}
        </section>
      ))}
    </>
  )
}