import { useEffect, useRef } from 'react'

/* Particles drift, flee the pointer, and burst outward on click or tap. */
export default function ParticleField() {
  const ref = useRef(null)
  useEffect(() => {
    const cv = ref.current, ctx = cv.getContext('2d')
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
    let W = 0, H = 0, dpr = 1, raf = 0, parts = [], mx = -9999, my = -9999, shock = []
    const host = cv.parentElement

    function size() {
      dpr = Math.min(devicePixelRatio || 1, 2)
      const r = host.getBoundingClientRect(); W = r.width; H = r.height
      cv.width = W * dpr; cv.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      const n = Math.round(Math.min(220, Math.max(60, (W * H) / 7500)))
      parts = Array.from({ length: n }, () => ({
        x: Math.random() * W, y: Math.random() * H, vx: (Math.random() - .5) * .25, vy: (Math.random() - .5) * .25,
        r: .8 + Math.random() * 1.8, h: Math.random(),
      }))
    }
    const local = (e) => { const r = host.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top] }
    const move = (e) => { [mx, my] = local(e) }
    const leave = () => { mx = my = -9999 }
    const down = (e) => { const [x, y] = local(e); mx = x; my = y; shock.push({ x, y, t: 0 }) }

    function tick() {
      ctx.clearRect(0, 0, W, H)
      shock = shock.filter((s) => (s.t += 1) < 70)
      for (const p of parts) {
        const dx = p.x - mx, dy = p.y - my, d2 = dx * dx + dy * dy
        if (d2 < 130 * 130) { const d = Math.sqrt(d2) || 1, f = (1 - d / 130) * 1.4; p.vx += dx / d * f; p.vy += dy / d * f }
        for (const s of shock) {
          const ex = p.x - s.x, ey = p.y - s.y, ed = Math.hypot(ex, ey) || 1, ring = s.t * 9
          if (Math.abs(ed - ring) < 38) { const f = (1 - s.t / 70) * 2.2; p.vx += ex / ed * f; p.vy += ey / ed * f }
        }
        p.vx *= .965; p.vy *= .965
        p.x += p.vx + (reduced ? 0 : Math.sin(p.y * .01 + performance.now() * .0003) * .06); p.y += p.vy
        if (p.x < -10) p.x = W + 10; if (p.x > W + 10) p.x = -10; if (p.y < -10) p.y = H + 10; if (p.y > H + 10) p.y = -10
        const speed = Math.min(1, Math.hypot(p.vx, p.vy) / 3)
        ctx.fillStyle = `rgba(255,${Math.round(70 + 120 * speed)},${Math.round(80 + 80 * speed)},${.35 + .5 * speed + .15 * p.h})`
        ctx.beginPath(); ctx.arc(p.x, p.y, p.r + speed * 1.6, 0, 6.2832); ctx.fill()
      }
      for (let i = 0; i < parts.length; i++) for (let j = i + 1; j < parts.length; j++) {
        const a = parts[i], b = parts[j], d = Math.hypot(a.x - b.x, a.y - b.y)
        if (d < 82) { ctx.strokeStyle = `rgba(216, 30, 69,${.2 * (1 - d / 82)})`; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke() }
      }
      raf = requestAnimationFrame(tick)
    }
    size(); addEventListener('resize', size)
    host.addEventListener('pointermove', move); host.addEventListener('pointerleave', leave); host.addEventListener('pointerdown', down)
    if (reduced) { tick(); cancelAnimationFrame(raf) } else tick()
    return () => {
      cancelAnimationFrame(raf); removeEventListener('resize', size)
      host.removeEventListener('pointermove', move); host.removeEventListener('pointerleave', leave); host.removeEventListener('pointerdown', down)
    }
  }, [])
  return <canvas ref={ref} className="field" aria-hidden="true" />
}
