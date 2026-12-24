/* Koerper des Organismus: eine zaehe Fluessigkeit, in der Bild, Lebewesen, Partikel und Ereignisse derselbe Stoff sind.
   Alles liest dasselbe Geschwindigkeitsfeld. Reihenfolge je Bild (js/body.js):
   Stroemung -> Masse -> Verformung/Glut/neue Gattung -> Pigment -> Sporen -> Beleuchtung.
   Koordinaten p: Bildmitte 0, Einheit = Bildhoehe. Die Gitter (Stroemung, Masse, Verformung) reichen rundum etwas
   ueber das Bild hinaus (GUARD), damit am Bildrand nichts einlaeuft, was nur aus wiederholten Randpunkten besteht. */
window.SV = window.SV || {};

SV.BODY = (function () {
  const GUARD = 1.2, GUARD_S = GUARD.toFixed(3);
  const LIB = `
precision highp sampler2D;
uniform vec2 uPx;      // 1 / Zielgroesse
uniform float uAsp, uDt, uTime, uGB;   // uGB: Ausdehnung des Ziels (Gitter GUARD, Bild 1)
float sq(float x){ return x * x; }
float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vnoise(vec2 p){
  vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
}
float fbm(vec2 p){ float s = 0.0, a = 0.5; for (int i = 0; i < 4; i++) { s += a * vnoise(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p + 3.7; a *= 0.5; } return s / 0.9375; }
float fbm2(vec2 p){ return (vnoise(p) + 0.5 * vnoise(p * 2.1 + 3.7)) / 1.5; }
vec2 toP(vec2 uv){ return (uv - 0.5) * vec2(uAsp, 1.0) * uGB; }
vec2 toUV(vec2 p){ return p / (vec2(uAsp, 1.0) * uGB) + 0.5; }
vec2 G(vec2 uv){ return (uv - 0.5) / ${GUARD_S} + 0.5; }     // Bild -> Gitter
vec2 UG(vec2 uv){ return (uv - 0.5) * ${GUARD_S} + 0.5; }    // Gitter -> Bild
`;

  /* Ereignisse: jede Art hat eine "Ankunftsstrecke" ph(p). Die Front steht dort, wo ph = R ist, und R beschleunigt.
     Aus derselben Front folgen Schub, Glut, Raeumen und die Stelle, ab der die neue Gattung gilt. */
  const EV = `
uniform float uEk;     // 0 Urknall, 1 Kollaps, 2 Riss, 3 Flutwelle, 4 Teilung, 5 Bluete, 6 Sporenflug, 7 Haeutung
uniform vec4 uEp;      // Ort x, y, Richtung, Zufallswert
uniform vec4 uEt;      // Fortschritt 0..1, Front R, Tempo der Front, aktiv 0..1
uniform vec4 uEs;      // Schub, Raeumen, Glut, Breite der Front
uniform vec2 uEf;      // Form (nur Urknall 0..4), Zaehligkeit
uniform float uPre;    // Ankuendigung 0..1 (letzte Beats vor dem Ereignis)
float ph(vec2 p){
  vec2 d = p - uEp.xy, e = vec2(cos(uEp.z), sin(uEp.z)), n = vec2(-e.y, e.x);
  float s = uEp.w, r = length(d), a = atan(d.y, d.x), x = dot(d, e), y = dot(d, n);
  vec2 ca = d / (r + 1e-4);
  float fr = r * ((vnoise(ca * 2.3 + s) - 0.5) * 0.55 + (vnoise(ca * 7.0 + s) - 0.5) * 0.3);
  if (uEk < 0.5) {
    if (uEf.x < 0.5) return r + fr;
    if (uEf.x < 1.5) return r * (1.0 - 0.3 * cos(a * uEf.y + r * 4.0)) + fr * 0.4;
    if (uEf.x < 2.5) return min(r, min(length(d - 0.42 * e - 0.1 * n) + 0.12, length(d + 0.3 * e - 0.28 * n) + 0.2)) * 1.25 + fr * 0.4;
    if (uEf.x < 3.5) return r * (1.0 + 0.55 * cos(a - uEp.z)) + fr;
    return r + (fbm(p * 3.2 + s) - 0.5) * 0.7 * smoothstep(0.0, 0.3, r);
  }
  if (uEk < 1.5) return r + fr;
  if (uEk < 2.5) return abs(y - (fbm(vec2(x * 1.5 + s, s)) - 0.5) * 0.55 * smoothstep(0.0, 0.3, abs(x)) - (vnoise(vec2(x * 9.0, s)) - 0.5) * 0.05) * 1.3 + 0.33 * abs(x);
  if (uEk < 3.5) return x + 1.05 + (vnoise(vec2(y * 2.2, s)) - 0.5) * 0.4 + (vnoise(vec2(y * 7.0, s + uTime * 0.4)) - 0.5) * 0.1;
  if (uEk < 4.5) return length(d - 0.42 * e) * 0.9 + fr * 0.4;
  if (uEk < 5.5) return r * (1.0 - 0.33 * cos(a * uEf.y + r * 3.0)) + fr * 0.3;
  if (uEk < 6.5) return 0.15 + fbm(p * 2.4 + s) * 1.0 + x * 0.45;
  return fract((a - uEp.z) / 6.2831853) * 1.05 + r * 0.3 + (fbm(p * 2.6 + s) - 0.4) * 0.35;
}
`;

  /* Gestalt: ein Kern (dazu bis zu zwei Knospen, die sich abloesen und wieder verschmelzen) und Arme, die vorfliessen,
     sich verzweigen und zurueckziehen. body.js fuehrt sie; hier wird daraus ein weich verschmolzenes Feld:
     > 0 innen, Betrag = Tiefe unter der Oberflaeche in Bildhoehen. */
  const FORM = `
#define ARMS 15
uniform vec4 uArm[ARMS];   // Ansatz x, y, Richtung, Laenge
uniform vec4 uArmB[ARMS];  // Kruemmung, Breite, Tempo der Spitze, Phase
uniform vec3 uCore[3];     // x, y, Radius
float arm(vec2 p, vec4 a, vec4 b, out vec2 tn, out float s){
  vec2 e = vec2(cos(a.z), sin(a.z)), n = vec2(-e.y, e.x), d = p - a.xy;
  float L = a.w, x = dot(d, e), y = dot(d, n), X = clamp(x, 0.0, L);
  float w = X * 6.0 - uTime * 1.1 + b.w, am = 0.05 * smoothstep(0.0, 0.5, X);
  float c = b.x * X * X + am * sin(w), c1 = 2.0 * b.x * X + am * 6.0 * cos(w);
  float dist = length(vec2(x - X, (y - c) / sqrt(1.0 + c1 * c1)));
  tn = normalize(e + n * c1); s = X / max(L, 1e-3);
  float r = b.y * (1.25 - 0.95 * s + 0.4 * exp(-sq((s - 0.95) / 0.1))) * smoothstep(0.0, 0.16, L);   // schlank, an der Spitze ein Tropfen
  return r - dist + log(0.03 + smoothstep(0.03, 0.22, X)) / 14.0;   // im Kern zaehlt nur der Kern, sonst blaeht jeder Arm ihn auf
}
float formField(vec2 p){
  float e = 0.0, s; vec2 tn;
  for (int i = 0; i < 3; i++) if (uCore[i].z > 0.004) { vec2 d = p - uCore[i].xy; e += exp(14.0 * (uCore[i].z - length(d) * (1.0 + 0.16 * sin(atan(d.y, d.x) * 2.0 + uTime * 0.23 + float(i))))); }
  for (int i = 0; i < ARMS; i++) if (uArm[i].w > 0.01) e += exp(14.0 * arm(p, uArm[i], uArmB[i], tn, s));
  return log(e + 1e-6) / 14.0;
}
`;

  const DRIVE = `
uniform sampler2D uV;
uniform vec4 uBase;    // Grundstroemung, Kick, Unruhe, Drall des Schlags
uniform vec2 uHeart;
float psi(vec2 p){ float t = uTime * 0.09; return vnoise(mat2(0.83, 0.56, -0.56, 0.83) * p * 1.5 + vec2(t, -t * 0.7)) + 0.4 * vnoise(mat2(0.38, 0.92, -0.92, 0.38) * p * 3.7 + vec2(-t * 1.3, t) + 9.0); }
vec2 drive(vec2 p){
  const float h = 0.02;
  vec2 v = vec2(psi(p + vec2(0.0, h)) - psi(p - vec2(0.0, h)), -psi(p + vec2(h, 0.0)) + psi(p - vec2(h, 0.0))) / (2.0 * h) * uBase.x;
  vec2 hd = p - uHeart;
  v += hd * uBase.y * exp(-dot(hd, hd) * 5.0);                 // Bass drueckt aus dem Herz nach aussen
  v += vec2(-hd.y, hd.x) * uBase.w * exp(-dot(hd, hd) * 9.0);
  // Arme schieben Stoff: wo eine Spitze vorfliesst, stroemt es mit (und beim Zurueckziehen zurueck)
  for (int i = 0; i < ARMS; i++) if (uArm[i].w > 0.02) {
    vec2 tn; float s, f = arm(p, uArm[i], uArmB[i], tn, s);
    v += tn * clamp(uArmB[i].z, -0.3, 0.45) * smoothstep(-0.05, 0.03, f) * smoothstep(0.15, 0.9, s);
  }
  vec2 d = p - uEp.xy, e = vec2(cos(uEp.z), sin(uEp.z)), n = vec2(-e.y, e.x);
  float r = length(d), x = dot(d, e), y = dot(d, n);
  // Ankuendigung: jedes Ereignis holt in seiner eigenen Weise Schwung
  if (uPre > 0.001) {
    float q = uPre * uPre;
    if (uEk > 1.5 && uEk < 2.5) v += n * y * q * 0.22 - e * x * q * 0.16;             // Riss: Zug an beiden Ufern
    else if (uEk > 2.5 && uEk < 3.5) v -= e * q * 0.16;                                // Flut: das Wasser zieht sich zurueck
    else if (uEk > 3.5 && uEk < 4.5) v += (e * x - n * y) * q * 0.3;                   // Teilung: streckt sich
    else if (uEk > 6.5) v += n * x * q * 0.3 - e * y * q * 0.3;                        // Haeutung: verdreht sich
    else v += (-d * 0.32 + vec2(-d.y, d.x) * (uEk > 0.5 && uEk < 1.5 ? 0.5 : 0.12)) * q;  // sonst: zieht sich zusammen
    float z = uTime * 7.0;
    v += (vec2(vnoise(p * 9.0 + z), vnoise(p * 9.0 - z + 5.0)) - 0.5) * 0.22 * q * uPre;  // Zittern
  }
  if (uEt.w > 0.001) {
    float u = uEt.x;
    vec2 g = vec2(ph(p + vec2(h, 0.0)) - ph(p - vec2(h, 0.0)), ph(p + vec2(0.0, h)) - ph(p - vec2(0.0, h))) / (2.0 * h);
    float gl = length(g), f = ph(p) - uEt.y;
    float prof = exp(-sq(f / (uEs.w * (f > 0.0 ? 1.0 : 1.8))));
    vec2 w = g / max(gl, 0.6) * uEt.z * uEs.x * prof / max(gl, 0.7);
    if (uEk > 0.5 && uEk < 1.5) {                                                      // Kollaps: Spirale ins Zentrum
      float s = u < 0.7 ? sq(u / 0.7) : max(0.0, 1.0 - (u - 0.7) * 12.0);
      w += (-d * 2.3 + vec2(-d.y, d.x) * 4.0 * exp(-r * 1.6)) * s;
    } else if (uEk > 3.5 && uEk < 4.5) {                                               // Teilung: zwei Pole, Taille schnuert ein
      float s = sin(3.14159 * min(1.0, u * 1.1)) * smoothstep(0.0, 0.3, u);
      w += (e * x / (abs(x) + 0.08) * 0.19 * exp(-x * x * 5.0) - n * y * 1.5 * exp(-x * x * 22.0)) * s;
    } else if (uEk > 4.5 && uEk < 5.5) {                                               // Bluete: Blaetter schieben, dazwischen faellt es zurueck
      float a = atan(d.y, d.x);
      w += d / (r + 0.05) * cos(a * uEf.y + r * 3.0) * smoothstep(0.02, 0.25, r) * 0.42 * u * (1.0 - u * u) * 1.6;
      w += vec2(-d.y, d.x) * 0.35 * u * (1.0 - u);
    } else if (uEk > 5.5 && uEk < 6.5) {                                               // Sporenflug: steigt auf und verweht
      w += (vec2(0.0, 0.14) + (vec2(vnoise(p * 5.0 + uTime * 0.6), vnoise(p * 5.0 - uTime * 0.5 + 4.0)) - 0.5) * 0.5) * u;
    }
    v += w * uEt.w;
  }
  return v;
}
`;

  return {
    // Geschwindigkeit: mit sich selbst treiben, Wirbel erhalten, einen Teil des Antriebs als Schwung behalten
    advect: LIB + EV + FORM + DRIVE + `
vec2 V(vec2 uv){ return texture2D(uV, uv).xy; }
float curl(vec2 uv){ return V(uv + vec2(uPx.x, 0.0)).y - V(uv - vec2(uPx.x, 0.0)).y - V(uv + vec2(0.0, uPx.y)).x + V(uv - vec2(0.0, uPx.y)).x; }
void main(){
  vec2 uv = gl_FragCoord.xy * uPx, p = toP(uv);
  vec2 bk = toUV(p - V(uv) * uDt), o = uPx * 0.5;
  vec2 v = mix(V(bk), 0.25 * (V(bk + o) + V(bk - o) + V(bk + vec2(o.x, -o.y)) + V(bk + vec2(-o.x, o.y))), min(1.0, uDt * 12.0)) * exp(-uDt * 0.8);
  float c = curl(uv);
  vec2 g = vec2(abs(curl(uv + vec2(uPx.x, 0.0))) - abs(curl(uv - vec2(uPx.x, 0.0))), abs(curl(uv + vec2(0.0, uPx.y))) - abs(curl(uv - vec2(0.0, uPx.y))));
  g /= length(g) + 1e-4;
  v += vec2(g.y, -g.x) * c * uBase.z * uDt;
  v += drive(p) * uDt * 0.9;
  float l = length(v);
  gl_FragColor = vec4(v * min(1.0, 1.2 / max(l, 1e-4)), 0.0, 1.0);
}`,
    diverge: LIB + `
uniform sampler2D uV;
void main(){
  vec2 uv = gl_FragCoord.xy * uPx;
  float d = texture2D(uV, uv + vec2(uPx.x, 0.0)).x - texture2D(uV, uv - vec2(uPx.x, 0.0)).x + texture2D(uV, uv + vec2(0.0, uPx.y)).y - texture2D(uV, uv - vec2(0.0, uPx.y)).y;
  gl_FragColor = vec4(0.5 * d, 0.0, 0.0, 1.0);
}`,
    jacobi: LIB + `
uniform sampler2D uP, uD;
uniform float uK;
void main(){
  vec2 uv = gl_FragCoord.xy * uPx;
  float s = texture2D(uP, uv + vec2(uPx.x, 0.0)).x + texture2D(uP, uv - vec2(uPx.x, 0.0)).x + texture2D(uP, uv + vec2(0.0, uPx.y)).x + texture2D(uP, uv - vec2(0.0, uPx.y)).x;
  gl_FragColor = vec4((s * uK - texture2D(uD, uv).x) * 0.25, 0.0, 0.0, 1.0);
}`,
    project: LIB + `
uniform sampler2D uP, uV;
void main(){
  vec2 uv = gl_FragCoord.xy * uPx;
  vec2 g = vec2(texture2D(uP, uv + vec2(uPx.x, 0.0)).x - texture2D(uP, uv - vec2(uPx.x, 0.0)).x, texture2D(uP, uv + vec2(0.0, uPx.y)).x - texture2D(uP, uv - vec2(0.0, uPx.y)).x);
  gl_FragColor = vec4(texture2D(uV, uv).xy - 0.5 * g, 0.0, 1.0);
}`,
    // Gesamtstroemung = Schwung + Antrieb. Nur dieses Feld bewegt Masse, Bild, Lebewesen und Sporen.
    total: LIB + EV + FORM + DRIVE + `
void main(){
  vec2 uv = gl_FragCoord.xy * uPx, o = uPx * 0.5;       // vier Zwischenpunkte = 1-2-1-Filter: nimmt das Schachbrett der Druckloesung weg, das sonst Rippen zieht
  vec2 v = 0.25 * (texture2D(uV, uv + o).xy + texture2D(uV, uv - o).xy + texture2D(uV, uv + vec2(o.x, -o.y)).xy + texture2D(uV, uv + vec2(-o.x, o.y)).xy);
  gl_FragColor = vec4(v + drive(toP(uv)), 0.0, 1.0);
}`,

    /* Masse (r) und Dicke (g). Phasenfeld: Oberflaechenspannung haelt Kanten glatt und macht Abgerissenes zu Tropfen. */
    mass: LIB + EV + FORM + `
uniform sampler2D uW, uM, uLife;
uniform float uLifeH;  // Lebewesen verdicken den Koerper: Beulen aus demselben Stoff statt aufgelegter Formen
uniform vec4 uSize;    // Loecher (Aufloesung), Woelbung der Druckwelle, Schlag 0..1 (Umriss folgt schneller), Rauschversatz
uniform vec4 uWv, uWa; // vier Druckwellen: Radius, Staerke
void main(){
  vec2 uv = gl_FragCoord.xy * uPx, p = toP(uv);
  vec2 q = toUV(p - texture2D(uW, uv).xy * uDt);
  vec4 c = texture2D(uM, q);
  vec2 px = uPx;
  float n4 = texture2D(uM, q + vec2(px.x, 0.0)).x + texture2D(uM, q - vec2(px.x, 0.0)).x + texture2D(uM, q + vec2(0.0, px.y)).x + texture2D(uM, q - vec2(0.0, px.y)).x;
  float m = c.x;
  // Gestalt mit waessrigem Umriss: Buchten und Zungen wandern, die Aufloesung frisst Loecher hinein
  float t = uTime * 0.05;
  vec2 rp = mat2(0.8, 0.6, -0.6, 0.8) * (p - uCore[0].xy);
  float S = formField(p);
  float dome = S;
  S += (fbm(rp * 2.6 + vec2(t, -t * 0.8) + uSize.w) - 0.5) * 0.15;
  S -= uSize.x * smoothstep(0.3, 0.62, fbm(rp * 5.0 - t * 2.0)) * 0.34;
  float tgt = smoothstep(-0.012, 0.012, S);
  float rate = (tgt > m ? 2.6 : 1.5) + 16.0 * uSize.z;
  float hold = 0.0;
  if (uEt.w > 0.001) {
    float f = ph(p) - uEt.y;
    hold = uEs.y * uEt.w * smoothstep(-0.02, 0.05, f);        // vor der Front bleibt der alte Koerper, wie er ist
    float back = smoothstep(0.0, -0.1, f) * smoothstep(-0.75, -0.35, f);
    float fil = smoothstep(0.42, 0.6, fbm(p * 5.0 + uEp.w));  // Faeden bleiben beim Raeumen kurz stehen
    m *= 1.0 - uEs.y * uEt.w * back * (1.0 - 0.8 * fil) * min(1.0, uDt * 9.0);
    if (uEk > 2.5 && uEk < 3.5) m = max(m, uEt.w * smoothstep(0.0, -0.05, f) * smoothstep(-0.3, -0.12, f));   // Flut bringt Masse mit
    if (uEk > 3.5 && uEk < 4.5) {
      vec2 e = vec2(cos(uEp.z), sin(uEp.z)); float x = dot(p - uEp.xy, e) + (vnoise(p * 5.0) - 0.5) * 0.06;
      vec2 d1 = p - uEp.xy, o = e * 0.42 * smoothstep(0.1, 0.8, uEt.x);
      float two = min(length(d1 - o), length(d1 + o)) + (vnoise(p * 3.0 + uEp.w) - 0.5) * 0.14;      // zwei Tochterkoerper, jeder zieht sich rund zusammen
      float kd = smoothstep(0.05, 0.75, uEt.x) * uEt.w;
      m += (smoothstep(0.42, 0.36, two) - m) * min(1.0, uDt * 1.8) * kd; hold = max(hold, kd);
      m *= 1.0 - exp(-sq(x / 0.05)) * smoothstep(0.3, 0.6, uEt.x) * (1.0 - smoothstep(0.75, 1.0, uEt.x)) * min(1.0, uDt * 10.0);
    }
  }
  m += (tgt - m) * min(1.0, rate * uDt) * (1.0 - hold);
  m += (n4 - 4.0 * c.x) * min(0.2, uDt * 5.0);
  m += 6.0 * m * (1.0 - m) * (m - 0.5) * uDt;
  m = max(m, smoothstep(0.02, 0.05, S) * smoothstep(0.075, 0.03, length(p - uCore[0].xy)) * (1.0 - hold));   // Keim
  // Dicke: echte Woelbung aus der Tiefe unter der Oberflaeche, Lebewesen heben die Haut leicht, jeder Schlag laeuft als Welle hindurch
  vec3 lfv = texture2D(uLife, UG(uv)).rgb;
  vec4 s1 = texture2D(uM, q + px), s2 = texture2D(uM, q - px), s3 = texture2D(uM, q + vec2(px.x, -px.y)), s4 = texture2D(uM, q + vec2(-px.x, px.y));
  float hn = 0.25 * (s1.y + s2.y + s3.y + s4.y)
    , hw = 0.25 * (texture2D(uM, q + vec2(px.x, 0.0) * 1.6).y + texture2D(uM, q - vec2(px.x, 0.0) * 1.6).y + texture2D(uM, q + vec2(0.0, px.y) * 1.6).y + texture2D(uM, q - vec2(0.0, px.y) * 1.6).y);
  vec4 wd = (vec4(length(p - uCore[0].xy)) - uWv) / 0.08;
  float wave = dot(exp(-wd * wd), uWa) * uSize.y;
  float ht = sqrt(clamp(dome + 0.03, 0.0, 0.36) / 0.36) * (0.86 + 0.28 * fbm2(rp * 4.0 + 3.0 + t)) + wave + 0.10 * uLifeH * smoothstep(0.1, 0.9, max(lfv.r, lfv.g));
  ht = max(ht, 0.22) * smoothstep(0.1, 0.75, m);
  float h = mix(c.y, mix(hn, hw, 0.5), min(0.6, uDt * 18.0));   // Mitte bleibt beteiligt, sonst entstehen Rippen
  h += (ht - h) * min(1.0, uDt * (6.0 + 18.0 * min(1.0, uSize.z + dot(uWa, vec4(0.5)))));
  gl_FragColor = vec4(clamp(m, 0.0, 1.0), clamp(h, 0.0, 1.0), 0.0, 1.0);
}`,

    /* Verformung (xy), Glut (z), Anteil der neuen Gattung (w): alles wandert mit dem Stoff */
    aux: LIB + EV + `
uniform sampler2D uW, uX, uM;
uniform vec4 uNew;     // neue Gattung: Ursprung x, y, Radius, laeuft 0/1
uniform vec3 uAuxP;    // Rueckstellzeit der Verformung (s), Groesstwert, zuruecksetzen
void main(){
  vec2 uv = gl_FragCoord.xy * uPx, p = toP(uv);
  vec2 v = texture2D(uW, uv).xy;
  vec4 c = texture2D(uX, toUV(p - v * uDt));
  vec2 d = (c.xy - v * uDt) * exp(-uDt / uAuxP.x);
  float l = length(d); d *= min(1.0, uAuxP.y / max(l, 1e-4));
  float heat = c.z * exp(-uDt * (1.3 + 1.6 * vnoise((p + c.xy) * 7.0))), n = uAuxP.z > 0.5 ? 0.0 : c.w;
  float m = texture2D(uM, uv).x;
  if (uNew.w > 0.5) {
    vec2 o = p - uNew.xy;
    float r = length(o) * (0.55 + 0.9 * fbm(o * 2.3 + 3.0));
    float f = r - uNew.z;
    float k = smoothstep(0.03, -0.03, f);
    n += (1.0 - n) * k * min(1.0, uDt * 5.0);
    heat += exp(-sq(f / 0.03)) * 0.5 * uDt * step(0.02, uNew.z);
  } else if (uEt.w < 0.001) n = 1.0;
  if (uEt.w > 0.001) {
    float f = ph(p) - uEt.y, w = uEs.w;
    n += (1.0 - n) * smoothstep(0.0, -0.08, f) * min(1.0, uDt * 8.0);
    float rag = 0.4 + 1.2 * vnoise(p * 11.0 + uEp.w);
    heat += exp(-sq(f / (w * 0.32))) * uEs.z * rag * uDt * 9.0 * uEt.w * step(0.001, uEt.y);
    if (uEk < 0.5) heat += exp(-dot(p - uEp.xy, p - uEp.xy) * 60.0) * uDt * 7.0 * smoothstep(0.35, 0.0, uEt.x);
    if (uEk > 0.5 && uEk < 1.5) heat += exp(-dot(p - uEp.xy, p - uEp.xy) * 70.0) * uDt * 6.0 * smoothstep(0.15, 0.7, uEt.x) * smoothstep(0.95, 0.72, uEt.x);
  }
  if (uPre > 0.001) {   // Ankuendigung glimmt dort, wo es gleich passiert
    float q = uPre * uPre;
    float g = uEk > 1.5 && uEk < 2.5 ? exp(-sq(ph(p) / 0.05)) : uEk > 2.5 && uEk < 3.5 ? 0.0 : exp(-dot(p - uEp.xy, p - uEp.xy) * 45.0);
    heat += g * q * uDt * 1.6 * m;
  }
  gl_FragColor = vec4(d, min(heat, 2.0), clamp(n, 0.0, 1.0));
}`,

    /* Pigment in voller Aufloesung: der Koerper nimmt das Bild der Gattung auf, traegt es mit und gibt es langsam wieder ab.
       Ausserhalb verweht Abgerissenes als Rauch in einer gedaempften Ferne derselben Gattung. */
    pigment: LIB + `
uniform sampler2D uW, uX, uM, uC, uSa, uSb;
uniform vec2 uImg;     // das Bild haengt am Koerper: sein Ursprung wandert mit dem Kern
uniform vec4 uPig;     // Aufnahmezeit (s), Verformung, Ausklingen aussen (s), Klarheit (3D-Gattungen)
uniform float uTwo, uHab;
void main(){
  vec2 uv = gl_FragCoord.xy * uPx, p = toP(uv);
  vec2 g = G(uv);
  vec4 x = texture2D(uX, g), mm = texture2D(uM, g);
  float m = mm.x, h = mm.y, soft = 1.0 - uPig.w;
  vec2 way = texture2D(uW, g).xy * uDt, back = toUV(p - way);
  vec3 c = texture2D(uC, back).rgb;
  vec2 o = max(-back, back - 1.0); float gone = step(0.0, max(o.x, o.y));      // von ausserhalb des Bildes: frisch aufnehmen
  // Bild in Koerperkoordinaten: haengt am Kern, legt sich um die Woelbung (am Rand gestaucht wie auf einer Kugel)
  vec2 q = toUV((p - uImg) * mix(1.0, 0.82 + 0.42 * (1.0 - h) * (1.0 - h), soft) + x.xy * uPig.y);
  q = 1.0 - abs(1.0 - mod(q, 2.0));                     // am Rand spiegeln statt verschmieren
  vec3 s = texture2D(uSa, q).rgb;
  if (uTwo > 0.5) s = mix(s, texture2D(uSb, q).rgb, smoothstep(0.1, 0.9, x.w));
  float in1 = max(smoothstep(0.15, 0.6, m), uPig.w);      // 3D-Gattungen sind selbst der Koerper und bleiben ueberall klar
  float fresh = clamp(x.z * 1.5 + 4.0 * x.w * (1.0 - x.w) + (1.0 - smoothstep(0.55, 0.95, m)), 0.0, 1.0);   // Rand, Glut und Gattungsfront nehmen schnell auf
  float k = max(1.0 - exp(-uDt / mix(uPig.x, 0.1, fresh)), gone) * in1;
  c = mix(c, s, k);
  // draussen: dieselbe Welt, fern und gedaempft. Bei schneller Stroemung ueber den Weg des Bildes gemittelt und
  // schwaecher aufgenommen, sonst stempelt jedes Einzelbild eine Kopie und es entstehen Leitern
  float step1 = length(way);
  if (in1 < 1.0 && step1 > 0.002 && gone < 0.5) {
    vec2 w = way / vec2(uAsp, 1.0) / 6.0;
    s = vec3(0.0);
    for (int i = 0; i < 6; i++) s += texture2D(uSa, 1.0 - abs(1.0 - mod(q - w * (float(i) + 0.5), 2.0))).rgb / 6.0;
    if (uTwo > 0.5) s = mix(s, texture2D(uSb, q).rgb, smoothstep(0.1, 0.9, x.w));
  }
  // Was von ausserhalb hereinstroemt, kommt unscharf: scharfe Linien ergaeben je Einzelbild einen versetzten Streifen
  if (in1 < 1.0 && gone > 0.5) {
    s = vec3(0.0);
    for (int i = 0; i < 16; i++) {
      float a = float(i) * 2.4, l = 0.24 * sqrt((float(i) + 0.5) / 16.0);
      s += texture2D(uSa, 1.0 - abs(1.0 - mod(q + vec2(cos(a) / uAsp, sin(a)) * l, 2.0))).rgb / 16.0;
    }
  }
  c = mix(c, s * uHab, max((1.0 - exp(-uDt / uPig.z)) * exp(-step1 * 60.0), gone) * (1.0 - in1));
  gl_FragColor = vec4(c, 1.0);
}`,

    /* Lebewesen (Reaktions-Diffusion) mit dem Stoff mitziehen; Werte sind auf je zwei 8-Bit-Kanaele gepackt */
    lifeAdv: LIB + `
uniform sampler2D uW, uL;
uniform vec2 uLG;
float dec(vec2 c){ return c.x + c.y / 255.0; }
vec2 enc(float x){ x = clamp(x, 0.0, 0.9999); float h = floor(x * 255.0) / 255.0; return vec2(h, (x - h) * 255.0); }
vec2 T(vec2 i){ vec4 c = texture2D(uL, (clamp(i, vec2(0.0), uLG - 1.0) + 0.5) / uLG); return vec2(dec(c.rg), dec(c.ba)); }
void main(){
  vec2 uv = gl_FragCoord.xy * uPx;
  vec2 g = (uv - texture2D(uW, G(uv)).xy * uDt / vec2(uAsp, 1.0)) * uLG - 0.5;
  vec2 i = floor(g), f = g - i;
  vec2 v = mix(mix(T(i), T(i + vec2(1.0, 0.0)), f.x), mix(T(i + vec2(0.0, 1.0)), T(i + vec2(1.0, 1.0)), f.x), f.y);
  gl_FragColor = vec4(enc(v.x), enc(v.y));
}`,

    /* Sporen: Ort auf 2 x 16 Bit gepackt. Sie loesen sich nur vom Rand, aus Glut und von Lebewesen. (0,0) = ruht. */
    spores: LIB + `
uniform sampler2D uW, uX, uM, uS, uLife;
uniform vec4 uSp;      // Sporenflug 0..1, Zeit vorher, Zeit jetzt, Zufall
float d2(vec2 c){ return c.x + c.y / 255.0; }
vec2 e2(float x){ x = clamp(x, 0.0, 0.9999); float h = floor(x * 255.0) / 255.0; return vec2(h, (x - h) * 255.0); }
void main(){
  vec2 id = gl_FragCoord.xy * uPx;
  vec4 s = texture2D(uS, id);
  vec2 q = vec2(d2(s.rg), d2(s.ba));
  float h1 = hash(id * 71.0 + 1.3), h2 = hash(id * 53.0 + 7.7), L = 3.5 + 6.0 * h1;
  float a = (uSp.y + h2 * 50.0) / L, b = (uSp.z + h2 * 50.0) / L;
  bool idle = q.x + q.y < 0.004;
  if (idle && uSp.x > 0.02 && hash(id * 23.0 + uSp.w * 1.3) < uDt * 3.0 * uSp.x) {      // Sporenflug: der Koerper zerstaeubt
    vec2 r = vec2(hash(id * 67.0 + uSp.w), hash(id * 41.0 - uSp.w));
    if (texture2D(uM, G(r)).x > 0.3) q = r;
  } else if (idle) {                               // ruhende Sporen springen als Funken aus frischer Glut
    vec2 r = vec2(hash(id * 61.0 + uSp.w), hash(id * 47.0 - uSp.w));
    if (texture2D(uX, G(r)).z > 0.45 && fract((uSp.z + h2 * 50.0) / L) < 0.6 && hash(id * 19.0 + uSp.w * 1.7) < uDt * 5.0) q = r;   // nach und nach, nicht alle auf einmal
  }
  if (floor(a) != floor(b)) {
    q = vec2(0.0);
    for (int i = 0; i < 4; i++) {
      vec2 r = vec2(hash(id * 91.0 + uSp.w + float(i) * 3.1), hash(id * 37.0 - uSp.w + float(i) * 5.7));
      float m = texture2D(uM, G(r)).x, heat = texture2D(uX, G(r)).z;
      vec3 lf = texture2D(uLife, r).rgb;
      float ok = smoothstep(0.12, 0.3, m) * smoothstep(0.95, 0.7, m) + heat * 1.5 + uSp.x * step(0.2, m) + step(0.5, m) * smoothstep(0.35, 0.8, max(lf.r, lf.g)) * 0.25;
      if (ok > 0.2 + 0.6 * hash(r * 77.0)) q = r;
    }
  } else if (!idle) {
    vec2 v = texture2D(uW, G(q)).xy * (0.75 + 0.7 * h1);
    float w = uTime * 0.5 + h2 * 40.0;
    v += vec2(sin(w), cos(w * 1.3)) * 0.012;
    q += v * uDt / vec2(uAsp, 1.0);
    if (q.x < 0.004 || q.y < 0.004 || q.x > 0.996 || q.y > 0.996) q = vec2(0.0);
  }
  gl_FragColor = vec4(e2(q.x), e2(q.y));
}`,
    sporeVS: `precision highp float; precision highp sampler2D;
attribute vec2 a;
uniform sampler2D uS, uC, uW, uX, uM;
vec2 G(vec2 uv){ return (uv - 0.5) / ${GUARD_S} + 0.5; }
uniform float uH, uAsp, uAmt, uTimeS;
uniform vec4 uHeart, uBt;
varying vec4 vA; varying vec3 vC; varying vec2 vD;
float d2(vec2 c){ return c.x + c.y / 255.0; }
float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
void main(){
  vec4 s = texture2D(uS, a);
  vec2 q = vec2(d2(s.rg), d2(s.ba));
  float h1 = hash(a * 71.0 + 1.3), h2 = hash(a * 53.0 + 7.7), h3 = hash(a * 29.0 + 3.1), L = 3.5 + 6.0 * h1;
  float age = fract((uTimeS + h2 * 50.0) / L);
  float z = 0.5 + 1.7 * h3 * h3 * h3;                          // Tiefe: wenige nah und gross, viele fern und klein
  float fade = smoothstep(0.0, 0.12, age) * smoothstep(1.0, 0.6, age);
  vec2 hv = uHeart.xy / vec2(uAsp, 1.0);
  float on = step(0.004, q.x + q.y) * step(hash(a * 17.0 + 0.7), uAmt);
  vec2 v = texture2D(uW, G(q)).xy;
  float sp = min(1.0, length(v) * 2.2);
  float blur = smoothstep(1.25, 2.1, z);                   // nahe Sporen unscharf
  float size = uH * 0.0085 * z * (0.6 + 0.8 * h1) * (1.0 + 1.4 * blur) * (0.4 + 0.6 * smoothstep(0.0, 0.3, age));
  vec3 c = texture2D(uC, q).rgb;
  float heat = texture2D(uX, G(q)).z, thick = texture2D(uM, G(q)).y;
  float mc = max(c.r, max(c.g, c.b));
  vC = c / max(mc, 0.08) * (0.25 + 0.75 * mc);             // so hell wie der Stoff, aus dem sie stammen
  float hid = 1.0 - smoothstep(0.35, 0.75, thick) * smoothstep(1.1, 0.7, z);   // ferne verschwinden hinter dem dicken Koerper
  vA = vec4(fade * on * hid * (0.3 + 0.7 * z / 2.0) * (1.0 - 0.75 * blur), blur, min(heat, 1.0), sp);
  vD = v / max(length(v), 1e-4);
  gl_PointSize = on * fade > 0.001 ? max(2.0, size * (1.0 + 1.6 * sp)) : 0.0;
  gl_Position = on > 0.5 ? vec4((hv + (q - 0.5 - hv) * (1.0 + uBt.x * (0.6 + 0.6 * z))) * (1.0 + (z - 1.0) * 0.06) * 2.0, 0.0, 1.0) : vec4(3.0, 3.0, 0.0, 1.0);
}`,
    sporeFS: `
varying vec4 vA; varying vec3 vC; varying vec2 vD;
uniform vec3 uC2, uLight;
uniform vec4 uBt;
void main(){
  vec2 q = (gl_PointCoord - 0.5) * vec2(2.0, -2.0);
  vec2 r = vec2(dot(q, vD), dot(q, vec2(-vD.y, vD.x)) * (1.0 + 1.6 * vA.w));    // schnell = laenglich
  float d = length(r);
  if (d > 1.0) discard;
  float ball = smoothstep(1.0, mix(0.72, 0.0, vA.y), d);
  vec3 n = vec3(q, sqrt(max(0.0, 1.0 - min(1.0, dot(q, q)))));
  float dif = 0.35 + 0.65 * max(0.0, dot(n, uLight));
  float spec = pow(max(0.0, dot(n, normalize(uLight + vec3(0.0, 0.0, 1.0)))), 24.0) * (1.0 - vA.y);
  vec3 c = mix(vC, uC2, 0.25) * dif + spec * 0.9 + vA.z * (mix(uC2, vec3(1.0, 0.9, 0.75), 0.6));
  gl_FragColor = vec4(c * uBt.y * ball * vA.x, ball * vA.x * 0.6);
}`,

    /* Herzlicht: der Kern ist ein Projektor. Von jedem Punkt laeuft ein Strahl zum Herz; Masse dazwischen wirft Schatten,
       die Farbe kommt aus dem Bild am Kern in dieser Richtung. So strahlt das Wesen sein eigenes Bild ins Wasser. */
    ray: LIB + `
uniform sampler2D uM, uC;
uniform vec3 uCr;      // Herz x, y, Kernradius
uniform vec3 uC2;
void main(){
  vec2 uv = gl_FragCoord.xy * uPx, d = toP(uv) - uCr.xy;
  float r = length(d), R = max(uCr.z, 0.02);
  vec2 e = d / (r + 1e-4);
  // Schatten: Arme und Knospen stehen im Licht, der Kern selbst nicht
  float a = R * 1.25, len = max(0.0, r - a), t = 0.0;
  for (int i = 0; i < 20; i++) {
    vec2 q = uCr.xy + e * (a + len * (float(i) + 0.5) / 20.0);
    vec4 m = texture2D(uM, G(toUV(q)));
    t += smoothstep(0.3, 0.7, m.x) * (0.35 + m.y);
  }
  float T = exp(-t / 20.0 * len * 17.0);
  vec3 c = vec3(0.0);
  for (int i = 0; i < 4; i++) c += texture2D(uC, clamp(toUV(uCr.xy + e * R * (0.35 + 0.2 * float(i))), 0.0, 1.0)).rgb * 0.25;
  float mx = max(c.r, max(c.g, c.b));
  c = mix(c / max(mx, 0.1), uC2, 0.35);
  // Strahlen: breite und feine, wandern langsam um den Kern
  float st = 0.16 + 1.1 * pow(vnoise(e * 4.5 + uTime * 0.11), 2.0) + 2.1 * pow(vnoise(e * 15.0 - uTime * 0.16 + 5.0), 4.0);
  st *= 0.55 + 0.9 * smoothstep(0.04, 0.5, mx);
  // ohne Masse am Herz kein Licht: nach Riss oder Teilung strahlt sonst ein leeres Loch
  float src = texture2D(uM, G(toUV(uCr.xy))).x * 0.4;
  for (int i = 0; i < 4; i++) { float w = float(i) * 1.5708 + 0.6; src += texture2D(uM, G(toUV(uCr.xy + vec2(cos(w), sin(w)) * R * 0.6))).x * 0.15; }
  st *= smoothstep(0.55, 0.95, src);
  float fall = exp(-max(0.0, r - R) * 2.3) * smoothstep(R * 0.7, R * 1.2, r);
  gl_FragColor = vec4(c * st * fall * T, 1.0);
}`,

    /* Beleuchtung: ein Koerper mit nasser Haut, ein Licht fuer alles. */
    shade: LIB + `
uniform sampler2D uX, uM, uC, uLife, uG, uRay;
uniform float uRayK;   // Herzlicht: Staerke
uniform vec2 uMPx, uLPx;
uniform vec3 uC0, uC1, uC2, uLight;
uniform vec4 uSh;      // Lebewesen-Relief, Schillern, Klarheit (3D-Gattungen), Hoehen
uniform vec4 uHeart;   // Kern x, y
uniform vec4 uBt;      // Schlag: Bildruck, Helligkeit, Lichtstoss, Leuchten der Wellen
uniform vec4 uWv, uWa; // vier Druckwellen: Radius, Staerke
uniform sampler2D uStat;   // 1 x 1: mittlere Helligkeit des Pigments, Anteil des Koerpers am Bild
vec4 M(vec2 uv){ return texture2D(uM, G(uv)); }
float LF(vec2 uv){ vec3 l = texture2D(uLife, uv).rgb; return smoothstep(0.08, 0.75, max(l.r, l.g)); }
float lum(vec3 c){ return dot(c, vec3(0.3, 0.55, 0.15)); }
vec3 env(vec3 r){                                        // weiche Lichtkammer in den Farben der Stimmung
  float up = r.y * 0.5 + 0.5;
  vec3 c = mix(uC0 * 0.3, uC1 * 0.5, up * up);
  c += uC2 * smoothstep(0.72, 0.95, dot(r, normalize(vec3(-0.6, 0.55, 0.35)))) * 0.9;
  c += vec3(1.0) * smoothstep(0.93, 0.985, dot(r, uLight)) * 1.1;
  return c;
}
void main(){
  vec2 hv = toUV(uHeart.xy), uv = hv + (gl_FragCoord.xy * uPx - hv) / (1.0 + uBt.x), p = toP(uv);   // Ruck: alles kommt gemeinsam naeher
  vec4 mm = M(uv), x = texture2D(uX, G(uv));
  float gain = clamp(0.36 / (texture2D(uStat, vec2(0.5)).x + 0.05), 0.5, 2.2);     // Belichtung: jede Gattung aehnlich hell
  float m = mm.x, h = mm.y;
  float inside = smoothstep(0.42, 0.58, m);
  if (uSh.z > 0.01) { vec3 rc = texture2D(uC, uv).rgb; inside = mix(inside, smoothstep(0.02, 0.10, max(rc.r, max(rc.g, rc.b))), uSh.z); }
  // Oberflaeche: Kuppel + Lebewesen als Beulen + feine Struktur aus dem Bild selbst
  vec2 gh = vec2(M(uv + vec2(uMPx.x, 0.0) * 1.5).y - M(uv - vec2(uMPx.x, 0.0) * 1.5).y, M(uv + vec2(0.0, uMPx.y) * 1.5).y - M(uv - vec2(0.0, uMPx.y) * 1.5).y);
  float lf = LF(uv);
  vec2 gl = vec2(LF(uv + vec2(uLPx.x, 0.0)) - LF(uv - vec2(uLPx.x, 0.0)), LF(uv + vec2(0.0, uLPx.y)) - LF(uv - vec2(0.0, uLPx.y)));
  vec2 e = uPx * 1.6;
  vec2 gc = vec2(lum(texture2D(uC, uv + vec2(e.x, 0.0)).rgb) - lum(texture2D(uC, uv - vec2(e.x, 0.0)).rgb), lum(texture2D(uC, uv + vec2(0.0, e.y)).rgb) - lum(texture2D(uC, uv - vec2(0.0, e.y)).rgb));
  float soft = 1.0 - uSh.z;
  gc *= gain;
  vec2 g = gh * 11.0 + gl * 0.05 * uSh.x * soft + clamp(gc * 0.3, -0.12, 0.12) * soft;
  vec3 N = normalize(vec3(-g, 1.0));
  // Bild der Gattung durch die Kuppel gebrochen
  vec2 ruv = uv - N.xy * (0.02 + 0.035 * h) * soft / vec2(uAsp, 1.0);
  vec3 pig = texture2D(uC, ruv).rgb;
  pig *= gain * mix(0.12 + 1.5 * smoothstep(0.05, 0.75, max(pig.r, max(pig.g, pig.b)) * gain), 1.0, uSh.z);   // Linien und Kerne treten hervor, Schleier zurueck
  float big = fbm2((p + x.xy) * 1.3 + 4.0);
  float pl = lum(pig), ps = 1.0 - min(pig.r, min(pig.g, pig.b)) / max(max(pig.r, max(pig.g, pig.b)), 1e-3);
  pig = mix(pig, pl * mix(uC1, uC2, big) / max(0.25, lum(mix(uC1, uC2, big))), 0.65 * (1.0 - smoothstep(0.25, 0.75, ps)) * soft);   // blasse Gattungen nehmen die Farbe der Stimmung an
  // Farbe laeuft vom Kern zu den Spitzen: ein Wesen, zwei Toene
  float tip = smoothstep(0.08, 0.62, length(p - uHeart.xy) + (big - 0.5) * 0.3);
  vec3 two = mix(uC1, uC2, tip);
  pig = mix(pig, lum(pig) * two / max(0.22, lum(two)), 0.5 * soft);
  vec3 tissue = mix(uC1, uC2, smoothstep(0.35, 0.7, big)) * (0.035 + 0.10 * h) + uC0 * 0.08;
  pig += two * (0.10 + 0.22 * h * (0.4 + 0.9 * big)) * (1.0 - smoothstep(0.02, 0.35, lum(pig))) * soft;     // dunkle Stellen der Gattung: der Koerper glimmt selbst, nie ein schwarzes Loch
  vec3 alb = tissue * soft + pig * (0.55 + 0.9 * lf * uSh.x * soft);
  alb *= 1.0 - 0.25 * uSh.x * soft * (1.0 - lf) * smoothstep(0.02, 0.25, length(gl));    // Schatten in den Furchen
  alb = mix(alb, alb * (0.55 + 1.5 * mix(uC2, uC1, big)), 0.5 * lf * uSh.x * soft);         // eigene Toenung, gleicher Stoff
  float dif = 0.22 + 0.95 * max(0.0, dot(N, uLight));
  vec3 V = vec3(0.0, 0.0, 1.0), R = reflect(-V, N);
  float fres = pow(1.0 - max(0.0, N.z), 2.0);
  vec3 body = alb * mix(dif, 1.0, uSh.z);
  body += pig * (0.45 + 0.25 * h) * soft;             // das Bild leuchtet aus der Tiefe, wie in dunklem Glas
  body += env(R) * (0.05 + 0.75 * fres) * mix(1.0, 0.35, uSh.z);
  float sp = pow(max(0.0, dot(N, normalize(uLight + V))), 110.0) + 0.25 * pow(max(0.0, dot(N, normalize(vec3(-uLight.x, 0.5, 0.6) + V))), 40.0);
  body += sp * (0.7 + 0.8 * uSh.w) * soft * vec3(1.0, 0.97, 0.92);
  // duenner Rand laesst Licht durch
  float rim = smoothstep(0.6, 0.1, h) * inside;
  body += (two * 0.6 + pig * 0.8) * rim * (0.35 + 0.65 * dif);
  // Schillern wie Seifenhaut, folgt der Dicke
  if (uSh.y > 0.01) {
    vec3 film = 0.5 + 0.5 * cos(6.2832 * (h * 2.6 + N.x * 0.7 + lf * 0.4 + uTime * 0.03 + vec3(0.0, 0.33, 0.67)));
    body = mix(body, body * (0.55 + 0.9 * film) + film * fres * 0.3, uSh.y * (0.35 + 0.65 * smoothstep(0.0, 0.5, fres * 3.0)));
  }
  // Nervenimpuls: laeuft mit jedem Schlag vom Herz durch die Adern, nicht als Ring ueber das Bild
  float vein = pow(1.0 - abs(2.0 * vnoise((p + x.xy) * 5.5 + 2.0 * big) - 1.0), 7.0);
  float way = length(p - uHeart.xy) * (0.7 + 0.8 * big);
  vec4 wd = (vec4(way) - uWv) / 0.10;
  float imp = dot(exp(-wd * wd), uWa) * uBt.w;
  body += mix(uC2, vec3(1.0), 0.25) * imp * (vein * 0.9 + lf * uSh.x * 0.35 + 0.10) * soft;
  body = body * uBt.y + two * uBt.z * (0.10 + 0.5 * h * h + 0.5 * rim) * soft;      // Lichtstoss kommt aus dem dicken Kern und durch die duennen Raender
  // Umgebung: Wasser, das vom Koerper beleuchtet wird, mit seinem Schatten und verwehtem Pigment
  vec3 glow = texture2D(uG, uv).rgb;
  float sh = M(uv + uLight.xy * 0.035 / vec2(uAsp, 1.0)).y;
  float dust = fbm2(p * 2.2 + x.xy * 1.5 + 8.0);
  // Wasser: ruhiges Lichtnetz, das um den Koerper heller wird
  vec2 cp = p * 3.2 + x.xy * 2.0 + vec2(fbm2(p * 2.0 + uTime * 0.12), fbm2(p * 2.0 - uTime * 0.1 + 5.0)) * 2.2;
  float net = pow(1.0 - abs(2.0 * vnoise(cp + uTime * 0.05) - 1.0), 6.0) + 0.6 * pow(1.0 - abs(2.0 * vnoise(cp * 1.9 - uTime * 0.07 + 3.0) - 1.0), 6.0);
  vec3 water = net * (mix(uC1, uC2, dust) * (0.10 + 0.5 * imp) + glow * 0.6) + uC0 * (0.28 + 0.6 * dust) + mix(uC1, uC2, dust) * (0.02 + 0.13 * dust * dust) + glow * (0.2 + 0.9 * dust * dust) + texture2D(uC, uv).rgb * gain * 1.2;
  water *= 1.0 - 0.5 * smoothstep(0.05, 0.5, sh);
  // Herzlicht: wird vom selben Dunst und Lichtnetz getragen wie alles andere im Wasser und scheint durch duenne Arme
  vec3 beam = texture2D(uRay, uv).rgb * uRayK;
  water += beam * (0.35 + 0.95 * dust + 1.3 * net);
  body += beam * (0.25 + 0.75 * rim) * (0.4 + two) * 0.6;
  vec3 col = mix(water, body, inside);
  // Glut: Teil des Stoffs, wandert und kuehlt mit ihm ab
  float ht = x.z;
  col += (mix(uC2, uC1, 0.3) * ht * 0.9 + vec3(1.0, 0.86, 0.68) * ht * ht * 0.7) * (0.2 + 0.8 * max(inside, smoothstep(0.1, 0.4, m)));
  col += glow * 0.1;
  // Tonwerte: tiefe Schatten, satte Mitten, weiche Lichter
  float mx = max(col.r, max(col.g, col.b)) + 1e-4;
  col = mix(col * (1.0 - exp(-mx * 1.25)) / mx, 1.0 - exp(-col * 1.25), 0.22);     // Farbton bleibt auch im Hellen erhalten
  col = mix(col, col * col * (3.0 - 2.0 * col), 0.75);
  float gr = lum(col);
  col = max(vec3(0.0), gr + (col - gr) * 1.25);
  gl_FragColor = vec4(col + (hash(gl_FragCoord.xy + fract(uTime) * 61.0) - 0.5) / 255.0, clamp(inside + ht, 0.0, 1.0));   // Alpha = Koerper: nur er leuchtet ins Wasser, sonst schaukelt sich der Schein auf
}`,
    // Messung fuer die Belichtung: Stichproben ueber das Bild, traege nachgefuehrt
    stat: LIB + `
uniform sampler2D uC, uM, uOld;
uniform float uK;
void main(){
  float s = 0.0, w = 0.0;
  for (int j = 0; j < 8; j++) for (int i = 0; i < 14; i++) {
    vec2 q = (vec2(float(i), float(j)) + 0.5) / vec2(14.0, 8.0);
    float m = smoothstep(0.4, 0.6, texture2D(uM, G(q)).x); vec3 c = texture2D(uC, q).rgb;
    s += dot(c, vec3(0.3, 0.55, 0.15)) * m; w += m;
  }
  vec2 n = vec2(s / max(w, 1.0), w / 112.0);
  gl_FragColor = vec4(mix(texture2D(uOld, vec2(0.5)).xy, n, w < 1.0 ? 0.0 : uK), 0.0, 1.0);
}`,
    guard: GUARD,
    blur: LIB + `
uniform sampler2D uC;
uniform vec2 uDir;
vec3 B(vec2 uv){ vec4 c = texture2D(uC, uv); return c.rgb * c.a; }
void main(){
  vec2 uv = gl_FragCoord.xy * uPx; vec3 s = B(uv) * 0.16; float w = 0.16;
  for (int i = 1; i < 7; i++) { float f = float(i), k = exp(-f * f * 0.07) * 0.16; s += k * (B(uv + uDir * f) + B(uv - uDir * f)); w += 2.0 * k; }
  gl_FragColor = vec4(s / w, 1.0);
}`
  };
})();
