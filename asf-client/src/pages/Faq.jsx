import PageHead from '../components/PageHead.jsx'
import { FAQ, FEST, tba } from '../data/site.js'

export default function Faq() {
  return (
    <>
      <PageHead kicker="FAQ" title="Questions, answered" />
      <section className="wrap faq">
        {FAQ.map((f) => (
          <details key={f.q}>
            <summary>{f.q}</summary>
            <p className="muted">{f.a || `Date: ${tba(FEST.date)}. Venue: ${tba(FEST.venue)}.`}</p>
          </details>
        ))}
      </section>
    </>
  )
}
