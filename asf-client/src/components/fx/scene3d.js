import {
  WebGLRenderer, Scene, PerspectiveCamera, Group, BufferGeometry, Float32BufferAttribute, Points, LineLoop, LineSegments,
  ShaderMaterial, LineBasicMaterial, MeshBasicMaterial, MeshStandardMaterial, AdditiveBlending, BackSide, Mesh, SphereGeometry,
  CylinderGeometry, ConeGeometry, BoxGeometry, InstancedMesh, DynamicDrawUsage, Object3D, Color, Vector3, AmbientLight,
  DirectionalLight, MathUtils,
} from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'

/*
  "Orbital Core": the 3D story behind every page except the home hero (which has its own banner art).
  Three characters, all taken from the festival banner and built here from plain shapes:
    - the GLOBE (halftone dots, orbit rings, a light running round each ring)
    - the ROBOT mascot from the logo (hover bot: eyes follow the pointer, waves hello, leans when you scroll fast)
    - the DRAGON (the red coil of the banner): it climbs round the TOWER on the left edge, and on the "25 years" section
      it leaves the tower and circles the globe, one tick of the year ring lighting up for every festival year
  The story is told by the page: sections carry data-fx="chapter" (or "chapter:side" when the free half is on that side).
  Each chapter has a pose (where the three characters stand, how bright they are). Poses glide into each other, so the
  characters travel with the text instead of sitting on top of it. Pages without chapters (Segments, Committee, About ...)
  get a scroll-driven pose: the robot stands where the old picture was (beside the heading), then walks to the edge.
  Pointer tilts everything. A click or tap on empty space sends a light wave over the globe.
  Loaded by FxField.jsx when the browser is idle (three.js is not part of the first download).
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
  float size = mix(0.8, 2.5, vLand) * (0.35 + 1.0 * vLit) * (0.45 + 0.55 * front) * (1.0 + vBand * 1.4);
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
  gl_FragColor = vec4(col, smoothstep(0.5, 0.35, d) * vis * uAlpha * (0.4 + 0.6 * vLand));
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
  float f = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 2.6);
  gl_FragColor = vec4(vec3(1.0, 0.22, 0.34) * f, f * 0.6 * uAlpha);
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

const YEAR_VERT = /* glsl */`
attribute float aIdx; uniform float uPix, uLit, uTime; varying float vOn, vNew;
void main() {
  vOn = step(aIdx + 0.5, uLit);
  vNew = vOn * (1.0 - step(1.0, uLit - aIdx - 0.5)) * (0.6 + 0.4 * sin(uTime * 5.0));
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_PointSize = (4.0 + vOn * 4.0 + vNew * 3.0) * uPix * (10.0 / -mv.z);
  gl_Position = projectionMatrix * mv;
}`
const YEAR_FRAG = /* glsl */`
uniform float uAlpha; varying float vOn, vNew;
void main() {
  float d = length(gl_PointCoord - 0.5) * 2.0; if (d > 1.0) discard;
  vec3 col = mix(vec3(0.7, 0.1, 0.25), vec3(1.0, 0.92, 0.88), vOn) + vec3(1.0, 0.4, 0.4) * vNew;
  gl_FragColor = vec4(col, uAlpha * mix(0.45, 1.0, vOn) * smoothstep(1.0, 0.6, d));
}`

const smooth = (a, b, x) => { const t = MathUtils.clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t) }
const BLEND = { transparent: true, depthWrite: false, blending: AdditiveBlending }

/* Poses are in screen fractions: u -1..1 left to right, v -1..1 bottom to top, radius/size as a fraction of the screen height. */
const POSE = {
  gu: 0, gv: 0, gr: 0.6, ga: 0.5,       // globe: centre, radius, brightness
  ru: 0.85, rv: 0, rs: 0.3, ra: 1,      // robot: centre, height, pop-in (0 hidden, 1 shown)
  dm: 0, da: 0.9,                       // dragon: 0 climbs the tower, 1 circles the globe; size (0 hidden)
  yr: 0, ta: 1,                         // year ring, tower
}
const pose = (o) => ({ ...POSE, ...o })
const mirror = (p, side) => side === 'right' ? { ...p, gu: -p.gu, ru: -p.ru } : p

