import { useEffect, useState } from 'react'
import '../styles/schedule.css'
import { publicRequest } from '../lib/api.js'
import PageHead from '../components/PageHead.jsx'
import ScheduleDay from '../components/schedule/ScheduleDay.jsx'
import { SCHEDULE_DAYS } from '../data/schedule.js'
import { CALENDAR, FEST } from '../data/site.js'

export default function Schedule() {
  const [dayId, setDayId] = useState(SCHEDULE_DAYS[0].id)
  const [rows, setRows] = useState([])
  // The static file stays as the fallback when the API is unreachable or empty.
  useEffect(() => { publicRequest('/api/schedule').then((r) => setRows(r.data || [])).catch(() => {}) }, [])
  const days = rows.length
    ? SCHEDULE_DAYS.map((d, i) => ({ ...d, items: rows.filter((r) => r.day === i + 1).map((r) => ({ ...r, eventId: r.eventSlug })) }))
    : SCHEDULE_DAYS
  const day = days.find((d) => d.id === dayId) || days[0]
  return (
    <>
      <PageHead kicker="Schedule" title="Three days, one festival" lede={`${FEST.date} at ${FEST.venue}.`}
        description={`Full schedule of the Notre Dame Annual Science Festival & GKC: ${FEST.date} at ${FEST.venue}.`} />
      <section className="wrap">
        <p><a href={CALENDAR.google} target="_blank" rel="noopener noreferrer">📅 Add to calendar (set a reminder)</a>{' · '}<a href={CALENDAR.ics}>Apple / other calendar (.ics)</a></p>
        <div className="tabs" role="tablist" aria-label="Festival days">
          {SCHEDULE_DAYS.map((d) => (
            <button key={d.id} id={`tab-${d.id}`} type="button" role="tab" aria-selected={d.id === day.id} aria-controls={`panel-${d.id}`} onClick={() => setDayId(d.id)}>{d.label}</button>
          ))}
        </div>
        <ScheduleDay day={day} />
      </section>
    </>
  )
}
