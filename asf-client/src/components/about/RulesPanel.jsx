import { RULES } from '../../data/about.js'

/* Rules and regulations. Sticks beside the description on wide screens. */
export default function RulesPanel() {
  return (
    <aside className="panel about__rules" aria-labelledby="rules-h">
      <h2 className="kicker" id="rules-h">Rules and regulations</h2>
      <h3 className="rules__h">For participants</h3>
      <ul className="ticks">{RULES.participants.map((r) => <li key={r}>{r}</li>)}</ul>
      <h3 className="rules__h">For visitors</h3>
      <ul className="ticks">{RULES.visitors.map((r) => <li key={r}>{r}</li>)}</ul>
      <h3 className="rules__h">General</h3>
      <p className="muted">{RULES.general}</p>
    </aside>
  )
}
