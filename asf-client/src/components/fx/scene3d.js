import {
  WebGLRenderer, Scene, PerspectiveCamera, Group, BufferGeometry, Float32BufferAttribute,
  Points, LineLoop, LineSegments, ShaderMaterial, LineBasicMaterial, AdditiveBlending, Curve, Vector3,
  TubeGeometry, Mesh, SphereGeometry, BackSide, MathUtils,
} from 'three'

/*
  "Orbital Core": the 3D background behind every page except the home hero (which has its own banner art).
  Everything is taken from the festival banner:
    - a halftone dot globe (the globe at the bottom of the banner), land dots bright, sea dots dim
    - orbit rings with a light that runs round them (the "Choose your orbit" idea)
    - crimson dragon coils (the big red rings on the left of the banner), endless as you scroll
    - a thin tower truss with a carriage and a catch arm (the tower in the logo)
    - drifting dust
  The globe sweeps from side to side while you scroll and gets dim when it is behind the text, so text stays readable.
  Pointer tilts the scene. A click or tap sends a light wave over the globe.
  Called from FxField.jsx, which loads this file only when the browser is idle (three.js is not in the first download).
*/

const GLSL_NOISE = /* glsl */`
float hash3(vec3 p){ p = 50.0 * fract(p * 0.3183099 + vec3(0.71, 0.113, 0.419)); return -1.0 + 2.0 * fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float vnoise(vec3 x){
  vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(hash3(i), hash3(i + vec3(1,0,0)), f.x), mix(hash3(i + vec3(0,1,0)), hash3(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(hash3(i + vec3(0,0,1)), hash3(i + vec3(1,0,1)), f.x), mix(hash3(i + vec3(0,1,1)), hash3(i + vec3(1,1,1)), f.x), f.y), f.z);
}
float fbm(vec3 p){ float a = 0.5, s = 0.0; for (int i = 0; i < 4; i++) { s += a * vnoise(p); p = p * 2.03 + 1.7; a *= 0.5; } return s; }
`

const GLOBE_VERT = /* glsl */`
${GLSL_NOISE}
uniform float uPix, uPulse;
varying float vLand, vLit, vFace, vBand;
void main() {
  vec3 p = position;
  vLand = smoothstep(0.0, 0.09, fbm(p * 1.7 + 4.2));
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  vec3 nv = normalize(normalMatrix * p);
  vFace = nv.z;
  vLit = clamp(dot(nv, normalize(vec3(-0.5, 0.7, 0.6))) * 0.5 + 0.5, 0.0, 1.0);
  vBand = exp(-pow((p.y - (uPulse * 2.6 - 1.3)) * 4.5, 2.0));
  float front = smoothstep(-0.25, 0.35, vFace);
  float size = mix(1.0, 2.7, vLand) * (0.35 + 1.0 * vLit) * (0.45 + 0.55 * front) * (1.0 + vBand * 1.4);
  gl_PointSize = size * uPix * (9.0 / -mv.z);
  gl_Position = projectionMatrix * mv;
}`
const GLOBE_FRAG = /* glsl */`
uniform float uAlpha;
varying float vLand, vLit, vFace, vBand;
void main() {
  float d = length(gl_PointCoord - 0.5);
  if (d > 0.5) discard;
  vec3 land = mix(vec3(1.0, 0.38, 0.48), vec3(1.0, 0.93, 0.9), vLit);
  vec3 col = mix(vec3(0.75, 0.08, 0.22), land, vLand) + vec3(1.0, 0.5, 0.5) * vBand;
  float vis = mix(0.12, 1.0, smoothstep(-0.25, 0.35, vFace));
  gl_FragColor = vec4(col, smoothstep(0.5, 0.35, d) * vis * uAlpha * (0.55 + 0.45 * vLand));
}`

const ATMOS_VERT = /* glsl */`
varying vec3 vN, vV;
void main() {
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz);
  gl_Position = projectionMatrix * mv;
}`
const ATMOS_FRAG = /* glsl */`
uniform float uAlpha;
varying vec3 vN, vV;
void main() {
  float f = pow(1.0 - max(dot(normalize(vN), normalize(vV)), 0.0), 3.2);
  gl_FragColor = vec4(vec3(1.0, 0.22, 0.34) * f, f * 0.75 * uAlpha);
}`

