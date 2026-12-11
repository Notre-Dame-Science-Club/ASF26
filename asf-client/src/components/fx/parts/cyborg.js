import {
  Group, Mesh, SphereGeometry, CylinderGeometry, TorusGeometry, TubeGeometry, BoxGeometry, CatmullRomCurve3, Vector3, ShaderMaterial,
  Points, BufferGeometry, Float32BufferAttribute, AdditiveBlending, DoubleSide,
} from 'three'
import { HALFTONE, GLOW_VERT, GLOW_FRAG } from './glsl.js'

/*
  The cyborg of the banner (public/img/hero/hero-fig.webp): a helmeted bio-mechanical figure printed in cream halftone dots on
  wine, with cables hanging down its neck and one red light at the throat. Built here from plain solids, then drawn with the
  same halftone screen as the banner, so it is a real 3D bust that turns and breathes but still looks printed.
  It stands at the right edge, watches the pointer, and wakes up (a scan line, the red light) when a new chapter starts.
*/
const VERT = /* glsl */`
varying vec3 vN; varying float vY;
void main() {
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vN = normalize(normalMatrix * normal); vY = mv.y;
  gl_Position = projectionMatrix * mv;
}`
const FRAG = /* glsl */`
${HALFTONE}
uniform float uPix, uTime, uScan, uTone, uRim, uRed, uBeat;
varying vec3 vN; varying float vY;
void main() {
  vec3 N = normalize(vN); if (!gl_FrontFacing) N = -N;
  float key = max(dot(N, normalize(vec3(-0.5, 0.72, 0.55))), 0.0);
  float fill = max(dot(N, normalize(vec3(0.85, -0.1, 0.3))), 0.0) * 0.22;
  float rim = pow(1.0 - clamp(N.z, 0.0, 1.0), 2.3);
  float lum = uTone * (0.10 + key * 0.95 + fill) + rim * uRim;
  lum += exp(-pow((vY - uScan) * 2.6, 2.0)) * 0.6;                    // the wake-up scan line
  float ht = halftone(gl_FragCoord.xy, 6.5 * uPix, lum * 0.62);
  vec3 ink = vec3(0.150, 0.018, 0.058), paper = vec3(0.99, 0.91, 0.81);
  vec3 col = mix(ink, paper, ht);
  col = mix(col, vec3(1.0, 0.20, 0.32), clamp(rim * uRim * 0.7, 0.0, 0.6) * ht);   // crimson edge light
  if (uRed > 0.5) {
    float pul = 0.8 + 0.2 * sin(uTime * 2.6) + uBeat * 0.4;
    col = mix(vec3(0.30, 0.0, 0.06), vec3(1.0, 0.17, 0.25), ht) * (0.8 + 0.3 * pul);
    col += vec3(1.0, 0.45, 0.42) * pow(max(N.z, 0.0), 6.0) * 0.45 * pul;
  }
  gl_FragColor = vec4(col, 1.0);
}`

const TAU = Math.PI * 2
const tubeAlong = (pts, r, seg = 40, radial = 8) => new TubeGeometry(new CatmullRomCurve3(pts.map((p) => new Vector3(...p))), seg, r, radial, false)

