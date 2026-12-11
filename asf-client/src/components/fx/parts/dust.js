import {
  Points, LineSegments, BufferGeometry, Float32BufferAttribute, ShaderMaterial, AdditiveBlending, Group,
} from 'three'

/* Floating embers (they drift with the scroll) and the odd shooting star. Both are only here to make the sky feel alive. */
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
void main() { float d = length(gl_PointCoord - 0.5); if (d > 0.5) discard; gl_FragColor = vec4(mix(vec3(1.0, 0.40, 0.46), vec3(1.0, 0.90, 0.84), vA), vA * 0.7 * smoothstep(0.5, 0.2, d)); }`

const MET_VERT = /* glsl */`
attribute vec3 aStart; attribute vec2 aDir; attribute float aSeed, aEnd; uniform float uTime, uAmt; varying float vA;
void main() {
  float cyc = fract(uTime * 0.045 + aSeed), life = 0.075, k = cyc / life;
  float on = step(cyc, life) * uAmt;
  vec2 head = aStart.xy + aDir * k * 5.0;
  vec2 pos = head - aDir * aEnd * 1.5;
  vA = on * sin(min(k, 1.0) * 3.14159) * (1.0 - aEnd * 0.92);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, aStart.z, 1.0);
}`
const MET_FRAG = /* glsl */`
varying float vA; void main() { gl_FragColor = vec4(vec3(1.0, 0.82, 0.76), vA * 0.85); }`

export function createDust(U, { small = false } = {}) {
  const root = new Group()
  const N = small ? 240 : 480, p = new Float32Array(N * 3), s = new Float32Array(N)
  for (let i = 0; i < N; i++) { p.set([(Math.random() - 0.5) * 16, (Math.random() - 0.5) * 12, -6 + Math.random() * 8], i * 3); s[i] = Math.random() }
  const g = new BufferGeometry(); g.setAttribute('position', new Float32BufferAttribute(p, 3)); g.setAttribute('aSeed', new Float32BufferAttribute(s, 1))
  const dust = new Points(g, new ShaderMaterial({ vertexShader: DUST_VERT, fragmentShader: DUST_FRAG, uniforms: U, transparent: true, depthWrite: false, blending: AdditiveBlending }))
  dust.frustumCulled = false; dust.renderOrder = 1; root.add(dust)

  const M = 4, st = [], dir = [], sd = [], en = []
  for (let i = 0; i < M; i++) {
    const x = -5 + Math.random() * 6, y = 1.2 + Math.random() * 2.4, a = -0.55 - Math.random() * 0.25, dx = Math.cos(a), dy = Math.sin(a)
    for (const e of [0, 1]) { st.push(x, y, -7); dir.push(dx, dy); sd.push(i / M + Math.random() * 0.2); en.push(e) }
  }
  const mg = new BufferGeometry()
  mg.setAttribute('position', new Float32BufferAttribute(new Float32Array(M * 6), 3)); mg.setAttribute('aStart', new Float32BufferAttribute(st, 3))
  mg.setAttribute('aDir', new Float32BufferAttribute(dir, 2)); mg.setAttribute('aSeed', new Float32BufferAttribute(sd, 1)); mg.setAttribute('aEnd', new Float32BufferAttribute(en, 1))
  const metU = { uTime: U.uTime, uAmt: { value: 0 } }
  const meteors = new LineSegments(mg, new ShaderMaterial({ vertexShader: MET_VERT, fragmentShader: MET_FRAG, uniforms: metU, transparent: true, depthWrite: false, blending: AdditiveBlending }))
  meteors.frustumCulled = false; meteors.renderOrder = 1; root.add(meteors)
  return { root, metU }
}
