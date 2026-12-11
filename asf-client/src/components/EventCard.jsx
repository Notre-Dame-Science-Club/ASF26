import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import EventForm from './EventForm.jsx'
import { findEventByName } from '../data/events.js'
import usePassInfo from '../lib/usePassInfo.js'

const TYPES = { solo: 'Solo', team: 'Team', both: 'Solo or team' }
// Same rule as the server (utils/eventRules.ts): applicabilityTags, else the union of the category class lists,
// else no class limit (for example Old School Quiz stays open to alumni and "Other").
const eligibleClasses = (s) => {
  if (s.applicabilityTags?.length) return s.applicabilityTags
  return [...new Set((s.categories || []).flatMap((c) => c.classes || []))]
}
const eligible = (s, p) => {
  const tags = eligibleClasses(s)
  return !tags.length || tags.includes(p.studentClass) || (p.applicabilityTags || []).some((t) => tags.includes(t))
}
// Events that never take website registration (Step 10): invitation only, or on the spot at the festival.
const MODE_NOTE = {
  invite: { label: 'Invitation only', text: 'This event is by invitation only. Selected teams are contacted by the organisers.' },
  onspot: { label: 'On the spot', text: 'Registration for this event is on the spot at the festival. No website registration is needed.' },
}

export default function EventCard({ subSegment: s, profile, myRegistrations, onDone, autoOpen }) {
  const [open, setOpen] = useState(Boolean(autoOpen))
  const ref = useRef(null)
  const { info: passInfo } = usePassInfo()
  const fullPass = passInfo?.passes?.full
  const info = findEventByName(s.name) // full description from the Events page data
  const mine = myRegistrations.find((r) => r.subSegment?._id === s._id && r.registrationStatus !== 'rejected')
  const ok = eligible(s, profile)
  const modeNote = MODE_NOTE[s.registrationMode]
  const state = mine ? { cls: `badge--${mine.registrationStatus}`, text: mine.registrationStatus } : modeNote ? { cls: '', text: modeNote.label } : !s.registrationOpen ? { cls: '', text: 'Closed' } : !ok ? { cls: '', text: 'Not for your class' } : { cls: '', text: 'Open' }

  useEffect(() => { if (autoOpen) ref.current?.scrollIntoView({ block: 'center' }) }, [autoOpen])

  return (
    <div className="acc" ref={ref}>
      <button type="button" className="acc__head" aria-expanded={open} aria-controls={`ev-${s._id}`} onClick={() => setOpen((v) => !v)}>
        <strong>{s.name}</strong>
        <span className="muted">{s.registrationFee > 0 ? `${s.registrationFee} BDT` : 'Free'}</span>
        <span className="muted">{TYPES[s.registrationType]}</span>
        <span className={`badge ${state.cls}`}>{state.text}</span>
      </button>
      {open && (
        <div className="acc__body" id={`ev-${s._id}`}>
          {info && <p className="muted"><Link to={`/events/${info.id}`}>Read the full rules and details</Link></p>}
          {mine ? (
            <div className="panel">
              {mine.myRole === 'leader'
                ? <p>{mine.registrationType === 'team' ? 'You registered as the team leader' : 'You registered for this event'}</p>
                : <p>You are part of team {mine.teamName}, added by {mine.leader.name}. You cannot register again.</p>}
              <p className={`badge badge--${mine.registrationStatus}`}>{mine.registrationStatus}</p>
              {fullPass?.enabled && s.grantsFullPass && (
                <p className="pcmp__free" role="note">{mine.registrationStatus === 'confirmed' ? `This registration gives you a free ${fullPass.title}.` : `You get a free ${fullPass.title} when this registration is confirmed.`}</p>
              )}
            </div>
          ) : modeNote ? <p className="panel muted">{modeNote.text}</p>
            : !s.registrationOpen ? <p className="panel muted">Registration is closed for this event.</p>
            : !ok ? <p className="panel muted">This event is not open for your class.</p>
              : <EventForm subSegment={s} profile={profile} onDone={onDone} />}
        </div>
      )}
    </div>
  )
}
