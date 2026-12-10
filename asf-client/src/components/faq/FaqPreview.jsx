import { Link } from 'react-router-dom'
import { FAQ, FEST, tba } from '../../data/site.js'

/* The answer text of one FAQ entry. An entry with no text of its own is the "when and where" one. */
export const faqAnswer = (f) => f.a || `Date: ${tba(FEST.date)}. Venue: ${tba(FEST.venue)}.`

/* The questions people ask first. Matched by their position in data/site.js FAQ, so wording can change without touching this. */
const PICKS = [3, 4, 6, 10, 11]

/* Home page, near the bottom: a few common questions that open in place, and a link to the full FAQ page. */
export default function FaqPreview() {
  const items = PICKS.map((i) => FAQ[i]).filter(Boolean)
  return (
    <section className="wrap section faqhome" data-shape="dust" aria-labelledby="faqhome-h">
      <div className="faqhome__head">
        <p className="kicker">FAQ</p>
        <h2 className="h2" id="faqhome-h">Common questions</h2>
      </div>
      <div className="faq">
        {items.map((f) => (
          <details key={f.q}>
            <summary>{f.q}</summary>
            <p className="muted">{faqAnswer(f)}</p>
          </details>
        ))}
      </div>
      <p className="faqhome__more"><Link to="/faq" className="btn btn--ghost btn--sm">More questions &rarr;</Link></p>
    </section>
  )
}
