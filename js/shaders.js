/* Visualisierungs-Modi als WebGL-Fragment-Shader. Jeder Modus liefert vec3 scene(uv, p). */
window.SV = window.SV || {};

SV.MODES = [
  { id: 'pulse',  name: 'Beat-Puls',     key: '1', energetic: true,  hint: 'Ringe und Blitze auf den Beat' },
  { id: 'fields', name: 'Farbflächen',   key: '2', energetic: false, hint: 'Weiche, fließende Farbfelder' },
  { id: 'shapes', name: 'Formen',        key: '3', energetic: true,  hint: 'Rotierende Polygone, Bass pumpt' },
  { id: 'waves',  name: 'Wellen',        key: '4', energetic: false, hint: 'Kaustik wie Licht im Wasser' },
  { id: 'beams',  name: 'Lichtstrahlen', key: '5', energetic: true,  hint: 'Strahlen je Frequenzband' },
  { id: 'foil',   name: 'Folie',         key: '6', energetic: false, hint: 'Helle Farbflecken für Alufolie' }
];

SV.SHADER_HEAD = `
uniform vec2 uRes;
uniform float uTime, uBass, uLowMid, uMid, uHigh, uLevel, uPulse, uFlash, uPhase, uBeat;
uniform float uIntensity, uStrobe, uAlpha, uArousal, uBright, uMaxLum;
uniform vec3 uC0, uC1, uC2, uStrobeCol;
uniform float uSpec[16];

float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vnoise(vec2 p){
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
             mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
}
float fbm(vec2 p){
  float s = 0.0, a = 0.5;
  for (int i = 0; i < 5; i++) { s += a * vnoise(p); p = p * 2.03 + vec2(1.7, 9.2); a *= 0.5; }
  return s;
}
mat2 rot(float a){ float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }
vec3 pal(float t){
  t = fract(t) * 3.0;
  if (t < 1.0) return mix(uC0, uC1, t);
  if (t < 2.0) return mix(uC1, uC2, t - 1.0);
  return mix(uC2, uC0, t - 2.0);
}
`;

SV.SHADER_TAIL = `
void main(){
  vec2 uv = gl_FragCoord.xy / uRes;
  vec2 p = (gl_FragCoord.xy - 0.5 * uRes) / uRes.y;
  vec3 col = max(scene(uv, p), vec3(0.0));
  col *= uIntensity;
  col = mix(col, uStrobeCol * uIntensity, uStrobe);
  col = min(col, vec3(uMaxLum));
  gl_FragColor = vec4(col, uAlpha);
}
`;

