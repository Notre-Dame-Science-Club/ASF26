/* Smooth-scroll to the form area and move keyboard focus there. */
export function scrollToApply(e) {
  const el = document.getElementById('apply')
  if (!el) return
  e?.preventDefault()
  el.scrollIntoView({ behavior: window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' })
  el.setAttribute('tabindex', '-1')
  el.focus({ preventScroll: true })
}
