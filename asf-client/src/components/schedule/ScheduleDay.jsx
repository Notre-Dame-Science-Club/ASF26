import { Link } from 'react-router-dom'
import { fmtDhakaDate } from '../../lib/festTimer.js'

/* One day: its date and the timetable, or a note when nothing is announced yet. */
export default function ScheduleDay({ day }) {
  return (
    <div id={`panel-${day.id}`} role="tabpanel" aria-labelledby={`tab-${day.id}`}>
      <h2 className="h3">{fmtDhakaDate(`${day.date}T12:00:00+06:00`)}</h2>
      {day.items.length ? (
        <ol className="sched">
          {day.items.map((it) => (
            <li key={`${it.time}-${it.title}`} className="sched__row">
              <time className="sched__time">{it.time}</time>
              <div>
                <b>{it.eventId ? <Link to={`/events/${it.eventId}`}>{it.title}</Link> : it.title}</b>
                {it.place && <span className="muted">{it.place}</span>}
              </div>
            </li>
          ))}
        </ol>
      ) : (
        <p className="panel muted">The schedule for this day has not been announced yet. It will appear here as soon as it is published.</p>
      )}
    </div>
  )
}
