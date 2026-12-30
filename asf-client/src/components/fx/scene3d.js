import { WebGLRenderer, Scene, PerspectiveCamera, Group, MathUtils, Vector3 } from 'three'
import { createSky } from './parts/sky.js'
import { createEarth } from './parts/earth.js'
import { createArcs } from './parts/arcs.js'
import { createTower, SEG } from './parts/tower.js'
import { createCyborg } from './parts/cyborg.js'
import { createDust } from './parts/dust.js'
import { createRocket } from './parts/rocket.js'
import { POSE, chapterPose, genericPose, caption } from './story.js'

/*
  "The Ascent": the 3D story behind every page except the home hero (which has its own banner art).
  Everything here is taken from the event banner and drawn in its own language: wine sky and light shafts, the red earth rising
  from the bottom edge, the cream tower on the left with the three red arcs of the "dragon" coiled round it, and the helmeted
  cyborg printed in halftone dots on the right. Parts are in parts/, the tale (poses per chapter) is in story.js.

  The page tells the story: sections carry data-fx="chapter" (or "chapter:side" when the free half is on that side).
  Poses glide into each other. Pages without chapters scroll through the same tale in miniature (scroll = altitude).
  The pointer tilts the world and the cyborg looks at it. A click or tap on empty space sends a ring out from Dhaka.
  Loaded by FxField.jsx when the browser is idle (three.js is not part of the first download).
*/
const DEG = Math.PI / 180
const smooth = (a, b, x) => { const t = MathUtils.clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t) }

