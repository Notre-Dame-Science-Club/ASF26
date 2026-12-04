import { Link } from 'react-router-dom'
import PageHead from '../components/PageHead.jsx'
import { STEPS } from '../data/site.js'

export default function HowToJoin() {
  return (
    <>
      <PageHead kicker="How to join" title="From form to participation card" />
      <section className="wrap">
        <ol className="steps">
          {STEPS.map((s, i) => (
            <li key={s.t}><span className="steps__n">{i + 1}</span><div><h2 className="h3">{s.t}</h2><p className="muted">{s.d}</p></div></li>
          ))}
        </ol>
        <p><Link to="/register" className="btn">Register now</Link></p>
      </section>
    </>
  )
}
