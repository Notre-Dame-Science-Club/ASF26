import {
  Group, Mesh, SphereGeometry, ShaderMaterial, BackSide, AdditiveBlending, BufferGeometry, Float32BufferAttribute, LineSegments, Points,
  TextureLoader, LinearFilter, Vector3, MathUtils,
} from 'three'
import landMask from '../landMask.js'
import { HALFTONE, GLOW_FRAG } from './glsl.js'

/*
  The earth of the banner: red land and dark sea, a bright limb, and the banner's halftone dots printed over the continents.
  The continents are real (a 512x256 land mask, inlined). Dhaka is the heart of the story: a beacon pulses on it,
  and light arcs run from Dhaka to the rest of the world one by one while the page scrolls ("the festival reaches out").
  Also here: the ring of year ticks used by the "25 years" chapter.
*/
const DEG = Math.PI / 180
const ll = (lat, lon) => new Vector3(Math.cos(lat * DEG) * Math.sin(lon * DEG), Math.sin(lat * DEG), Math.cos(lat * DEG) * Math.cos(lon * DEG))
export const DHAKA = { lat: 23.81, lon: 90.41 }
const CITIES = [
  ['London', 51.5, -0.1], ['New York', 40.7, -74], ['Tokyo', 35.7, 139.7], ['Sydney', -33.9, 151.2], ['Cairo', 30, 31.2],
  ['Moscow', 55.7, 37.6], ['Cape Town', -33.9, 18.4], ['Sao Paulo', -23.5, -46.6], ['Singapore', 1.35, 103.8], ['Dubai', 25.2, 55.3],
]

const CORE_VERT = /* glsl */`
varying vec3 vPos, vN, vV;
void main() {
  vPos = position;
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vN = normalize(normalMatrix * normal); vV = -mv.xyz;
  gl_Position = projectionMatrix * mv;
}`
const CORE_FRAG = /* glsl */`
${HALFTONE}
uniform sampler2D uLand; uniform float uAlpha, uPix, uTime, uPulse; uniform vec3 uLight, uDhaka;
varying vec3 vPos, vN, vV;
void main() {
  vec3 n = normalize(vPos);
  vec2 uv = vec2(atan(n.x, n.z) / 6.2831853 + 0.5, asin(clamp(n.y, -1.0, 1.0)) / 3.1415926 + 0.5);
  float land = texture2D(uLand, uv).r;
  vec3 N = normalize(vN), V = normalize(vV);
  float lit = smoothstep(-0.3, 0.85, dot(N, uLight));
  float fres = pow(1.0 - max(dot(N, V), 0.0), 5.0);

  vec3 sea = mix(vec3(0.026, 0.003, 0.012), vec3(0.085, 0.010, 0.036), lit);
  vec3 ground = mix(vec3(0.17, 0.016, 0.058), vec3(0.34, 0.040, 0.105), lit);
  vec3 col = mix(sea, ground, land);
  col += vec3(1.0, 0.52, 0.52) * clamp(fwidth(land) * 3.0, 0.0, 1.0) * 0.28 * (0.35 + lit);   // bright coastlines

  // the banner's halftone, printed over the land
  float ht = halftone(gl_FragCoord.xy, 7.0 * uPix, land * (0.10 + 0.9 * lit));
  col = mix(col, vec3(1.0, 0.85, 0.79), ht * 0.20 * land);

  // Bangladesh glows, and a click sends a ring out from Dhaka
  float dd = acos(clamp(dot(n, uDhaka), -1.0, 1.0));
  col += vec3(1.0, 0.32, 0.30) * smoothstep(0.15, 0.0, dd) * land * (0.16 + 0.06 * sin(uTime * 1.6));
  col += vec3(1.0, 0.5, 0.5) * exp(-pow((dd - uPulse * 1.7) * 13.0, 2.0)) * step(0.0, uPulse) * (1.0 - uPulse);

  col += vec3(1.0, 0.21, 0.33) * fres * (0.25 + 0.75 * lit) * 0.9;
  gl_FragColor = vec4(col * uAlpha, uAlpha);
}`

