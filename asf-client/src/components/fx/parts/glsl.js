/* Shared GLSL snippets for the 3D background. */

export const NOISE = /* glsl */`
float hash3(vec3 p){ p = 50.0 * fract(p * 0.3183099 + vec3(0.71, 0.113, 0.419)); return -1.0 + 2.0 * fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float vnoise(vec3 x){
  vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(hash3(i), hash3(i + vec3(1,0,0)), f.x), mix(hash3(i + vec3(0,1,0)), hash3(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(hash3(i + vec3(0,0,1)), hash3(i + vec3(1,0,1)), f.x), mix(hash3(i + vec3(0,1,1)), hash3(i + vec3(1,1,1)), f.x), f.y), f.z);
}
float fbm(vec3 p){ float a = 0.5, s = 0.0; for (int i = 0; i < 4; i++) { s += a * vnoise(p); p = p * 2.03 + 1.7; a *= 0.5; } return s; }
float hash21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
`

/* The banner's halftone: a 45 degree dot screen in screen pixels. cell is the dot pitch in device pixels.
   Dot area follows the brightness, so the dots merge into solid cream where it is lit. */
export const HALFTONE = /* glsl */`
vec2 rot45(vec2 p){ const float c = 0.70710678; return vec2(c * (p.x + p.y), c * (p.y - p.x)); }
float halftone(vec2 fragCoord, float cell, float lum){
  vec2 f = fract(rot45(fragCoord) / cell) - 0.5;
  float r = sqrt(clamp(lum, 0.0, 1.0)) * 0.76, aa = 0.8 / cell;
  return smoothstep(r + aa, r - aa, length(f));
}
`

/* A soft round light, used for beacons, comet heads and the cyborg's glowing parts. */
export const GLOW_VERT = /* glsl */`
attribute float aSize; attribute float aPh; uniform float uPix, uTime, uBoost; varying float vPh;
void main() {
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vPh = aPh;
  gl_PointSize = aSize * uBoost * uPix * (10.0 / -mv.z);
  gl_Position = projectionMatrix * mv;
}`
export const GLOW_FRAG = /* glsl */`
uniform float uAlpha, uTime; uniform vec3 uCol; varying float vPh;
void main() {
  float d = length(gl_PointCoord - 0.5) * 2.0; if (d > 1.0) discard;
  float g = pow(1.0 - d, 2.2), core = pow(1.0 - d, 8.0);
  float tw = 0.78 + 0.22 * sin(uTime * 2.4 + vPh * 6.2831);
  gl_FragColor = vec4(mix(uCol, vec3(1.0, 0.93, 0.86), core), (g * 0.8 + core) * uAlpha * tw);
}`
