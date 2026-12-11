import { Link } from 'react-router-dom'
import PageHead from '../components/PageHead.jsx'
import PassCompare from '../components/pass/PassCompare.jsx'
import { STEPS } from '../data/site.js'

export default function HowToJoin() {
  return (
    <>
      <PageHead kicker="How to join" title="From sign up to participation" description="How to join the Notre Dame Annual Science Festival & GKC: sign up, complete your profile and register for segments and events." />
      <section className="wrap">
        <ol className="steps">
          {STEPS.map((s, i) => (
            <li key={s.t}><span className="steps__n">{i + 1}</span><div><h2 className="h3">{s.t}</h2><p className="muted">{s.d}</p></div></li>
          ))}
        </ol>
        <PassCompare />
        <p><Link to="/signup" className="btn">Register now</Link></p>
        <div className="panel">
          <h2 className="h3">Want to help promote the festival?</h2>
          <p className="muted">Students can apply to represent their campus (CR) or division (DR), and clubs can apply to become an Official Club Partner. Read the benefits and apply with your Google account.</p>
          <div className="row">
            <Link to="/join/cr-dr" className="btn btn--ghost">Apply as CR &amp; DR</Link>
            <Link to="/join/club-partner" className="btn btn--ghost">Apply as Club Partner</Link>
          </div>
        </div>
      </section>
    </>
  )
}