SV.SHADERS = {
  pulse: `
vec3 scene(vec2 uv, vec2 p){
  float r = length(p);
  float a = atan(p.y, p.x);
  vec3 bg = mix(uC0 * 0.35, uC1 * 0.45, 0.5 + 0.5 * sin(a * 2.0 + uTime * 0.4)) * (0.3 + 0.7 * uLevel);
  float ringR = (1.0 - uPulse) * 1.15;
  float ring = exp(-pow((r - ringR) * 12.0, 2.0)) * uPulse;
  float ring2 = exp(-pow((r - ringR * 0.55) * 18.0, 2.0)) * uPulse * 0.6;
  vec3 col = bg;
  col += uC2 * ring * 1.6 + uC1 * ring2;
  col += mix(uC1, uC2, 0.4) * exp(-r * r * 5.0) * (0.25 + uBass * 1.1);
  col += uC2 * smoothstep(0.6, 1.0, uHigh) * 0.15 * vnoise(p * 40.0 + uTime * 5.0);
  col += mix(uC1, uC2, 0.5) * uFlash * 0.9;
  return col;
}`,

  fields: `
vec3 scene(vec2 uv, vec2 p){
  float t = uTime * 0.12;
  vec2 q = vec2(fbm(p * 1.2 + vec2(t, 0.0)), fbm(p * 1.2 + vec2(5.2, 1.3) - t));
  float n = fbm(p * 1.4 + q * (1.4 + uMid * 1.6) + t * 0.6);
  vec3 col = pal(n * 1.3 + uTime * 0.015);
  col *= 0.3 + 0.95 * smoothstep(0.25, 0.85, n) * (0.55 + 0.6 * uLevel);
  col += pal(n + 0.33) * uFlash * 0.6;
  col += uC2 * uBass * 0.25 * smoothstep(0.55, 0.8, n);
  return col;
}`,

  shapes: `
float sdPoly(vec2 p, float n, float r){
  float a = atan(p.x, p.y) + 3.14159265;
  float b = 6.2831853 / n;
  return cos(floor(0.5 + a / b) * b - a) * length(p) - r;
}
vec3 scene(vec2 uv, vec2 p){
  float sides = 3.0 + mod(floor(uBeat / 16.0), 4.0);
  vec3 col = uC0 * 0.12;
  for (int i = 0; i < 6; i++) {
    float fi = float(i);
    float s = 0.08 + fi * 0.14 + uBass * 0.10 * (1.0 - fi * 0.12) + uPulse * 0.035;
    float dir = mod(fi, 2.0) * 2.0 - 1.0;
    vec2 q = rot(fi * 0.35 + uTime * 0.12 * dir) * p;
    float d = abs(sdPoly(q, sides, s));
    float w = 0.004 + 0.012 * uHigh + 0.006 * uPulse;
    vec3 c = pal(fi * 0.17 + uTime * 0.02);
    col += c * smoothstep(w, 0.0, d) * (0.7 + uLevel);
    col += c * 0.006 / (d + 0.01) * (0.2 + uMid);
  }
  col += uC2 * uFlash * 0.5;
  return col;
}`,

  waves: `
float ridge(vec2 q){ float n = vnoise(q); return pow(1.0 - abs(n * 2.0 - 1.0), 10.0); }
vec3 scene(vec2 uv, vec2 p){
  float t = uTime * 0.35;
  vec2 q = p * 3.2;
  q += 0.45 * vec2(sin(q.y * 1.3 + t), cos(q.x * 1.1 - t * 0.8));
  q += 0.25 * vec2(sin(q.y * 2.1 - t * 1.3), cos(q.x * 1.9 + t * 1.1));
  float c1 = ridge(q + vec2(t * 0.3, 0.0));
  float c2 = ridge(q * 1.6 - vec2(0.0, t * 0.4) + 3.1);
  float c = c1 * 0.8 + c2 * 0.6;
  vec3 base = mix(uC0 * 0.5, uC1 * 0.55, 0.5 + 0.5 * sin(p.y * 2.0 + t));
  vec3 col = base * (0.35 + 0.5 * uLevel);
  col += mix(uC2, vec3(1.0), 0.25) * c * (0.6 + 1.2 * uMid + 0.6 * uPulse);
  col += uC1 * uFlash * 0.4;
  return col;
}`,

  beams: `
vec3 scene(vec2 uv, vec2 p){
  vec2 o = vec2(0.0, -0.62);
  vec2 d = p - o;
  float a = atan(d.x, d.y);
  float r = length(d);
  vec3 col = vec3(0.0);
  for (int i = 0; i < 16; i++) {
    float fi = float(i);
    float s = uSpec[i];
    float ang = (fi - 7.5) / 7.5 * 1.15 + sin(uTime * 0.35 + fi * 1.3) * 0.07;
    float w = 0.012 + 0.035 * s;
    float beam = exp(-pow((a - ang) / w, 2.0)) * smoothstep(0.0, 0.08, r) * exp(-r * (1.9 - 1.3 * s));
    col += pal(fi / 16.0 + uTime * 0.02) * beam * (0.3 + 1.8 * s);
  }
  col += uC0 * 0.25 * (1.0 - uv.y) * (0.3 + uLevel);
  col += mix(uC1, uC2, 0.5) * exp(-r * 6.0) * (0.3 + uBass);
  col += pal(0.5) * uFlash * 0.3;
  return col;
}`,

  foil: `
vec3 scene(vec2 uv, vec2 p){
  vec3 col = vec3(0.0);
  for (int i = 0; i < 5; i++) {
    float fi = float(i);
    vec2 c = vec2(sin(uTime * 0.11 * (1.0 + fi * 0.23) + fi * 1.7) * 0.62,
                  cos(uTime * 0.09 * (1.0 + fi * 0.31) + fi * 2.3) * 0.36);
    float rad = 0.17 + 0.06 * sin(fi * 2.0 + uTime * 0.2) + 0.07 * uBass;
    float dd = length(p - c);
    float blob = smoothstep(rad, rad * 0.55, dd);
    col += pal(fi / 5.0 + uTime * 0.01) * blob * 1.2;
  }
  col *= 0.75 + 0.4 * uLevel + 0.5 * uFlash;
  return col;
}`
};
