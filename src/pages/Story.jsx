import PageHead from '../components/PageHead.jsx'
import { CLUB } from '../data/site.js'

export default function Story() {
  return (
    <>
      <PageHead kicker="Story" title="It started in 1955" />
      <section className="wrap prose">
        <p>On 18 September 1955, biologist Father R.W. Timm, C.S.C., established the Notre Dame Science Club.</p>
        <p>It was the country's first science club and the pioneer of the science club movement in Bangladesh.</p>
        <p className="quote">Its goal was "{CLUB.motto}".</p>
        <p>The Annual Science Festival is the club's flagship event, where students from schools and colleges compete, exhibit and learn together.</p>
      </section>
      <section className="wrap section">
        <ol className="timeline">
          <li><span>Founder</span><b>Father R.W. Timm, C.S.C., biologist</b></li>
          <li><span>Last year</span><b>A three-day festival, 16 to 18 April 2026</b></li>
          <li><span>Host</span><b>{CLUB.college}</b></li>
        </ol>
      </section>
    </>
  )
}
