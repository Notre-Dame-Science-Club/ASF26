import { Mesh, PlaneGeometry, ShaderMaterial, Vector2 } from 'three'
import { NOISE, HALFTONE } from './glsl.js'

/*
  The sky: the event banner's background, alive. Wine gradient, drifting red haze, the soft light shafts that fan out from the
  rising earth, a few stars that appear as the page climbs, and the banner's halftone dots in the bottom-left corner.
  One full-screen triangle pair, no textures.
*/
const VERT = /* glsl */`
varying vec2 vUv;
void main() { vUv = uv; gl_Position = vec4(position.xy, 0.9999, 1.0); }`

const FRAG = /* glsl */`
${NOISE}
${HALFTONE}
uniform float uTime, uAspect, uAlt, uScroll, uGlowAmt, uShafts, uPix, uFlash;
uniform vec2 uGlow, uShaft;
varying vec2 vUv;
void main() {
  vec2 uv = vUv, asp = vec2(uAspect, 1.0), p = (uv - 0.5) * asp;

  // wine sky, darker towards the top and with altitude
  vec3 top = vec3(0.050, 0.000, 0.022), mid = vec3(0.215, 0.018, 0.088), low = vec3(0.46, 0.040, 0.150);
  vec3 col = mix(low, mid, smoothstep(0.0, 0.52, uv.y));
  col = mix(col, top, smoothstep(0.28, 1.05, uv.y));
  col *= mix(1.0, 0.72, uAlt);

  // red glow of the earth
  float gd = length((uv - uGlow) * asp * vec2(0.75, 1.35));
  col += vec3(0.60, 0.055, 0.165) * exp(-gd * 2.2) * uGlowAmt * 0.62;

  // haze
  vec3 q = vec3(p * 1.45 + vec2(uTime * 0.011, uScroll * 0.14), uTime * 0.022);
  float n = fbm(q), n2 = fbm(q * 1.85 + 7.3);
  col += vec3(0.30, 0.030, 0.105) * smoothstep(0.26, 0.80, n) * 0.55;
  col += vec3(0.50, 0.075, 0.150) * smoothstep(0.42, 0.90, n2) * 0.17 * (1.05 - uv.y * 0.7);

  // light shafts
  vec2 d = (uv - uShaft) * asp; float r = length(d), ang = atan(d.y, d.x);
  float w = fbm(vec3(ang * 2.0, uTime * 0.035, 3.0));
  float rays = pow(0.5 + 0.5 * sin(ang * 8.0 + w * 5.0 + uTime * 0.05), 4.0) * 0.75
             + pow(0.5 + 0.5 * sin(ang * 19.0 - w * 4.0 - uTime * 0.04), 7.0) * 0.45;
  rays *= smoothstep(0.02, 0.4, r) * exp(-r * 1.1);
  col += vec3(1.0, 0.30, 0.38) * rays * 0.10 * uShafts;

  // stars: sparse, they come out as the page climbs
  vec2 sg = uv * asp * 64.0; vec2 gi = floor(sg), gf = fract(sg) - 0.5;
  float hs = hash21(gi);
  vec2 off = (vec2(hash21(gi + 1.7), hash21(gi + 3.1)) - 0.5) * 0.6;
  float st = step(0.987, hs) * smoothstep(0.13, 0.0, length(gf - off));
  st *= 0.55 + 0.45 * sin(uTime * (0.8 + hs * 2.5) + hs * 60.0);
  col += vec3(1.0, 0.86, 0.84) * st * (0.25 + 0.75 * uAlt) * (0.35 + 0.65 * uv.y);

  // the banner's halftone corner (bottom-left) and a faint one top-right
  float cell = 9.0 * uPix;
  float m1 = exp(-length(uv * asp) * 2.6), m2 = exp(-length((vec2(1.0, 1.0) - uv) * asp) * 3.2) * 0.5;
  float dots = halftone(gl_FragCoord.xy, cell, (m1 + m2) * 0.55);
  col = mix(col, vec3(0.99, 0.80, 0.74), dots * (m1 + m2) * 0.26);

  col += vec3(1.0, 0.35, 0.4) * uFlash * exp(-gd * 3.0) * 0.5;
  col *= mix(1.0, smoothstep(1.35, 0.3, length(p)), 0.55);                 // vignette
  col += (hash21(gl_FragCoord.xy + fract(uTime)) - 0.5) / 120.0;            // dither, no banding in the dark
  gl_FragColor = vec4(col, 1.0);
}`

export function createSky(U) {
  const uniforms = {
    uTime: U.uTime, uPix: U.uPix, uScroll: U.uScroll,
    uAspect: { value: 1.78 }, uAlt: { value: 0 }, uGlowAmt: { value: 1 }, uShafts: { value: 1 }, uFlash: { value: 0 },
    uGlow: { value: new Vector2(0.5, 0.1) }, uShaft: { value: new Vector2(0.45, 0.0) },
  }
  const mat = new ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms, depthTest: false, depthWrite: false })
  const mesh = new Mesh(new PlaneGeometry(2, 2), mat)
  mesh.frustumCulled = false; mesh.renderOrder = -100
  return { mesh, uniforms }
}