const ATMOS_VERT = /* glsl */`
varying vec3 vN, vV;
void main() { vec4 mv = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }`
const ATMOS_FRAG = /* glsl */`
uniform float uAlpha; varying vec3 vN, vV;
void main() {
  float f = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 2.4);
  gl_FragColor = vec4(vec3(1.0, 0.2, 0.32) * f, f * 0.6 * uAlpha);
}`

const ARC_VERT = /* glsl */`
attribute float aT, aPh, aIdx; uniform float uTime, uNet, uN; varying float vTrail, vOn;
void main() {
  float head = fract(uTime * 0.14 + aPh);
  vTrail = exp(-mod(head - aT + 1.0, 1.0) * 7.0);
  float vis = clamp(uNet * (uN + 0.6) - aIdx, 0.0, 1.0);
  vOn = step(aT, vis) * smoothstep(0.0, 0.08, vis);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`
const ARC_FRAG = /* glsl */`
uniform float uAlpha; varying float vTrail, vOn;
void main() {
  vec3 c = mix(vec3(0.95, 0.16, 0.30), vec3(1.0, 0.86, 0.80), vTrail);
  gl_FragColor = vec4(c, (0.20 + vTrail * 0.85) * vOn * uAlpha);
}`

const NODE_VERT = /* glsl */`
attribute float aSize, aIdx, aPh; uniform float uPix, uNet, uN; varying float vPh;
void main() {
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vPh = aPh;
  float vis = clamp(uNet * (uN + 0.6) - aIdx, 0.0, 1.0);
  gl_PointSize = aSize * vis * uPix * (10.0 / -mv.z);
  gl_Position = projectionMatrix * mv;
}`

const BEACON_VERT = /* glsl */`
uniform float uPix; void main() { vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_PointSize = 120.0 * uPix * (10.0 / -mv.z); gl_Position = projectionMatrix * mv; }`
const BEACON_FRAG = /* glsl */`
uniform float uAlpha, uTime;
void main() {
  float d = length(gl_PointCoord - 0.5) * 2.0; if (d > 1.0) discard;
  float p1 = fract(uTime * 0.42), p2 = fract(uTime * 0.42 + 0.5);
  float r = smoothstep(0.07, 0.0, abs(d - p1)) * (1.0 - p1) + smoothstep(0.07, 0.0, abs(d - p2)) * (1.0 - p2);
  float core = pow(1.0 - d, 7.0), halo = pow(1.0 - d, 3.0) * 0.22;
  gl_FragColor = vec4(mix(vec3(1.0, 0.25, 0.32), vec3(1.0, 0.95, 0.9), core), (r * 0.9 + core + halo) * uAlpha);
}`

const YEAR_VERT = /* glsl */`
attribute float aIdx; uniform float uPix, uLit, uTime; varying float vOn, vNew;
void main() {
  vOn = step(aIdx + 0.5, uLit);
  vNew = vOn * (1.0 - step(1.0, uLit - aIdx - 0.5)) * (0.6 + 0.4 * sin(uTime * 5.0));
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_PointSize = (4.0 + vOn * 4.5 + vNew * 3.5) * uPix * (10.0 / -mv.z);
  gl_Position = projectionMatrix * mv;
}`
const YEAR_FRAG = /* glsl */`
uniform float uAlpha; varying float vOn, vNew;
void main() {
  float d = length(gl_PointCoord - 0.5) * 2.0; if (d > 1.0) discard;
  vec3 col = mix(vec3(0.70, 0.10, 0.25), vec3(1.0, 0.92, 0.86), vOn) + vec3(1.0, 0.4, 0.4) * vNew;
  gl_FragColor = vec4(col, uAlpha * mix(0.45, 1.0, vOn) * smoothstep(1.0, 0.6, d));
}`

const BLEND = { transparent: true, depthWrite: false, blending: AdditiveBlending }