function chapterPose(name, side) {
  switch (name) {
    // the banner globe rises from the bottom edge under the cards, the robot waves "pick a door" from the corner
    case 'hero': return pose({ gu: 0, gv: -1.7, gr: 0.8, ga: 0.5, ra: 0, da: 0, ta: 0 })
    case 'join': return pose({ gu: 0, gv: -1.28, gr: 0.85, ga: 0.5, ru: 0.9, rv: 0.52, rs: 0.3 })
    case 'stats': return pose({ gu: 0, gv: -1.1, gr: 0.85, ga: 0.5, ru: 0.9, rv: 0.2, rs: 0.3 })
    // 25 years: the free half is empty, so the whole story moves in: globe, year ring, dragon orbit, robot beside it
    case 'legacy': return mirror(pose({ gu: -0.5, gv: 0.02, gr: 0.6, ga: 1, ru: -0.1, rv: -0.5, rs: 0.34, dm: 1, da: 1, yr: 1, ta: 0 }), side)
    case 'timer': return pose({ gu: 0, gv: -1.3, gr: 0.75, ga: 0.4, ru: 0.9, rv: -0.15, rs: 0.3 })
    // the orbit picker has its own big ring: step back
    case 'orbit': return pose({ gu: 0, gv: -1.5, gr: 0.7, ga: 0.22, ru: 0.92, rv: 0.2, rs: 0.22, ra: 0.8, da: 0.6 })
    case 'faq': return pose({ gu: 0, gv: -1.35, gr: 0.75, ga: 0.4, ru: 0.9, rv: 0.1, rs: 0.3 })
    default: return pose({ gu: 0, gv: -1.4, gr: 0.75, ga: 0.4, ru: 0.9, rv: -0.2, rs: 0.28 })
  }
}

