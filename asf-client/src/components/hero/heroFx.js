/*
  Effects for the home hero. No React in here, so it can be tested on its own.

    initHeroFx(root) -> cleanup()

  What it does
    - Smooth pointer parallax: sets --px and --py (-1..1) on the hero, CSS does the rest.
    - The robot turns its head toward the pointer and the "O" in SCIENCE follows it with its iris.
      With no pointer (phones, or an idle desktop) both wander on their own.
    - Optional particle canvas (.hx__fx). The home page leaves it out, the page already has its own dots.
    - Click anywhere: a ripple and a shockwave. Click the robot: it jumps and waves right away.
    - Now and then the logo glitches for a third of a second.
    - Buttons lean toward the pointer a little.
  Stops when the hero is off screen or the tab is hidden. Reduced motion: only a still frame.
*/
const clamp = (v, a, b) => Math.min(b, Math.max(a, v))
const LINES = ['Hi!', 'Hey!', 'Boop!', 'Yay!', 'Hello']

// Robot head and iris centres in the logo's own coordinates (viewBox 806 x 586).
const ROBOT = { x: 695, y: 168 }
const IRIS = { x: 398.9, y: 254.6 }

export default function initHeroFx(root) {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches
  const logo = root.querySelector('.hx__logo')
  const svg = logo && logo.querySelector('svg')
  const look = svg && svg.querySelector('#robotLook')
  const iris = svg && svg.querySelector('.iris')
  const robot = svg && svg.querySelector('#robot')
  const hiText = svg && svg.querySelector('.hi-t')
  const cv = root.querySelector('.hx__fx')
  const ctx = cv && cv.getContext('2d')
  const timers = new Set()
  const later = (fn, ms) => { const id = setTimeout(() => { timers.delete(id); fn() }, ms); timers.add(id); return id }

  root.classList.add('is-live')
  if (reduce) return () => {}

  let W = 0, H = 0, dpr = 1, raf = 0, onscreen = true, parts = [], shocks = []
  const ptr = { nx: 0, ny: 0, x: 0, y: 0, cx: -9999, cy: -9999, lx: 0, ly: 0, last: -1e9, hx: 0, hy: 0 }

  /* ---------- canvas ---------- */
  function spawn(anywhere) {
    return { x: Math.random() * W, y: anywhere ? Math.random() * H : H + 12, vx: (Math.random() - .5) * .2, vy: -(.12 + Math.random() * .42), r: .7 + Math.random() * 1.7, z: .35 + Math.random() * .65, ph: Math.random() * 6.28 }
  }
  function resize() {
    const r = root.getBoundingClientRect()
    W = r.width; H = r.height; dpr = Math.min(devicePixelRatio || 1, 1.5)
    if (!cv) return
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    const n = clamp(Math.round((W * H) / (W < 700 ? 20000 : 13000)), 28, 120)
    parts = Array.from({ length: n }, () => spawn(true))
  }
  function draw(t) {
    if (!ctx) return
    ctx.clearRect(0, 0, W, H)
    shocks = shocks.filter((s) => (s.t += 1) < 60)
    for (const p of parts) {
      p.ph += .01
      p.vx += Math.sin(p.ph) * .004
      const dx = p.x - ptr.cx, dy = p.y - ptr.cy, d2 = dx * dx + dy * dy
      if (d2 < 150 * 150) { const d = Math.sqrt(d2) || 1, f = (1 - d / 150) * .9; p.vx += (dx / d) * f; p.vy += (dy / d) * f }
      for (const s of shocks) {
        const ex = p.x - s.x, ey = p.y - s.y, ed = Math.hypot(ex, ey) || 1, ring = s.t * 11
        if (Math.abs(ed - ring) < 40) { const f = (1 - s.t / 60) * 2.4; p.vx += (ex / ed) * f; p.vy += (ey / ed) * f }
      }
      p.vx *= .965; p.vy = p.vy * .965 + (-(.16 + p.z * .3)) * .035
      p.x += p.vx; p.y += p.vy
      if (p.y < -12 || p.x < -20 || p.x > W + 20) Object.assign(p, spawn(false), { x: Math.random() * W })
    }
    for (let i = 0; i < parts.length; i++) {
      const a = parts[i]
      for (let j = i + 1; j < parts.length; j++) {
        const b = parts[j], d = Math.hypot(a.x - b.x, a.y - b.y)
        if (d < 92) { ctx.strokeStyle = `rgba(255,90,103,${.22 * (1 - d / 92)})`; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke() }
      }
      const pd = Math.hypot(a.x - ptr.cx, a.y - ptr.cy)
      if (pd < 170) { ctx.strokeStyle = `rgba(255,190,196,${.5 * (1 - pd / 170)})`; ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(ptr.cx, ptr.cy); ctx.stroke() }
    }
    for (const p of parts) {
      ctx.fillStyle = `rgba(255,${150 + Math.round(70 * p.z)},${156 + Math.round(60 * p.z)},${.25 + .55 * p.z})`
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r * (.8 + p.z * .5), 0, 6.2832); ctx.fill()
    }
  }

  /* ---------- pointer ---------- */
  function onMove(e) {
    const r = root.getBoundingClientRect()
    ptr.lx = e.clientX; ptr.ly = e.clientY
    ptr.nx = clamp(((e.clientX - r.left) / r.width) * 2 - 1, -1, 1)
    ptr.ny = clamp(((e.clientY - r.top) / r.height) * 2 - 1, -1, 1)
    ptr.cx = e.clientX - r.left; ptr.cy = e.clientY - r.top
    ptr.last = performance.now()
    spotDirty = true
  }
  function onLeave() { ptr.cx = ptr.cy = -9999; ptr.last = performance.now() - 2500 }
  function onDown(e) {
    const r = root.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top
    shocks.push({ x, y, t: 0 })
    const rip = document.createElement('i'); rip.className = 'hx__ripple'; rip.style.left = x + 'px'; rip.style.top = y + 'px'
    root.appendChild(rip); later(() => rip.remove(), 950)
  }
  let spotDirty = false, spotX = 0, spotY = 0

  /* ---------- robot ---------- */
  let n = 0
  function hello() {
    if (hiText) hiText.textContent = LINES[n++ % LINES.length]
    root.classList.remove('is-hello'); void root.offsetWidth; root.classList.add('is-hello')
    later(() => root.classList.remove('is-hello'), 2900)
  }
  if (robot) robot.addEventListener('click', hello)

  /* ---------- frame loop ---------- */
  function frame(t) {
    raf = requestAnimationFrame(frame)
    if (!onscreen || document.hidden) return
    const idle = t - ptr.last > 3200
    let tx = ptr.nx, ty = ptr.ny
    if (idle) { tx = Math.sin(t * .00045) * .7; ty = Math.cos(t * .00033) * .35 }
    ptr.x += (tx - ptr.x) * .06; ptr.y += (ty - ptr.y) * .06
    if (Math.abs(ptr.x - ptr.hx) > .0015 || Math.abs(ptr.y - ptr.hy) > .0015) {
      ptr.hx = ptr.x; ptr.hy = ptr.y
      root.style.setProperty('--px', ptr.x.toFixed(3)); root.style.setProperty('--py', ptr.y.toFixed(3))
    }
    if (spotDirty || idle) {
      const r = root.getBoundingClientRect()
      const tgtX = idle ? r.width * (.5 + ptr.x * .35) : ptr.cx, tgtY = idle ? r.height * (.45 + ptr.y * .3) : ptr.cy
      spotX += (tgtX - spotX) * .12; spotY += (tgtY - spotY) * .12
      root.style.setProperty('--sx', spotX.toFixed(0) + 'px'); root.style.setProperty('--sy', spotY.toFixed(0) + 'px')
      if (Math.abs(tgtX - spotX) < .5 && Math.abs(tgtY - spotY) < .5) spotDirty = false
    }
    if (svg && look && iris) {
      const r = svg.getBoundingClientRect(), k = r.width / 806
      const gx = idle ? r.left + r.width * (.5 + ptr.x * .6) : ptr.lx
      const gy = idle ? r.top + r.height * (.4 + ptr.y * .5) : ptr.ly
      const rx = r.left + ROBOT.x * k, ry = r.top + ROBOT.y * k
      const deg = clamp(((gx - rx) / r.width) * 26, -13, 13), lift = clamp((gy - ry) / r.height, -1, 1)
      look.setAttribute('transform', `rotate(${deg.toFixed(2)} ${ROBOT.x} ${ROBOT.y + 24}) translate(${(deg * .25).toFixed(2)} ${(lift * 2.4).toFixed(2)})`)
      const ix = r.left + IRIS.x * k, iy = r.top + IRIS.y * k
      const ox = clamp((gx - ix) / (r.width * .25), -1, 1) * 6.5, oy = clamp((gy - iy) / (r.height * .25), -1, 1) * 6.5
      iris.setAttribute('transform', `translate(${ox.toFixed(2)} ${oy.toFixed(2)})`)
    }
    draw(t)
  }

  /* ---------- tagline types itself after the reveal ---------- */
  const tg = svg && svg.querySelector('.tg-txt')
  if (tg) {
    const full = tg.textContent; tg.textContent = ''
    later(() => { let i = 0; const tick = () => { tg.textContent = full.slice(0, ++i); if (i < full.length) later(tick, 75) }; tick() }, 4300)
  }

  /* ---------- glitch ---------- */
  function glitchLoop() {
    later(() => {
      if (logo) { logo.classList.add('is-glitch'); later(() => logo.classList.remove('is-glitch'), 360) }
      glitchLoop()
    }, 6000 + Math.random() * 5000)
  }

  /* ---------- magnetic buttons ---------- */
  const btns = [...root.querySelectorAll('.hx__cta .btn')]
  const mag = btns.map((b) => {
    const move = (e) => { const r = b.getBoundingClientRect(); b.style.transform = `translate(${((e.clientX - r.left) / r.width - .5) * 10}px, ${((e.clientY - r.top) / r.height - .5) * 8}px)` }
    const out = () => { b.style.transform = '' }
    b.addEventListener('pointermove', move); b.addEventListener('pointerleave', out)
    return () => { b.removeEventListener('pointermove', move); b.removeEventListener('pointerleave', out) }
  })

  /* ---------- go ---------- */
  resize()
  const ro = new ResizeObserver(resize); ro.observe(root)
  const io = new IntersectionObserver(([en]) => { onscreen = en.isIntersecting }, { threshold: 0 }); io.observe(root)
  root.addEventListener('pointermove', onMove); root.addEventListener('pointerleave', onLeave); root.addEventListener('pointerdown', onDown)
  raf = requestAnimationFrame(frame)
  glitchLoop()

  return () => {
    cancelAnimationFrame(raf); ro.disconnect(); io.disconnect()
    root.removeEventListener('pointermove', onMove); root.removeEventListener('pointerleave', onLeave); root.removeEventListener('pointerdown', onDown)
    if (robot) robot.removeEventListener('click', hello)
    mag.forEach((off) => off())
    timers.forEach(clearTimeout); timers.clear()
  }
}
