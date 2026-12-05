import { useEffect, useState } from 'react'
import { segmentLogo } from '../data/events.js'

/* Shows /img/segments/<segment-id>.png. Until that file is uploaded, a dashed placeholder box is shown instead. */
export default function SegmentLogo({ segment, number, size = 'md' }) {
  const [failed, setFailed] = useState(false)
  useEffect(() => { setFailed(false) }, [segment.id])
  return (
    <span className={`slogo slogo--${size}${failed ? ' slogo--empty' : ''}`}>
      {failed
        ? <span className="slogo__ph" aria-hidden="true"><b>{number ? String(number).padStart(2, '0') : 'LOGO'}</b><i>logo</i></span>
        : <img src={segmentLogo(segment.id)} alt={`${segment.name} logo`} loading="lazy" onError={() => setFailed(true)} />}
    </span>
  )
}