export function createScene(canvas, opts = {}) {
  const YEARS = opts.years || 25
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

  // light for the two solid characters (the dot/line parts use their own shaders)
  scene.add(new AmbientLight(0xffd3da, 1.05))
  const key = new DirectionalLight(0xffffff, 2.4); key.position.set(-3, 4, 5); scene.add(key)
  const rim = new DirectionalLight(0xff2a4a, 2.0); rim.position.set(4, 1, -3); scene.add(rim)

  // ================= GLOBE =================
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
  // invisible solid ball: things that pass behind the globe (rings, the dragon) are hidden by it
  const occluder = new Mesh(track(new SphereGeometry(0.985, 32, 24)), track(new MeshBasicMaterial({ colorWrite: false })))
  occluder.renderOrder = -1; planet.add(occluder)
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
    const sat = new Points(sgeo, track(new ShaderMaterial({ vertexShader: SAT_VERT, fragmentShader: SAT_FRAG, uniforms: { uPix: U.uPix, uAlpha: lu.uAlpha }, ...BLEND })))
    sat.frustumCulled = false; g.add(sat)
    return { d, g, lu, sat }
  })

  // year ring: one tick for every year of the festival, lit one by one while the "25 years" section scrolls in
  const yp = new Float32Array(YEARS * 3), yi = new Float32Array(YEARS)
  for (let i = 0; i < YEARS; i++) { const a = Math.PI / 2 - (i / YEARS) * Math.PI * 2; yp.set([Math.cos(a) * 1.26, Math.sin(a) * 1.26, 0], i * 3); yi[i] = i }
  const yg = track(new BufferGeometry())
  yg.setAttribute('position', new Float32BufferAttribute(yp, 3)); yg.setAttribute('aIdx', new Float32BufferAttribute(yi, 1))
  const yu = { uPix: U.uPix, uLit: { value: 0 }, uTime: U.uTime, uAlpha: { value: 0 } }
  const yearRing = new Points(yg, track(new ShaderMaterial({ vertexShader: YEAR_VERT, fragmentShader: YEAR_FRAG, uniforms: yu, ...BLEND })))
  yearRing.frustumCulled = false; planet.add(yearRing)

  // ================= TOWER (left edge, like the tower beside the logo lettering) =================
  const truss = new Group(); root.add(truss)
  const tp = [], W = 0.34, SEG = 0.55, TN = 44
  for (let i = -TN / 2; i < TN / 2; i++) {
    const y0 = i * SEG, y1 = y0 + SEG
    tp.push(-W, y0, 0, -W, y1, 0, W, y0, 0, W, y1, 0, -W, y0, 0, W, y0, 0)
    if (i % 2 === 0) tp.push(-W, y0, 0, W, y1, 0); else tp.push(W, y0, 0, -W, y1, 0)
  }
  const tg = track(new BufferGeometry()); tg.setAttribute('position', new Float32BufferAttribute(tp, 3))
  const trussMat = track(new LineBasicMaterial({ color: 0xffd9d9, opacity: 0.22, ...BLEND }))
  const trussLines = new LineSegments(tg, trussMat); trussLines.frustumCulled = false
  const trussHold = new Group(); trussHold.add(trussLines); truss.add(trussHold)
  const carriage = new Group(); truss.add(carriage)
  const cg = track(new BufferGeometry())
  cg.setAttribute('position', new Float32BufferAttribute([-0.5, -0.2, 0, 0.5, -0.2, 0, 0.5, -0.2, 0, 0.5, 0.2, 0, 0.5, 0.2, 0, -0.5, 0.2, 0, -0.5, 0.2, 0, -0.5, -0.2, 0, 0.5, 0, 0, 2.2, 0, 0], 3))
  const carriageMat = track(new LineBasicMaterial({ color: 0xff6b7d, opacity: 0.75, ...BLEND }))
  carriage.add(new LineSegments(cg, carriageMat))
  const tip = new Points(track(new BufferGeometry().setAttribute('position', new Float32BufferAttribute([2.2, 0, 0], 3))),
    track(new ShaderMaterial({ vertexShader: SAT_VERT, fragmentShader: SAT_FRAG, uniforms: { uPix: U.uPix, uAlpha: { value: 0.9 } }, ...BLEND })))
  tip.frustumCulled = false; carriage.add(tip)
  truss.visible = !small

  // ================= ROBOT (the logo robot as a hover bot) =================
  const shell = track(new MeshStandardMaterial({ color: 0xfff0e3, roughness: 0.4, metalness: 0.05 }))
  const dark = track(new MeshStandardMaterial({ color: 0x34060f, roughness: 0.3, metalness: 0.3 }))
  const red = track(new MeshStandardMaterial({ color: 0xc41238, roughness: 0.35, metalness: 0.2, emissive: 0x40000c }))
  const glow = track(new MeshBasicMaterial({ color: 0xffe9d6 }))
  const flameMat = track(new MeshBasicMaterial({ color: 0xff4a5e, transparent: true, opacity: 0.85 }))
  const add = (parent, geo, mat, x = 0, y = 0, z = 0) => { const m = new Mesh(track(geo), mat); m.position.set(x, y, z); parent.add(m); return m }

  const robot = new Group(); root.add(robot)
  const rig = new Group(); rig.position.y = -1.2; robot.add(rig)
  const head = new Group(); head.position.y = 1.65; rig.add(head)
  add(head, new RoundedBoxGeometry(1.15, 0.9, 0.85, 4, 0.2), shell)
  add(head, new RoundedBoxGeometry(0.92, 0.56, 0.12, 3, 0.08), dark, 0, -0.02, 0.43)
  const eyes = [-0.22, 0.22].map((x) => add(head, new RoundedBoxGeometry(0.16, 0.2, 0.05, 2, 0.02), glow, x, 0.06, 0.5))
  add(head, new BoxGeometry(0.24, 0.05, 0.04), glow, 0, -0.14, 0.5)
  for (const x of [-0.64, 0.64]) { const e = add(head, new CylinderGeometry(0.17, 0.17, 0.12, 16), red, x); e.rotation.z = Math.PI / 2 }
  add(head, new CylinderGeometry(0.025, 0.025, 0.38, 8), dark, 0, 0.62)
  const bulb = add(head, new SphereGeometry(0.09, 16, 12), red, 0, 0.85)
  add(rig, new CylinderGeometry(0.14, 0.18, 0.2, 12), dark, 0, 1.12)
  add(rig, new RoundedBoxGeometry(0.95, 0.8, 0.62, 4, 0.18), shell, 0, 0.62)
  const chest = add(rig, new RoundedBoxGeometry(0.42, 0.26, 0.05, 2, 0.03), red, 0, 0.66, 0.33)
  add(rig, new CylinderGeometry(0.36, 0.2, 0.4, 16), dark, 0, 0.05)
  const flame = add(rig, new ConeGeometry(0.17, 0.6, 12), flameMat, 0, -0.42); flame.rotation.x = Math.PI
  const arm = (x) => {
    const g = new Group(); g.position.set(x, 0.88, 0); rig.add(g)
    add(g, new CylinderGeometry(0.075, 0.075, 0.55, 10), red, 0, -0.28)
    add(g, new SphereGeometry(0.11, 14, 10), shell, 0, -0.6)
    return g
  }
  const armWave = arm(0.62), armIdle = arm(-0.62)   // the one on the right of the screen is the one that waves

  // ================= DRAGON (the red coil of the banner, as a creature) =================
  const DN = small ? 48 : 70, SP = 0.092
  const dragonMat = track(new MeshStandardMaterial({ color: 0xffffff, roughness: 0.42, metalness: 0.15, emissive: 0x2a0006 }))
  const body = new InstancedMesh(track(new SphereGeometry(1, 14, 10)), dragonMat, DN)
  body.instanceMatrix.setUsage(DynamicDrawUsage); body.frustumCulled = false
  const c1 = new Color(0xc4123a), c2 = new Color(0x3a0610), tmpC = new Color()
  for (let i = 0; i < DN; i++) body.setColorAt(i, tmpC.copy(c1).lerp(c2, Math.pow(i / DN, 0.8)))
  root.add(body)
  const SPN = Math.floor(DN / 2) - 1
  const spineMat = track(new MeshStandardMaterial({ color: 0xfff0e3, roughness: 0.5, emissive: 0x330a10 }))
  const spines = new InstancedMesh(track(new ConeGeometry(0.5, 1, 6)), spineMat, SPN)
  spines.instanceMatrix.setUsage(DynamicDrawUsage); spines.frustumCulled = false; root.add(spines)
  const dhead = new Group(); root.add(dhead)
  const skull = add(dhead, new SphereGeometry(0.2, 16, 12), dragonMat); skull.scale.set(1, 0.85, 1.2)
  const snout = add(dhead, new SphereGeometry(0.14, 14, 10), dragonMat, 0, -0.03, 0.22); snout.scale.set(0.9, 0.7, 1.5)
  for (const x of [-0.11, 0.11]) {
    const h = add(dhead, new ConeGeometry(0.05, 0.32, 8), spineMat, x, 0.14, -0.1); h.rotation.x = -1.15
    add(dhead, new SphereGeometry(0.035, 8, 6), glow, x * 1.15, 0.07, 0.1)
  }
  const dummy = new Object3D()

  // ================= DUST =================
  const DUN = small ? 260 : 520, dp = new Float32Array(DUN * 3), ds = new Float32Array(DUN)
  for (let i = 0; i < DUN; i++) { dp.set([(Math.random() - 0.5) * 16, (Math.random() - 0.5) * 12, -6 + Math.random() * 8], i * 3); ds[i] = Math.random() }
  const dg = track(new BufferGeometry())
  dg.setAttribute('position', new Float32BufferAttribute(dp, 3)); dg.setAttribute('aSeed', new Float32BufferAttribute(ds, 1))
  const dust = new Points(dg, track(new ShaderMaterial({ vertexShader: DUST_VERT, fragmentShader: DUST_FRAG, uniforms: U, ...BLEND })))
  dust.frustumCulled = false; scene.add(dust)

  // ================= STATE =================
  let path = '/', raf = 0, dead = false, last = performance.now(), t0 = last
  let s = scrollY / innerHeight, sv = 0, px = 0, py = 0, tx = 0, ty = 0, clickT = -99, heroH = 0, shownOpacity = -1
  let halfH = 3.64, halfW = 5.8, narrow = false
  let sections = [], chapter = null, lastChapter = '', waveUntil = 0, nextWave = 4
  const cur = { ...chapterPose('hero') }

  let gutL = 200, gutR = 200   // free space (px) left and right of the page content: the characters stay in it
  function scan() {
    const first = document.querySelector('main .wrap, main .phead')
    if (first) { const r = first.getBoundingClientRect(); if (r.width) { gutL = Math.max(0, r.left); gutR = Math.max(0, innerWidth - r.right) } }
    sections = [...document.querySelectorAll('[data-fx]')].map((el) => { const [name, side] = el.dataset.fx.split(':'); return { el, name, side } })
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
    const ratio = Math.min(devicePixelRatio || 1, 1.5)
    renderer.setPixelRatio(ratio); renderer.setSize(w, h, false)
    camera.aspect = w / h; camera.updateProjectionMatrix()
    halfH = Math.tan(MathUtils.degToRad(20)) * camera.position.z; halfW = halfH * camera.aspect
    narrow = camera.aspect < 0.8
    U.uPix.value = ratio * MathUtils.clamp(h / 900, 0.7, 1.25)
    measureHero()
  }
  function measureHero() { heroH = path === '/' ? document.getElementById('home')?.offsetHeight || innerHeight : 0 }

  // pages with no chapters: the robot stands where the old picture was, then walks to the edge; the globe sweeps behind
  function genericPose() {
    const sx = Math.sin(s * 0.36 + 1.1), t = smooth(0.1, 1.1, s)
    return pose({
      gu: sx * (narrow ? 0.6 : 0.8), gv: -0.18 + Math.cos(s * 0.29 + 1) * 0.32, gr: narrow ? 0.46 : 0.66,
      ga: (narrow ? 0.34 : 0.55) * (0.35 + 0.65 * smooth(0.25, 0.62, Math.abs(sx))),
      ru: narrow ? 0.76 : MathUtils.lerp(0.76, 0.92, t), rv: narrow ? 0.74 : MathUtils.lerp(0.05, -0.35, t), rs: narrow ? 0.2 : MathUtils.lerp(0.5, 0.28, t),
    })
  }
  function fitRobot(p) {
    if (narrow || p.ru < 0.5) return p
    const g = gutR
    if (g >= 110) return { ...p, ru: 1 - g / innerWidth, rs: Math.min(p.rs, (g * 2) / innerHeight) }   // centred in the gutter, no wider than it
    return { ...p, ru: 1 - 50 / innerWidth, rs: Math.min(p.rs, 0.2) }                                     // no gutter (small screen): hug the edge, small
  }
  function targetPose() {
    if (path === '/' && sections.length) {
      chapter = pickChapter()
      if (chapter && (chapter.name === 'hero' || !narrow)) {
        if (chapter.name !== lastChapter) { lastChapter = chapter.name; waveUntil = elapsed + 1.8 }
        return fitRobot(chapterPose(chapter.name, chapter.side))
      }
    } else chapter = null
    return fitRobot(genericPose())
  }

  let elapsed = 0
  const P0 = new Vector3(), edge = new Vector3(), orb = new Vector3(), pts = Array.from({ length: DN + 1 }, () => new Vector3())
  const place = (obj, u, v, z) => { const k = (camera.position.z - z) / camera.position.z; obj.position.set(u * halfW * k, v * halfH * k, z); return k }

  function draw(now, dt) {
    const t = elapsed = (now - t0) / 1000
    const home = path === '/'
    U.uTime.value = t
    U.uScroll.value = s * halfH * 2 * 0.3

    // poses glide towards the chapter's pose
    const tp = targetPose(), k = 1 - Math.exp(-dt * 2.6)
    for (const key of Object.keys(POSE)) cur[key] += (tp[key] - cur[key]) * k
    if (t > nextWave) { waveUntil = t + 1.6; nextWave = t + 7 + Math.random() * 4 }

    // ---- globe
    const gk = place(planet, cur.gu, cur.gv, -1)
    const R = cur.gr * halfH * gk
    planet.scale.setScalar(Math.max(R, 0.001))
    planet.rotation.set(py * 0.12, px * 0.2, -0.35)
    globe.rotation.y = t * 0.07 + s * 0.25
    globeUniforms.uAlpha.value = atmosUniforms.uAlpha.value = cur.ga
    for (const r of rings) {
      r.lu.uAlpha.value = cur.ga
      r.g.rotation.y = t * r.d.spin
      const hd = (t * 0.09 + r.d.off) % 1
      r.lu.uHead.value = hd
      const a = hd * Math.PI * 2
      r.sat.position.set(Math.cos(a) * r.d.r, 0, Math.sin(a) * r.d.r)
    }
    const since = (t - clickT) / 1.5
    globeUniforms.uPulse.value = since >= 0 && since <= 1 ? since : -1
    yu.uAlpha.value = cur.yr * cur.ga
    if (chapter && chapter.name === 'legacy') {
      const p = MathUtils.clamp((innerHeight * 0.8 - chapter.r.top) / (chapter.r.height + innerHeight * 0.3), 0, 1)
      yu.uLit.value += (p * YEARS - yu.uLit.value) * 0.08
    }

    // ---- tower and its carriage (on the left edge, parallax slower than the page)
    const unit = halfH * 2
    const gW = Math.max(gutL, 60) * (2 * halfW) / innerWidth          // left gutter in world units
    const towerX = -halfW + gW * 0.5, towerZ = -0.5, spiral = MathUtils.clamp(gW * 0.4, 0.25, 0.72)
    truss.position.set(towerX, 0, towerZ)
    trussHold.position.y = -((s * unit * 0.35) % (SEG * 2))
    carriage.position.y = Math.sin(t * 0.35) * halfH * 0.7
    trussMat.opacity = 0.22 * cur.ta; carriageMat.opacity = 0.75 * cur.ta
    truss.visible = !small && cur.ta > 0.02

    // ---- dragon: every segment is blended between "spiral round the tower" and "orbit round the globe"
    const m = MathUtils.clamp(cur.dm, 0, 1), dsz = smooth(0, 1, cur.da)
    const y0 = Math.sin(t * 0.25) * halfH * 0.5
    const Ro = Math.max(R * 1.5, 1.2), cosT = Math.cos(0.35), sinT = Math.sin(0.35)
    P0.copy(planet.position)
    for (let i = 0; i <= DN; i++) {
      const th = t * 1.25 - i * (SP * 0.85 / spiral)
      edge.set(towerX + Math.cos(th) * spiral, y0 - i * SP * 0.5, towerZ + Math.sin(th) * spiral)
      const a = t * 0.55 - i * SP / Ro
      orb.set(P0.x + Math.cos(a) * Ro * cosT, P0.y + Math.cos(a) * Ro * sinT, P0.z + Math.sin(a) * Ro)
      pts[i].lerpVectors(edge, orb, m)
    }
    for (let i = 0; i < DN; i++) {
      const r = (0.2 * Math.pow(1 - i / DN, 0.8) + 0.035) * dsz
      dummy.position.copy(pts[i]); dummy.scale.setScalar(Math.max(r, 0.0001)); dummy.rotation.set(0, 0, 0); dummy.updateMatrix()
      body.setMatrixAt(i, dummy.matrix)
    }
    for (let k2 = 0; k2 < SPN; k2++) {
      const i = 2 + k2 * 2, r = (0.2 * Math.pow(1 - i / DN, 0.8) + 0.035) * dsz
      dummy.position.set(pts[i].x, pts[i].y + r * 0.95, pts[i].z); dummy.scale.set(r * 0.7, Math.max(r * 1.8, 0.0001), r * 0.7); dummy.updateMatrix()
      spines.setMatrixAt(k2, dummy.matrix)
    }
    body.instanceMatrix.needsUpdate = true; spines.instanceMatrix.needsUpdate = true
    dhead.position.copy(pts[0]); dhead.lookAt(pts[0].x * 2 - pts[2].x, pts[0].y * 2 - pts[2].y, pts[0].z * 2 - pts[2].z)
    dhead.scale.setScalar(Math.max(dsz, 0.0001) * 1.1)
    body.visible = spines.visible = dhead.visible = dsz > 0.02

    // ---- robot
    const rk = place(robot, cur.ru, cur.rv, 1)
    const pop = smooth(0, 1, cur.ra)
    robot.scale.setScalar(Math.max(cur.rs * 2 * halfH * rk / 2.4 * pop, 0.0001))
    robot.position.y += Math.sin(t * 1.6) * 0.07
    robot.rotation.set(0, (cur.ru > 0 ? -0.35 : 0.35) + px * 0.12, MathUtils.clamp(sv * 0.5, -0.35, 0.35))
    robot.visible = pop > 0.02
    head.rotation.y = MathUtils.clamp((px * halfW - robot.position.x) * 0.12, -0.55, 0.55)
    head.rotation.x = -MathUtils.clamp((-py * halfH - robot.position.y) * 0.08, -0.35, 0.35)
    const blink = (t % 4.2) > 4.05 ? 0.1 : 1
    eyes.forEach((e) => { e.scale.y = blink })
    const waving = t < waveUntil
    armWave.rotation.z += ((waving ? 2.6 + Math.sin(t * 11) * 0.3 : 0.18) - armWave.rotation.z) * 0.18
    armIdle.rotation.z = -(0.14 + Math.sin(t * 1.6) * 0.04)
    flame.scale.set(1, 0.8 + Math.sin(t * 24) * 0.2 + MathUtils.clamp(Math.abs(sv) * 4, 0, 0.6), 1)
    bulb.scale.setScalar(1 + Math.sin(t * 3) * 0.15); chest.scale.x = 1 + Math.sin(t * 2.2) * 0.06

    root.rotation.set(py * 0.04, px * 0.06, 0)
    renderer.render(scene, camera)

    // home: this scene fades in as the hero (which has its own picture) scrolls away
    const op = home ? smooth(heroH * 0.35, heroH * 0.85, scrollY) : 1
    if (Math.abs(op - shownOpacity) > 0.004) { canvas.style.opacity = String(op); shownOpacity = op }
  }

  function frame(now) {
    raf = requestAnimationFrame(frame)
    const dt = Math.min(0.05, (now - last) / 1000); last = now
    const target = scrollY / innerHeight
    sv += ((target - s) - sv) * (1 - Math.exp(-dt * 6))   // how fast the page is moving: the robot leans into it
    s += (target - s) * (1 - Math.exp(-dt * 5))
    px += (tx - px) * (1 - Math.exp(-dt * 3)); py += (ty - py) * (1 - Math.exp(-dt * 3))
    draw(now, dt)
  }
  let pending = 0
  function drawOnce() {
    cancelAnimationFrame(pending)
    pending = requestAnimationFrame((n) => { s = scrollY / innerHeight; for (let i = 0; i < 40; i++) draw(n, 0.1); }) // settle the pose in one go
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
  const onResize = () => { resize(); if (still.matches) drawOnce() }
  const rescan = window.setInterval(scan, 1500)

  addEventListener('resize', onResize)
  addEventListener('pointermove', onMove, { passive: true })
  addEventListener('click', onClick)
  addEventListener('load', scan)
  document.addEventListener('visibilitychange', onVis)
  if (still.matches) addEventListener('scroll', drawOnce, { passive: true })
  scan(); resize()
  if (still.matches) drawOnce(); else raf = requestAnimationFrame(frame)

  return {
    setPath(p) {
      path = p; measureHero(); lastChapter = ''; waveUntil = elapsed + 1.8   // a new page: the robot says hello
      requestAnimationFrame(() => requestAnimationFrame(() => { scan(); if (still.matches) drawOnce() }))
    },
    dispose() {
      dead = true
      cancelAnimationFrame(raf); cancelAnimationFrame(pending); clearInterval(rescan)
      removeEventListener('resize', onResize); removeEventListener('pointermove', onMove); removeEventListener('click', onClick)
      removeEventListener('load', scan); removeEventListener('scroll', drawOnce); document.removeEventListener('visibilitychange', onVis)
      disposables.forEach((d) => d.dispose())
      body.dispose(); spines.dispose()
      renderer.dispose(); renderer.forceContextLoss()
    },
  }
}
