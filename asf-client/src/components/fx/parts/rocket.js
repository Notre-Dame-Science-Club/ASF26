import {
  Group, Mesh, LatheGeometry, CylinderGeometry, SphereGeometry, ExtrudeGeometry, Shape, Vector2, Vector3, Quaternion, ShaderMaterial, Points,
  BufferGeometry, Float32BufferAttribute, DynamicDrawUsage, AdditiveBlending, CanvasTexture, Sprite, SpriteMaterial, MathUtils,
} from 'three'
import { GLOW_VERT, GLOW_FRAG } from './glsl.js'

/*
  The rocket of the logo (the cream rocket inside the A), launching from Dhaka towards the festival: March 2027.
  It stands on Dhaka, ignites, climbs on a gravity-turn arc with a smoke and fire trail, and arrives at a marker that
  carries the festival dates and the days to go. The scene repeats while the countdown chapter is on screen.
*/
const SOLID_V = /* glsl */`varying vec3 vN; void main() { vN = normalize(normalMatrix * normal); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`
const SOLID_F = /* glsl */`
uniform vec3 uCol; varying vec3 vN;
void main() {
  vec3 N = normalize(vN); if (!gl_FrontFacing) N = -N;
  float k = 0.30 + 0.70 * max(dot(N, normalize(vec3(-0.5, 0.7, 0.6))), 0.0);
  float rim = pow(1.0 - clamp(N.z, 0.0, 1.0), 3.0);
  gl_FragColor = vec4(uCol * k + vec3(1.0, 0.22, 0.32) * rim * 0.45, 1.0);
}`
const FLAME_V = /* glsl */`varying float vT; void main() { vT = clamp(-position.y / 0.62, 0.0, 1.0); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`
const FLAME_F = /* glsl */`
uniform float uAmt, uFlick, uCore; varying float vT;
void main() {
  vec3 c = mix(vec3(1.0, 0.96, 0.82), vec3(1.0, 0.45, 0.18), smoothstep(0.0, 0.5, vT));
  c = mix(c, vec3(0.9, 0.08, 0.16), smoothstep(0.45, 1.0, vT));
  gl_FragColor = vec4(c, pow(1.0 - vT, 1.3) * uAmt * uFlick * mix(0.55, 1.0, uCore));
}`
const TRAIL_V = /* glsl */`
attribute float aAge, aSize; uniform float uPix; varying float vAge;
void main() {
  vAge = aAge; vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_PointSize = aSize * (0.45 + aAge * 1.7) * uPix * (10.0 / -mv.z);
  gl_Position = projectionMatrix * mv;
}`
const TRAIL_F = /* glsl */`
varying float vAge;
void main() {
  float d = length(gl_PointCoord - 0.5) * 2.0; if (d > 1.0) discard;
  vec3 c = mix(vec3(1.0, 0.72, 0.42), vec3(0.95, 0.32, 0.40), smoothstep(0.0, 0.35, vAge));
  c = mix(c, vec3(0.62, 0.30, 0.38), smoothstep(0.3, 1.0, vAge));
  float a = pow(1.0 - vAge, 1.6) * 0.5 * pow(1.0 - d, 1.2);
  gl_FragColor = vec4(c, a);
}`
const MARK_V = /* glsl */`uniform float uPix; void main() { vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_PointSize = 170.0 * uPix * (10.0 / -mv.z); gl_Position = projectionMatrix * mv; }`
const MARK_F = /* glsl */`
uniform float uAlpha, uTime, uBang;
void main() {
  float d = length(gl_PointCoord - 0.5) * 2.0; if (d > 1.0) discard;
  float p1 = fract(uTime * 0.35), p2 = fract(uTime * 0.35 + 0.5), pb = clamp(uBang, 0.0, 1.0);
  float r = smoothstep(0.05, 0.0, abs(d - p1)) * (1.0 - p1) * 0.6 + smoothstep(0.05, 0.0, abs(d - p2)) * (1.0 - p2) * 0.6;
  r += smoothstep(0.06, 0.0, abs(d - pb)) * (1.0 - pb) * step(0.001, pb) * 1.4;
  float core = pow(1.0 - d, 6.0) * (0.7 + 1.2 * (1.0 - pb) * step(0.001, pb));
  gl_FragColor = vec4(mix(vec3(1.0, 0.28, 0.34), vec3(1.0, 0.95, 0.9), core), (r + core + pow(1.0 - d, 3.0) * 0.18) * uAlpha);
}`

