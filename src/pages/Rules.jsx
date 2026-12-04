import PageHead from '../components/PageHead.jsx'
import { RULES } from '../data/site.js'

export default function Rules() {
  return (
    <>
      <PageHead kicker="Rules" title="Rules and regulations" />
      <section className="wrap two">
        <div className="panel"><h2 className="h3">Participants</h2><ul className="ticks">{RULES.participants.map((r) => <li key={r}>{r}</li>)}</ul></div>
        <div className="panel"><h2 className="h3">Visitors</h2><ul className="ticks">{RULES.visitors.map((r) => <li key={r}>{r}</li>)}</ul></div>
      </section>
      <p className="wrap muted section">{RULES.general}</p>
    </>
  )
}
