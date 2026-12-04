import { useState } from 'react'
import EventForm from './EventForm.jsx'

const TYPES = { solo: 'Solo', team: 'Team', both: 'Solo or team' }
const eligible = (s, p) => !s.applicabilityTags?.length || s.applicabilityTags.includes(p.studentClass) || (p.applicabilityTags || []).some((t) => s.applicabilityTags.includes(t))

export default function EventCard({ subSegment: s, profile, myRegistrations, onDone }) {
  const [open, setOpen] = useState(false)
  const mine = myRegistrations.find((r) => r.subSegment?._id === s._id && r.registrationStatus !== 'rejected')
  const ok = eligible(s, profile)
  const state = mine ? { cls: `badge--${mine.registrationStatus}`, text: mine.registrationStatus } : !s.registrationOpen ? { cls: '', text: 'Closed' } : !ok ? { cls: '', text: 'Not for your class' } : { cls: '', text: 'Open' }
  return (
    <div className="acc">
      <button type="button" className="acc__head" aria-expanded={open} aria-controls={`ev-${s._id}`} onClick={() => setOpen((v) => !v)}>
        <strong>{s.name}</strong>
        <span className="muted">{s.registrationFee > 0 ? `${s.registrationFee} BDT` : 'Free'}</span>
        <span className="muted">{TYPES[s.registrationType]}</span>
        <span className={`badge ${state.cls}`}>{state.text}</span>
      </button>
      {open && (
        <div className="acc__body" id={`ev-${s._id}`}>
          {mine ? (
            <div className="panel">
              {mine.myRole === 'leader'
                ? <p>{mine.registrationType === 'team' ? 'You registered as the team leader' : 'You registered for this event'}</p>
                : <p>You are part of team {mine.teamName}, added by {mine.leader.name}. You cannot register again.</p>}
              <p className={`badge badge--${mine.registrationStatus}`}>{mine.registrationStatus}</p>
            </div>
          ) : !s.registrationOpen ? <p className="panel muted">Registration is closed for this event.</p>
            : !ok ? <p className="panel muted">This event is not open for your class.</p>
              : <EventForm subSegment={s} profile={profile} onDone={onDone} />}
        </div>
      )}
    </div>
  )
}
