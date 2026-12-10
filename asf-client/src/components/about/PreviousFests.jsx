import { PREVIOUS_FESTS } from '../../data/previousFests.js'
import useAbout from '../../lib/useAbout.js'
import { I } from '../Icons.jsx'

/* One card per past festival: cover photo and a link to its Facebook event page. */
export default function PreviousFests() {
  const fests = useAbout()?.fests || PREVIOUS_FESTS
  if (!fests.length) return null
  return (
    <section className="wrap section about__prev" aria-labelledby="prev-h">
      <p className="kicker">Looking back</p>
      <h2 className="about__title about__title--sm" id="prev-h">Previous festivals</h2>
      <ul className="prevgrid">
        {fests.map((f) => (
          <li key={f.title} className="prev">
            <div className="prev__cover">
              {f.cover
                ? <img src={f.cover} alt={`Cover photo of ${f.title}`} loading="lazy" />
                : <span className="prev__ph" aria-hidden="true">{f.title}</span>}
            </div>
            <div className="prev__body">
              <h3 className="prev__title">{f.title}</h3>
              {f.dates && <p className="muted">{f.dates}</p>}
              {f.facebook && (
                <a className="btn btn--ghost btn--sm" href={f.facebook} target="_blank" rel="noopener noreferrer">
                  {I.facebook}<span>Facebook event page</span>
                </a>
              )}
            </div>
          </li>
        ))}
      </ul>
    </section>
  )
}