export function createScene(canvas, opts = {}) {
  const YEARS = opts.years || 25
  const renderer = new WebGLRenderer({ canvas, alpha: false, antialias: true, powerPreference: 'default' })
  const still = matchMedia('(prefers-reduced-motion: reduce)')
  const small = innerWidth < 760

  const scene = new Scene()
  const camera = new PerspectiveCamera(40, 1, 0.1, 60)
  camera.position.z = 10
  const U = { uTime: { value: 0 }, uPix: { value: 1 }, uScroll: { value: 0 } }

  const sky = createSky(U); scene.add(sky.mesh)
  const dust = createDust(U, { small }); scene.add(dust.root)
  const earth = createEarth(U, { years: YEARS, small }); scene.add(earth.planet)
  const arcs = createArcs(U, { small }); scene.add(arcs.root)
  const tower = createTower(U, { small }); scene.add(tower.root)
  const cy = createCyborg(U, { small }); scene.add(cy.root)
  const rocket = createRocket(U, { festStart: opts.festStart }); scene.add(rocket.root)
  const padV = new Vector3(), tgtV = new Vector3()

  // caption beside the tower
  const hud = document.createElement('div')
  hud.className = 'fxhud'; hud.setAttribute('aria-hidden', 'true')
  hud.innerHTML = '<i></i><span></span>'
  document.body.appendChild(hud)
  const hudText = hud.querySelector('span'), hudBar = hud.querySelector('i')
  let hudLast = '', hudShown = false
  hud.style.display = 'none'

  // ================= STATE =================
  let path = '/', raf = 0, dead = false, last = performance.now(), t0 = last, elapsed = 0
  let s = scrollY / innerHeight, sv = 0, sp = 0, spT = 0, px = 0, py = 0, tx = 0, ty = 0, clickT = -99, heroH = 0, shownOpacity = -1
  let halfH = 3.64, halfW = 5.8, narrow = false, docH = innerHeight * 3
  let sections = [], chapter = null, lastChapter = '__', wakeT = -99
  const ctx = { capR: 2.4 }
  const cur = { ...chapterPose('hero', null, ctx) }
  const spin = [0, 0, 0]
  let gutL = 200, gutR = 200   // free space (px) left and right of the page content

  function scan() {
    const first = document.querySelector('main .wrap, main .phead')
    if (first) { const r = first.getBoundingClientRect(); if (r.width) { gutL = Math.max(0, r.left); gutR = Math.max(0, innerWidth - r.right) } }
    sections = [...document.querySelectorAll('[data-fx]')].map((el) => { const [name, side] = el.dataset.fx.split(':'); return { el, name, side } })
    docH = document.documentElement.scrollHeight
  }
  function pickChapter() {
    if (!sections.length) return null
    const mid = innerHeight * 0.5
    let above = null
    for (const c of sections) {
      if (!c.el.isConnected) continue
      const r = c.el.getBoundingClientRect()
      if (r.top <= mid && r.bottom > mid) return { ...c, r }
      if (r.top <= mid) above = { ...c, r }
    }
    return above || { ...sections[0], r: sections[0].el.getBoundingClientRect() }
  }

  function resize() {
    const w = innerWidth, h = innerHeight
    const ratio = Math.min(devicePixelRatio || 1, 1.75, Math.sqrt(3010000/(w*h)))
    renderer.setPixelRatio(ratio); renderer.setSize(w, h, false)
    camera.aspect = w / h; camera.updateProjectionMatrix()
    halfH = Math.tan(MathUtils.degToRad(20)) * camera.position.z; halfW = halfH * camera.aspect
    narrow = camera.aspect < 0.8
    ctx.capR = Math.max(camera.aspect * 1.35, 1.25)
    U.uPix.value = ratio * MathUtils.clamp(h / 900, 0.7, 1.25)
    sky.uniforms.uAspect.value = camera.aspect
    measureHero()
  }
  function measureHero() { heroH = path === '/' ? document.getElementById('home')?.offsetHeight || innerHeight : 0 }

  function targetPose() {
    if (path === '/' && sections.length) {
      chapter = pickChapter()
      if (chapter) {
        const pose = chapterPose(chapter.name, chapter.side, ctx)
        const {top,height} = chapter.r
        const slide = smooth(innerHeight * .55, -height + innerHeight * .45, top)
        pose.elon += (slide-.5) * 46
        if (chapter.name === 'legacy') {
          const time = smooth(65, Math.min(0,innerHeight - height), top)
          pose.elon = 10 + time*149
          pose.ev = narrow ? .46 : -.065 + .08 * Math.sin(time*6.283)
          pose.eu = narrow ? 0 : -.48
          pose.er = narrow ? Math.min(.36, camera.aspect*.69) : Math.min(camera.aspect*.33,.55)+.045*Math.sin(time*3.1416)
          pose.net = .29 + .71*time
          pose.et = 20 - 16*Math.sin(time*3.1416)
        }
        return pose
      }
    } else chapter = null
    ctx.pan = s
    const page = genericPose(sp, ctx, path)
    if (narrow) {
      page.eu = .82 - sp * 1.87
      page.ev = .53 - .76 * smooth(0,.7,s) - sp*.55
      page.er *= .73
      page.ea *= .74
    }
    return page
  }

  /* the cyborg stands in the free space at the right edge, half of it past the screen edge, as in the banner */
  function cyborgLayout(p) {
    if (narrow || p.ca < 0.02) return { u: 1.6, s: p.cs, a: 0 }
    let H = p.cs * innerHeight, vis = Math.min(gutR - 14, H * 0.62)
    if (gutR < 150) { H = Math.min(H, innerHeight * 0.52); vis = Math.max(64, H * 0.24) }   // no gutter: only peek in
    const Wd = H * 0.78
    const cx = innerWidth - vis + H * 0.3
    return { u: (cx / innerWidth) * 2 - 1, s: H / innerHeight, a: p.ca }
  }

  const place = (obj, u, v, z) => { const k = (camera.position.z - z) / camera.position.z; obj.position.set(u * halfW * k, v * halfH * k, z); return k }
  const tmpA = new Vector3(), tmpB = new Vector3()

  function draw(now, dt) {
    const t = elapsed = still.matches ? 0 : (now - t0) / 1000
    U.uTime.value = t
    U.uScroll.value = s * halfH * 2 * 0.3
    spT = docH > innerHeight ? MathUtils.clamp(scrollY / (docH - innerHeight), 0, 1) : 0
    sp += (spT - sp) * (1 - Math.exp(-dt * 5))

    // poses glide towards the chapter's pose
    const tp = targetPose(), k = lastChapter === '__' ? 1 : 1 - Math.exp(-dt * 4.2)
    for (const key of Object.keys(POSE)) cur[key] += (tp[key] - cur[key]) * k
    const cname = chapter ? chapter.name : path
    if (cname !== lastChapter) { lastChapter = cname; wakeT = t }
    const wake = t - wakeT

    // ---- sky
    const gx = 0.5 + cur.eu * 0.5, gy = MathUtils.clamp(0.5 + (cur.ev + cur.er) * 0.5 - 0.02, -0.4, 1.0)
    const su = sky.uniforms
    su.uAlt.value = cur.alt; su.uGlow.value.set(gx, gy); su.uShaft.value.set(gx - 0.05, gy - 0.03)
    su.uGlowAmt.value = cur.glow * (0.3 + 0.7 * cur.ea); su.uShafts.value = cur.shafts
    su.uFlash.value = Math.max(0, 1 - (t - clickT) * 1.6)
    dust.metU.uAmt.value = 0.25 + cur.alt * 0.75

    // ---- earth
    const ek = place(earth.planet, cur.eu + px*.043, cur.ev + py*.038 + .014*Math.sin(t*.72), -1)
    const R = Math.max(cur.er * halfH * ek, 0.001)
    earth.planet.scale.setScalar(R)
    earth.planet.rotation.set(py * 0.03, px * 0.05, 0)
    earth.spin.rotation.set((cur.elat - cur.et) * DEG, -(cur.elon + Math.sin(t * 0.24) * 14 + px*7) * DEG, 0)
    earth.coreU.uAlpha.value = earth.atmU.uAlpha.value = cur.ea
    earth.beaconU.uAlpha.value = cur.ea
    earth.netU.uNet.value = cur.net; earth.netU.uAlpha.value = cur.ea
    earth.updateHeads(t)
    const since = (t - clickT) / 1.8
    earth.coreU.uPulse.value = since >= 0 && since <= 1 ? since : -1
    earth.yearRing.rotation.z = -.054*t - sp*1.6
    earth.yearU.uAlpha.value = cur.yr * cur.ea
    if (chapter && chapter.name === 'legacy') {
      const p = MathUtils.clamp((innerHeight * 0.8 - chapter.r.top) / (chapter.r.height + innerHeight * 0.3), 0, 1)
      earth.yearU.uLit.value += (p * YEARS - earth.yearU.uLit.value) * 0.08
    }

    // ---- tower (left edge) and its cabin
    const gW = Math.max(gutL, 60) * (2 * halfW) / innerWidth                 // left gutter in world units
    const tscale = MathUtils.clamp(gW * 0.5, 0.5, 1.15) / 0.6
    tower.root.position.set(-halfW + gW * 0.5, 0, -0.5)
    tower.root.rotation.set(0.0, 0.5 + px * 0.18, 0); tower.root.scale.setScalar(tscale)
    tower.hold.position.y = -((s * halfH * 2 * 0.35) % (SEG * 2))
    tower.cabin.position.y = ((sp - 0.5) * 2 * halfH * 0.78) / tscale
    tower.cabinLightU.uChase.value = tower.cabin.position.y * tscale
    tower.lineMat.opacity = 0.3 * cur.ta; tower.cabinMat.opacity = 0.95 * cur.ta
    tower.beaconU.uAlpha.value = cur.ta; tower.cabinLightU.uAlpha.value = cur.ta
    const chaseY = -halfH * 1.2 + wake * halfH * 3.2
    tower.beaconU.uChase.value = wake < 1.2 ? chaseY : -99
    tower.root.visible = !small && cur.ta > 0.02

    // ---- the arcs: blend between "beside the tower" and "round the earth"
    const m = smooth(0, 1, MathUtils.clamp(cur.am, 0, 1))
    const towerU = -1 + (gW / (2 * halfW)) * 2 * 0.5 + 0.06
    arcs.arcs.forEach((a) => {
      const d = a.d, z = d.tower.z, tk = (camera.position.z - z) / camera.position.z
      tmpA.set((towerU + d.tower.du) * halfW * tk, d.tower.dv * halfH * tk, z)
      tmpB.copy(earth.planet.position)
      a.holder.position.lerpVectors(tmpA, tmpB, m)
      a.holder.scale.setScalar(Math.max(MathUtils.lerp(d.tower.r * halfH * tk, R * d.orbit.r, m), 0.001))
      a.holder.rotation.set(d.orbit.rx * m + py * 0.08, d.orbit.ry * m + px * 0.1, d.orbit.rz * m + (1 - m) * 0.0)
      a.spin += dt * d.spin * (1.38 + m * 1.16) + dt * MathUtils.clamp(sv,-1,1) * 1.85
      a.spinG.rotation.z = a.spin
      a.uni.uAlpha.value = cur.aa; a.headU.uAlpha.value = 0.95 * cur.aa
      a.headU.uBoost.value = 1 + Math.max(0, 1 - wake * 0.8) * 0.8
    })

    // ---- cyborg
    const L = cyborgLayout(cur)
    const ck = place(cy.root, L.u, cur.cv, 1)
    const pop = smooth(0, 1, L.a)
    cy.root.scale.setScalar(Math.max((L.s * 2 * halfH * ck / 4.4) * pop, 0.0001))
    cy.root.position.y += Math.sin(t * 0.9) * 0.025
    cy.root.visible = pop > 0.02
    cy.bust.rotation.set(0, -1.32 + cur.cy + px * 0.08, MathUtils.clamp(sv * 0.4, -0.2, 0.2))
    cy.head.rotation.y = MathUtils.clamp((px * halfW - cy.root.position.x) * 0.05, -0.3, 0.3)
    cy.head.rotation.x = 0.1 - MathUtils.clamp((-py * halfH - cy.root.position.y) * 0.04, -0.25, 0.25)
    cy.strands.rotation.z = Math.sin(t * 0.8) * 0.035; cy.strands.rotation.x = Math.sin(t * 0.6 + 1) * 0.025
    const beat = Math.max(0, 1 - wake * 0.7)
    cy.beat.value = beat
    cy.orbGlow.u.uBoost.value = 0.9 + Math.sin(t * 2.6) * 0.18 + beat * 0.6
    cy.eyeGlow.u.uBoost.value = (0.85 + Math.sin(t * 1.3) * 0.1 + beat * 0.7) * ((t % 5.3) > 5.2 ? 0.35 : 1)
    const H = L.s * 2 * halfH * ck
    cy.scan.value = wake < 1.3 ? cy.root.position.y - H * 0.5 + (wake / 1.3) * H : -99

    // ---- the rocket: from Dhaka (on the earth) to the March marker at the top of the screen
    earth.planet.updateMatrixWorld(true)
    padV.copy(earth.dhaka); earth.spin.localToWorld(padV)
    tgtV.set(-0.3 * halfW * 1.1, 0.6 * halfH * 1.1, -1)
    rocket.update(dt, smooth(0, 1, cur.rk), padV, tgtV, t)

    // ---- caption
    const label = caption(path, chapter ? chapter.name : '', YEARS, sp)
    if (label !== hudLast) { hudLast = label; hudText.textContent = label; hud.classList.remove('is-in'); void hud.offsetWidth; hud.classList.add('is-in') }
    const showHud = path !== '/' && !small && gutL >= 70 && cur.ta > 0.3
    if (showHud !== hudShown) { hudShown = showHud; hud.style.display = showHud ? '' : 'none' }
    hudBar.style.transform = `scaleY(${(path === '/' ? smooth(0, 1, spT) : sp).toFixed(3)})`
    hud.style.opacity = String(shownOpacity < 0 ? 0 : Math.min(1, shownOpacity))

    scene.rotation.set(0, 0, 0)
    renderer.render(scene, camera)

    // home: this scene fades in as the hero (which has its own picture) scrolls away
    const op = path === '/' ? smooth(heroH * 0.35, heroH * 0.85, scrollY) : 1
    if (Math.abs(op - shownOpacity) > 0.004) { canvas.style.opacity = String(op); shownOpacity = op }
  }

  function frame(now) {
    raf = requestAnimationFrame(frame)
    const dt = Math.min(0.05, (now - last) / 1000); last = now
    const target = scrollY / innerHeight
    sv += ((target - s) - sv) * (1 - Math.exp(-dt * 6))   // how fast the page is moving
    s += (target - s) * (1 - Math.exp(-dt * 5))
    px += (tx - px) * (1 - Math.exp(-dt * 3)); py += (ty - py) * (1 - Math.exp(-dt * 3))
    draw(now, dt)
  }
  let pending = 0
  function drawOnce() {
    cancelAnimationFrame(pending)
    pending = requestAnimationFrame((n) => { s = scrollY / innerHeight; if (!dead) { lastChapter = '__'; draw(n, .1) } }) // settle the pose in one go
  }

  const onMove = (e) => { tx = (e.clientX / innerWidth - 0.5) * 2; ty = (e.clientY / innerHeight - 0.5) * 2 }
  const onClick = (e) => {
    if (still.matches) return
    if (!e.target.closest('a,button,input,select,textarea,label,summary,.panel,.card,.teaser,.acc,.notice,.steps li,.nav')) clickT = (performance.now() - t0) / 1000
  }
  const onVis = () => {
    cancelAnimationFrame(raf)
    if (!document.hidden && !still.matches && !dead) { last = performance.now(); raf = requestAnimationFrame(frame) }
  }
  const updateMotion = () => { onVis(); if (still.matches) drawOnce() }
  still.addEventListener('change', updateMotion)
  const onResize = () => { resize(); scan(); if (still.matches) drawOnce() }
  const rescan = window.setInterval(scan, 1500)

  addEventListener('resize', onResize)
  addEventListener('pointermove', onMove, { passive: true })
  addEventListener('click', onClick)
  addEventListener('load', scan)
  document.addEventListener('visibilitychange', onVis)
  scan(); resize()
  if (still.matches) drawOnce(); else raf = requestAnimationFrame(frame)

  return {
    setPath(p) {
      path = p; measureHero(); lastChapter = '__'
      requestAnimationFrame(() => requestAnimationFrame(() => { if(!dead){scan(); if (still.matches) drawOnce()} }))
    },
    // for tests and screenshots: jump straight to the settled pose
    settle() { for (let i = 0; i < 60; i++) { sp = spT; draw(performance.now(), 0.1) } },
    dispose() {
      dead = true
      cancelAnimationFrame(raf); cancelAnimationFrame(pending); clearInterval(rescan)
      removeEventListener('resize', onResize); removeEventListener('pointermove', onMove); removeEventListener('click', onClick)
      removeEventListener('load', scan); still.removeEventListener('change', updateMotion); document.removeEventListener('visibilitychange', onVis)
      hud.remove()
      scene.traverse((o) => {
        o.geometry?.dispose()
        const ms = o.material ? (Array.isArray(o.material) ? o.material : [o.material]) : []
        ms.forEach((mt) => { for (const v of Object.values(mt.uniforms || {})) v.value?.isTexture && v.value.dispose(); mt.dispose() })
      })
      renderer.dispose(); renderer.forceContextLoss()
    },
  }
}