export function createEarth(U, { years = 25, small = false } = {}) {
  const planet = new Group()          // position, size, pointer tilt
  const spin = new Group()            // which part of the world faces us
  planet.add(spin)

  const land = new TextureLoader().load(landMask)
  land.minFilter = land.magFilter = LinearFilter; land.generateMipmaps = false

  const dhaka = ll(DHAKA.lat, DHAKA.lon)
  const coreU = { uLand: { value: land }, uAlpha: { value: 1 }, uPix: U.uPix, uTime: U.uTime, uPulse: { value: -1 }, uLight: { value: new Vector3(-0.38, 0.78, 0.5).normalize() }, uDhaka: { value: dhaka } }
  const core = new Mesh(new SphereGeometry(1, small ? 64 : 96, small ? 40 : 64),
    new ShaderMaterial({ vertexShader: CORE_VERT, fragmentShader: CORE_FRAG, uniforms: coreU, transparent: true, premultipliedAlpha: true }))
  core.renderOrder = 2; spin.add(core)

  const atmU = { uAlpha: { value: 1 } }
  const atmos = new Mesh(new SphereGeometry(1.045, 64, 40), new ShaderMaterial({ vertexShader: ATMOS_VERT, fragmentShader: ATMOS_FRAG, uniforms: atmU, side: BackSide, ...BLEND }))
  atmos.renderOrder = 5; planet.add(atmos)

  // ---- the network: arcs from Dhaka, light running along each, a node where it lands
  const SEG = 56, arcPts = []
  const pos = [], aT = [], aPh = [], aIdx = []
  CITIES.forEach(([, lat, lon], k) => {
    const b = ll(lat, lon), om = Math.acos(MathUtils.clamp(dhaka.dot(b), -1, 1)), sn = Math.sin(om), lift = 0.1 + 0.22 * (om / Math.PI)
    const pts = []
    for (let i = 0; i <= SEG; i++) {
      const t = i / SEG
      const v = new Vector3().addScaledVector(dhaka, Math.sin((1 - t) * om) / sn).addScaledVector(b, Math.sin(t * om) / sn).normalize()
      pts.push(v.multiplyScalar(1.004 + Math.sin(Math.PI * t) * lift))
    }
    arcPts.push(pts)
    for (let i = 0; i < SEG; i++) {
      pos.push(pts[i].x, pts[i].y, pts[i].z, pts[i + 1].x, pts[i + 1].y, pts[i + 1].z)
      aT.push(i / SEG, (i + 1) / SEG); aPh.push(k * 0.37, k * 0.37); aIdx.push(k, k)
    }
  })
  const N = CITIES.length
  const netU = { uTime: U.uTime, uNet: { value: 0 }, uN: { value: N }, uAlpha: { value: 1 } }
  const ag = new BufferGeometry()
  ag.setAttribute('position', new Float32BufferAttribute(pos, 3)); ag.setAttribute('aT', new Float32BufferAttribute(aT, 1))
  ag.setAttribute('aPh', new Float32BufferAttribute(aPh, 1)); ag.setAttribute('aIdx', new Float32BufferAttribute(aIdx, 1))
  const arcLines = new LineSegments(ag, new ShaderMaterial({ vertexShader: ARC_VERT, fragmentShader: ARC_FRAG, uniforms: netU, ...BLEND }))
  arcLines.frustumCulled = false; arcLines.renderOrder = 3; spin.add(arcLines)

  // nodes where the arcs land
  const nodeU = { uPix: U.uPix, uTime: U.uTime, uNet: netU.uNet, uN: netU.uN, uAlpha: { value: 0.9 }, uCol: { value: new Vector3(1, 0.3, 0.4) } }
  const ng = new BufferGeometry()
  ng.setAttribute('position', new Float32BufferAttribute(arcPts.flatMap((p) => { const e = p[SEG].clone().setLength(1.008); return [e.x, e.y, e.z] }), 3))
  ng.setAttribute('aSize', new Float32BufferAttribute(CITIES.map(() => 15), 1))
  ng.setAttribute('aIdx', new Float32BufferAttribute(CITIES.map((_, k) => k), 1))
  ng.setAttribute('aPh', new Float32BufferAttribute(CITIES.map((_, k) => k * 0.23), 1))
  const nodes = new Points(ng, new ShaderMaterial({ vertexShader: NODE_VERT, fragmentShader: GLOW_FRAG, uniforms: nodeU, ...BLEND }))
  nodes.frustumCulled = false; nodes.renderOrder = 4; spin.add(nodes)

  // the travelling lights (one per arc), moved on the CPU
  const headPos = new Float32Array(N * 3), headSize = new Float32Array(N).fill(11), headIdx = new Float32Array(N), headPh = new Float32Array(N)
  for (let k = 0; k < N; k++) { headIdx[k] = k; headPh[k] = k * 0.37 }
  const hg = new BufferGeometry()
  hg.setAttribute('position', new Float32BufferAttribute(headPos, 3)); hg.setAttribute('aSize', new Float32BufferAttribute(headSize, 1))
  hg.setAttribute('aIdx', new Float32BufferAttribute(headIdx, 1)); hg.setAttribute('aPh', new Float32BufferAttribute(headPh, 1))
  const heads = new Points(hg, new ShaderMaterial({ vertexShader: NODE_VERT, fragmentShader: GLOW_FRAG, uniforms: { ...nodeU, uCol: { value: new Vector3(1, 0.55, 0.5) } }, ...BLEND }))
  heads.frustumCulled = false; heads.renderOrder = 4; spin.add(heads)

  // Dhaka itself
  const bg = new BufferGeometry(); bg.setAttribute('position', new Float32BufferAttribute([dhaka.x * 1.006, dhaka.y * 1.006, dhaka.z * 1.006], 3))
  const beaconU = { uPix: U.uPix, uTime: U.uTime, uAlpha: { value: 1 } }
  const beacon = new Points(bg, new ShaderMaterial({ vertexShader: BEACON_VERT, fragmentShader: BEACON_FRAG, uniforms: beaconU, ...BLEND }))
  beacon.frustumCulled = false; beacon.renderOrder = 4; spin.add(beacon)

  // ---- year ring: one tick for every year of the festival
  const yp = new Float32Array(years * 3), yi = new Float32Array(years)
  for (let i = 0; i < years; i++) { const a = Math.PI / 2 - (i / years) * Math.PI * 2; yp.set([Math.cos(a) * 1.27, Math.sin(a) * 1.27, 0.0], i * 3); yi[i] = i }
  const yg = new BufferGeometry(); yg.setAttribute('position', new Float32BufferAttribute(yp, 3)); yg.setAttribute('aIdx', new Float32BufferAttribute(yi, 1))
  const yearU = { uPix: U.uPix, uLit: { value: 0 }, uTime: U.uTime, uAlpha: { value: 0 } }
  const yearRing = new Points(yg, new ShaderMaterial({ vertexShader: YEAR_VERT, fragmentShader: YEAR_FRAG, uniforms: yearU, ...BLEND }))
  yearRing.frustumCulled = false; yearRing.renderOrder = 6; planet.add(yearRing)

  return {
    planet, spin, dhaka, coreU, atmU, netU, nodeU, beaconU, yearU, core,
    // arcs' travelling lights
    updateHeads(t) {
      const a = hg.attributes.position
      for (let k = 0; k < N; k++) {
        const f = ((((t * 0.14 + k * 0.37) % 1) + 1) % 1) * SEG, i = Math.min(SEG - 1, Math.floor(f)), r = f - i
        const p = arcPts[k][i], q = arcPts[k][i + 1]
        a.setXYZ(k, p.x + (q.x - p.x) * r, p.y + (q.y - p.y) * r, p.z + (q.z - p.z) * r)
      }
      a.needsUpdate = true
    },
  }
}