const RING_VERT = /* glsl */`
attribute float aAng; varying float vT;
void main() { vT = aAng; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`
const RING_FRAG = /* glsl */`
uniform float uHead, uAlpha; varying float vT;
void main() {
  float trail = pow(1.0 - mod(uHead - vT, 1.0), 6.0);
  gl_FragColor = vec4(vec3(1.0, 0.35, 0.45) * (0.3 + trail * 1.6), (0.16 + trail * 0.8) * uAlpha);
}`

const SAT_VERT = /* glsl */`
uniform float uPix;
void main() { vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_PointSize = 11.0 * uPix * (10.0 / -mv.z); gl_Position = projectionMatrix * mv; }`
const SAT_FRAG = /* glsl */`
uniform float uAlpha;
void main() { float d = length(gl_PointCoord - 0.5) * 2.0; if (d > 1.0) discard; float g = pow(1.0 - d, 2.0); gl_FragColor = vec4(mix(vec3(1.0, 0.3, 0.4), vec3(1.0), g), g * uAlpha); }`

const COIL_VERT = /* glsl */`
varying vec3 vN, vV; varying vec2 vUv;
void main() {
  vUv = uv;
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz);
  gl_Position = projectionMatrix * mv;
}`
const COIL_FRAG = /* glsl */`
uniform float uTime, uAlpha, uRibs;
varying vec3 vN, vV; varying vec2 vUv;
void main() {
  float rim = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 2.2);
  float rib = 0.5 + 0.5 * sin(vUv.x * uRibs);
  float hl = pow(0.5 + 0.5 * sin(vUv.x * 60.0 - uTime * 1.2), 10.0);
  vec3 col = vec3(0.62, 0.03, 0.15) * (0.35 + 0.65 * rib) + vec3(1.0, 0.25, 0.35) * rim * 1.2 + vec3(1.0, 0.7, 0.7) * hl * 0.55;
  gl_FragColor = vec4(col, (0.55 + 0.4 * rim) * uAlpha);
}`

const DUST_VERT = /* glsl */`
attribute float aSeed; uniform float uTime, uScroll, uPix; varying float vA;
void main() {
  vec3 p = position;
  p.y = mod(p.y + uScroll * (0.25 + aSeed * 0.5) + uTime * 0.04 * (0.5 + aSeed) + 6.0, 12.0) - 6.0;
  p.x += sin(uTime * 0.2 + aSeed * 40.0) * 0.15;
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = (1.2 + aSeed * 2.2) * uPix * (10.0 / -mv.z);
  vA = 0.25 + 0.5 * aSeed;
}`
const DUST_FRAG = /* glsl */`
varying float vA;
void main() { float d = length(gl_PointCoord - 0.5); if (d > 0.5) discard; gl_FragColor = vec4(mix(vec3(1.0, 0.45, 0.5), vec3(1.0, 0.92, 0.88), vA), vA * 0.7 * smoothstep(0.5, 0.2, d)); }`

class Helix extends Curve {
  constructor(r, h, k) { super(); this.r = r; this.h = h; this.k = k }
  getPoint(t, out = new Vector3()) {
    const a = t * this.k * Math.PI * 2
    return out.set(Math.cos(a) * this.r, (t - 0.5) * this.h, Math.sin(a) * this.r)
  }
}

const smooth = (a, b, x) => { const t = MathUtils.clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t) }
const BLEND = { transparent: true, depthWrite: false, blending: AdditiveBlending }

