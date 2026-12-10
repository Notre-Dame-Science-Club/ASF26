import PageHead from '../components/PageHead.jsx'
import { FAQ } from '../data/site.js'
import { faqAnswer } from '../components/faq/FaqPreview.jsx'

export default function Faq() {
  return (
    <>
      <PageHead kicker="FAQ" title="Questions, answered" description="Frequently asked questions about the Notre Dame Annual Science Festival & GKC: registration, segments, schedule and rules." />
      <section className="wrap faq">
        {FAQ.map((f) => (
          <details key={f.q}>
            <summary>{f.q}</summary>
            <p className="muted">{faqAnswer(f)}</p>
          </details>
        ))}
      </section>
    </>
  )
}
