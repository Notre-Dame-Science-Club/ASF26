import {
  Group, LineSegments, BufferGeometry, Float32BufferAttribute, LineBasicMaterial, AdditiveBlending, Points, ShaderMaterial,
} from 'three'

/*
  The tower of the banner (the cream truss beside the logo), as a real 3D lattice standing at the left edge.
  It is also the progress gauge of the story: a lit cabin climbs it as the page scrolls, and a pulse of red light runs up
  the beacons whenever a new chapter begins.
*/
const BEACON_VERT = /* glsl */`
attribute float aLv; uniform float uPix, uTime, uChase; varying float vB;
void main() {
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vec4 mv = viewMatrix * wp;
  float idle = 0.35 + 0.65 * pow(0.5 + 0.5 * sin(uTime * 1.6 - wp.y * 1.7), 6.0);
  float chase = exp(-pow((wp.y - uChase) * 1.1, 2.0));
  vB = clamp(idle * 0.7 + chase * 1.4, 0.0, 1.6);
  gl_PointSize = (7.0 + 9.0 * vB) * uPix * (10.0 / -mv.z);
  gl_Position = projectionMatrix * mv;
}`
const BEACON_FRAG = /* glsl */`
uniform float uAlpha; varying float vB;
void main() {
  float d = length(gl_PointCoord - 0.5) * 2.0; if (d > 1.0) discard;
  float g = pow(1.0 - d, 2.0), core = pow(1.0 - d, 7.0);
  gl_FragColor = vec4(mix(vec3(1.0, 0.18, 0.28), vec3(1.0, 0.92, 0.85), core), (g * 0.75 + core) * vB * uAlpha);
}`

export const SEG = 0.62
export function createTower(U, { small = false } = {}) {
  const root = new Group(), hold = new Group(); root.add(hold)
  const W = 0.3, N = small ? 30 : 46
  const lines = [], beacons = [], lv = []
  const C = [[-W, -W], [W, -W], [W, W], [-W, W]]
  for (let i = -N / 2; i < N / 2; i++) {
    const y0 = i * SEG, y1 = y0 + SEG
    C.forEach(([x, z]) => lines.push(x, y0, z, x, y1, z))
    for (let c = 0; c < 4; c++) { const a = C[c], b = C[(c + 1) % 4]; lines.push(a[0], y0, a[1], b[0], y0, b[1]) }
    for (let c = 0; c < 4; c++) {
      const a = C[c], b = C[(c + 1) % 4]
      if (i % 2 === 0) lines.push(a[0], y0, a[1], b[0], y1, b[1]); else lines.push(b[0], y0, b[1], a[0], y1, a[1])
    }
    if (((i % 6) + 6) % 6 === 0) { C.forEach(([x, z]) => { beacons.push(x, y0, z); lv.push(i) }) }
  }
  const lg = new BufferGeometry(); lg.setAttribute('position', new Float32BufferAttribute(lines, 3))
  const lineMat = new LineBasicMaterial({ color: 0xfdf1df, opacity: 0.3, transparent: true, depthWrite: false, blending: AdditiveBlending })
  const truss = new LineSegments(lg, lineMat); truss.frustumCulled = false; truss.renderOrder = 3; hold.add(truss)

  const bg = new BufferGeometry(); bg.setAttribute('position', new Float32BufferAttribute(beacons, 3)); bg.setAttribute('aLv', new Float32BufferAttribute(lv, 1))
  const beaconU = { uPix: U.uPix, uTime: U.uTime, uChase: { value: -99 }, uAlpha: { value: 1 } }
  const lights = new Points(bg, new ShaderMaterial({ vertexShader: BEACON_VERT, fragmentShader: BEACON_FRAG, uniforms: beaconU, transparent: true, depthWrite: false, blending: AdditiveBlending }))
  lights.frustumCulled = false; lights.renderOrder = 4; hold.add(lights)

  // the cabin that climbs with the page
  const cabin = new Group(); root.add(cabin)
  const cw = W * 1.5, ch = 0.34
  const cp = []
  const box = [[-cw, -ch, -cw], [cw, -ch, -cw], [cw, -ch, cw], [-cw, -ch, cw], [-cw, ch, -cw], [cw, ch, -cw], [cw, ch, cw], [-cw, ch, cw]]
  ;[[0, 1], [1, 2], [2, 3], [3, 0], [4, 5], [5, 6], [6, 7], [7, 4], [0, 4], [1, 5], [2, 6], [3, 7]].forEach(([a, b]) => cp.push(...box[a], ...box[b]))
  const cg = new BufferGeometry(); cg.setAttribute('position', new Float32BufferAttribute(cp, 3))
  const cabinMat = new LineBasicMaterial({ color: 0xff5a6d, opacity: 0.95, transparent: true, depthWrite: false, blending: AdditiveBlending })
  const cabinLines = new LineSegments(cg, cabinMat); cabinLines.frustumCulled = false; cabinLines.renderOrder = 4; cabin.add(cabinLines)
  const cl = new BufferGeometry(); cl.setAttribute('position', new Float32BufferAttribute([0, 0, 0], 3)); cl.setAttribute('aLv', new Float32BufferAttribute([0], 1))
  const cabinLightU = { uPix: U.uPix, uTime: U.uTime, uChase: { value: 0 }, uAlpha: { value: 1 } }
  const cabinLight = new Points(cl, new ShaderMaterial({ vertexShader: BEACON_VERT, fragmentShader: BEACON_FRAG, uniforms: cabinLightU, transparent: true, depthWrite: false, blending: AdditiveBlending }))
  cabinLight.frustumCulled = false; cabinLight.renderOrder = 4; cabin.add(cabinLight)

  return { root, hold, cabin, lineMat, cabinMat, beaconU, cabinLightU }
}
