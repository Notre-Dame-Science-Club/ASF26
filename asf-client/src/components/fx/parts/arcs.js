import {
  Group, Mesh, BufferGeometry, Float32BufferAttribute, ShaderMaterial, AdditiveBlending, Points, Vector3,
} from 'three'
import { GLOW_VERT, GLOW_FRAG } from './glsl.js'

/*
  The dragon of the banner: three soft crimson arcs of light (see public/img/hero/hero-arc*.webp) that coil around the tower.
  Here they are real 3D ribbons of light: thick and bright at the head, thinning to nothing at the tail, each with a light
  at its head. No segments, no spikes: a smooth coil, like the banner.
  Two stances, blended by the chapter:
    tower stance : three big arcs, facing us, drifting beside the tower (the banner's own composition)
    orbit stance : the same three arcs tilt into a gyroscope around the earth (the "25 years" chapter, and the orbits)
*/
const VERT = /* glsl */`
attribute float aT; uniform float uTime, uSeed; varying float vT; varying vec3 vN, vV; varying float vFlow;
void main() {
  vT = aT;
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz);
  vFlow = sin(aT * 18.0 - uTime * 1.4 + uSeed * 6.0);
  gl_Position = projectionMatrix * mv;
}`
const FRAG = /* glsl */`
uniform float uAlpha; uniform vec3 uA, uB; varying float vT; varying vec3 vN, vV; varying float vFlow;
void main() {
  float f = pow(max(dot(normalize(vN), normalize(vV)), 0.0), 1.5);       // soft round body: bright core, feathered edge
  float body = 0.12 + 0.88 * pow(vT, 1.25);                               // the tail fades away
  float flow = 0.86 + 0.14 * vFlow * vT;
  vec3 c = mix(uA, uB, pow(vT, 2.2)) + vec3(1.0, 0.7, 0.62) * pow(f, 5.0) * pow(vT, 3.0) * 0.55;
  gl_FragColor = vec4(c, f * body * flow * uAlpha);
}`

function buildArc(sweep, th, N = 200, M = 14) {
  const pos = [], nor = [], aT = [], idx = []
  for (let i = 0; i <= N; i++) {
    const t = i / N, a = t * sweep
    const ca = Math.cos(a), sa = Math.sin(a)
    // thin tail, full head, rounded cap at the very end
    let r = th * (0.05 + 0.95 * Math.pow(t, 0.8))
    if (t > 0.965) r *= Math.sqrt(Math.max(0, 1 - Math.pow((t - 0.965) / 0.035, 2)))
    if (t < 0.03) r *= Math.sqrt(Math.max(0, 1 - Math.pow((0.03 - t) / 0.03, 2)))
    for (let j = 0; j <= M; j++) {
      const p = (j / M) * Math.PI * 2, cp = Math.cos(p), sp = Math.sin(p)
      const nx = ca * cp, ny = sa * cp, nz = sp
      pos.push(ca + nx * r, sa + ny * r, nz * r); nor.push(nx, ny, nz); aT.push(t)
    }
  }
  for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) { const a = i * (M + 1) + j, b = a + M + 1; idx.push(a, b, a + 1, b, b + 1, a + 1) }
  const g = new BufferGeometry()
  g.setAttribute('position', new Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new Float32BufferAttribute(nor, 3)); g.setAttribute('aT', new Float32BufferAttribute(aT, 1))
  g.setIndex(idx)
  return g
}

const DEFS = [
  // sweep: how much of the circle it covers; th: thickness; spin: rad/s; tower: where it sits in tower stance; orbit: ring size and tilt round the earth
  { sweep: 4.3, th: 0.085, spin: 0.13, seed: 0.1, a: [0.40, 0.03, 0.10], b: [1.0, 0.24, 0.34], tower: { r: 0.62, du: 0.0, dv: 0.10, z: -2.4 }, orbit: { r: 1.42, rx: 1.25, ry: 0.0, rz: 0.30 } },
  { sweep: 3.7, th: 0.065, spin: -0.09, seed: 0.5, a: [0.34, 0.02, 0.09], b: [0.96, 0.20, 0.30], tower: { r: 0.98, du: 0.06, dv: -0.06, z: -3.0 }, orbit: { r: 1.74, rx: 0.5, ry: 0.4, rz: -0.6 } },
  { sweep: 4.8, th: 0.052, spin: 0.06, seed: 0.9, a: [0.30, 0.02, 0.08], b: [1.0, 0.36, 0.42], tower: { r: 1.38, du: 0.12, dv: 0.0, z: -3.6 }, orbit: { r: 2.1, rx: -0.9, ry: -0.3, rz: 0.2 } },
]

export function createArcs(U, { small = false } = {}) {
  const root = new Group()
  const defs = DEFS.slice(0, small ? 2 : 3)
  const arcs = defs.map((d) => {
    const holder = new Group()                     // position, size and tilt
    const spinG = new Group(); holder.add(spinG)   // turns the arc round its own circle
    const uni = { uTime: U.uTime, uSeed: { value: d.seed }, uAlpha: { value: 1 }, uA: { value: new Vector3(...d.a) }, uB: { value: new Vector3(...d.b) } }
    const mesh = new Mesh(buildArc(d.sweep, d.th), new ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms: uni, transparent: true, depthWrite: false, blending: AdditiveBlending }))
    mesh.frustumCulled = false; mesh.renderOrder = 4; spinG.add(mesh)
    // the light at the head
    const hg = new BufferGeometry()
    hg.setAttribute('position', new Float32BufferAttribute([Math.cos(d.sweep), Math.sin(d.sweep), 0], 3))
    hg.setAttribute('aSize', new Float32BufferAttribute([30], 1)); hg.setAttribute('aPh', new Float32BufferAttribute([d.seed], 1))
    const headU = { uPix: U.uPix, uTime: U.uTime, uBoost: { value: 1 }, uAlpha: { value: 0.9 }, uCol: { value: new Vector3(1, 0.28, 0.36) } }
    const head = new Points(hg, new ShaderMaterial({ vertexShader: GLOW_VERT, fragmentShader: GLOW_FRAG, uniforms: headU, transparent: true, depthWrite: false, blending: AdditiveBlending }))
    head.frustumCulled = false; head.renderOrder = 4; spinG.add(head)
    root.add(holder)
    return { d, holder, spinG, uni, headU, spin: Math.random() * 6 }
  })
  return { root, arcs }
}
