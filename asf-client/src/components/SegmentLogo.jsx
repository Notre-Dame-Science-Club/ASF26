import { useEffect, useState } from 'react'
import { segmentLogo } from '../data/events.js'

/* Shows the logo set in the admin panel (segment.logoUrl), or /img/segments/<segment-id>.png.
   Until a logo exists, a dashed placeholder box is shown instead. */
export default function SegmentLogo({ segment, number, size = 'md' }) {
  const [failed, setFailed] = useState(false)
  const src = segment.logoUrl || segmentLogo(segment.id)
  useEffect(() => { setFailed(false) }, [src])
  return (
    <span className={`slogo slogo--${size}${failed ? ' slogo--empty' : ''}`}>
      {failed
        ? <span className="slogo__ph" aria-hidden="true"><b>{number ? String(number).padStart(2, '0') : 'LOGO'}</b><i>logo</i></span>
        : <img src={src} alt={`${segment.name} logo`} loading="lazy" onError={() => setFailed(true)} />}
    </span>
  )
}