const solid = (hex) => new ShaderMaterial({ vertexShader: SOLID_V, fragmentShader: SOLID_F, uniforms: { uCol: { value: new Vector3(...hex) } } })
const CREAM = [0.99, 0.93, 0.84], CRIMSON = [0.82, 0.08, 0.22], WINE = [0.24, 0.02, 0.08]
const bez = (a, b, c, d, u, out) => {
  const v = 1 - u, w0 = v * v * v, w1 = 3 * v * v * u, w2 = 3 * v * u * u, w3 = u * u * u
  return out.set(a.x * w0 + b.x * w1 + c.x * w2 + d.x * w3, a.y * w0 + b.y * w1 + c.y * w2 + d.y * w3, a.z * w0 + b.z * w1 + c.z * w2 + d.z * w3)
}

function makeLabel(days) {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 300
  const x = c.getContext('2d')
  const rr = (X, Y, W, H, R) => { x.beginPath(); x.moveTo(X + R, Y); x.arcTo(X + W, Y, X + W, Y + H, R); x.arcTo(X + W, Y + H, X, Y + H, R); x.arcTo(X, Y + H, X, Y, R); x.arcTo(X, Y, X + W, Y, R); x.closePath() }
  rr(14, 14, 996, 272, 26); x.fillStyle = 'rgba(38,3,14,.82)'; x.fill(); x.lineWidth = 3; x.strokeStyle = 'rgba(255,90,109,.9)'; x.stroke()
  x.textAlign = 'center'; x.textBaseline = 'alphabetic'
  const font = (w, s) => `${w} ${s}px Inter, "Segoe UI", Arial, sans-serif`
  x.fillStyle = '#ff5a6d'; x.font = font(700, 30); if ('letterSpacing' in x) x.letterSpacing = '9px'
  x.fillText('DHAKA  →  MARCH', 512, 76)
  x.fillStyle = '#fdf1df'; x.font = font(900, 82); if ('letterSpacing' in x) x.letterSpacing = '2px'
  x.fillText('18–20 MARCH 2027', 512, 178)
  x.fillStyle = 'rgba(253,241,223,.78)'; x.font = font(600, 36); if ('letterSpacing' in x) x.letterSpacing = '8px'
  x.fillText(days > 0 ? `${days} DAYS TO GO` : 'LIFT-OFF', 512, 250)
  const t = new CanvasTexture(c); t.anisotropy = 4
  return t
}

