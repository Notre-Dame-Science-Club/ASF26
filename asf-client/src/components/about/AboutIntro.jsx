import Rich from './Rich.jsx'
import { ABOUT_INTRO } from '../../data/about.js'
import { FEST_TITLE, FEST } from '../../data/site.js'

/* General description of this year's festival. */
export default function AboutIntro() {
  return (
    <article className="about__intro">
      <p className="kicker">About the festival</p>
      <h2 className="about__title">{FEST_TITLE}</h2>
      <dl className="facts about__facts">
        <div><dt>Date</dt><dd>{FEST.date}</dd></div>
        <div><dt>Venue</dt><dd>{FEST.venue}</dd></div>
        <div><dt>Organized by</dt><dd>Notre Dame Science Club</dd></div>
      </dl>
      <div className="about__text">
        {ABOUT_INTRO.map((p) => <p key={p}><Rich text={p} /></p>)}
      </div>
    </article>
  )
}