export function createScene(canvas) {
  const renderer = new WebGLRenderer({ canvas, alpha: true, antialias: innerWidth > 900, powerPreference: 'low-power' })
  renderer.setClearColor(0x000000, 0)
  const still = matchMedia('(prefers-reduced-motion: reduce)')
  const small = innerWidth < 760

  const scene = new Scene()
  const camera = new PerspectiveCamera(40, 1, 0.1, 60)
  camera.position.z = 10
  const U = { uTime: { value: 0 }, uPix: { value: 1 }, uScroll: { value: 0 } }
  const disposables = []
  const track = (x) => { disposables.push(x); return x }

  const root = new Group(); scene.add(root)

  // ---- planet: halftone globe + atmosphere + orbit rings with satellites
  const planet = new Group(); root.add(planet)
  const globeUniforms = { uPix: U.uPix, uPulse: { value: -1 }, uAlpha: { value: 0.8 } }
  const N = small ? 4200 : 9000
  const gp = new Float32Array(N * 3), golden = Math.PI * (3 - Math.sqrt(5))
  for (let i = 0; i < N; i++) {
    const y = 1 - (i / (N - 1)) * 2, r = Math.sqrt(1 - y * y), a = golden * i
    gp[i * 3] = Math.cos(a) * r; gp[i * 3 + 1] = y; gp[i * 3 + 2] = Math.sin(a) * r
  }
  const gg = track(new BufferGeometry()); gg.setAttribute('position', new Float32BufferAttribute(gp, 3))
  const globe = new Points(gg, track(new ShaderMaterial({ vertexShader: GLOBE_VERT, fragmentShader: GLOBE_FRAG, uniforms: globeUniforms, ...BLEND })))
  globe.frustumCulled = false
  planet.add(globe)

  const atmosUniforms = { uAlpha: { value: 0.8 } }
  planet.add(new Mesh(track(new SphereGeometry(1.07, 48, 32)), track(new ShaderMaterial({ vertexShader: ATMOS_VERT, fragmentShader: ATMOS_FRAG, uniforms: atmosUniforms, side: BackSide, ...BLEND }))))

  const ringDefs = [
    { r: 1.38, rx: 1.25, rz: 0.3, spin: 0.11, off: 0 },
    { r: 1.66, rx: 0.5, rz: -0.6, spin: -0.07, off: 0.4 },
    { r: 2.0, rx: -0.9, rz: 0.2, spin: 0.05, off: 0.7 },
  ].slice(0, small ? 2 : 3)
  const rings = ringDefs.map((d) => {
    const g = new Group(); g.rotation.set(d.rx, 0, d.rz); planet.add(g)
    const seg = 220, pos = new Float32Array(seg * 3), ang = new Float32Array(seg)
    for (let i = 0; i < seg; i++) { const a = (i / seg) * Math.PI * 2; pos.set([Math.cos(a) * d.r, 0, Math.sin(a) * d.r], i * 3); ang[i] = i / seg }
    const geo = track(new BufferGeometry())
    geo.setAttribute('position', new Float32BufferAttribute(pos, 3)); geo.setAttribute('aAng', new Float32BufferAttribute(ang, 1))
    const lu = { uHead: { value: 0 }, uAlpha: { value: 0.8 } }
    const line = new LineLoop(geo, track(new ShaderMaterial({ vertexShader: RING_VERT, fragmentShader: RING_FRAG, uniforms: lu, ...BLEND })))
    line.frustumCulled = false; g.add(line)
    const sgeo = track(new BufferGeometry()); sgeo.setAttribute('position', new Float32BufferAttribute([0, 0, 0], 3))
    const su = { uPix: U.uPix, uAlpha: lu.uAlpha }
    const sat = new Points(sgeo, track(new ShaderMaterial({ vertexShader: SAT_VERT, fragmentShader: SAT_FRAG, uniforms: su, ...BLEND })))
    sat.frustumCulled = false; g.add(sat)
    return { d, g, lu, sat }
  })

  // ---- dragon coils: endless helices that slide with the page
  function makeCoil(r, h, k, tube, ribs) {
    const geo = track(new TubeGeometry(new Helix(r, h, k), k * 70, tube, 10, false))
    const u = { uTime: U.uTime, uAlpha: { value: 0.75 }, uRibs: { value: ribs } }
    const mesh = new Mesh(geo, track(new ShaderMaterial({ vertexShader: COIL_VERT, fragmentShader: COIL_FRAG, uniforms: u, transparent: true })))
    mesh.frustumCulled = false
    const holder = new Group(); holder.add(mesh); root.add(holder)
    return { holder, mesh, pitch: h / k, u }
  }
  const coilA = makeCoil(1.5, 26, 11, 0.1, 700)
  const coilB = makeCoil(0.85, 26, 20, 0.055, 900)
  coilB.holder.visible = !small

  // ---- tower truss with a moving carriage and a catch arm
  const truss = new Group(); root.add(truss)
  const tp = [], W = 0.34, SEG = 0.55, TN = 44
  for (let i = -TN / 2; i < TN / 2; i++) {
    const y0 = i * SEG, y1 = y0 + SEG
    tp.push(-W, y0, 0, -W, y1, 0, W, y0, 0, W, y1, 0, -W, y0, 0, W, y0, 0)
    if (i % 2 === 0) tp.push(-W, y0, 0, W, y1, 0); else tp.push(W, y0, 0, -W, y1, 0)
  }
  const tg = track(new BufferGeometry()); tg.setAttribute('position', new Float32BufferAttribute(tp, 3))
  const trussLines = new LineSegments(tg, track(new LineBasicMaterial({ color: 0xffd9d9, opacity: 0.2, ...BLEND })))
  trussLines.frustumCulled = false
  const trussHold = new Group(); trussHold.add(trussLines); truss.add(trussHold)
  const carriage = new Group(); truss.add(carriage)
  const cg = track(new BufferGeometry())
  cg.setAttribute('position', new Float32BufferAttribute([-0.5, -0.2, 0, 0.5, -0.2, 0, 0.5, -0.2, 0, 0.5, 0.2, 0, 0.5, 0.2, 0, -0.5, 0.2, 0, -0.5, 0.2, 0, -0.5, -0.2, 0, -0.5, 0, 0, -2.2, 0, 0], 3))
  carriage.add(new LineSegments(cg, track(new LineBasicMaterial({ color: 0xff6b7d, opacity: 0.75, ...BLEND }))))
  const tip = new Points(track(new BufferGeometry().setAttribute('position', new Float32BufferAttribute([-2.2, 0, 0], 3))),
    track(new ShaderMaterial({ vertexShader: SAT_VERT, fragmentShader: SAT_FRAG, uniforms: { uPix: U.uPix, uAlpha: { value: 0.9 } }, ...BLEND })))
  tip.frustumCulled = false; carriage.add(tip)
  truss.visible = !small

  // ---- dust
  const DN = small ? 260 : 520, dp = new Float32Array(DN * 3), ds = new Float32Array(DN)
  for (let i = 0; i < DN; i++) { dp.set([(Math.random() - 0.5) * 16, (Math.random() - 0.5) * 12, -6 + Math.random() * 8], i * 3); ds[i] = Math.random() }
  const dg = track(new BufferGeometry())
  dg.setAttribute('position', new Float32BufferAttribute(dp, 3)); dg.setAttribute('aSeed', new Float32BufferAttribute(ds, 1))
  const dust = new Points(dg, track(new ShaderMaterial({ vertexShader: DUST_VERT, fragmentShader: DUST_FRAG, uniforms: U, ...BLEND })))
  dust.frustumCulled = false; scene.add(dust)

  // ---- state
  let path = '/', raf = 0, dead = false, last = performance.now(), t0 = last
  let s = scrollY / innerHeight, px = 0, py = 0, tx = 0, ty = 0, clickT = -99, heroH = 0, shownOpacity = -1
  let halfH = 3.64, halfW = 5.8, narrow = false

  function resize() {
    const w = innerWidth, h = innerHeight
    const ratio = Math.min(devicePixelRatio || 1, 1.5)
    renderer.setPixelRatio(ratio); renderer.setSize(w, h, false)
    camera.aspect = w / h; camera.updateProjectionMatrix()
    halfH = Math.tan(MathUtils.degToRad(20)) * camera.position.z; halfW = halfH * camera.aspect
    narrow = camera.aspect < 0.8
    U.uPix.value = ratio * MathUtils.clamp(h / 900, 0.7, 1.25)
    measureHero()
  }
  function measureHero() { heroH = path === '/' ? document.getElementById('home')?.offsetHeight || innerHeight : 0 }

  function draw(now) {
    const t = (now - t0) / 1000
    const home = path === '/'
    U.uTime.value = t
    U.uScroll.value = s * halfH * 2 * 0.3
    const unit = halfH * 2 // world units per viewport height

    // planet sweeps side to side with the scroll; dim when it is behind the text
    const freq = home ? 0.5 : 0.36, phase = home ? 1.02 : 1.1
    const sx = Math.sin(s * freq + phase)
    const R = narrow ? Math.min(halfW * 0.95, 1.7) : Math.min(halfH * 0.66, 2.5)
    planet.position.set(sx * halfW * (narrow ? 0.62 : 0.8), -halfH * 0.18 + Math.cos(s * freq * 0.8 + 1) * halfH * 0.32, -1)
    planet.scale.setScalar(R)
    planet.rotation.set(py * 0.12, px * 0.2, -0.35)
    globe.rotation.y = t * 0.07 + s * 0.25
    const a = (narrow ? 0.4 : 0.85) * (0.35 + 0.65 * smooth(0.25, 0.62, Math.abs(sx)))
    globeUniforms.uAlpha.value = a; atmosUniforms.uAlpha.value = a
    for (const r of rings) {
      r.lu.uAlpha.value = a
      r.g.rotation.y = t * r.d.spin
      const head = (t * 0.09 + r.d.off) % 1
      r.lu.uHead.value = head
      const ang = head * Math.PI * 2
      r.sat.position.set(Math.cos(ang) * r.d.r, 0, Math.sin(ang) * r.d.r)
    }
    const since = (t - clickT) / 1.5
    globeUniforms.uPulse.value = since >= 0 && since <= 1 ? since : -1

    // coils slide up slower than the page; shifting by exactly one pitch looks identical, so they never run out
    const spin = t * 0.15 + s * 0.4
    coilA.holder.position.set(-halfW * (narrow ? 1.0 : 0.98), ((s * unit * 0.18) % coilA.pitch) - 1, 1.2)
    coilA.holder.rotation.set(0, spin, 0.18); coilA.u.uAlpha.value = narrow ? 0.4 : 0.7
    coilB.holder.position.set(halfW * 1.02, ((s * unit * 0.1) % coilB.pitch) + 1, -3)
    coilB.holder.rotation.set(0, -spin * 1.3, -0.25); coilB.u.uAlpha.value = 0.55

    truss.position.set(halfW * 0.92, 0, -1.5)
    trussHold.position.y = -((s * unit * 0.35) % (SEG * 2))
    carriage.position.y = Math.sin(t * 0.35) * halfH * 0.7

    root.rotation.set(py * 0.05, px * 0.08, home ? 0 : -0.06)
    renderer.render(scene, camera)

    // the home hero has its own picture: fade this background in as the hero scrolls away
    const op = home ? smooth(heroH * 0.35, heroH * 0.85, scrollY) : 1
    if (Math.abs(op - shownOpacity) > 0.004) { canvas.style.opacity = String(op); shownOpacity = op }
  }

  function frame(now) {
    raf = requestAnimationFrame(frame)
    const dt = Math.min(0.05, (now - last) / 1000); last = now
    s += (scrollY / innerHeight - s) * (1 - Math.exp(-dt * 5))
    px += (tx - px) * (1 - Math.exp(-dt * 3)); py += (ty - py) * (1 - Math.exp(-dt * 3))
    draw(now)
  }
  let pending = 0
  function drawOnce() { cancelAnimationFrame(pending); pending = requestAnimationFrame((n) => { s = scrollY / innerHeight; draw(n) }) }

  const onMove = (e) => { tx = (e.clientX / innerWidth - 0.5) * 2; ty = (e.clientY / innerHeight - 0.5) * 2 }
  const onClick = (e) => {
    if (still.matches) return
    if (!e.target.closest('a,button,input,select,textarea,label,summary,.panel,.card,.teaser,.acc,.notice,.steps li,.nav')) clickT = (performance.now() - t0) / 1000
  }
  const onVis = () => {
    cancelAnimationFrame(raf)
    if (!document.hidden && !still.matches && !dead) { last = performance.now(); raf = requestAnimationFrame(frame) }
  }
  const onResize = () => { resize(); if (still.matches) drawOnce() }

  addEventListener('resize', onResize)
  addEventListener('pointermove', onMove, { passive: true })
  addEventListener('click', onClick)
  document.addEventListener('visibilitychange', onVis)
  if (still.matches) addEventListener('scroll', drawOnce, { passive: true })
  resize()
  if (still.matches) drawOnce(); else raf = requestAnimationFrame(frame)

  return {
    setPath(p) { path = p; measureHero(); if (still.matches) drawOnce() },
    dispose() {
      dead = true
      cancelAnimationFrame(raf); cancelAnimationFrame(pending)
      removeEventListener('resize', onResize); removeEventListener('pointermove', onMove); removeEventListener('click', onClick)
      removeEventListener('scroll', drawOnce); document.removeEventListener('visibilitychange', onVis)
      disposables.forEach((d) => d.dispose())
      renderer.dispose(); renderer.forceContextLoss()
    },
  }
}
