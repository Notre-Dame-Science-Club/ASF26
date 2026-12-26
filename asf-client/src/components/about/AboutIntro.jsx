import Rich from './Rich.jsx'
import { ABOUT_INTRO } from '../../data/about.js'
import { CALENDAR, FEST_TITLE, FEST } from '../../data/site.js'

/* General description of this year's festival. */
export default function AboutIntro() {
  return (
    <article className="about__intro">
      <p className="kicker">About the festival</p>
      <h2 className="about__title">{FEST_TITLE}</h2>
      <dl className="facts about__facts">
        <div><dt>Date</dt><dd><a href={CALENDAR.google} target="_blank" rel="noopener noreferrer">{FEST.date}</a></dd></div>
        <div><dt>Venue</dt><dd><a href={FEST.venueUrl} target="_blank" rel="noopener noreferrer">{FEST.venue}</a></dd></div>
        <div><dt>Organized by</dt><dd>Notre Dame Science Club</dd></div>
      </dl>
      <div className="about__text">
        {ABOUT_INTRO.map((p) => <p key={p}><Rich text={p} /></p>)}
      </div>
    </article>
  )
}