export function createCyborg(U, { small = false } = {}) {
  const root = new Group(), bust = new Group(); root.add(bust)
  const PIV = -0.2                                   // the head turns about the top of the neck
  const head = new Group(); head.position.set(0, PIV, 0); bust.add(head)
  const scan = { value: -9 }, beat = { value: 0 }

  const mk = (tone, rim = 0.5, red = 0) => new ShaderMaterial({
    vertexShader: VERT, fragmentShader: FRAG, side: DoubleSide,
    uniforms: { uPix: U.uPix, uTime: U.uTime, uScan: scan, uBeat: beat, uTone: { value: tone }, uRim: { value: rim }, uRed: { value: red } },
  })
  const M = { shell: mk(0.85, 0.7), face: mk(0.55, 0.5), neck: mk(0.5, 0.5), cable: mk(0.95, 0.7), cableDark: mk(0.6, 0.55), armor: mk(0.62, 0.65), slit: mk(0.04, 0), red: mk(1.5, 0.3, 1) }
  const put = (parent, geo, mat, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1) => {
    const m = new Mesh(geo, mat); m.position.set(x, y, z); m.scale.set(sx, sy, sz); parent.add(m); return m
  }
  const H = (y) => y - PIV   // build in bust coordinates, parent to the head

  // ---- the head, in profile like the banner figure: a big smooth dome at the back, a narrow face leaning forward
  put(head, new SphereGeometry(1, small ? 40 : 64, small ? 28 : 44), M.shell, 0, H(0.62), -0.42, 0.72, 0.95, 1.05)
  put(head, new SphereGeometry(1, 40, 28), M.face, 0, H(0.1), 0.42, 0.34, 0.85, 0.5)             // face
  put(head, new SphereGeometry(1, 32, 22), M.face, 0, H(-0.58), 0.4, 0.27, 0.32, 0.38)             // jaw
  put(head, new SphereGeometry(1, 24, 16), M.armor, 0, H(0.5), 0.68, 0.3, 0.07, 0.26)              // brow
  for (const sx of [-1, 1]) put(head, new SphereGeometry(0.075, 16, 12), M.slit, sx * 0.2, H(0.34), 0.8, 1, 0.65, 0.6)   // eye sockets
  put(head, new BoxGeometry(0.2, 0.02, 0.05), M.slit, 0, H(-0.52), 0.76)                            // mouth
  // the hood's edge, where dome meets face
  for (const sx of [-1, 1]) put(head, tubeAlong([[sx * 0.46, H(1.3), 0.3], [sx * 0.54, H(0.7), 0.58], [sx * 0.46, H(0.0), 0.66], [sx * 0.36, H(-0.45), 0.6]], 0.03, 30, 6), M.armor)
  // long cables falling from under the dome, down both sides of the neck to the shoulder
  const strands = new Group(); head.add(strands)
  const NS = small ? 9 : 15
  for (let k = 0; k < NS; k++) {
    const f = k / (NS - 1), x = (f * 2 - 1) * 0.5, sway = (k % 2 ? 1 : -1) * 0.05, w = 0.036 + (k % 3) * 0.016
    put(strands, tubeAlong([[x * 0.7, H(0.15), -0.15], [x * 1.1 + sway, H(-0.55), 0.3], [x * 1.25 - sway, H(-1.5), 0.5 + (k % 3) * 0.05], [x * 1.5, H(-2.5), 0.45]], w, 40, 6), k % 3 ? M.cable : M.cableDark)
  }
  // drips under the back of the dome
  for (let k = 0; k < 4; k++) put(head, tubeAlong([[-0.3 + k * 0.2, H(0.05), -1.0 - (k % 2) * 0.1], [-0.3 + k * 0.2, H(-0.2), -1.05], [-0.3 + k * 0.2 + 0.03, H(-0.45 - (k % 3) * 0.1), -1.0]], 0.03, 12, 6), M.cable)

  // ---- neck and shoulders (a big, folded shoulder in front, as in the banner)
  const neckGeo = new CylinderGeometry(0.3, 0.4, 1.7, 36, 14, true)
  const np = neckGeo.attributes.position
  for (let i = 0; i < np.count; i++) { const x = np.getX(i), z = np.getZ(i), a = Math.atan2(z, x), r = 1 + 0.08 * Math.sin(a * 16); np.setX(i, x * r); np.setZ(i, z * r) }
  neckGeo.computeVertexNormals()
  const neck = put(bust, neckGeo, M.neck, 0, -1.0, 0.12); neck.rotation.x = -0.14
  put(bust, new SphereGeometry(1, 48, 32), M.armor, 0.75, -2.2, 0.2, 1.0, 0.75, 1.15)
  for (let k = 0; k < 3; k++) {
    const r = put(bust, new TorusGeometry(0.95 - k * 0.14, 0.035, 10, 56), M.shell, 0.75, -1.92 - k * 0.2, 0.2); r.rotation.x = Math.PI / 2 - 0.22; r.scale.set(1.0, 1.1, 1)
  }
  put(bust, new SphereGeometry(1, 40, 28), M.neck, -0.85, -2.3, 0.1, 0.9, 0.7, 1.0)
  put(bust, new SphereGeometry(1, 40, 30), M.neck, 0, -3.0, 0.05, 1.5, 1.1, 0.9)

  // ---- the red light at the throat (the banner's orb)
  const orbPos = new Vector3(0, -0.98, 0.58)
  put(bust, new SphereGeometry(0.17, 28, 20), M.red, orbPos.x, orbPos.y, orbPos.z)
  put(bust, new TorusGeometry(0.24, 0.035, 12, 36), M.armor, orbPos.x, orbPos.y, orbPos.z - 0.03)

  // soft red glow around the orb (additive sprite, drawn on top)
  const glowOf = (arr, size) => {
    const g = new BufferGeometry(); g.setAttribute('position', new Float32BufferAttribute(arr, 3))
    g.setAttribute('aSize', new Float32BufferAttribute([size], 1)); g.setAttribute('aPh', new Float32BufferAttribute([Math.random()], 1))
    const u = { uPix: U.uPix, uTime: U.uTime, uBoost: { value: 1 }, uAlpha: { value: 0.7 }, uCol: { value: new Vector3(1, 0.1, 0.2) } }
    const p = new Points(g, new ShaderMaterial({ vertexShader: GLOW_VERT, fragmentShader: GLOW_FRAG, uniforms: u, transparent: true, depthTest: false, depthWrite: false, blending: AdditiveBlending }))
    p.frustumCulled = false; p.renderOrder = 8; return { p, u }
  }
  const orbGlow = glowOf([orbPos.x, orbPos.y, orbPos.z + 0.05], 190); bust.add(orbGlow.p)
  const eyeGlow = glowOf([0, 0, 0], 1); eyeGlow.u.uAlpha.value = 0; head.add(eyeGlow.p)   // kept for the scene's API, the banner figure has no eye light

  return { root, bust, head, strands, scan, beat, orbGlow, eyeGlow, PIV }
}
