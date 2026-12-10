import { useState } from 'react'
import { Link } from 'react-router-dom'
import OrbitEvent from './OrbitEvent.jsx'

/* The right-hand side: the active segment's name and its events. Give it key={segment.id} so it resets on change. */
export default function OrbitPanel({ segment, loaded }) {
  const [openId, setOpenId] = useState(segment.events[0]?.id)
  return (
    <div className="orbit__panel" aria-live="polite">
      <h3 className="orbit__seg">{segment.name}</h3>
      {segment.sub && <p className="orbit__sub">{segment.sub}</p>}
      <ul className="orbit__events">
        {segment.events.map((e) => (
          <OrbitEvent key={e.id} event={e} loaded={loaded} open={openId === e.id} onToggle={() => setOpenId(openId === e.id ? null : e.id)} />
        ))}
      </ul>
      <Link to={`/segments#${segment.id}`} className="orbit__all">See all {segment.name} events on the Segments page →</Link>
    </div>
  )
}
