import { useState } from 'react'
import '../styles/schedule.css'
import PageHead from '../components/PageHead.jsx'
import ScheduleDay from '../components/schedule/ScheduleDay.jsx'
import { SCHEDULE_DAYS } from '../data/schedule.js'
import { FEST } from '../data/site.js'

export default function Schedule() {
  const [dayId, setDayId] = useState(SCHEDULE_DAYS[0].id)
  const day = SCHEDULE_DAYS.find((d) => d.id === dayId) || SCHEDULE_DAYS[0]
  return (
    <>
      <PageHead kicker="Schedule" title="Three days, one festival" lede={`${FEST.date} at ${FEST.venue}.`} />
      <section className="wrap">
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