export function createRocket(U, { festStart = '2027-03-18T00:00:00+06:00' } = {}) {
  const root = new Group(), ship = new Group(); root.add(ship)
  const body = new Group(); ship.add(body)    // +y is the way it points
  const lathe = (pts, mat) => new Mesh(new LatheGeometry(pts.map(([r, y]) => new Vector2(r, y)), 28), mat)
  body.add(lathe([[0.0, 0.52], [0.03, 0.48], [0.062, 0.41], [0.088, 0.33], [0.104, 0.24], [0.11, 0.14], [0.11, -0.3], [0.098, -0.4]], solid(CREAM)))
  body.add(lathe([[0.0, 0.521], [0.031, 0.481], [0.064, 0.411], [0.09, 0.33], [0.1, 0.285]], solid(CRIMSON)))
  const stripe = new Mesh(new CylinderGeometry(0.113, 0.113, 0.05, 28, 1, true), solid(CRIMSON)); stripe.position.y = -0.04; body.add(stripe)
  const win = new Mesh(new SphereGeometry(0.045, 16, 12), solid(WINE)); win.position.set(0, 0.13, 0.092); win.scale.set(1, 1, 0.5); body.add(win)
  const fin = new Shape(); fin.moveTo(0.09, 0.04); fin.lineTo(0.27, -0.3); fin.lineTo(0.27, -0.43); fin.lineTo(0.09, -0.34); fin.closePath()
  for (let k = 0; k < 3; k++) {
    const f = new Mesh(new ExtrudeGeometry(fin, { depth: 0.022, bevelEnabled: false }), solid(CRIMSON)); f.position.z = -0.011
    const g = new Group(); g.add(f); g.rotation.y = (k / 3) * Math.PI * 2; body.add(g)
  }
  const bell = new Mesh(new CylinderGeometry(0.075, 0.095, 0.12, 20), solid(WINE)); bell.position.y = -0.44; body.add(bell)

  // flame: an outer and a hot inner cone, plus a glow
  const flameU = { uAmt: { value: 0 }, uFlick: { value: 1 }, uCore: { value: 0 } }, coreU = { uAmt: flameU.uAmt, uFlick: flameU.uFlick, uCore: { value: 1 } }
  const mkFlame = (r, h, u) => { const g = new CylinderGeometry(r, 0.0, h, 18, 1, true); g.translate(0, -h / 2, 0); const m = new Mesh(g, new ShaderMaterial({ vertexShader: FLAME_V, fragmentShader: FLAME_F, uniforms: u, transparent: true, depthWrite: false, blending: AdditiveBlending })); m.position.y = -0.5; m.renderOrder = 6; return m }
  const flame = mkFlame(0.085, 0.62, flameU), flameIn = mkFlame(0.045, 0.42, coreU)
  body.add(flame, flameIn)
  const gg = new BufferGeometry(); gg.setAttribute('position', new Float32BufferAttribute([0, -0.52, 0], 3)); gg.setAttribute('aSize', new Float32BufferAttribute([150], 1)); gg.setAttribute('aPh', new Float32BufferAttribute([0.3], 1))
  const glowU = { uPix: U.uPix, uTime: U.uTime, uBoost: { value: 0 }, uAlpha: { value: 0.9 }, uCol: { value: new Vector3(1, 0.5, 0.25) } }
  const glow = new Points(gg, new ShaderMaterial({ vertexShader: GLOW_VERT, fragmentShader: GLOW_FRAG, uniforms: glowU, transparent: true, depthWrite: false, depthTest: false, blending: AdditiveBlending }))
  glow.frustumCulled = false; glow.renderOrder = 7; body.add(glow)

  // trail of smoke and fire (world space, so it stays behind as the rocket climbs)
  const MAXP = 200
  const tp = new Float32Array(MAXP * 3), ta = new Float32Array(MAXP).fill(1), ts = new Float32Array(MAXP), tv = new Float32Array(MAXP * 3), tl = new Float32Array(MAXP).fill(2)
  const tg = new BufferGeometry()
  const posA = new Float32BufferAttribute(tp, 3).setUsage(DynamicDrawUsage), ageA = new Float32BufferAttribute(ta, 1).setUsage(DynamicDrawUsage)
  tg.setAttribute('position', posA); tg.setAttribute('aAge', ageA); tg.setAttribute('aSize', new Float32BufferAttribute(ts, 1))
  const trail = new Points(tg, new ShaderMaterial({ vertexShader: TRAIL_V, fragmentShader: TRAIL_F, uniforms: { uPix: U.uPix }, transparent: true, depthWrite: false, blending: AdditiveBlending }))
  trail.frustumCulled = false; trail.renderOrder = 5; root.add(trail)
  let cursor = 0, acc = 0
  const spawn = (p, vx, vy, vz, size, life) => {
    const i = cursor; cursor = (cursor + 1) % MAXP
    tp.set([p.x, p.y, p.z], i * 3); tv.set([vx, vy, vz], i * 3); ta[i] = 0; ts[i] = size; tl[i] = life
    tg.attributes.aSize.needsUpdate = true
  }

  // the marker at the end of the climb: rings, and the dates
  const mg = new BufferGeometry(); mg.setAttribute('position', new Float32BufferAttribute([0, 0, 0], 3))
  const markU = { uPix: U.uPix, uTime: U.uTime, uAlpha: { value: 0 }, uBang: { value: 0 } }
  const marker = new Points(mg, new ShaderMaterial({ vertexShader: MARK_V, fragmentShader: MARK_F, uniforms: markU, transparent: true, depthWrite: false, depthTest: false, blending: AdditiveBlending }))
  marker.frustumCulled = false; marker.renderOrder = 7; root.add(marker)
  const days = Math.ceil((Date.parse(festStart) - Date.now()) / 86400000)
  const label = new Sprite(new SpriteMaterial({ map: makeLabel(days), transparent: true, depthTest: false, depthWrite: false, opacity: 0 }))
  label.scale.set(3.6, 3.6 * 300 / 1024, 1); label.renderOrder = 9; root.add(label)

  const A = new Vector3(), B = new Vector3(), C = new Vector3(), D = new Vector3(), pos = new Vector3(), ahead = new Vector3(), dir = new Vector3()
  const up = new Vector3(0, 1, 0), q = new Quaternion()
  let tlTime = 0, wasOn = false
  const LAUNCH = 1.5, FLIGHT = 6.8, END = LAUNCH + FLIGHT, LOOP = 12.5

  return {
    root,
    update(dt, pop, pad, target, t) {
      root.visible = pop > 0.02
      if (!root.visible) { wasOn = false; return }
      if (!wasOn) { wasOn = true; tlTime = 0 }
      tlTime = (tlTime + dt) % LOOP
      const tt = tlTime
      A.copy(pad); D.copy(target)
      const dx = D.x - A.x, dy = D.y - A.y
      B.set(A.x, A.y + dy * 0.5, A.z + (D.z - A.z) * 0.2); C.set(D.x - dx * 0.55, D.y - dy * 0.22, D.z)
      const flying = tt >= LAUNCH && tt < END
      const u = flying ? Math.pow((tt - LAUNCH) / FLIGHT, 1.75) : tt < LAUNCH ? 0 : 1
      bez(A, B, C, D, u, pos); bez(A, B, C, D, Math.min(1, u + 0.015), ahead)
      dir.subVectors(ahead, pos); if (dir.lengthSq() < 1e-8) dir.set(0, 1, 0); dir.normalize()
      const arrived = tt >= END
      const bang = arrived ? (tt - END) / 1.6 : 0
      // the ship
      const shake = tt < LAUNCH ? (tt / LAUNCH) * 0.006 : 0
      ship.position.copy(pos).add(A.set(Math.sin(t * 90) * shake, Math.cos(t * 77) * shake, 0))
      q.setFromUnitVectors(up, dir); ship.quaternion.copy(q)
      const sc = 1.0 * pop * (arrived ? Math.max(0, 1 - bang * 2.2) : 1)
      ship.scale.setScalar(Math.max(sc, 0.0001)); ship.visible = sc > 0.01
      const burn = arrived ? 0 : tt < LAUNCH ? MathUtils.smoothstep(tt, 0.3, LAUNCH) * 0.55 : 1
      flameU.uAmt.value = burn; flameU.uFlick.value = 0.82 + 0.18 * Math.sin(t * 60) + 0.1 * Math.sin(t * 37)
      glowU.uBoost.value = burn * (1.0 + 0.2 * Math.sin(t * 45))
      // exhaust: smoke billows sideways on the pad, then thins into a trail
      const alt = Math.max(0, pos.y - pad.y), ground = MathUtils.clamp(1 - alt / 1.4, 0, 1)
      const rate = arrived ? 0 : tt < 0.4 ? 0 : tt < LAUNCH ? 38 : 70
      acc += rate * dt
      while (acc >= 1) {
        acc -= 1
        const tail = A.copy(pos).addScaledVector(dir, -0.42)
        const sp = 0.25 + ground * 1.5, side = Math.random() < 0.5 ? -1 : 1
        spawn(tail, side * sp * (0.4 + Math.random()) - dir.x * 0.5, ground * 0.25 * Math.random() - dir.y * 0.5, (Math.random() - 0.5) * 0.3, 30 + Math.random() * 26 + ground * 18, 1.5 + Math.random() * 1.3)
      }
      for (let i = 0; i < MAXP; i++) {
        if (ta[i] >= 1) continue
        ta[i] = Math.min(1, ta[i] + dt / tl[i])
        const k = 1 - 0.9 * dt
        tv[i * 3] *= k; tv[i * 3 + 1] *= k; tv[i * 3 + 2] *= k
        tp[i * 3] += tv[i * 3] * dt; tp[i * 3 + 1] += tv[i * 3 + 1] * dt; tp[i * 3 + 2] += tv[i * 3 + 2] * dt
      }
      posA.needsUpdate = true; ageA.needsUpdate = true
      // marker and dates
      marker.position.copy(target); label.position.set(target.x + 2.45, target.y, target.z + 0.3)
      markU.uAlpha.value = pop * (0.55 + 0.45 * Math.min(1, tt / END))
      markU.uBang.value = arrived && bang < 1 ? bang : 0
      label.material.opacity = pop * (0.82 + 0.18 * MathUtils.smoothstep(tt, END - 0.6, END + 0.4))
    },
    LOOP,
  }
}
