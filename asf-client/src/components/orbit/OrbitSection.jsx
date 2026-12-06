import { useState } from 'react'
import { Link } from 'react-router-dom'
import '../../styles/orbit.css'
import OrbitRing from './OrbitRing.jsx'
import OrbitPanel from './OrbitPanel.jsx'
import useFestSegments from '../../lib/useFestSegments.js'

/*
  "Choose your orbit": pick a segment on the ring, then open an event to read it and register.
  The segments come from useFestSegments, so whatever the admin panel publishes appears here.
*/
export default function OrbitSection() {
  const { segments, loaded } = useFestSegments()
  const [picked, setPicked] = useState(null)
  if (!segments.length) return null
  const active = segments.find((s) => s.id === picked) || segments[0]

  return (
    <section className="wrap section orbit" id="orbit" data-shape="dust" aria-labelledby="orbit-h">
      <h2 className="orbit__title" id="orbit-h">Choose your orbit</h2>
      <p className="lede">Select a segment, then open an event to read what you will do and its rules. Categories follow your class as of November 2026.</p>
      <div className="orbit__grid">
        <OrbitRing segments={segments} activeId={active.id} onSelect={setPicked} />
        <OrbitPanel key={active.id} segment={active} loaded={loaded} />
      </div>
      <p className="orbit__foot"><Link to="/segments" className="btn btn--ghost">Browse every segment and event</Link></p>
    </section>
  )
}
