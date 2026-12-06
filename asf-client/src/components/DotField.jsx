import { useEffect, useRef } from 'react'
import { useLocation } from 'react-router-dom'
import { FEST_SINCE } from '../data/fest.js'

/*
  One fixed set of dots behind the whole site. Each section marked with
  data-shape="logo|year|atom|helix|gear|dust" tells the dots what to become
  while that section is on screen. Sections with class "flip" put the shape on
  the left. Pages with no marked section get calm dust.

  Dots flee the pointer and burst outward on click or tap.
*/
const COLORS = ['#ffffff', '#ff8a92', '#ff3b4f', '#f4b83a']
const rand = (a, b) => a + Math.random() * (b - a)

export default function DotField() {
  const canvasRef = useRef(null)
  const refresh = useRef(() => {})
  const { pathname } = useLocation()

  useEffect(() => {
    const canvas = canvasRef.current
    const ctx = canvas.getContext('2d')
    const still = matchMedia('(prefers-reduced-motion: reduce)')
    const COUNT = innerWidth < 900 ? 1500 : 2800
    let raf = 0, dead = false

    const dots = Array.from({ length: COUNT }, (_, i) => ({
      x: rand(0, innerWidth), y: rand(0, innerHeight), vx: 0, vy: 0,
      i, seed: Math.random(), size: rand(1.5, 3),
    }))

    const shapes = {} // name -> points in the range -0.5..0.5
    const art = {}
    let glow = 0 // fades in the crisp logo behind its dots

    function sample(draw) {
      const S = 360
      const off = Object.assign(document.createElement('canvas'), { width: S, height: S })
      const c = off.getContext('2d', { willReadFrequently: true })
      draw(c, S)
      const data = c.getImageData(0, 0, S, S).data
      const points = []
      for (let y = 0; y < S; y += 2) for (let x = 0; x < S; x += 2)
        if (data[(y * S + x) * 4 + 3] > 130) points.push([x / S - .5, y / S - .5])
      for (let i = points.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [points[i], points[j]] = [points[j], points[i]] }
      return points
    }
    function fromImage(name, src) {
      const img = new Image()
      img.onload = () => {
        if (dead) return
        art[name] = img
        shapes[name] = sample((c, S) => {
          const r = Math.min(S / img.width, S / img.height)
          c.drawImage(img, (S - img.width * r) / 2, (S - img.height * r) / 2, img.width * r, img.height * r)
        })
        if (still.matches) frame(0)
      }
      img.src = src
    }
    fromImage('logo', '/img/logo-white.png')
    fromImage('gear', '/img/gear.png')

    const YEAR_FONT = '900 170px "Big Shoulders Display", "Arial Narrow", Impact, sans-serif'
    function makeYear() {
      shapes.year = sample((c, S) => {
        c.fillStyle = '#fff'; c.textAlign = 'center'; c.textBaseline = 'middle'
        c.font = YEAR_FONT; c.fillText(String(FEST_SINCE), S / 2, S / 2, S - 8)
      })
    }
    makeYear()
    document.fonts.load(YEAR_FONT).then(() => { if (!dead) { makeYear(); if (still.matches) frame(0) } }).catch(() => {})

    // Atom and DNA are computed every frame so they can rotate.
    function target(shape, d, t) {
      if (shape === 'atom') {
        if (d.i % 7 === 0) { const a = d.seed * 6.283, r = Math.sqrt((d.i % 100) / 100) * .075; return [Math.cos(a) * r, Math.sin(a) * r] }
        const ring = d.i % 3, a = d.seed * 6.283 + t * (.25 + ring * .06), tilt = ring * 1.047
        const x = Math.cos(a) * .48, y = Math.sin(a) * .16
        return [x * Math.cos(tilt) - y * Math.sin(tilt), x * Math.sin(tilt) + y * Math.cos(tilt)]
      }
      if (shape === 'helix') {
        const strand = d.i % 5 // 0,1: backbones. 2-4: base pairs
        const h = strand < 2 ? d.seed - .5 : Math.round(d.seed * 22) / 22 - .5
        const a = h * 12 + t * .8
        const side = strand === 0 ? 1 : strand === 1 ? -1 : ((d.i % 97) / 48 - 1)
        return [Math.cos(a) * .2 * side + h * .18, h * .95]
      }
      const points = shapes[shape]
      return points && points.length ? points[d.i % points.length] : null
    }

    let w = innerWidth, h = innerHeight, scene = null, slot = null, sections = []
    const collect = () => { sections = [...document.querySelectorAll('[data-shape]')].filter((s) => !s.hidden) }

    // On small screens each shape has its own space above its text and scrolls with it.
    function slotOf(section) {
      const top = section.getBoundingClientRect().top
      const pad = parseFloat(getComputedStyle(section).paddingTop)
      return { section, height: pad, y: top + pad - pad / 2 }
    }
    function pickScene() {
      const mid = innerHeight * .5
      scene = sections.find((s) => { const r = s.getBoundingClientRect(); return r.top <= mid && r.bottom > mid }) || sections[sections.length - 1] || null
      slot = null
      if (innerWidth <= 900) {
        const near = sections.filter((s) => s.dataset.shape !== 'dust').map(slotOf)
          .filter((x) => x.y > 0 && x.y < innerHeight)
          .sort((a, b) => Math.abs(a.y - innerHeight * .4) - Math.abs(b.y - innerHeight * .4))[0]
        if (near) { slot = near; scene = near.section }
        else if (scene && scene.dataset.shape !== 'dust') slot = slotOf(scene)
      }
      if (still.matches) frame(0)
    }
    function resize() {
      const ratio = Math.min(devicePixelRatio || 1, 2)
      w = innerWidth; h = innerHeight
      canvas.width = w * ratio; canvas.height = h * ratio
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0)
      pickScene()
    }
    refresh.current = () => { collect(); pickScene() }

    const pointer = { x: -999, y: -999 }
    const onMove = (e) => { pointer.x = e.clientX; pointer.y = e.clientY }
    const onUp = (e) => { if (e.pointerType !== 'mouse') pointer.x = pointer.y = -999 }
    const onLeave = () => { pointer.x = pointer.y = -999 }
    function burst(x, y, power = 26) {
      if (still.matches) return
      for (const d of dots) {
        const dx = d.x - x, dy = d.y - y, dist = Math.hypot(dx, dy) || 1
        if (dist < 320) { const f = (1 - dist / 320) * power; d.vx += dx / dist * f; d.vy += dy / dist * f }
      }
    }
    const onClick = (e) => {
      if (!e.target.closest('a,button,input,select,textarea,label,summary,.panel,.card,.teaser,.acc,.notice,.steps li,.nav')) burst(e.clientX, e.clientY)
    }

    function frame(ms) {
      const t = ms / 1000
      const shape = scene ? scene.dataset.shape : 'dust'
      const dust = shape === 'dust'
      const narrow = w <= 900
      const size = narrow ? Math.min(w * .74, (slot ? slot.height : h * .32) * .96) : Math.min(w * .43, h * .74, 600)
      const cx = narrow ? w / 2 : w * (scene && scene.classList.contains('flip') ? .27 : .745)
      const cy = narrow ? (slot ? slot.y : -h) : h * .53
      ctx.clearRect(0, 0, w, h)
      glow = still.matches ? (shape === 'logo' ? 1 : 0) : glow + ((shape === 'logo' ? 1 : 0) - glow) * .035
      if (art.logo && glow > .01) { // keeps the lettering of the club logo readable
        ctx.globalAlpha = .3 * glow
        ctx.drawImage(art.logo, cx - size / 2, cy - size / 2, size, size)
      }
      ctx.globalAlpha = dust ? .28 : .92
      for (let color = 0; color < COLORS.length; color++) {
        ctx.fillStyle = COLORS[color]
        for (let k = color; k < dots.length; k += COLORS.length) {
          const d = dots[k]
          let tx, ty
          if (dust) {
            if (k % 4 > 1) continue // fewer dots behind text-heavy sections
            tx = ((d.seed * 7919) % 1) * w + Math.sin(t * .3 + k) * 24
            ty = ((d.seed * 104729) % 1) * h + Math.cos(t * .25 + k) * 24
          } else {
            const p = target(shape, d, t)
            if (!p) continue
            tx = cx + p[0] * size + Math.sin(t * 2 + k) * 1.2
            ty = cy + p[1] * size + Math.cos(t * 2 + k) * 1.2
          }
          if (still.matches) { d.x = tx; d.y = ty }
          else {
            const pull = dust ? .004 : .014 + d.seed * .02
            d.vx = (d.vx + (tx - d.x) * pull) * .84
            d.vy = (d.vy + (ty - d.y) * pull) * .84
            const dx = d.x - pointer.x, dy = d.y - pointer.y, q = dx * dx + dy * dy
            if (q < 8100 && q > 0) { const dist = Math.sqrt(q), f = (1 - dist / 90) * 4; d.vx += dx / dist * f; d.vy += dy / dist * f }
            d.x += d.vx; d.y += d.vy
          }
          ctx.fillRect(d.x, d.y, d.size, d.size)
        }
      }
    }
    function loop(ms) { if (!still.matches) frame(ms); raf = requestAnimationFrame(loop) }

    let lastY = scrollY
    function onScroll() {
      const moved = scrollY - lastY
      lastY = scrollY
      pickScene()
      // Move shaped dots with the page so they do not trail behind their text.
      if (slot && !still.matches) for (const d of dots) d.y -= moved
    }

    addEventListener('resize', resize)
    addEventListener('scroll', onScroll, { passive: true })
    addEventListener('load', refresh.current)
    addEventListener('pointermove', onMove, { passive: true })
    addEventListener('pointerup', onUp)
    document.addEventListener('pointerleave', onLeave)
    addEventListener('click', onClick)
    collect(); resize()
    raf = requestAnimationFrame(loop)

    return () => {
      dead = true
      cancelAnimationFrame(raf)
      removeEventListener('resize', resize)
      removeEventListener('scroll', onScroll)
      removeEventListener('load', refresh.current)
      removeEventListener('pointermove', onMove)
      removeEventListener('pointerup', onUp)
      document.removeEventListener('pointerleave', onLeave)
      removeEventListener('click', onClick)
    }
  }, [])

  // A new page has new sections: look again once it has rendered.
  useEffect(() => {
    const id = requestAnimationFrame(() => refresh.current())
    return () => cancelAnimationFrame(id)
  }, [pathname])

  return <canvas ref={canvasRef} className="dotfield" aria-hidden="true" />
}
