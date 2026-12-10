import { useEffect, useState } from 'react'
import usePortals from '../../lib/usePortals.js'
import { scrollToApply } from './scrollToApply.js'

/* Mobile-only "Apply Now" bar. Shown only after the hero has scrolled away; hidden while the form area or the footer is on screen. */
export default function StickyApply({ heroId = 'crdr-hero', ctaId = 'crdr-cta', portal = 'crdr' }) {
  const { stateOf } = usePortals()
  const [pastHero, setPastHero] = useState(false)
  const [blocked, setBlocked] = useState(false)   // form area or footer visible

  useEffect(() => {
    const hero = document.getElementById(heroId)
    if (!hero || !('IntersectionObserver' in window)) return
    const io = new IntersectionObserver(([en]) => setPastHero(!en.isIntersecting && en.boundingClientRect.top < 0))
    io.observe(hero)
    const seen = new Set()
    const watch = ['apply', ctaId].map((id) => document.getElementById(id)).concat(document.querySelector('.foot')).filter(Boolean)
    const io2 = new IntersectionObserver((list) => {
      list.forEach((en) => (en.isIntersecting ? seen.add(en.target) : seen.delete(en.target)))
      setBlocked(seen.size > 0)
    })
    watch.forEach((el) => io2.observe(el))
    return () => { io.disconnect(); io2.disconnect() }
  }, [heroId, ctaId])

  const state = stateOf(portal)
  if (!pastHero || blocked || state === 'closed') return null
  return (
    <div className="stickyapply" role="region" aria-label="Apply now">
      <a href="#apply" className="btn" onClick={scrollToApply}>{state === 'coming_soon' ? 'Applications open soon' : 'APPLY NOW \u2192'}</a>
    </div>
  )
}
