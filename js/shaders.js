/* Visualisierungs-Modi als WebGL-Fragment-Shader. Jeder Modus liefert vec3 scene(uv, p). */
window.SV = window.SV || {};

SV.MODES = [
  // solid: echtes 3D-Bild, die 2D-Verzerrungen (Wandel-Formen, Wiegen, Spiegelachsen) bleiben aus
  // rigid: Bild mit Horizont, Schrift oder Schwerkraft. Verzerrungen, Wiegen und Spiegelachsen bleiben aus, sonst ein normaler Modus
  // kind: 'org' = organisch, 'geo' = geometrisch (Schalter "Charakter" im Steuerpult)
  { id: 'river',  name: 'Fluss',         key: '1', kind: 'org', energetic: false, hint: 'Fließende Lichtströme' },
  { id: 'nebula', name: 'Kosmos',        key: '2', kind: 'org', energetic: false, hint: 'Nebel, Sterne, Bass-Kern' },
  { id: 'cells',  name: 'Zellnebel',     key: 'o', kind: 'org', energetic: false, hint: 'Membranen treiben aus der Mitte, Fasern, Plasmakern' },
  { id: 'fibers', name: 'Plasmafasern',  key: 'p', kind: 'org', energetic: true,  hint: 'Gespiegelte Lichtfäden und Adern aus dem Kern' },
  { id: 'prism',  name: 'Gegenlicht',    key: 'g', kind: 'org', energetic: false, hint: 'Prismen-Lichtfächer hinter Schattenformen' },
  { id: 'rays',   name: 'Lichtschein',   key: '3', kind: 'org', energetic: true,  hint: 'Weiche Strahlen durch Dunst' },
  { id: 'aurora', name: 'Polarlicht',    key: '4', kind: 'org', energetic: false, hint: 'Wehende Lichtvorhänge' },
  { id: 'fog',    name: 'Partynebel',    key: 'r', kind: 'org', energetic: false, hint: 'Farbig beleuchteter, treibender Nebel' },
  { id: 'oil',    name: 'Ölfilm',        key: 'z', kind: 'org', energetic: false, hint: 'Schillernder Film auf Wasser' },
  { id: 'ink',    name: 'Tinte',         key: 'u', kind: 'org', energetic: false, hint: 'Tinte, die sich im Wasser ausbreitet' },
  { id: 'lava',   name: 'Lavalampe',     key: 'i', kind: 'org', energetic: false, hint: 'Langsam steigende, verschmelzende Blasen' },
  { id: 'metamorph', name: 'Metamorphose', key: 'q', kind: 'org', energetic: false, hint: 'Farbschleier, wandelnde Lemniskate' },
  { id: 'space',  name: 'Raumflug',      key: 'w', kind: 'org', energetic: true,  hint: 'Flug durch einen Sternentunnel' },
  { id: 'hyper',  name: 'Hyperraum',     key: 'y', kind: 'org', energetic: true,  hint: 'Endless Runner: Lichtbahn und Gitter rasen vorbei, Sterne ziehen zu Streifen' },
  { id: 'galaxy', name: 'Galaxienflug',  key: 'ö', kind: 'org', energetic: false, hint: 'Galaxien kommen auf einen zu, man fliegt durch sie hindurch' },
  { id: 'reef',   name: 'Riff',          key: 'ä', kind: 'org', energetic: false, solid: true, hint: 'Glänzende 3D-Gebilde wachsen aus einem Kern, das Licht spielt im Takt' },
  { id: 'veil',    name: 'Tüll',         key: 'ü', kind: 'org', energetic: false, rigid: true, hint: 'Projektor leuchtet durch hängende Stoffbahnen, das Bild wandert von Bahn zu Bahn' },
  { id: 'threads', name: 'Lichtfäden',   key: '-', kind: 'org', energetic: true,  rigid: true, hint: 'Gleißender Kern hinter Gewebe, Fäden schwingen wie Saiten' },
  { id: 'glyphs',  name: 'Zeichenraum',  key: 'ß', kind: 'org', energetic: true,  rigid: true, hint: 'Vorhänge aus leuchtenden Zeichen, dahinter ein Strahlenkranz' },
  { id: 'dusk',    name: 'Dämmerung',    key: ',', kind: 'org', energetic: false, rigid: true, hint: 'Glutwolken, Bäume und Wasser, am Rand zerfällt die Landschaft in Splitter' },
  { id: 'biocyber', name: 'Bio-Cyber',   key: 'e', kind: 'org', energetic: true,  hint: 'Adern werden Leiterbahnen' },
  { id: 'waves',  name: 'Wasser',        key: '5', kind: 'org', energetic: false, hint: 'Kaustik wie Licht im Wasser' },
  { id: 'fields', name: 'Farbflächen',   key: '6', kind: 'org', energetic: false, hint: 'Weiche, fließende Farbfelder' },
  { id: 'foil',   name: 'Folie',         key: '7', kind: 'org', energetic: false, hint: 'Helle Farbflecken für Alufolie' },
  { id: 'hopper', name: 'Hüpfer',        key: 'm', kind: 'org', energetic: true,  hint: 'Partikel-Figur rennt durch eine Lichtlandschaft und springt auf den Beat' },
  { id: 'pulse',  name: 'Beat-Puls',     key: '8', kind: 'geo', energetic: true,  hint: 'Ringe und Blitze auf den Beat' },
  { id: 'shapes', name: 'Formen',        key: '9', kind: 'geo', energetic: true,  hint: 'Rotierende Polygone, Bass pumpt' },
  { id: 'beams',  name: 'Laserstrahlen', key: '0', kind: 'geo', energetic: true,  hint: 'Strahlen je Frequenzband' },
  // kind 'clip': eigene Videoclips als Basis, nur sichtbar, wenn Clips geladen sind
  { id: 'cliprays', name: 'Clip: Gegenlicht', key: 'h', kind: 'clip', energetic: true,  hint: 'Helle Stellen strahlen, Dunkles wirft Schatten' },
  { id: 'clipmap',  name: 'Clip: Farbwandel', key: 'j', kind: 'clip', energetic: false, hint: 'Clip in Stimmungsfarben, Nebeltextur, Konturen' },
  { id: 'clipedge', name: 'Clip: Neonkontur', key: 'k', kind: 'clip', energetic: true,  hint: 'Nur leuchtende Umrisse' },
  { id: 'clipmelt', name: 'Clip: Verflüssigt', key: 'n', kind: 'clip', energetic: false, hint: 'Zerfließt wie Öl, schillernd' }
];

SV.SHADER_HEAD = `
uniform vec2 uRes;
uniform float uTime, uBass, uLowMid, uMid, uHigh, uLevel, uPulse, uFlash, uPhase, uBeat;
uniform float uIntensity, uStrobe, uAlpha, uArousal, uBright, uMaxLum;
uniform vec3 uC0, uC1, uC2, uStrobeCol;
uniform float uSpec[16];
uniform float uSway, uKick, uBurst, uTrip, uBurstSeed;
uniform float uRole, uProg, uTrans, uTSeed;
uniform vec2 uBurstPos;
uniform sampler2D uVid0, uVid1, uVid0p, uVid1p;  // je Clip aktuelles und vorheriges Videobild
uniform vec2 uVidK;     // Ueberblendung vorheriges -> aktuelles Bild (Frame-Blending, fluessige Zeitlupe)
uniform vec2 uVidAsp;
uniform float uVidMix;
uniform float uBeatT;   // fortlaufende Beat-Zeit (Beats), fuer Bewegungen im Takt
uniform vec3 uShape;    // Gegenlicht: Form a, Form b, Morph-Anteil
uniform vec3 uEvoF;     // Wandel: Form a, Form b, Morph-Anteil
uniform vec2 uEvoP;     // Wandel: Zufallswert je Form (Faltungszahl, Drehsinn, Kachelgroesse)
uniform vec4 uEvoZ;     // Wandel: Groesse, Drehung, Pulsieren, Staerke
uniform float uGrowA;   // Fortschritt (Organismus): Staerke, 0 = aus
uniform vec4 uGrow;     // Fortschritt: Kapitelanteil, Aufloesung, Keim x, y
uniform vec4 uGrowR;    // Pfuetze: aktueller Radius, Brechung an der Wasserlinie, Helligkeit zwischen Lebewesen, Lichtkante
uniform vec4 uGrowK;    // Zoom Anfang, Ende, Verzweigungsstufen, Zufallswert (ganzzahlig) + Helligkeit aussen

// x*x statt pow(x, 2.0): pow ist fuer negative Basis undefiniert (je nach GPU NaN = schwarze Pixel)
float sq(float x){ return x * x; }
float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vnoise(vec2 p){
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
             mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
}
float fbm(vec2 p){
  float s = 0.0, a = 0.5;
  for (int i = 0; i < 4; i++) { s += a * vnoise(p); p = p * 2.03 + vec2(1.7, 9.2); a *= 0.5; }
  s *= 1.07;
  return s;
}
vec3 hueRot(vec3 c, float a){
  const vec3 k = vec3(0.57735);
  float ca = cos(a);
  return c * ca + cross(k, c) * sin(a) + k * dot(k, c) * (1.0 - ca);
}
mat2 rot(float a){ float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }
float luma(vec3 c){ return dot(c, vec3(0.299, 0.587, 0.114)); }
// Clip-Koordinaten: Querformat fuellt das Bild, Hochformat fuellt die Hoehe; Raender gespiegelt (kein Verschmieren bei Kamerafahrt)
vec2 vidUV(vec2 p, float V){
  vec2 uv;
  if (V < 0.95) uv = vec2(p.x / V, p.y) + 0.5;
  else { float h = max(1.0, (uRes.x / uRes.y) / V); uv = vec2(p.x / (V * h), p.y / h) + 0.5; }
  return 1.0 - abs(mod(uv, 2.0) - 1.0);
}
// Kamerafahrt im Takt: Zoom alle 32 Beats, Drehung alle 64, Schwenk, leichte Stroemung, Pumpen auf dem Beat
vec2 vidCam(vec2 p){
  float b = uBeatT;
  float z = 0.86 - 0.06 * sin(b * 0.19635);
  float a = 0.05 * sin(b * 0.09817);
  vec2 pan = 0.07 * vec2(sin(b * 0.04909 + 1.0), cos(b * 0.07363));
  vec2 fl = 0.018 * vec2(sin(p.y * 3.0 + b * 0.3927), cos(p.x * 3.0 + b * 0.3272));
  return rot(a) * (p * z) + pan + fl;
}
// Clip-Wechsel: der neue Clip fliesst entlang organischer Kanten ein, helle Stellen zuerst, mit leichter Verfluessigung
vec3 tv0(vec2 uv){ return mix(texture2D(uVid0p, uv).rgb, texture2D(uVid0, uv).rgb, uVidK.x); }
vec3 tv1(vec2 uv){ return mix(texture2D(uVid1p, uv).rgb, texture2D(uVid1, uv).rgb, uVidK.y); }
vec3 vid(vec2 p){
  vec2 q = vidCam(p);
  if (uVidMix < 0.001) return tv0(vidUV(q, uVidAsp.x));
  float k = uVidMix;
  float wob = k * (1.0 - k) * 4.0;
  vec2 w = (vec2(vnoise(p * 2.5 + uTime * 0.2), vnoise(p * 2.5 - uTime * 0.17 + 7.0)) - 0.5) * 0.14 * wob;
  vec3 a = tv0(vidUV(q + w, uVidAsp.x));
  vec3 c = tv1(vidUV(q - w, uVidAsp.y));
  float n = 0.55 * vnoise(p * 1.7 + uTime * 0.05) + 0.25 * vnoise(p * 4.3 - uTime * 0.08) + 0.2 * (1.0 - luma(a));
  float m = smoothstep(n - 0.2, n + 0.2, k * 1.4 - 0.2);
  return mix(a, c, m);
}
// Wandel-Formen: 0 ohne, 1 Spiegel, 2 Kaleidoskop, 3 Strudel, 4 Linse, 5 Wellen, 6 Spiegelkacheln, 7 Verdrillung
vec2 evoForm(vec2 p, float id, float sd){
  float r = length(p);
  if (id < 0.5) return p;
  if (id < 1.5) return vec2(sqrt(p.x * p.x + 0.0004), p.y);
  if (id < 2.5) {
    float seg = 6.2831853 / (3.0 + floor(sd * 4.0));
    float a = abs(mod(atan(p.y, p.x) + uTime * 0.03, seg) - seg * 0.5);
    return vec2(cos(a), sin(a)) * r;
  }
  float dir = sd < 0.5 ? -1.0 : 1.0;
  if (id < 3.5) return rot(dir * (1.6 + 2.0 * sd) * exp(-r * 1.8) * (1.0 + 0.3 * sin(uTime * 0.3))) * p;
  if (id < 4.5) return p * (1.0 - (0.3 + 0.35 * sd) * exp(-r * r * 4.0));
  if (id < 5.5) return p + (0.05 + 0.06 * sd) * vec2(sin(p.y * 7.0 + uTime * 0.8), sin(p.x * 6.0 - uTime * 0.7));
  if (id < 6.5) { float T = 0.55 + 0.4 * sd; return T * abs(mod(p / T + 1.0, 2.0) - 1.0) - 0.5 * T; }
  return rot(r * dir * (2.0 + 2.0 * sd) + 0.2 * sin(uTime * 0.2)) * p;
}
vec3 spectrum(float x){ return 0.5 + 0.5 * cos(6.2831853 * (x + vec3(0.0, 0.33, 0.67))); }
vec3 pal(float t){
  t = fract(t) * 3.0;
  if (t < 1.0) return mix(uC0, uC1, t);
  if (t < 2.0) return mix(uC1, uC2, t - 1.0);
  return mix(uC2, uC0, t - 2.0);
}
`;

/* Stroemung der Lebensebene als Funktion: Winkel an einer Bildstelle (x, y in Bildhoehen, Mitte 0), gleich wie im Shader */
SV.lifeFlow = (x, y, asp, T) => {
  const X = (x + asp * 0.5) * 2.2, Y = (y + 0.5) * 2.2;
  return 3 * Math.sin(X + 0.7 * Math.sin(1.3 * Y + T * 0.011) + T * 0.013) + 3 * Math.cos(0.9 * Y + 0.6 * Math.cos(1.1 * X - T * 0.009) - T * 0.009);
};

SV.SHADER_TAIL = `
void main(){
  vec2 p0 = (gl_FragCoord.xy - 0.5 * uRes) / uRes.y;
  vec2 p = p0;
  // Uebergang "Sog": altes Bild dreht und zieht weg, neues waechst aus der Mitte
  if (uTrans > 2.5 && uTrans < 3.5) {
    if (uRole < 0.5) p = rot(uProg * 1.2) * p * (1.0 + uProg * 1.5);
    else p *= 0.35 + 0.65 * uProg;
  }
  // Wiegen: langsames Schaukeln des ganzen Bildes (Ambient, Gemuetlich)
  p += uSway * 0.07 * vec2(sin(p.y * 1.8 + uTime * 0.55), cos(p.x * 1.5 + uTime * 0.45));
  // Kick: Bild pumpt mit Beat und Bass
  p *= 1.0 - uKick * uPulse * (0.04 + 0.08 * uBass);
  // Wandel: Groesse, Drehung und Pulsieren wechseln phrasenweise, die Form morpht weich in die naechste
  if (uEvoZ.w > 0.001) {
    p = rot(uEvoZ.y) * p / uEvoZ.x * (1.0 - uEvoZ.z);
    vec2 fa = evoForm(p, uEvoF.x, uEvoP.x);
    vec2 fb = evoForm(p, uEvoF.y, uEvoP.y);
    p = mix(p, mix(fa, fb, uEvoF.z), uEvoZ.w);
  }
  // Psychedelik: Verzerrung, ab der Haelfte Kaleidoskop
  if (uTrip > 0.01) {
    p += uTrip * 0.16 * vec2(sin(p.y * 4.0 + uTime * 1.3), sin(p.x * 4.0 - uTime * 1.1));
    float seg = 6.2831853 / 6.0;
    float a = abs(mod(atan(p.y, p.x) + uTime * 0.05, seg) - seg * 0.5);
    vec2 pk = vec2(cos(a), sin(a)) * length(p);
    p = mix(p, pk, smoothstep(0.45, 0.9, uTrip));
  }
  // Fortschritt: am Kapitelanfang nah und einfach, dann weiter und mit jeder Stufe eine Spiegelachse mehr
  float gSeed = floor(uGrowK.w);
  if (uGrowA > 0.001) {
    float g = uGrow.x * uGrowA;
    vec2 q = p - uGrow.zw;
    q *= mix(uGrowK.x, uGrowK.y, g) / mix(uGrowK.x, 1.0, 1.0 - uGrowA);
    float st = g * uGrowK.z, n = floor(st), fk = smoothstep(0.0, 0.4, fract(st));
    float ga = atan(q.y, q.x) + uTime * 0.02 + gSeed, gr = length(q);
    float sa = 6.2831853 / (n + 1.0), sb = 6.2831853 / (n + 2.0);
    float a1 = abs(mod(ga, sa) - sa * 0.5), a2 = abs(mod(ga, sb) - sb * 0.5);
    vec2 qa = n < 0.5 ? q : vec2(cos(a1), sin(a1)) * gr;
    vec2 qb = vec2(cos(a2), sin(a2)) * gr;
    p = uGrow.zw + mix(qa, qb, fk);
  }
  // Pfuetze: Wasser laeuft vom Keim aus ueber einen unsichtbaren, unebenen Boden. Es fuellt zuerst die Senken,
  // schiebt Zungen vor, die sich verbinden. Der Boden steht still, nur das Wasser steigt: keine Pulsation.
  float pud = 1.0, wl = 0.0;
  if (uGrowA > 0.001) {
    vec2 d = p0 - uGrow.zw;
    vec2 w = vec2(fbm(d * 2.6 + gSeed), fbm(d * 2.6 + gSeed + 7.3));
    float ground = fbm(d * 1.7 + w * 0.9 + gSeed * 0.37);
    float rr = length(d) * (0.55 + 0.9 * ground);
    float R = uGrowR.x;
    pud = smoothstep(R + 0.012, R - 0.012, rr);
    wl = exp(-sq((rr - R) * 70.0));                       // Wasserlinie
    vec2 nrm = normalize(d + 1e-4);
    p -= nrm * uGrowR.y * smoothstep(R + 0.03, R - 0.08, rr) * smoothstep(R - 0.25, R - 0.02, rr) * uGrowA;   // Meniskus bricht das Bild
  }
  vec2 uv = p * uRes.y / uRes + 0.5;
  vec3 col = max(scene(uv, p), vec3(0.0));
  // Pfuetze: trocken ist dunkel, nass zeigt das Bild; Aufloesung frisst am Kapitelende Loecher hinein
  if (uGrowA > 0.001) {
    float th = uGrow.y * 1.3 - 0.12;
    float n2 = fbm(p0 * 3.1 + gSeed * 1.7);
    float m = pud * smoothstep(th - 0.05, th + 0.07, n2);
    float outside = fract(uGrowK.w);
    if (uTrans > 4.5 && uRole < 0.5) {
      // altes Bild beim Wechsel: bleibt ausserhalb der Pfuetze stehen und loest sich langsam in Loecher auf, nie schlagartig
      float thp = uProg * 1.25 - 0.1;
      col *= smoothstep(thp - 0.06, thp + 0.08, n2) * (1.0 - 0.35 * uProg);
      col += col * 0.5 * exp(-sq((n2 - thp) * 26.0)) * (1.0 - uProg);
    } else
    col *= mix(1.0, mix(outside, 1.0, m), uGrowA);
    col += (col * 0.8 + 0.06) * uGrowR.w * wl * uGrowA * (1.0 - uGrow.y);    // ruhige Lichtkante, Farbe aus dem Bild selbst
    col += col * 0.6 * exp(-sq((n2 - th) * 28.0)) * step(0.001, uGrow.y) * uGrowA * pud;
  }
  if (uTrip > 0.01) {
    col = mix(col, hueRot(col, uTime * 0.6 + length(p0) * 4.0 * uTrip), uTrip * 0.85);
    col *= 1.0 + uTrip * 0.35 * sin(length(p0) * 18.0 - uTime * 3.0);
  }
  // Explosion: Schockwelle mit Funken
  if (uBurst > 0.002) {
    vec2 d = p0 - uBurstPos;
    float r = length(d);
    float e = 1.0 - uBurst;
    float R = (1.0 - (1.0 - e) * (1.0 - e)) * 0.9;
    float ring = exp(-sq((r - R) * 22.0)) * uBurst * 0.8;
    float ang = atan(d.y, d.x) + 3.1416;
    float id = floor(ang * 5.0);
    float h = hash(vec2(id, uBurstSeed));
    float aw = abs(fract(ang * 5.0) - 0.5);
    float rr = R * (0.85 + 0.5 * h);
    float spark = step(0.55, h) * smoothstep(0.18, 0.0, aw) * exp(-sq((r - rr) * 40.0)) * uBurst;
    col += mix(uC2, vec3(1.0), 0.3) * ring + mix(uC1, vec3(1.0), 0.5) * spark * 1.6;
    col += uC2 * exp(-r * 10.0) * uBurst * uBurst * 0.6;
  }
  // Maske des eingehenden Bildes
  float m = 1.0;
  if (uRole > 0.5) {
    float q = uProg;
    if (uTrans < 0.5) {
      m = smoothstep(0.0, 1.0, q);
    } else if (uTrans < 1.5) {
      // Aufloesen entlang organischer Rauschkanten
      float n = fbm(p0 * 1.6 + uTSeed);
      float th = q * 1.4 - 0.2;
      m = smoothstep(n - 0.1, n + 0.1, th);
      col += uC2 * exp(-sq((th - n) * 18.0)) * (1.0 - q) * 0.9;
    } else if (uTrans < 2.5) {
      // Kreis oeffnet sich mit leuchtendem Rand
      float R = q * 1.25;
      float r = length(p0) + 0.06 * (vnoise(p0 * 5.0 + uTSeed) - 0.5);
      m = smoothstep(R, R - 0.12, r);
      col += uC2 * exp(-sq((r - R) * 16.0)) * (1.0 - q) * 1.2;
    } else if (uTrans < 3.5) {
      m = smoothstep(0.05, 0.85, q);
    } else if (uTrans > 4.5) {
      m = pud;                                   // Pfuetze: das Neue kommt mit dem Wasser
    } else {
      // Verwachsen (Organismus): die neue Gattung keimt an zwei Stellen und waechst entlang organischer Adern
      // in die alte hinein, an der Wachstumsfront leuchtet eine Membran, die im Takt atmet
      // Keimpunkte: Ursprung (nach einem Urknall dessen Zentrum) und ein zweiter in der Naehe
      vec2 s1 = uBurstPos;
      vec2 s2 = uBurstPos + 0.4 * vec2(cos(uTSeed * 0.9 + 1.0), sin(uTSeed * 1.3 + 2.0));
      float d = min(length(p0 - s1), length(p0 - s2) * 1.15);
      float n = fbm(p0 * 2.2 + uTSeed);
      float vein = abs(fbm(p0 * 4.5 - uTSeed) - 0.5);
      float field = d * 0.8 + (n - 0.5) * 0.55 + vein * 0.25;
      float th = q * 1.75 - 0.15 + 0.025 * sin(uBeatT * 3.1416);
      m = (1.0 - smoothstep(th - 0.07, th + 0.07, field)) * smoothstep(0.0, 0.06, q);
      col += mix(uC2, vec3(1.0), 0.2) * exp(-sq((field - th) * 22.0)) * (1.0 - q) * 0.7;
    }
  }
  gl_FragColor = vec4(col, m);
}
`;


/* Lebensebene: zwei Arten in einer Reaktions-Diffusion (Gray-Scott mit gemeinsamem Naehrstoff u).
   Zustand in zwei RGBA8-Texturen gepackt (je Wert 16 Bit), ohne Fliesskomma-Texturen (laeuft auch auf dem iPad):
   A: rg = u (Naehrstoff), ba = a (Art A)   B: rg = b (Art B), ba = w (Leuchten, wo sich beide beruehren).
   Ein Schritt = zwei Durchgaenge (uPass 0 schreibt A, 1 schreibt B), beide lesen den alten Zustand. */
SV.LIFE_SIM = `
uniform sampler2D uA, uB, uMass;   // uMass: Koerper des Organismus, nur darin gibt es Leben
uniform float uMassOn;
uniform vec3 uBodyC;     // Ursprung des Koerpers (Bildhoehen), Bild -> Gitter des Koerpers
uniform vec2 uGrid;
uniform float uPass, uInit, uT;
uniform vec4 uFK;        // feed A, kill A, feed B, kill B
uniform vec3 uInter;     // Wechselwirkung: Staerke, Wirkung auf A, Wirkung auf B (negativ = Gewinn)
uniform vec2 uFlowD;     // Stroemung (Gitterpunkte pro Schritt), Wuestenzonen (Zuschlag auf kill)
uniform vec4 uSeed[4];   // x, y (uv), Radius (Bildhoehen), Art (1 = A, 2 = B)
uniform vec4 uBang;      // Urknall: x, y (uv), Sekunden seit dem Knall, aktiv
uniform float uBangK;    // Art des Urknalls
uniform vec4 uBangV;     // Dauer bis zum Rand, Beschleunigung, Funken, Rauch
uniform vec4 uGrowL;     // Fortschritt: Keim x, y (uv), Radius des belebten Gebiets, Staerke
float sq(float x){ return x * x; }
float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vnoise(vec2 p){
  vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
}
float dec(vec2 c){ return c.x + c.y / 255.0; }
vec2 enc(float x){ x = clamp(x, 0.0, 0.9999); float h = floor(x * 255.0) / 255.0; return vec2(h, (x - h) * 255.0); }
// u, a, b, w an einer Stelle (Torus)
vec4 S(vec2 uv){
  uv = fract(uv);
  vec4 A = texture2D(uA, uv), B = texture2D(uB, uv);
  return vec4(dec(A.rg), dec(A.ba), dec(B.rg), dec(B.ba));
}
void main(){
  vec2 px = 1.0 / uGrid;
  vec2 uv = gl_FragCoord.xy * px;
  float asp = uGrid.x / uGrid.y;
  vec4 c;
  if (uInit > 0.5) c = vec4(1.0, 0.0, 0.0, 0.0);
  else {
    // Stroemung: das Muster driftet und wirbelt langsam (nie Stillstand)
    // dieselbe Stroemung treibt auch die Partikel (SV.lifeFlow in shaders.js), damit alles im selben Strom schwimmt
    vec2 P2 = uv * vec2(asp, 1.0) * 2.2;
    float fa = 3.0 * sin(P2.x + 0.7 * sin(1.3 * P2.y + uT * 0.011) + uT * 0.013) + 3.0 * cos(0.9 * P2.y + 0.6 * cos(1.1 * P2.x - uT * 0.009) - uT * 0.009);
    vec2 q = uv - vec2(cos(fa), sin(fa)) * px * uFlowD.x;
    c = S(q);
    // im Koerper: grosse Zellen im dicken Kern, kleine am Rand, dazwischen nackte Haut (Organe statt Noppenraster)
    float ds = 1.0, bare = 0.0;
    if (uMassOn > 0.5) {
      vec2 mh = texture2D(uMass, (uv - 0.5) * uBodyC.z + 0.5).rg, bp = (uv - 0.5) * vec2(asp, 1.0) - uBodyC.xy;
      float org = vnoise(bp * 2.4 + uT * 0.004 + 3.0) + 0.4 * vnoise(bp * 6.0 - uT * 0.003);
      ds = mix(0.28, 1.0, smoothstep(0.3, 0.85, mh.y) * smoothstep(0.35, 0.95, org));
      bare = 0.03 * smoothstep(0.6, 0.3, mh.x) + 0.02 * smoothstep(0.78, 0.6, org);
    }
    vec4 lap = -c
      + 0.2 * (S(q + vec2(px.x, 0.0)) + S(q - vec2(px.x, 0.0)) + S(q + vec2(0.0, px.y)) + S(q - vec2(0.0, px.y)))
      + 0.05 * (S(q + px) + S(q - px) + S(q + vec2(px.x, -px.y)) + S(q + vec2(-px.x, px.y)));
    // Wuestenzonen wandern durchs Bild: dort stirbt Leben ab, anderswo waechst es nach (Ebbe und Flut)
    float desert = smoothstep(0.55, 0.8, vnoise(uv * vec2(asp, 1.0) * 1.3 + vec2(-uT * 0.006, uT * 0.004) + 7.0)) * uFlowD.y;
    lap *= ds; desert += bare;
    float u = c.x, a = c.y, b = c.z;
    float ra = u * a * a, rb = u * b * b;
    float share = b / (a + b + 1e-3);
    float F = mix(uFK.x, uFK.z, share);
    float ab = a * b * uInter.x;
    c.x = u + lap.x - ra - rb + F * (1.0 - u);
    // Fortschritt: ausserhalb des belebten Gebiets verhungert alles, das Leben breitet sich mit dem Gebiet aus
    if (uGrowL.w > 0.0) {
      vec2 gd = uv - uGrowL.xy; gd -= floor(gd + 0.5); gd.x *= asp;
      float grr = length(gd) * (0.85 + 0.3 * vnoise(gd * 3.0 + 5.0));
      desert += smoothstep(uGrowL.z - 0.08, uGrowL.z + 0.08, grr) * 0.03 * uGrowL.w;
    }
    c.y = a + 0.5 * lap.y + ra - (uFK.x + uFK.y + desert) * a - ab * uInter.y;
    c.z = b + 0.5 * lap.z + rb - (uFK.z + uFK.w + desert) * b - ab * uInter.z;
    c.w = c.w * 0.965 + a * b * 6.0;
  }
  for (int i = 0; i < 4; i++) {
    vec4 sd = uSeed[i];
    if (sd.w <= 0.0) continue;
    vec2 d = uv - sd.xy; d -= floor(d + 0.5); d.x *= asp;
    float m = smoothstep(sd.z, sd.z * 0.4, length(d));
    c.x = mix(c.x, 0.45, m);
    if (sd.w < 1.5) c.y = mix(c.y, 0.6, m); else c.z = mix(c.z, 0.6, m);
  }
  // Urknall: Front fegt die Lebewesen weg. Form je nach Art: Ring, Blume, drei Herde, Wischer, Zerfall
  if (uBang.w > 0.0) {
    vec2 d = uv - uBang.xy; d -= floor(d + 0.5); d.x *= asp;
    float r = length(d), ang = atan(d.y, d.x);
    float R = 0.03 * uBang.z + 1.15 * pow(uBang.z / uBangV.x, uBangV.y);   // startet langsam, wird immer schneller
    float n = vnoise(vec2(ang * 3.0, r * 6.0) + uBangK * 13.0);
    float dist = r + (n - 0.5) * 0.12;                                   // Ring mit ausgefranster Front
    float th0 = fract(uBangK) * 6.2832;
    if (uBangK > 4.5 && uBangK < 5.5) dist = 1.5 - r + (vnoise(d * 4.0 + 2.0) - 0.5) * 0.35;   // Kollaps: ausgefranste Front zieht sich zusammen
    else if (uBangK > 5.5 && uBangK < 6.5) dist = abs(dot(d, vec2(cos(th0), sin(th0)))) * 1.6 + (n - 0.5) * 0.1;   // Riss
    else if (uBangK > 6.5) dist = (dot(d, vec2(cos(th0), sin(th0))) + 1.35) / 2.5 * 1.15 + (n - 0.5) * 0.08;      // Flutwelle
    else if (uBangK > 0.5 && uBangK < 1.5) dist = r - 0.07 * sin(ang * 5.0 + r * 9.0);   // Blume
    else if (uBangK > 1.5 && uBangK < 2.5) {                             // drei Herde
      vec2 o1 = vec2(0.35, 0.1), o2 = vec2(-0.3, 0.2), o3 = vec2(0.05, -0.32);
      dist = min(length(d - o1), min(length(d - o2), length(d - o3))) * 1.7 + (n - 0.5) * 0.08;
    } else if (uBangK > 2.5 && uBangK < 3.5) {                           // Wischer quer ueber das Bild
      dist = (d.x * 0.8 + d.y * 0.6) + 0.9 + (n - 0.5) * 0.15;
    } else if (uBangK > 3.5 && uBangK < 4.5) {                           // organischer Zerfall
      dist = vnoise(uv * vec2(asp, 1.0) * 5.0 + 3.0) * 1.2;
    }
    float band = smoothstep(R - 0.3, R - 0.15, dist) * smoothstep(R + 0.01, R - 0.04, dist);
    c.y = mix(c.y, 0.0, band * uBang.w);
    c.z = mix(c.z, 0.0, band * uBang.w);
    c.x = mix(c.x, 1.0, band * uBang.w);
    if (uBangK < 4.5) c.w = max(c.w, exp(-sq((dist - R) * 30.0)) * 0.8 * uBang.w);       // gluehende Front (nur beim Urknall, sonst entsteht ein Ring)
  }
  gl_FragColor = uPass < 0.5 ? vec4(enc(c.x), enc(c.y)) : vec4(enc(c.z), enc(clamp(c.w, 0.0, 1.0)));
}
`;
SV.LIFE_VIEW = `
uniform sampler2D uA, uB;
uniform vec2 uGrid;
void main(){
  vec2 uv = gl_FragCoord.xy / uGrid;
  vec4 A = texture2D(uA, uv), B = texture2D(uB, uv);
  float a = A.b + A.a / 255.0, b = B.r + B.g / 255.0, w = B.b + B.a / 255.0;
  gl_FragColor = vec4(clamp(a * 2.6, 0.0, 1.0), clamp(b * 2.6, 0.0, 1.0), clamp(w, 0.0, 1.0), 1.0);
}
`;

/* Feedback-Pass: Szene + verschobene, verblassende Vergangenheit (Spuren, Sog, Farbdrift) */
SV.FEEDBACK_SHADER = `
uniform sampler2D uScene, uHist;
uniform vec2 uRes;
uniform float uFb, uZoom, uRot, uHue, uTime, uDrift;
uniform vec4 uP[16];   // Partikel: x, y, Alter 0..1, Groesse
uniform vec3 uPC[16];  // Partikelfarbe (schon mit Staerke multipliziert)
uniform vec4 uPT[16];  // Form (0 Wolke, 1 Ring, 2 Spirale, 3 Faecher, 4 Strom), Verschwinden (0..4), Zufallswert, Dichte
uniform float uPN;
uniform sampler2D uLife;  // Lebensebene (dekodiert): r = Lebewesen-Dichte
uniform vec2 uLPx;        // ein Gitterpunkt der Lebensebene in uv
uniform float uLifeAmt, uLifePulse, uLifeRefr, uLifeOne;   // uLifeOne: Helligkeit zwischen Lebewesen (0 = aus)
uniform vec3 uLC1, uLC2;
uniform vec4 uBangP;      // Urknall: x, y (Bildkoordinaten), Sekunden seit dem Knall, aktiv
uniform float uBangSeed, uBangK2;
uniform vec3 uBangC;
uniform vec4 uBangV, uBangW;   // Bandbreite je Knall: Dauer, Beschleunigung, Funken, Rauch | Drall, Frontbreite, Truemmer, Glut
float h1(float n){ return fract(sin(n) * 43758.5453); }
float hv(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  float a = h1(dot(i, vec2(1.0, 57.0))), b = h1(dot(i + vec2(1.0, 0.0), vec2(1.0, 57.0)));
  float c = h1(dot(i + vec2(0.0, 1.0), vec2(1.0, 57.0))), d = h1(dot(i + vec2(1.0, 1.0), vec2(1.0, 57.0)));
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y); }
float sq(float x){ return x * x; }
vec3 hueRot(vec3 c, float a){ const vec3 k = vec3(0.57735); float ca = cos(a); return c * ca + cross(k, c) * sin(a) + k * dot(k, c) * (1.0 - ca); }
void main(){
  vec2 uv = gl_FragCoord.xy / uRes;
  float asp = uRes.x / uRes.y;
  vec2 c = uv - 0.5;
  c.x *= asp;
  float cs = cos(uRot), sn = sin(uRot);
  c = mat2(cs, -sn, sn, cs) * c / uZoom;
  c += uDrift * 0.0015 * vec2(sin(c.y * 5.0 + uTime * 0.7), cos(c.x * 5.0 - uTime * 0.6));
  c.x /= asp;
  vec3 h = texture2D(uHist, c + 0.5).rgb;
  if (uHue > 0.0001) h = hueRot(h, uHue);
  h = max(h * uFb - 1.5 / 255.0, 0.0);
  vec3 sc;
  if (uLifeAmt > 0.001) {
    // Lebensebene: zwei Arten (r, g) und Leuchten an Beruehrungsstellen (b). Lebewesen brechen das Bild der Gattung,
    // Koerper leuchten in ihrer Farbe, Membranen atmen im Takt, dunkle Flaechen fuellen sich
    vec3 L = texture2D(uLife, uv).rgb;
    vec3 Lx1 = texture2D(uLife, uv + vec2(uLPx.x, 0.0)).rgb, Lx0 = texture2D(uLife, uv - vec2(uLPx.x, 0.0)).rgb;
    vec3 Ly1 = texture2D(uLife, uv + vec2(0.0, uLPx.y)).rgb, Ly0 = texture2D(uLife, uv - vec2(0.0, uLPx.y)).rgb;
    float v = max(L.r, L.g);
    vec2 g = vec2(max(Lx1.r, Lx1.g) - max(Lx0.r, Lx0.g), max(Ly1.r, Ly1.g) - max(Ly0.r, Ly0.g));
    sc = texture2D(uScene, uv + g * uLifeRefr * uLifeAmt).rgb;
    float body = smoothstep(0.22, 0.6, v);
    float edge = clamp(length(g) * 3.0, 0.0, 1.0);
    float kB = L.g / (L.r + L.g + 1e-3);
    // Ein Stoff: die Lebewesen bestehen aus dem Bild der Gattung (vergroessert, verdichtet, leicht eingefaerbt),
    // dazwischen ist dasselbe Bild nur gedaempft. Keine eigene Ebene mit eigener Farbe, kein Pulsieren.
    vec3 skin = mix(uLC1, uLC2, kB);
    vec3 own = sc * 1.7 + 0.04;
    vec3 mat = mix(own, own * (0.6 + 0.8 * skin), 0.35);
    vec3 rimC = mix(own * 1.4 + 0.05, mix(skin, vec3(1.0), 0.4), 0.3);
    float beat = 0.95 + 0.1 * uLifePulse;
    float a = clamp(uLifeAmt * 1.4, 0.0, 1.0);
    float gap = mix(1.0, uLifeOne, a * smoothstep(0.05, 0.0, v) * step(0.001, uLifeOne));
    sc = mix(sc * gap, mat, body * a);
    sc += rimC * edge * 0.7 * a * beat;
    sc += mix(vec3(1.0, 0.95, 0.85), uLC2, 0.3) * L.b * 0.9 * a;          // Fusion / Gluehen
  } else sc = texture2D(uScene, uv).rgb;
  // Urknall in voller Aufloesung: Feuerball mit ausgefranster Front, Hitzeflimmern, hunderte Funken mit
  // unterschiedlichem Tempo, Truemmerbrocken, Rauch, der sich langsam verteilt. Laeuft in die Spuren (Nachleuchten).
  if (uBangP.w > 0.0 && uBangK2 < 4.5) {
    vec2 pp = (uv - 0.5) * vec2(asp, 1.0) - uBangP.xy;
    float t = uBangP.z;                       // Sekunden seit dem Knall
    float r = length(pp), ang = atan(pp.y, pp.x);
    float K = uBangK2;
    // Alles beschleunigt: startet fast stehend, wird immer schneller, bremst nie ab. Tempo je Knall verschieden.
    float T = uBangV.x, E = uBangV.y;
    float acc = pow(t / T, E);                // 0 .. 1 am Bildrand, danach weiter steigend
    float R = 0.03 * t + 1.15 * acc;
    float out1 = smoothstep(1.7, 1.15, R);    // verglueht erst, wenn die Front aus dem Bild ist
    vec2 ca2 = vec2(cos(ang), sin(ang));
    float fr = (hv(ca2 * 3.0 + uBangSeed) - 0.5) * 0.12 + (hv(ca2 * 11.0 + uBangSeed) - 0.5) * 0.04;
    float n1 = hv(pp * 18.0 + uBangSeed);
    float rise = smoothstep(0.0, 0.5 + 0.15 * T, t);   // weiches Anschwellen statt Knall-Blitz
    float front = exp(-sq((r - R - fr) * 22.0 / (uBangW.y * (0.6 + 0.8 * acc)))) * rise * out1;
    // Hitzeflimmern hinter der Front
    vec2 dir = pp / max(r, 1e-3);
    float heat = smoothstep(R, R * 0.6, r) * rise * out1;
    sc = mix(sc, texture2D(uScene, uv - dir * 0.02 * heat * sin(r * 60.0 - (t + 3.0 * acc) * 12.0)).rgb, heat);
    // Kern: kurz hell, gedeckelt (kein Blitz), schnell abklingend
    float core = exp(-r * r * 14.0 / (0.3 + R * 3.0)) * rise * smoothstep(1.2, 0.5, R) * 0.7;
    // Funken: viele Strahlen mit eigenem Tempo und eigener Laenge
    float sp = 0.0;
    for (int L2 = 0; L2 < 2; L2++) {
      float N = L2 == 0 ? 160.0 : 90.0;
      float hs0 = h1(floor((ang + 3.1416) / 6.2832 * N) * 1.37 + uBangSeed + float(L2) * 11.0);
      float aw = ang - uBangW.x * acc * (1.0 + hs0) * 0.8;              // Drall, waechst mit dem Tempo
      aw = mod(aw + 3.1416, 6.2832) - 3.1416;
      float cell = floor((aw + 3.1416) / 6.2832 * N);
      float hs = h1(cell * 1.37 + uBangSeed + float(L2) * 11.0);
      float ca = (cell + 0.5) / N * 6.2832 - 3.1416;
      float da = abs(aw - ca) * r;
      float v0 = 0.4 + 1.4 * hs;
      float pos = (0.02 * t + v0 * 1.1 * acc) * (K > 2.5 && K < 3.5 ? 1.3 : 1.0);
      float len = 0.01 + (0.04 + 0.16 * hs) * min(acc * 1.5, 1.2);    // Strahlen werden mit dem Tempo laenger
      float along = smoothstep(pos - len, pos, r) * smoothstep(pos + 0.006, pos, r);
      sp += along * smoothstep(0.0035, 0.0, da) * step(uBangV.z, h1(cell + 3.3 + uBangSeed)) * smoothstep(1.9 + hs, 1.0, pos);
    }
    // Truemmer: groessere, ungleichmaessige Brocken
    float deb = 0.0;
    {
      float N = 28.0;
      float cell = floor((ang + 3.1416) / 6.2832 * N);
      float hs = h1(cell * 3.1 + uBangSeed * 0.7);
      float ca = (cell + 0.5 + (hs - 0.5) * 0.6) / N * 6.2832 - 3.1416;
      float pos = 0.01 * t + (0.3 + 0.8 * hs) * acc;
      vec2 cp = vec2(cos(ca), sin(ca)) * pos;
      float sz = 0.008 + 0.014 * h1(cell + 9.0 + uBangSeed);
      deb = smoothstep(sz, sz * 0.3, length(pp - cp)) * step(uBangW.z, hs) * smoothstep(1.6, 0.9, pos);
    }
    // Rauch: verwirbelt, dunkelt etwas ab und farbt ein
    float sm = 0.0;
    {
      vec2 sp2 = pp * 3.0 / (0.4 + R) + uBangSeed;
      float f2 = 0.0, amp = 0.5;
      for (int o = 0; o < 4; o++) { f2 += amp * hv(sp2 * 2.0 + vec2(0.1 * t + acc, -0.07 * t - 0.6 * acc)); sp2 = sp2 * 2.03 + 1.7; amp *= 0.5; }
      sm = smoothstep(R * 1.05, R * 0.3, r) * smoothstep(0.2, 0.9, f2) * smoothstep(0.2, 0.5 * T, t) * smoothstep(2.0, 1.2, R) * uBangV.w;
    }
    vec3 fire = mix(uBangC, vec3(1.0, 0.9, 0.7), 0.25 + 0.55 * uBangW.w);
    sc = sc * (1.0 - sm * 0.35) + uBangC * sm * 0.18;
    sc += fire * (front * (0.8 + 0.9 * n1) + core) * uBangP.w;
    sc += mix(vec3(1.0, 0.85, 0.6), uBangC, 0.3) * (sp * 2.0 + deb * 1.2) * uBangP.w * rise;
  }
  // Weitere Ereignisse im selben Stil: langsam an, immer schneller, jedes Mal mit eigenen Werten.
  // 5 Kollaps (alles wird eingesogen, verdichtet sich, verstroemt weich), 6 Riss, 7 Flutwelle
  if (uBangP.w > 0.0 && uBangK2 > 4.5) {
    vec2 pp = (uv - 0.5) * vec2(asp, 1.0) - uBangP.xy;
    float t = uBangP.z, T = uBangV.x, E = uBangV.y;
    float K = floor(uBangK2), th0 = fract(uBangK2) * 6.2832;
    float acc = pow(t / T, E);
    float r = length(pp), ang = atan(pp.y, pp.x);
    float rise = smoothstep(0.0, 0.5 + 0.15 * T, t);
    vec3 fire = mix(uBangC, vec3(1.0, 0.9, 0.7), 0.25 + 0.55 * uBangW.w);
    float W = uBangP.w;
    if (K < 5.5) {
      // Kollaps: das Bild wird spiralfoermig ins Zentrum gesogen, Lichtschlieren stroemen ein, ein Kern verdichtet sich
      float a1 = pow(min(t, T) / T, E), rel = max(0.0, t - T);
      float sw = (2.0 + 2.5 * abs(uBangW.x)) * (uBangW.x < 0.0 ? -1.0 : 1.0);
      float ra = a1 * sw / (r + 0.25), cs = cos(ra), sn = sin(ra);
      vec2 src = mat2(cs, -sn, sn, cs) * pp * (1.0 + 2.4 * a1);
      vec3 pulled = texture2D(uScene, (src + uBangP.xy) / vec2(asp, 1.0) + 0.5).rgb;
      float pullK = a1 * rise * (1.0 - smoothstep(0.0, 1.0, rel));
      sc = mix(sc, pulled * (1.0 - 0.75 * a1 * smoothstep(0.08, 0.9, r)), pullK * W);
      float st = 0.0;
      for (int L2 = 0; L2 < 2; L2++) {
        float N = L2 == 0 ? 110.0 : 60.0;
        float aw = ang + a1 * sw * 0.15 * (1.0 + float(L2));
        aw = mod(aw + 3.1416, 6.2832) - 3.1416;
        float cell = floor((aw + 3.1416) / 6.2832 * N);
        float hs = h1(cell * 1.71 + uBangSeed + float(L2) * 7.0);
        float ca = (cell + 0.5) / N * 6.2832 - 3.1416;
        float pos = 1.5 * (1.0 - fract(hs * 3.0 + a1 * (0.8 + 1.2 * hs)));
        float len = 0.03 + 0.22 * a1;
        float along = smoothstep(pos + len, pos, r) * smoothstep(pos - 0.006, pos, r);
        st += along * smoothstep(0.004, 0.0, abs(aw - ca) * r) * step(uBangV.z, h1(cell + 5.1 + uBangSeed)) * (1.0 - smoothstep(0.0, 0.5, rel));
      }
      float core = exp(-r * r * mix(80.0, 25.0, a1)) * a1 * a1 * (1.0 - smoothstep(0.0, 0.6, rel));
      float rr2 = pow(rel, 1.5);
      float flood = exp(-r * r * 2.5 / (0.02 + rr2 * 2.0)) * smoothstep(0.0, 0.2, rel) * exp(-rel * 1.1);   // weiches Verstroemen, kein Ring
      sc += fire * (core * 2.2 + st * 1.6 * a1 + flood * 1.1) * W;
    } else if (K < 6.5) {
      // Riss: eine gezackte Bruchlinie laeuft immer schneller durchs Bild, gluehende Haarrisse, dann klafft sie auf
      vec2 n = vec2(cos(th0), sin(th0)), tg = vec2(-n.y, n.x);
      float along = dot(pp, tg), s0 = dot(pp, n);
      float jag = (hv(vec2(along * 5.0, uBangSeed)) - 0.5) * 0.16 + (hv(vec2(along * 19.0, uBangSeed + 3.0)) - 0.5) * 0.04;
      float sd = s0 - jag;
      float len = 0.04 + 2.4 * acc;
      float run = smoothstep(len, len - 0.2, abs(along));
      float op = 0.004 + 0.16 * pow(max(0.0, t - 0.45 * T) / T, 1.5) * uBangW.y;
      float side = sd < 0.0 ? -1.0 : 1.0;
      sc = mix(sc, texture2D(uScene, uv - n * side * op * run * 0.9 / vec2(asp, 1.0)).rgb, W);
      float gap = smoothstep(op * run + 0.003, op * run * 0.4, abs(sd)) * run;
      float hot = hv(vec2(along * 26.0, t * 1.5 + uBangSeed));
      vec3 magma = mix(fire, vec3(1.0, 0.95, 0.85), smoothstep(op * run, 0.0, abs(sd)) * 0.7);
      sc = mix(sc, magma * (0.6 + 0.7 * hot), gap * W * rise);
      float veins = exp(-abs(sd) * 40.0) * smoothstep(0.55, 0.8, hv(vec2(along * 40.0, sd * 30.0) + uBangSeed)) * run;   // Gluehen sickert in Haarrisse
      float hair = exp(-sq(sd * 220.0)) * run * (1.0 - smoothstep(0.0, 0.05, op * run));
      // Splitter fliegen aus dem Spalt
      float N = 46.0, cell = floor(along * N * 0.5);
      float hs = h1(cell * 2.3 + uBangSeed), sg = hs < 0.5 ? -1.0 : 1.0;
      vec2 cp = tg * (cell + 0.5) / (N * 0.5) + n * sg * (op + hs * 0.5 * acc);
      float chip = smoothstep(0.012, 0.003, length(pp - cp)) * step(uBangV.z, h1(cell + 4.4 + uBangSeed)) * run;
      sc += fire * (veins * 0.6 * acc + hair * 0.7 + chip * 1.0) * W * rise;
    } else {
      // Flutwelle: eine Wasserfront rollt immer schneller uebers Bild, Gischtkamm, Tropfen fliegen voraus, dahinter gebrochenes Licht
      vec2 dir = vec2(cos(th0), sin(th0)), pr = vec2(-dir.y, dir.x);
      float x = dot(pp, dir), y = dot(pp, pr);
      float X = -1.35 + 2.9 * acc;
      float wv = (hv(vec2(y * 4.0, t * 0.5 + uBangSeed)) - 0.5) * 0.14 + sin(y * 9.0 + t * 3.0) * 0.012;
      float dx = x - X - wv;
      float behind = smoothstep(0.02, -0.06, dx);
      vec2 wob = (vec2(hv(pp * 6.0 + t * 0.8), hv(pp * 6.0 + 9.0 - t * 0.7)) - 0.5) * 0.05 * smoothstep(-0.9, 0.0, dx);
      vec3 wet = texture2D(uScene, uv + wob * 1.6).rgb * 0.75 + uBangC * 0.1;
      sc = mix(sc, wet, behind * W * rise);
      // Wasserwand: dunkle Senke vor dem Kamm, Licht faellt durch die Welle
      float wall = smoothstep(0.0, 0.12 * uBangW.y, dx) * smoothstep(0.28 * uBangW.y, 0.05, dx);
      sc *= 1.0 - 0.45 * wall * W * rise;
      vec2 cq = mat2(0.8, -0.6, 0.6, 0.8) * pp * 11.0;
      float cau = pow(1.0 - abs(hv(pp * 11.0 + vec2(t * 0.4, -t * 0.3)) * 2.0 - 1.0), 6.0)
                * pow(1.0 - abs(hv(cq + vec2(-t * 0.35, t * 0.25) + 5.0) * 2.0 - 1.0), 3.0) * behind * exp(dx * 2.2);   // Lichtnetz auf dem Grund
      sc += mix(vec3(0.85, 0.95, 1.0), uBangC, 0.4) * cau * 0.6 * W * rise;
      float crest = exp(-sq(dx * 18.0 / uBangW.y)) * (0.6 + 1.0 * hv(vec2(y * 14.0, t * 2.0)));
      float foam = smoothstep(0.55, 0.85, hv(pp * 15.0 + vec2(t * 0.3, 0.0))) * smoothstep(-0.4, 0.0, dx) * behind;
      float N = 80.0, cell = floor((y + 2.0) * N * 0.5);
      float hs = h1(cell * 1.9 + uBangSeed), ph = fract(hs * 7.0 + t * (0.6 + hs));
      vec2 dp = vec2(X + 0.03 + (0.08 + 0.25 * hs) * ph * (0.4 + acc), (cell + 0.5) / (N * 0.5) - 2.0);
      float drop = smoothstep(0.009, 0.002, length(vec2(x, y) - dp)) * (1.0 - ph) * step(uBangV.z, h1(cell + 2.2 + uBangSeed));
      sc += mix(vec3(0.92, 0.96, 1.0), uBangC, 0.35 + 0.4 * (1.0 - uBangW.w)) * (crest * 0.9 + foam * 0.35 + drop * 1.3) * W * rise;
    }
  }
  vec3 col = max(sc, h);
  // Partikel-Ereignisse: viele feine Koerner unterschiedlicher Groesse, in verschiedenen Formen verteilt,
  // tauchen unterschiedlich auf und verfluechtigen sich unterschiedlich (laufen mit in die Spuren)
  vec2 p = (uv - 0.5) * vec2(asp, 1.0);
  for (int i = 0; i < 16; i++) {
    if (float(i) >= uPN) break;
    vec4 q = uP[i];
    vec4 ty = uPT[i];
    float age = q.z;
    float R = q.w * (0.15 + 0.85 * (1.0 - (1.0 - age) * (1.0 - age)));   // schnell auf, dann langsam weiter
    vec2 d = (p - q.xy) / R;
    float rd = length(d);
    if (rd > 2.2) continue;
    float seed = ty.z * 100.0;
    float vanish = ty.y;
    // Verwehen: Koerner treiben mit wachsendem Alter auseinander
    if (vanish > 2.5 && vanish < 3.5) d += vec2(sin(d.y * 4.0 + seed), cos(d.x * 4.0 + seed * 1.7)) * age * age * 0.5;
    float ang = atan(d.y, d.x);
    // Dichte je Form
    float shp = ty.x, dens;
    if (shp < 0.5) dens = exp(-rd * rd * 1.6);
    else if (shp < 1.5) dens = exp(-sq((rd - 1.0) * 3.5));
    else if (shp < 2.5) dens = exp(-sq((fract(ang / 6.2832 * 3.0 + rd * 0.9 + seed) - 0.5) * 5.0)) * smoothstep(1.4, 0.2, rd);
    else if (shp < 3.5) { float a0 = seed * 6.2832; float da = abs(mod(ang - a0 + 3.1416, 6.2832) - 3.1416); dens = exp(-da * da * 4.0) * smoothstep(1.6, 0.1, rd); }
    else { vec2 dir = vec2(cos(seed * 6.2832), sin(seed * 6.2832)); float along = dot(d, dir), across = dot(d, vec2(-dir.y, dir.x)); dens = exp(-across * across * 30.0) * smoothstep(1.5, 0.0, abs(along)); }
    // Koerner in zwei gegeneinander gedrehten Rastern (kein sichtbares Gitter)
    float grain = 0.0;
    for (int L = 0; L < 2; L++) {
      float fl = float(L);
      float g = fl < 0.5 ? 0.11 : 0.067;
      float ra = seed * 2.1 + fl * 1.3;
      vec2 dr = mat2(cos(ra), -sin(ra), sin(ra), cos(ra)) * d * (1.0 - fl * 0.3 * age) + fl * 0.37;   // zweite Kornlage liegt tiefer: Parallaxe
      vec2 cid = floor(dr / g);
      vec2 cst = fract(dr / g) - 0.5;
      float hh = h1(dot(cid, vec2(12.9898, 78.233)) + seed + fl * 31.0);
      float hs = h1(dot(cid, vec2(39.34, 11.71)) + seed * 1.3 + fl * 17.0);
      float present = step(1.0 - ty.w * dens * (fl < 0.5 ? 0.8 : 1.0), hh);
      float big = step(0.95, hs) * (1.0 - fl);                     // wenige grosse, weiche Lichtpunkte
      float rad = mix(0.05 + 0.14 * hs * hs, 0.3, big);             // in Zellen
      vec2 jit = (vec2(h1(hh * 53.1), h1(hh * 91.7)) - 0.5) * max(0.0, 1.0 - 2.0 * rad);
      float born = smoothstep(hh * 0.25, hh * 0.25 + 0.05, age);   // nacheinander aufploppen
      // Verschwinden, immer weich: 0 Ausblenden, 1 Schrumpfen, 2 Funkeln/Aussetzen, 3 Verwehen, 4 von innen aufloesen
      float life = 1.0 - smoothstep(0.55, 1.0, age);
      if (vanish < 0.5) life = (1.0 - age) * (1.0 - age);
      else if (vanish < 1.5) rad *= (1.0 - age);
      else if (vanish < 2.5) life *= step(age * 1.1, h1(hh * 17.0 + floor(age * 12.0)) * 0.6 + 0.4 * (1.0 - age));
      else if (vanish > 3.5) life *= smoothstep(age * 1.6 - 0.2, age * 1.6, rd);
      grain += exp(-sq(length(cst - jit) / max(rad, 0.01)) * 2.5) * present * born * life * mix(0.4 + hs, 0.35, big);
    }
    float life = 1.0 - smoothstep(0.55, 1.0, age);
    float born = smoothstep(0.0, 0.08, age);
    // feiner Dunst des Ereignisses
    float haze = dens * 0.08 * life * born;
    col += uPC[i] * (grain * 1.4 + haze);
  }
  gl_FragColor = vec4(col, 1.0);
}
`;

/* Ausgabe-Pass: Helligkeit, Blackout, Strobe, Helligkeitsdeckel */
SV.PRESENT_SHADER = SV.SHADER_HEAD + `
uniform sampler2D uTex;
uniform float uRain, uRainT, uBg;
// Clip-Hintergrund: Szene liegt per "Screen" ueber dem Clip; der Clip ist abgedunkelt und in die Stimmungsfarben gezogen (Tiefe)
// Der Hintergrund reagiert auf den Vordergrund und die Musik: wird vom Bild davor gebrochen und eingefaerbt,
// atmet mit Pegel und Bass, dreht bei Psychedelik die Farben mit
vec3 bgAt(vec2 uv, vec3 fg){
  vec2 p = (uv - 0.5) * vec2(uRes.x / uRes.y, 1.0);
  p *= 0.92 - 0.03 * uBass;
  p += (fg.rg - fg.gb) * 0.06 + (fg.b - 0.3) * 0.02 * vec2(sin(uTime * 0.3), cos(uTime * 0.27));
  p += uTrip * 0.05 * vec2(sin(p.y * 4.0 + uTime), cos(p.x * 4.0 - uTime * 0.8));
  vec3 c = vid(p);
  float l = luma(c);
  vec3 g = l < 0.5 ? mix(uC0 * 0.3, uC1, l * 2.0) : mix(uC1, uC2, l * 2.0 - 1.0);
  c = mix(c, g, 0.4 + 0.25 * uTrip);
  if (uTrip > 0.01) c = mix(c, hueRot(c, uTime * 0.4 + l * 3.0), uTrip * 0.7);
  // Farbe des Vordergrunds faerbt den Hintergrund mit
  float fl = luma(fg);
  c = mix(c, c * (0.4 + 1.4 * fg / max(fl, 0.05)), clamp(fl * 3.0, 0.0, 0.5));
  return c * uBg * (0.6 + 0.45 * uLevel + 0.3 * uPulse);
}
// 3D-Modi haben harte Kanten: entlang der Kante mitteln (FXAA), damit beim Hochskalieren keine Treppen bleiben
uniform vec3 uEdge;        // 1/Breite, 1/Hoehe des internen Bildes, Staerke
vec3 smoothEdge(vec2 uv, vec3 m){
  vec2 px = uEdge.xy;
  float a = luma(texture2D(uTex, uv + px * vec2(-1.0, -1.0)).rgb), b = luma(texture2D(uTex, uv + px * vec2(1.0, -1.0)).rgb),
        c = luma(texture2D(uTex, uv + px * vec2(-1.0, 1.0)).rgb), d = luma(texture2D(uTex, uv + px).rgb), l = luma(m);
  float lo = min(l, min(min(a, b), min(c, d))), hi = max(l, max(max(a, b), max(c, d)));
  if (hi - lo < max(0.03, hi * 0.1)) return m;
  vec2 dir = vec2((c + d) - (a + b), (a + c) - (b + d));
  float r = max((a + b + c + d) * 0.03, 0.008);
  dir = clamp(dir / (min(abs(dir.x), abs(dir.y)) + r), -6.0, 6.0) * px;
  vec3 A = 0.5 * (texture2D(uTex, uv - dir / 6.0).rgb + texture2D(uTex, uv + dir / 6.0).rgb);
  vec3 B = A * 0.5 + 0.25 * (texture2D(uTex, uv - dir * 0.5).rgb + texture2D(uTex, uv + dir * 0.5).rgb);
  float lb = luma(B);
  return mix(m, lb < lo || lb > hi ? A : B, uEdge.z);
}
vec3 S(vec2 uv){
  vec3 a = texture2D(uTex, uv).rgb;
  if (uEdge.z > 0.01) a = smoothEdge(uv, a);
  if (uBg < 0.001) return a;
  vec3 b = bgAt(uv, a);
  return 1.0 - (1.0 - a) * (1.0 - b);
}
float h21(vec2 p){ p = fract(p * vec2(233.34, 851.73)); p += dot(p, p + 23.45); return fract(p.x * p.y); }
// Laufende Tropfen: je Spalte ein Tropfen, der stockend herunterrennt und eine Spur kleiner Troepfchen hinterlaesst
vec3 runDrops(vec2 uv, float t, float scale){
  vec2 g = uv * scale * vec2(uRes.x / uRes.y, 1.0);
  g.y += h21(vec2(floor(g.x), 7.1)) * 7.0;   // Spalten gegeneinander versetzt
  vec2 cell = vec2(1.0, 2.0);
  vec2 id = floor(g / cell);
  vec2 st = fract(g / cell) - 0.5;
  float n = h21(id);
  float sp = 0.25 + 0.75 * h21(id + 3.1);           // manche rennen schneller
  float ph = fract(t * 0.12 * sp + n);
  float y = ph - sin(ph * 6.2832 * 3.0) / (6.2832 * 3.0);   // stockend: halten, rutschen
  vec2 c = vec2((n - 0.5) * 0.6 + 0.05 * sin(ph * 25.0 + n * 9.0) * (1.0 - ph), 0.45 - y * 0.9);
  vec2 d = (st - c) * vec2(1.0, 0.8);
  float rr = 0.05 + 0.035 * h21(id + 5.3);
  float drop = 1.0 - smoothstep(rr * 0.75, rr, length(d));
  // Spur oberhalb
  float above = smoothstep(-0.02, 0.02, st.y - c.y) * smoothstep(0.5, 0.0, st.y - c.y);
  vec2 ts = vec2(st.x - c.x, fract((st.y) * 8.0) - 0.5);
  float trail = (1.0 - smoothstep(0.02, 0.035, length(ts * vec2(1.0, 0.25)))) * above * (1.0 - ph * 0.5);
  vec2 nrm = d * drop * 6.0 + ts * vec2(1.0, 0.25) * trail * 2.0;
  return vec3(nrm, max(drop, trail * 0.7));
}
// Stehende Troepfchen, die langsam kommen und gehen
vec3 staticDrops(vec2 uv, float t){
  vec2 g = uv * 32.0 * vec2(uRes.x / uRes.y, 1.0);
  vec2 id = floor(g);
  vec2 st = fract(g) - 0.5;
  float n = h21(id);
  vec2 c = (vec2(n, h21(id + 1.7)) - 0.5) * 0.7;
  float life = 0.5 + 0.5 * sin(t * (0.2 + n * 0.5) + n * 6.2832);
  float r = 0.18 * smoothstep(0.6, 1.0, life) * step(0.55, n);
  float m = r > 0.001 ? 1.0 - smoothstep(r * 0.6, r, length(st - c)) : 0.0;
  return vec3((st - c) * m * 3.0, m);
}
void main(){
  vec2 uv = gl_FragCoord.xy / uRes;
  vec3 col;
  if (uRain > 0.001) {
    vec3 d1 = runDrops(uv, uRainT, 3.0);
    vec3 d2 = runDrops(uv * 1.7 + 0.31, uRainT * 1.1, 3.0);
    vec3 d3 = staticDrops(uv, uRainT);
    vec2 n = (d1.xy + d2.xy * 0.7 + d3.xy) * uRain;
    float m = clamp(d1.z + d2.z + d3.z, 0.0, 1.0) * uRain;
    // Scheibe leicht beschlagen: ausserhalb der Tropfen weich und etwas dunkler, in den Tropfen klar und gebrochen
    vec2 px = 2.5 / uRes * uRain;
    vec3 blur = (S(uv + px) + S(uv - px) + S(uv + vec2(px.x, -px.y)) + S(uv + vec2(-px.x, px.y))) * 0.25;
    vec3 clear = S(uv - n * 0.06);
    col = mix(blur * (1.0 - 0.25 * uRain), clear * 1.15 + 0.04 * m, m);
  } else {
    col = S(uv);
  }
  col *= uIntensity;
  col = mix(col, uStrobeCol * uIntensity, uStrobe);
  gl_FragColor = vec4(min(col, vec3(uMaxLum)), 1.0);
}
`;

SV.SHADERS = {
  // Kosmische Drift: Zellmembranen, die aus der Mitte heraustreiben, gespiegelt, feine Fasern, Plasmakern
  cells: `
vec2 h22(vec2 p){ p = vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3))); return fract(sin(p) * 43758.5453); }
// Voronoi: x = Abstand naechster Punkt, y = Abstand zweitnaechster, z = Zell-Zufallswert
vec3 vor(vec2 x){
  vec2 n = floor(x), f = fract(x);
  float d1 = 8.0, d2 = 8.0, id = 0.0;
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
    vec2 g = vec2(float(i), float(j));
    vec2 o = h22(n + g);
    o = 0.5 + 0.38 * sin(uTime * 0.25 + 6.2831 * o);
    float d = length(g + o - f);
    if (d < d1) { d2 = d1; d1 = d; id = hash(n + g); } else if (d < d2) d2 = d;
  }
  return vec3(d1, d2, id);
}
vec3 scene(vec2 uv, vec2 p){
  vec2 m = vec2(abs(p.x), p.y);                      // Spiegelachse senkrecht
  float r = length(m) + 1e-4;
  float a = atan(m.y, m.x);
  float t = uBeatT * 0.06 + uTime * 0.02;
  // log-polar: Zellen wandern gleichmaessig nach aussen und werden dabei groesser
  float lr = log(r);
  vec2 q = vec2(a * 4.2, lr * 4.2 - t * 3.0);
  q += 0.45 * vec2(fbm(q * 0.4 + t), fbm(q * 0.4 - t + 4.0));
  vec3 v1 = vor(q);
  vec3 v2 = vor(q * 2.3 + 7.1);
  float wv = 0.4 + 0.8 * vnoise(q * 0.7 + t);                                // Membran mal kraeftig, mal kaum
  float wall = (1.0 - smoothstep(0.0, 0.035 + 0.03 * uBass, v1.y - v1.x)) * wv;
  float glow = (1.0 - smoothstep(0.0, 0.25, v1.y - v1.x)) * wv * 0.25;
  float wall2 = 1.0 - smoothstep(0.0, 0.05, v2.y - v2.x);
  float inner = smoothstep(0.0, 0.6, v1.x);
  // feine Fasern radial
  float fib = pow(vnoise(vec2(a * 90.0, lr * 2.0 - t * 3.0)), 6.0) * 1.6 + pow(vnoise(vec2(a * 210.0 + 3.0, lr * 4.0 - t * 4.0)), 10.0) * 2.0;
  // Ring-Dichte: Struktur zwischen Kern und Rand am dichtesten
  float band = smoothstep(0.05, 0.25 + 0.1 * uBass, r) * smoothstep(1.4, 0.45, r);
  float core = exp(-r * (9.0 - 4.0 * uBass)) * (0.6 + 1.2 * uLevel + 0.8 * uPulse);
  float eye = exp(-sq((r - 0.06 - 0.03 * uBass) * 60.0));
  vec3 cWall = mix(uC1, uC2, smoothstep(0.6, 0.15, r) * 0.8 + 0.2 * v1.z);
  vec3 col = uC0 * 0.25 * (1.0 - r * 0.5);
  col += mix(uC0, uC1, 0.5) * (1.0 - inner) * 0.35 * band;
  col += cWall * (wall + glow) * band * (0.9 + 0.6 * uMid);
  col += mix(uC1, vec3(1.0), 0.2) * wall2 * band * 0.35;
  col += mix(uC1, uC2, 0.5) * fib * band * (0.4 + 0.8 * uHigh);
  col += mix(uC2, vec3(1.0), 0.45) * core;
  col += uC2 * eye * 0.6;
  return col * (0.85 + 0.3 * uLevel);
}`,

  // Plasmafasern: gespiegelte, verzweigte Lichtfaeden und Adern, die aus einem leuchtenden Kern in den Raum greifen
  fibers: `
float ridge(vec2 p){ float s = 0.0, a = 0.5; for (int i = 0; i < 5; i++) { s += a * (1.0 - abs(vnoise(p) * 2.0 - 1.0)); p = p * 2.07 + vec2(3.1, 1.7); a *= 0.5; } return s; }
vec3 scene(vec2 uv, vec2 p){
  vec2 m = vec2(abs(p.x), abs(p.y) * 0.9 + p.y * 0.1);   // fast vierfach gespiegelt
  float r = length(m) + 1e-4;
  float a = atan(m.y, m.x);
  float t = uBeatT * 0.05 + uTime * 0.015;
  float lr = log(r);
  vec2 q = vec2(a * 1.8, lr * 1.2 - t);
  vec2 w = vec2(fbm(q * 1.3 + t * 0.5), fbm(q * 1.3 - t * 0.4 + 5.0));
  float rg = ridge(q * 2.2 + w * 1.6);
  float lines = pow(rg, 7.0) * 2.6;                      // duenne helle Faeden
  float veins = pow(ridge(q * 4.5 + w * 2.5 + 9.0), 10.0) * 1.8;
  float cloud = fbm(q * 1.5 + w * 2.0);
  float reach = smoothstep(0.02, 0.18, r) * smoothstep(1.3 + 0.3 * uLevel, 0.2, r);
  float core = exp(-r * (7.0 - 3.0 * uBass)) * (0.7 + uLevel + 0.8 * uPulse);
  vec3 col = uC0 * 0.3 + mix(uC0, uC1, cloud) * cloud * 0.45 * reach;
  col += mix(uC1, uC2, pow(rg, 3.0)) * lines * reach * (0.8 + 0.7 * uMid);
  col += mix(uC2, vec3(1.0), 0.3) * veins * reach * (0.5 + 0.8 * uHigh);
  col += mix(uC2, vec3(1.0), 0.5) * core;
  return col;
}`,

  // Tuell: ein Projektor leuchtet durch hintereinander haengende Stoffbahnen. Auf jeder Bahn steht dasselbe Bild, je nach
  // Abstand groesser und spaeter, dazwischen haengt der Lichtkegel im Dunst.
  veil: `
float fig(vec2 q, float t){                                   // projiziertes Bild: harte, fliessende Flecken und feine Linien
  vec2 w = vec2(vnoise(q * 1.6 + t * 0.35), vnoise(q * 1.6 - t * 0.3 + 5.0)) - 0.5;
  // gedrehte Oktaven, damit das Rauschraster keine rechteckigen Flecken zeichnet
  vec2 a = mat2(0.80, 0.60, -0.60, 0.80) * q, b = mat2(0.28, 0.96, -0.96, 0.28) * q;
  vec2 k = vec2(vnoise(b * 6.0 + 2.0), vnoise(a * 6.0 + 7.0)) - 0.5;
  float big = vnoise(a * 2.6 + w * 2.8 + k * 0.8 + vec2(t * 0.25, 0.0)), mid = vnoise(b * 7.0 + w * 5.0 + k * 1.6 + 3.0), fine = vnoise(a * 19.0 + k * 5.0);
  float n = 0.50 * big + 0.30 * mid + 0.20 * fine;
  float l = 1.0 - abs(2.0 * vnoise(b * vec2(4.6, 1.5) + w * 3.0 + k * 0.6 + 9.0) - 1.0);
  return smoothstep(0.49, 0.57, n) * (0.55 + 0.6 * fine) + 0.8 * smoothstep(0.92, 1.0, l);
}
vec3 scene(vec2 uv, vec2 p){
  float t = uTime * 0.3, asp = uRes.x / uRes.y;
  vec2 s = vec2(0.40 * asp * sin(t * 0.21 + 1.2), 0.10 * sin(t * 0.17));       // Projektor wandert langsam hinter dem Stoff
  vec2 d = p - s;
  float r = length(d), a = atan(d.y, d.x);
  vec2 ca = d / (r + 1e-3);
  vec3 col = uC0 * 0.05;
  for (int i = 0; i < 6; i++) {
    float fi = float(i), h = hash(vec2(fi, 3.7)), h2 = hash(vec2(fi, 8.1));
    float z = 0.45 + fi * 0.33;                                // Abstand zum Projektor: vorne steht die fernste, groesste Projektion
    float sway = 0.05 * sin(t * (0.5 + 0.3 * h) + fi * 2.0) * (0.5 + 0.5 * uv.y);
    float cx = (fract(h * 3.0 + fi * 0.382 + t * 0.012 * (h2 - 0.5)) - 0.5) * asp * 1.15, hw = 0.20 + 0.24 * h2;
    float x = p.x + sway - cx + 0.045 * (vnoise(vec2(p.y * 2.0, fi + t * 0.3)) - 0.5);
    float cloth = smoothstep(hw, hw - 0.006, abs(x));
    float hem = exp(-sq((abs(x) - hw + 0.004) * 260.0));
    // Falten: senkrecht, unten weiter, wehen leicht
    float fx = x * (24.0 + 20.0 * h) * (1.0 + 0.25 * p.y) + 4.5 * vnoise(vec2(x * 6.0, p.y * 1.3 - t * 0.5 + fi * 7.0));
    float fold = 0.5 + 0.5 * sin(fx), crease = pow(fold, 5.0) * (0.35 + 0.9 * vnoise(vec2(fx * 0.16, fi * 3.0)));
    vec2 q = d / z + vec2(0.05 * (fold - 0.5), 0.0);           // Falten verziehen das Bild
    float lit = fig(q * 1.5, t - fi * 0.35) ;
    float cone = smoothstep(1.25 + 0.3 * uLevel, 0.15, length(q * vec2(0.8, 1.15)));
    float weave = 0.86 + 0.14 * sin(p.x * uRes.y * 0.9) * sin(p.y * uRes.y * 0.9);
    vec3 tone = mix(uC1, uC2, clamp(0.15 + fi * 0.13 + 0.35 * lit, 0.0, 1.0));
    vec3 c = tone * lit * cone * (0.34 + 0.34 * fold + 0.55 * crease) * weave * (0.55 + 0.5 * uLevel + 0.35 * uBass);
    c += tone * (0.05 + 0.10 * crease) * cone + tone * hem * cone * 0.55;
    c += vec3(1.0) * lit * crease * cone * 0.22;
    col = col * (1.0 - 0.38 * cloth) + c * cloth * 0.85;
  }
  // Lichtkegel im Dunst: Strahlen tragen das Bild vom Projektor in den Raum
  float beam = fig(ca * 0.85 + vec2(0.0, t * 0.12), t) * 0.6 + pow(vnoise(ca * 9.0 + t * 0.2), 3.0) * 1.1;
  float dust = 0.55 + 0.75 * vnoise(p * 3.0 + vec2(t * 0.4, -t * 0.25));
  col += mix(uC1, uC2, 0.35) * beam * dust * exp(-r * 2.1) * (0.45 + 0.5 * uLevel + 0.25 * uPulse);
  col += mix(uC2, vec3(1.0), 0.6) * (exp(-r * 26.0) * 1.3 + exp(-r * 8.0) * 0.30) * (0.8 + 0.35 * uBass);
  return col;
}`,

  // Zeichenraum: Vorhaenge aus leuchtenden Zeichen schweben auf einen zu, dahinter ein Licht, das zwischen ihnen hindurchstrahlt
  glyphs: `
float bits(float id){                                         // 3 x 5 Punkte je Zeichen, als Zahl gepackt
  if (id < 4.0) return id < 1.0 ? 31599.0 : id < 2.0 ? 11415.0 : id < 3.0 ? 29671.0 : 31183.0;   // 0 1 2 3
  if (id < 8.0) return id < 5.0 ? 23497.0 : id < 6.0 ? 31183.0 : id < 7.0 ? 31727.0 : 29257.0;
  if (id < 12.0) return id < 9.0 ? 11245.0 : id < 10.0 ? 23213.0 : id < 11.0 ? 23421.0 : 5268.0; // A X H /
  if (id < 16.0) return id < 13.0 ? 29847.0 : id < 14.0 ? 24429.0 : id < 15.0 ? 29842.0 : 1488.0;
  return id < 17.0 ? 31207.0 : id < 18.0 ? 448.0 : id < 19.0 ? 1040.0 : 27556.0;
}
float glyph(vec2 f, float id, float soft){
  vec2 g = (f - vec2(0.18, 0.12)) / vec2(0.64, 0.76) * vec2(3.0, 5.0);
  if (g.x < 0.0 || g.y < 0.0 || g.x >= 3.0 || g.y >= 5.0) return 0.0;
  vec2 c = floor(g), k = abs(fract(g) - 0.5);
  float b = mod(floor(bits(id) / exp2(c.y * 3.0 + 2.0 - c.x) + 0.001), 2.0);
  return b * smoothstep(0.5 + soft, 0.40 - soft, max(k.x, k.y));
}
vec3 scene(vec2 uv, vec2 p){
  float t = uTime * 0.16;
  vec2 s = vec2(0.22 * sin(t * 0.5), 0.09 * sin(t * 0.37 + 1.0));
  vec2 d = p - s;
  float r = length(d);
  vec2 ca = d / (r + 1e-3);
  vec3 col = uC0 * 0.10 * exp(-r * 1.5);
  // Strahlen: feine und breite, atmen mit der Musik
  float ray = pow(vnoise(ca * 13.0 + t * 1.3), 4.0) * 2.0 + pow(vnoise(ca * 34.0 - t * 1.1), 5.0) * 1.8 + 0.35 * vnoise(ca * 4.0 + t);
  float haze = 0.6 + 0.6 * vnoise(p * 2.6 + t);
  col += mix(uC2, vec3(1.0), 0.35) * ray * exp(-r * (3.4 - 1.2 * uLevel)) * haze * (0.55 + 0.5 * uLevel + 0.25 * uPulse);
  col += vec3(1.0) * exp(-r * 30.0) * 1.2 + mix(uC2, vec3(1.0), 0.5) * exp(-r * 9.0) * (0.4 + 0.4 * uBass);
  for (int i = 0; i < 6; i++) {
    float fi = float(i);
    float k = fract(fi / 6.0 + t * 0.32), id0 = floor(fi / 6.0 + t * 0.32) + fi * 17.0;
    float z = mix(3.6, 0.32, k * k * 0.45 + k * 0.55);          // kommt langsam und wird schneller
    vec2 q = d * z + s * 0.6;
    float bend = 0.10 * sin(q.x * 2.0 + t * 2.0 + fi);          // der Vorhang haengt nicht ganz glatt
    vec2 g = (q + vec2(hash(vec2(id0, 1.0)), bend)) * vec2(15.0, 10.0);
    vec2 c = floor(g), f = fract(g);
    float px = uRes.y / (10.0 * z);                              // Hoehe eines Zeichens in Bildpunkten
    float colh = hash(vec2(c.x, id0));
    float fall = fract(c.y * 0.045 + uTime * (0.05 + 0.12 * colh) + colh * 7.0);     // Spalten laufen verschieden schnell
    float on = smoothstep(0.15, 1.0, fall) * step(0.36, colh) * step(0.18, hash(c + id0));
    float ch = floor(hash(c * 1.7 + id0 + floor(uTime * (0.25 + 1.2 * hash(c.yx + id0)))) * 19.99);
    float gl = glyph(f, ch, clamp(1.6 / px, 0.02, 0.3));
    float back = exp(-length(d) * (1.9 - 0.6 * uLevel));         // von hinten beleuchtet: nahe am Licht am hellsten
    float fade = smoothstep(0.0, 0.25, k) * smoothstep(1.0, 0.78, k) * smoothstep(5.0, 10.0, px);
    vec3 tone = mix(mix(uC1, uC2, colh), vec3(1.0), 0.75 * back + 0.25 * step(0.96, fall));
    col += tone * gl * on * fade * (0.22 + 1.5 * back) * (0.75 + 0.5 * uMid + 0.5 * uHigh * step(0.8, colh));
  }
  return col;
}`,

  // Daemmerung: Licht am Horizont, Glutwolken, Baeume, Spiegelung. Zum Rand hin loest sich die Landschaft in schwebende Splitter
  dusk: `
float tree(vec2 q, float sd, float wind){                     // Baum aus gespiegelten, immer kuerzeren Aesten
  float l = 0.30, d = 9.0, w = 0.014;
  q += 0.030 * (vec2(vnoise(q * 9.0 + sd), vnoise(q * 9.0 - sd + 4.0)) - 0.5) * smoothstep(0.02, 0.2, q.y) * 2.0;   // knorrig statt gerade
  q.x += wind * q.y * q.y;
  for (int i = 0; i < 7; i++) {
    float y = clamp(q.y, 0.0, l);
    d = min(d, length(q - vec2(0.0, y)) - w * (1.0 - 0.35 * y / l));
    q.y -= l * (0.80 + 0.12 * sin(sd + float(i) * 1.7));
    float an = 0.46 + 0.17 * sin(sd * 2.0 + float(i) * 2.3) + wind * 0.4;
    if (q.x < 0.0) an *= 1.22;                                  // nicht ganz symmetrisch
    q.x = abs(q.x);
    q = rot(-an) * q;
    l *= 0.74; w *= 0.66;
  }
  return d;
}
vec3 sky(vec2 p, vec2 sun, float t){
  float h = max(p.y, 0.0);
  vec2 d = (p - sun) * vec2(0.62, 1.0);
  float r = length(d);
  vec3 c = mix(uC1 * 0.55, uC0 * 0.35, smoothstep(0.0, 0.55, h));
  c += mix(uC2, vec3(1.0), 0.45) * exp(-r * (5.5 - 1.6 * uLevel)) * (0.95 + 0.45 * uBass);
  // Wolken ziehen ueber den Horizont, perspektivisch gestaucht, von unten angeleuchtet
  vec2 q = vec2(p.x * 1.5 / (0.50 + h), p.y * 1.3 / (0.20 + h));
  q.x += t * 0.35;
  float w = fbm(q * 1.1 + t * 0.1);
  float n = fbm(q * vec2(1.6, 2.6) + w * 1.6), n2 = fbm(q * vec2(1.6, 2.6) + w * 1.6 + vec2(0.0, 0.22));
  float m = smoothstep(0.38, 0.56, n) * smoothstep(0.0, 0.10, h) * smoothstep(0.70, 0.30, h);
  float under = clamp((n - n2) * 4.5 + 0.25, 0.0, 1.0);
  vec3 cl = mix(uC0 * 0.5 + uC1 * 0.35, uC1 * 1.1 + uC2 * 0.35, under);
  cl += (uC2 * 0.8 + vec3(0.5, 0.18, 0.02)) * pow(under, 3.0) * exp(-r * 1.6) * (0.8 + 0.7 * uMid);
  c = mix(c, cl, m * 0.92);
  return c;
}
vec3 land(vec2 p, float t){
  float hz = -0.09;
  vec2 q = p - vec2(0.0, hz);
  vec2 sun = vec2(0.24 * sin(t * 0.13 - 0.6), 0.035);
  float up = step(0.0, q.y);
  // Wasser spiegelt den Himmel in zitternden Streifen
  float dep = 0.04 / (abs(q.y) + 0.02);
  float rip = vnoise(vec2(q.x * 5.0 * dep + t, q.y * 90.0 + t * 3.0)) - 0.5;
  vec2 m = vec2(q.x + (1.0 - up) * rip * (0.02 + 0.16 * abs(q.y)), abs(q.y) * (1.0 + (1.0 - up) * (0.5 + rip * 0.7)));
  vec3 c = sky(m, sun, t);
  float glint = smoothstep(0.22, 0.42, vnoise(vec2(q.x * 7.0 * dep + 3.0 * rip, q.y * 60.0 - t * 1.5)) - 0.35 * abs(q.x - sun.x));
  c = mix(c * 0.62 + mix(uC1, vec3(1.0), 0.45) * glint * exp(-abs(q.x - sun.x) * 2.2) * 0.75, c, up);
  // Baeume am Ufer, ihr Spiegelbild im Wasser
  float wind = 0.10 * sin(t * 1.1) + 0.05 * sin(t * 2.7), px = 1.4 / uRes.y, tr = 9.0;
  tr = min(tr, tree(m - vec2(0.50, 0.0), 1.0, wind));
  tr = min(tr, tree((m - vec2(-0.62, 0.0)) * 1.35, 4.2, wind * 0.8) / 1.35);
  tr = min(tr, tree((m - vec2(0.77, 0.0)) * 1.75, 2.6, wind * 1.1) / 1.75);
  float shore = m.y - 0.022 * vnoise(vec2(q.x * 9.0, 2.0)) - 0.016 * vnoise(vec2(q.x * 34.0, 5.0)) * smoothstep(0.1, 0.5, abs(q.x));
  tr = min(tr, shore);
  float dark = smoothstep(px, -px, tr) * mix(0.55, 0.96, up);
  c = mix(c, uC0 * 0.05 + uC1 * 0.02, dark);
  c += mix(uC2, vec3(1.0), 0.4) * exp(-max(tr, 0.0) * 160.0) * (1.0 - dark) * exp(-length((m - sun) * vec2(0.8, 1.0)) * 4.0) * 0.45;    // Gegenlicht um die Aeste
  return c;
}
vec2 h22(vec2 p){ p = vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3))); return fract(sin(p) * 43758.5453); }
vec3 scene(vec2 uv, vec2 p){
  float t = uTime * 0.35;
  // Splitter: jede Scherbe traegt ihr Stueck der Landschaft und treibt nach aussen
  vec2 g = p * 15.0, n = floor(g), f = fract(g), id = vec2(0.0);
  float d1 = 8.0, d2 = 8.0;
  vec2 cen = vec2(0.0);
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
    vec2 o = vec2(float(i), float(j)), h = h22(n + o);
    float d = length(o + h - f);
    if (d < d1) { d2 = d1; d1 = d; id = n + o; cen = (n + o + h) / 15.0; } else if (d < d2) d2 = d;
  }
  float hi = hash(id + 0.5);
  // die Bruchkante wandert als Rauschfeld: mal broeckelt es rechts, mal oben, die Mitte bleibt heil
  float edge = length(cen * vec2(0.55, 0.85)) + 0.62 * (0.65 * vnoise(cen * 2.1 + vec2(t * 0.10, 4.0)) + 0.35 * vnoise(cen * 6.0 - t * 0.08) - 0.5);
  float br = smoothstep(0.38, 0.86, edge + 0.10 * uLevel + 0.05 * uBass);      // Bruch: innen heil, aussen lose
  vec2 out1 = cen / (length(cen) + 1e-3);
  float an = br * (hi - 0.5) * 1.5 * sin(t * 0.5 + hi * 6.0);
  vec2 q = cen + rot(an) * (p - cen) * (1.0 + 0.6 * br) - out1 * br * (0.03 + 0.16 * hi);
  vec3 c = land(q, t);
  float gap = (d2 - d1) - br * (0.95 * hi * br + 0.25 * br);
  float keep = mix(1.0, smoothstep(0.0, 0.035, gap), smoothstep(0.10, 0.45, br));
  float rim = exp(-sq((gap - 0.03) * 30.0)) * smoothstep(0.25, 0.6, br);
  vec3 deep = uC0 * 0.22 + uC1 * 0.05 * vnoise(p * 3.0 + t * 0.2);              // hinter den Splittern: Nacht, kein schwarzes Loch
  c = mix(deep, c * (1.0 + 0.25 * br * (hi - 0.3)), keep) + mix(uC1, uC2, hi) * rim * 0.16 * (0.5 + 0.7 * uHigh);
  return c + uC0 * 0.05;
}`,

  // Lichtfaeden: gleissender Kern hinter Gewebe. Waagerechte Faeden laufen ueber mehrere Bahnen und springen an jeder Kante,
  // jeder Faden schwingt mit einem Frequenzband wie eine Saite
  threads: `
vec3 scene(vec2 uv, vec2 p){
  float t = uTime * 0.3, px = 1.0 / uRes.y;
  vec2 s = vec2(0.30 * sin(t * 0.19 + 0.5), 0.06 * sin(t * 0.27));
  vec2 d = p - s;
  float r = length(d);
  vec2 ca = d / (r + 1e-3);
  // Bahnen: senkrechte Streifen, jede verschiebt und streckt, was hinter ihr liegt
  float bx = p.x * 1.7 + 0.25 * sin(t * 0.13) + 0.03 * sin(p.y * 3.0 + t * 0.6);
  float bi = floor(bx), bf = fract(bx) - (0.15 + 0.3 * hash(vec2(bi, 2.0)));
  bi += step(0.0, bf) * 0.5;
  float bh = hash(vec2(bi, 5.0)), be = exp(-abs(bf) * 90.0);
  float shade = 0.5 + 0.5 * vnoise(vec2(bi * 3.0, t * 0.25));
  vec3 col = uC0 * 0.10 + mix(uC0, uC1, 0.5) * 0.55 * shade * shade * exp(-r * 1.3);
  col += mix(uC1, vec3(1.0), 0.3) * be * 0.10 * exp(-r * 1.4);
  float near = exp(-r * (2.1 - 0.7 * uLevel));                // wie viel Licht vom Kern hier ankommt
  float yy = p.y - s.y;
  float yq = yy + (bh - 0.5) * 0.045 + (hash(vec2(bi, 9.0)) - 0.5) * 0.10 * d.x;      // Versatz und Neigung je Bahn
  for (int i = 0; i < 16; i++) {
    float fi = float(i), sp = uSpec[i];
    float side = mod(fi, 2.0) * 2.0 - 1.0, k = floor(fi * 0.5) + 0.5;
    float h = hash(vec2(fi, bi)), h1 = hash(vec2(fi, 4.0));
    float y0 = side * (0.035 * k + 0.0062 * k * k) + 0.012 * (h1 - 0.5);   // nahe am Kern dichter
    float loose = smoothstep(0.62, 0.95, h);                    // auf manchen Bahnen haengt der Faden locker
    float x = p.x * 2.2 + h * 9.0;
    float y = y0 * (1.0 + 0.10 * sin(t * 0.4 + d.x * 1.2)) + loose * 0.035 * (vnoise(vec2(x * 1.6 + t * 0.7, fi)) - 0.5) * 2.0;
    y += sp * (0.010 + 0.022 * loose) * sin(p.x * (9.0 + fi) + uTime * (2.0 + 0.35 * fi)) * smoothstep(0.02, 0.35, abs(d.x));
    float dy = abs(yq - y), wd = 0.0014 + 0.0030 * h1 * h1 + 0.0026 * loose;
    float ln = smoothstep(wd + px * 1.2, wd * 0.3, dy);
    float gap = step(0.10, hash(vec2(fi * 3.0, bi + 2.0)));      // nicht jede Bahn zeigt jeden Faden
    float twist = 0.45 + 0.9 * vnoise(vec2(p.x * 38.0, fi * 5.0 + bi));   // Garn ist nie gleich dick
    vec3 tone = mix(mix(uC1, uC2, h1), vec3(1.0), 0.65 * near + 0.15);
    col += tone * (ln * twist * (0.30 + 1.25 * near) + exp(-dy * 95.0) * 0.12 * near) * gap * (0.6 + 0.9 * sp);
  }
  // Gewebe: Falten, in denen die Maschen einzeln aufblitzen
  float fold = vnoise(vec2(p.x * 1.1 + t * 0.25, p.y * 3.2 + 0.9 * sin(p.x * 1.9 + t * 0.4) + bi));
  float patch1 = smoothstep(0.50, 0.78, fold) * smoothstep(0.10, 0.35, r);
  float cell = min(170.0, uRes.y / 5.0);                       // Masche nie kleiner als 5 Bildpunkte, sonst flimmert sie
  vec2 mg = rot(0.10 + 0.5 * (bh - 0.5) * 0.3) * p * vec2(cell * 0.62, cell), mc = floor(mg), mf = abs(fract(mg) - 0.5);
  float mh = hash(mc), tw = 0.5 + 0.5 * sin(uTime * (0.8 + 1.6 * mh) + mh * 40.0);
  float dotm = smoothstep(0.46, 0.18, mf.x) * smoothstep(0.42, 0.12, mf.y);
  vec3 gl = mix(vec3(1.0), spectrum(mh + p.x * 2.0), 0.35);
  col += gl * dotm * patch1 * (0.16 + 1.5 * pow(tw, 5.0) * step(0.3, mh)) * (0.42 + 1.3 * near) * (0.55 + 0.9 * uHigh);
  col += mix(uC1, uC2, 0.5) * patch1 * 0.20 * (0.35 + near);
  // Kern mit Strahlen, waagerecht gezogen wie durch Gewebe gebeugt
  float ray = pow(vnoise(ca * vec2(5.0, 16.0) + t * 0.5), 3.0);
  col += mix(uC2, vec3(1.0), 0.35) * ray * exp(-r * 3.4) * (0.7 + 0.5 * uLevel);
  float cr = length(d * vec2(0.85, 1.0));
  col += vec3(1.0, 0.98, 0.94) * exp(-sq(cr * (25.0 - 6.0 * uBass))) * 1.5 + mix(uC2, vec3(1.0), 0.5) * exp(-cr * 8.5) * (0.55 + 0.3 * uBass + 0.12 * uPulse);
  col += mix(uC2, vec3(1.0), 0.3) * exp(-abs(d.y) * 60.0) * exp(-abs(d.x) * 2.2) * 0.35;
  return col;
}`,

  // Vorbild: Hand vor einem Scheinwerfer, Regenbogen-Strahlen faechern zwischen den Fingern auf
  prism: `
float segD(vec2 q, vec2 a, vec2 b){ vec2 pa = q - a, ba = b - a; float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0); return length(pa - ba * h); }
// Schattenformen, alle 8 Takte morphend: 0 Hand/Finger, 1 Aeste, 2 Kugeln, 3 Halme, 4 Ring mit Luecken, 5 Wellenband
float shapeD(vec2 q, float id){
  float t = uTime * 0.25, bt = uBeatT;
  float d = 9.0;
  if (id < 0.5) {
    vec2 base = vec2(0.04 * sin(t * 0.5), -0.42 + 0.03 * sin(bt * 0.3927));
    d = length((q - base) * vec2(1.0, 0.85)) - 0.2;
    for (int i = 0; i < 5; i++) {
      float fi = float(i) - 2.0;
      float ang = fi * 0.36 + 0.1 * sin(bt * 0.19635 * (1.0 + 0.13 * fi) + fi) * (0.4 + uSway) + 0.05 * uMid * sin(uTime + fi);
      vec2 root = base + vec2(fi * 0.06, 0.08);
      d = min(d, segD(q, root, root + (0.62 + 0.1 * cos(fi * 1.1)) * vec2(sin(ang), cos(ang))) - (0.05 - 0.007 * abs(fi)));
    }
  } else if (id < 1.5) {
    vec2 r0 = vec2(0.0, -0.75);
    vec2 r1 = r0 + vec2(0.05 * sin(bt * 0.0982), 0.5);
    d = segD(q, r0, r1) - 0.05;
    for (int i = 0; i < 4; i++) {
      float fi = float(i);
      float sgn = mod(fi, 2.0) < 0.5 ? -1.0 : 1.0;
      float ang = sgn * (0.5 + 0.15 * fi) + 0.08 * sin(bt * 0.19635 + fi);
      vec2 a = mix(r0, r1, 0.45 + 0.15 * fi);
      vec2 b = a + (0.35 + 0.08 * fi) * vec2(sin(ang), cos(ang));
      d = min(d, segD(q, a, b) - 0.025);
      vec2 c = b + 0.18 * vec2(sin(ang + sgn * 0.6), cos(ang + sgn * 0.6));
      d = min(d, segD(q, b, c) - 0.013);
    }
  } else if (id < 2.5) {
    for (int i = 0; i < 6; i++) {
      float fi = float(i);
      vec2 c = vec2(0.75 * sin(t * (0.21 + 0.05 * fi) + fi * 1.7), 0.4 * sin(t * (0.17 + 0.04 * fi) + fi * 2.9));
      d = min(d, length(q - c) - (0.06 + 0.05 * hash(vec2(fi, 3.0)) + 0.03 * uPulse));
    }
  } else if (id < 3.5) {
    for (int i = 0; i < 7; i++) {
      float fi = float(i) - 3.0;
      float x0 = fi * 0.23;
      float sw = 0.12 * sin(bt * 0.19635 + fi * 0.8) * (0.5 + uSway);
      d = min(d, segD(q, vec2(x0, -0.8), vec2(x0 + sw, 0.05 + 0.15 * sin(fi * 2.3))) - 0.02);
    }
  } else if (id < 4.5) {
    float r = length(q), a = atan(q.y, q.x) + bt * 0.0491;
    // Ring mit fuenf Luecken, durch die das Licht faechert
    float seg = abs(fract(a * 5.0 / 6.2832 + 0.3 * sin(bt * 0.0982)) - 0.5) * 6.2832 / 5.0 * r;
    d = max(abs(r - 0.32 - 0.03 * uBass) - 0.05, 0.05 - seg);
    d = min(d, length(q) - 0.12);
  } else {
    float y = -0.15 + 0.12 * sin(q.x * 3.0 + bt * 0.3927) + 0.05 * sin(q.x * 7.0 - t);
    d = abs(q.y - y) - 0.06 - 0.03 * sin(q.x * 5.0 + bt * 0.19635);
  }
  return d;
}
float occD(vec2 q){
  float d = shapeD(q, uShape.x);
  if (uShape.z > 0.001) d = mix(d, shapeD(q, uShape.y), smoothstep(0.0, 1.0, uShape.z));
  return d;
}
float occ(vec2 q){ return smoothstep(0.01, -0.01, occD(q)); }
vec3 scene(vec2 uv, vec2 p){
  float t = uTime * 0.12;
  // Lichtquelle hinter der Handflaeche
  vec2 src = vec2(0.04 * sin(t * 0.7), -0.2 + 0.04 * cos(t * 0.5));
  vec2 d = p - src;
  float r = length(d);
  float ang = atan(d.y, d.x);
  float spread = 2.2 - 0.8 * uBass - 0.4 * uPulse;
  // Strahlen: vom Pixel zur Quelle marschieren, sichtbares Licht aufsummieren
  float lit = 0.0, wsum = 0.0;
  const int N = 40;
  for (int i = 0; i < N; i++) {
    float k = (float(i) + 0.5) / float(N);
    vec2 q = src + d * k;
    float e = exp(-length(q - src) * spread);
    lit += e * (1.0 - occ(q));
    wsum += e;
  }
  lit /= wsum;
  // feine Staubstreifen im Licht
  float streak = 0.45 + 0.55 * vnoise(vec2(ang * 26.0, t * 1.5)) * (0.6 + 0.4 * vnoise(vec2(ang * 6.0 - t, 2.0)));
  float beam = pow(lit, 1.6) * streak * exp(-r * 0.55);
  // Prisma: Farbe nach Winkel, teils Spektrum, teils Stimmungsfarbe, zur Mitte hin weiss
  vec3 tint = mix(spectrum(ang * 0.3 + t * 0.12), pal(ang * 0.25 + uTime * 0.01), 0.4);
  tint = mix(tint, vec3(1.0), 0.55 * exp(-r * 2.2));
  float haze = fbm(p * 2.2 + vec2(t, -t * 0.6));
  vec3 col = uC0 * 0.06 * haze;
  col += tint * beam * (1.3 + 1.0 * uLevel + 0.6 * uPulse) * (0.55 + 0.8 * haze);
  // Silhouette mit hauchduenner Lichtkante
  float dd = occD(p);
  float o = smoothstep(0.01, -0.01, dd);
  col *= 1.0 - 0.96 * o;
  col += tint * exp(-abs(dd) * 120.0) * lit * 0.25;
  return col;
}`,

  // Clip: helle Stellen des Videos strahlen von einer Lichtmitte aus, dunkle Stellen werfen Schatten
  cliprays: `
vec3 scene(vec2 uv, vec2 p){
  float t = uTime * 0.12;
  vec2 src = vec2(0.25 * sin(t * 0.5), 0.15 * cos(t * 0.4));
  vec2 d = p - src;
  vec3 acc = vec3(0.0);
  float w = 1.0;
  const int N = 32;
  float spread = 0.55 + 0.25 * uBass + 0.2 * uPulse;
  for (int i = 0; i < N; i++) {
    float k = float(i) / float(N);
    vec3 c = vid(p - d * k * spread);
    float l = luma(c);
    acc += c * smoothstep(0.35, 0.95, l) * w;
    w *= 0.95;
  }
  acc /= float(N) * 0.4;
  vec3 base = vid(p);
  float lb = luma(base);
  float ang = atan(d.y, d.x);
  vec3 tint = mix(spectrum(ang * 0.3 + t * 0.2), pal(lb + uTime * 0.01), 0.5);
  vec3 col = base * (0.25 + 0.25 * uLevel) + mix(uC0, uC1, lb) * 0.15;
  col += acc * mix(vec3(1.0), tint, 0.7) * (0.9 + 0.8 * uLevel + 0.5 * uPulse);
  return col;
}`,

  // Clip: Helligkeit wird auf die Stimmungspalette abgebildet, Nebeltextur und wandernde Konturlinien
  clipmap: `
vec3 scene(vec2 uv, vec2 p){
  float t = uTime * 0.08;
  vec2 warp = vec2(fbm(p * 2.0 + t), fbm(p * 2.0 - t + 5.0)) - 0.5;
  vec2 q = p + warp * (0.03 + 0.06 * uBass + 0.05 * uTrip);
  float l = luma(vid(q));
  l = smoothstep(0.03, 0.97, l);
  vec3 g = l < 0.5 ? mix(uC0 * 0.25, uC1, l * 2.0) : mix(uC1, uC2, l * 2.0 - 1.0);
  float tex = fbm(p * 3.0 + warp * 2.0 + vec2(t, -t));
  vec3 col = g * (0.65 + 0.6 * tex);
  float band = pow(0.5 + 0.5 * sin(l * 22.0 - uTime * 1.2), 10.0);
  col += uC2 * band * (0.12 + 0.3 * uMid);
  col += mix(uC2, vec3(1.0), 0.4) * smoothstep(0.8, 1.0, l) * (0.15 + 0.5 * uPulse);
  return col * (0.8 + 0.4 * uLevel);
}`,

  // Clip: nur Umrisse (Kantenfilter), leuchtend in den Stimmungsfarben
  clipedge: `
vec3 scene(vec2 uv, vec2 p){
  float e = (1.5 + 1.5 * uPulse) / uRes.y;
  float l = luma(vid(p));
  float lx = luma(vid(p + vec2(e, 0.0))) - luma(vid(p - vec2(e, 0.0)));
  float ly = luma(vid(p + vec2(0.0, e))) - luma(vid(p - vec2(0.0, e)));
  float g = clamp(length(vec2(lx, ly)) * (5.0 + 4.0 * uHigh), 0.0, 1.0);
  g = smoothstep(0.08, 0.7, g);
  vec3 c = pal(l * 1.3 + uTime * 0.02 + length(p) * 0.3);
  vec3 col = uC0 * 0.12 + mix(uC0, uC1, l) * l * 0.12;
  col += mix(c, vec3(1.0), g * g * 0.3) * g * (1.1 + 0.8 * uLevel + 0.6 * uPulse);
  return col;
}`,

  // Clip: stark verwirbelt, Farbkanaele getrennt, schillernd wie ein Oelfilm
  clipmelt: `
vec3 scene(vec2 uv, vec2 p){
  float t = uTime * 0.05;
  vec2 q = p * 1.4;
  vec2 w1 = vec2(fbm(q + t), fbm(q + vec2(5.2, 1.3) - t));
  vec2 w2 = vec2(fbm(q + 2.0 * w1 + vec2(1.7, 9.2)), fbm(q + 2.0 * w1 + vec2(8.3, 2.8)));
  vec2 off = (w2 - 0.5) * (0.12 + 0.12 * uSway + 0.1 * uBass + 0.15 * uTrip);
  float ca = 0.006 + 0.01 * uLevel;
  vec2 dir = normalize(w2 - 0.5 + 1e-4);
  vec3 c = vec3(vid(p + off + dir * ca).r, vid(p + off).g, vid(p + off - dir * ca).b);
  float l = luma(c);
  vec3 irid = spectrum(l * 1.6 + w2.x * 0.8 + uTime * 0.02);
  vec3 col = mix(c, mix(irid, pal(l + w1.y), 0.45) * (0.3 + 1.1 * l), 0.6);
  return col * (0.85 + 0.35 * uLevel + 0.25 * uPulse);
}`,
  fog: `
vec3 scene(vec2 uv, vec2 p){
  float t = uTime * 0.05;
  vec2 q = p * 1.2;
  vec2 w1 = vec2(fbm(q + vec2(t, 0.0)), fbm(q + vec2(3.1, 1.7) - t));
  vec2 w2 = vec2(fbm(q + 2.0 * w1 + vec2(1.7, 9.2) + t * 0.7), fbm(q + 2.0 * w1 + vec2(8.3, 2.8) - t * 0.5));
  float d = fbm(q + 2.5 * w2);
  float dens = smoothstep(0.2, 0.9, d);
  // zwei farbige Lichtquellen, die durch den Nebel wandern
  vec2 l1 = vec2(sin(uTime * 0.07) * 0.7, cos(uTime * 0.05) * 0.3);
  vec2 l2 = vec2(cos(uTime * 0.06 + 2.0) * 0.7, sin(uTime * 0.08 + 1.0) * 0.35);
  vec3 light = uC1 * exp(-length(p - l1) * 1.2) * 2.4 + uC2 * exp(-length(p - l2) * 1.2) * 2.2 + mix(uC1, uC2, 0.5) * 0.35;
  vec3 col = uC0 * 0.15 + light * dens * (0.7 + 0.5 * uLevel);
  col += mix(uC1, uC2, w2.x) * pow(d, 4.0) * (0.4 + 0.4 * uMid);
  return col;
}`,

  oil: `
vec3 scene(vec2 uv, vec2 p){
  float t = uTime * 0.04;
  vec2 q = p * 1.3;
  vec2 w = vec2(fbm(q + t), fbm(q - t + 4.0));
  float h = fbm(q * 1.5 + w * 1.8 + vec2(t * 0.5, -t * 0.3));
  // Tropfen, deren Ringe sich ausbreiten
  for (int i = 0; i < 3; i++) {
    float fi = float(i);
    vec2 c = vec2(sin(uTime * 0.03 + fi * 2.1) * 0.6, cos(uTime * 0.025 + fi * 1.7) * 0.3);
    float r = length(p - c);
    h += 0.06 * sin(r * 16.0 - uTime * 0.5 - fi * 2.0) * exp(-r * 2.2);
  }
  vec3 irid = 0.5 + 0.5 * cos(6.2831 * (h * 2.4 + vec3(0.0, 0.33, 0.67)) + uTime * 0.03);
  vec3 tint = mix(irid, pal(h * 1.5), 0.4);
  float film = smoothstep(0.26, 0.52, h);
  vec3 water = uC0 * 0.2 + uC1 * 0.06 * w.y;
  return mix(water, tint * (0.65 + 0.45 * uLevel), film);
}`,

  ink: `
vec3 scene(vec2 uv, vec2 p){
  float t = uTime * 0.06;
  vec2 q = p * 1.3 + vec2(0.0, -t * 1.2);
  vec2 w = vec2(fbm(q + vec2(0.0, t)), fbm(q + vec2(5.2, 1.3) + t * 0.5));
  vec2 w2 = vec2(fbm(q + 2.2 * w + vec2(1.3, 7.1)), fbm(q + 2.2 * w + vec2(6.4, 2.2)));
  float n = fbm(q + 2.6 * w2);
  float dens = smoothstep(0.42, 0.72, n);
  float edge = exp(-sq((n - 0.5) * 14.0));
  vec3 ink = mix(uC1, uC2, smoothstep(0.3, 0.7, w2.x));
  vec3 col = uC0 * 0.08;
  col += ink * dens * (0.55 + 0.5 * uLevel);
  col += mix(ink, vec3(1.0), 0.3) * edge * 0.35 * (0.5 + uMid);
  return col;
}`,

  lava: `
vec3 scene(vec2 uv, vec2 p){
  float field = 0.0;
  vec3 acc = vec3(0.0);
  // Blasen ueber die ganze Bildbreite verteilt (Seitenverhaeltnis), groesser, damit kaum Flaeche leer bleibt
  float hw = 0.5 * uRes.x / uRes.y;
  for (int i = 0; i < 10; i++) {
    float fi = float(i);
    float sp = 0.05 + 0.03 * fract(fi * 0.37);
    vec2 c = vec2(sin(fi * 2.3 + uTime * 0.04) * hw * 0.85 + 0.08 * sin(uTime * 0.11 + fi), sin(uTime * sp + fi * 1.9) * 0.42);
    float rr = 0.12 + 0.07 * fract(fi * 0.71) + 0.025 * uBass;
    float v = rr * rr / max(dot(p - c, p - c), 1e-4);
    field += v;
    acc += pal(fi / 10.0 + uTime * 0.005) * v;
  }
  vec3 bc = acc / max(field, 1e-4);
  float blob = smoothstep(0.9, 1.15, field);
  float glow = smoothstep(0.08, 0.9, field) * 0.4;
  float rim = exp(-sq((field - 1.0) * 6.0)) * 0.5;
  // warmes Lampenglas im Hintergrund statt Schwarz
  vec3 bgc = uC0 * 0.35 + uC1 * 0.12 * (0.6 + 0.4 * sin(p.y * 2.0 + uTime * 0.07));
  vec3 col = bgc + bc * (glow + blob * (0.75 + 0.4 * uLevel)) + mix(bc, vec3(1.0), 0.4) * rim;
  return col;
}`,

  metamorph: `
vec2 curvePt(float t, float m){
  // Lemniskate -> Kreis -> Blatt (Rosenkurve), je nach Metamorphose-Phase m
  float s = sin(t), c = cos(t);
  vec2 lem = vec2(c, s * c) / (1.0 + s * s);
  vec2 circ = vec2(c, s) * 0.55;
  float rr = 0.75 * cos(2.0 * t) * 0.5 + 0.35;
  vec2 rose = vec2(c, s) * rr;
  float m3 = fract(m) * 3.0;
  if (m3 < 1.0) return mix(lem, circ, smoothstep(0.0, 1.0, m3));
  if (m3 < 2.0) return mix(circ, rose, smoothstep(1.0, 2.0, m3));
  return mix(rose, lem, smoothstep(2.0, 3.0, m3));
}
vec3 scene(vec2 uv, vec2 p){
  float t = uTime * 0.08;
  // Schleiermalerei: lasierende Farbschichten uebereinander
  vec3 col = mix(uC0, uC1, 0.25) * 0.35;
  for (int i = 0; i < 4; i++) {
    float fi = float(i);
    vec2 q = rot(fi * 1.3 + t * (0.3 + fi * 0.1)) * p;
    float v = fbm(q * (0.9 + fi * 0.3) + vec2(t * (0.5 + fi * 0.2), fi * 4.0));
    float veil = smoothstep(0.3, 0.7, v);
    vec3 vc = pal(fi * 0.27 + t * 0.2);
    col = mix(col, col * 0.5 + vc * 0.9, veil * 0.6);
  }
  col *= 0.75 + 0.4 * uLevel;
  // Wandelnde Form: weicher Lichtzug entlang der Kurve
  float m = uTime * 0.02 + uBeat * 0.004;
  float sc = 0.75 + 0.1 * uBass + 0.05 * uPulse;
  vec2 q = rot(t * 0.7) * p / sc;
  float d = 10.0;
  vec2 prev = curvePt(0.0, m);
  for (int k = 1; k <= 64; k++) {
    vec2 cur = curvePt(float(k) / 64.0 * 6.2831853, m);
    vec2 ba = cur - prev, pa = q - prev;
    float hh = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-6), 0.0, 1.0);
    d = min(d, length(pa - ba * hh));
    prev = cur;
  }
  float line = exp(-d * d * 3000.0) * 0.9 + 0.18 * exp(-d * 14.0);
  col += mix(uC2, vec3(1.0), 0.25) * line * (0.5 + 0.5 * uLevel + 0.3 * uPulse);
  return col;
}`,

  reef: `
// Riff: ein Stock aus glaenzenden, organischen 3D-Gebilden, die aus einem gemeinsamen Kern wachsen (Raymarching).
// Lage, Groesse, Art und Licht kommen aus js/reef.js. Zwei Hauptlichter mit weichen Schatten, Leuchtadern in den
// Fugen, ein Punktlicht je Gebilde. Je Strahl werden nur Gebilde gerechnet, deren Huellkugel er trifft.
uniform vec4 uRPos[12];    // Mitte, Groesse
uniform vec3 uRUp[12], uRRight[12];
uniform vec4 uRMat[12];    // Art, Zufallswert, Farbdrehung, Punktlicht
uniform vec4 uRDir[2];     // Richtung, Helligkeit
uniform vec4 uRCol[2];     // Farbe, Gegenlicht-Anteil
uniform vec4 uRCam;        // Schwenk, Neigung, Abstand, Rollen
uniform vec4 uRGlow;       // Adern, Zeit, Grundlicht, Fuellung des Riffs
float RC[12];              // 1 = Gebilde liegt am Strahl
vec3 RQ; vec4 RM; float RS, RD2, RK;   // Treffer: lokale Lage, Material, Groesse, Abstand zum zweitnaechsten Gebilde, Kernanteil
float smin(float a, float b, float k){ float h = max(k - abs(a - b), 0.0) / k; return min(a, b) - h * h * k * 0.25; }
float sdCap(vec3 p, vec3 a, vec3 b, float r){ vec3 pa = p - a, ba = b - a; float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0); return length(pa - ba * h) - r; }
float h13(vec3 p){ p = fract(p * 0.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
float n3(vec3 p){
  vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(h13(i), h13(i + vec3(1.0, 0.0, 0.0)), f.x), mix(h13(i + vec3(0.0, 1.0, 0.0)), h13(i + vec3(1.0, 1.0, 0.0)), f.x), f.y),
             mix(mix(h13(i + vec3(0.0, 0.0, 1.0)), h13(i + vec3(1.0, 0.0, 1.0)), f.x), mix(h13(i + vec3(0.0, 1.0, 1.0)), h13(i + 1.0), f.x), f.y), f.z);
}
// Gebilde in Einheitsgroesse, y zeigt vom Kern weg
float rSDF(vec3 q, float ty, float sd){
  float T = uRGlow.y, d;
  if (ty < 0.5) {                        // Traubenblasen: pralle Knollen, dicht an dicht
    d = length(q) - 0.5;
    for (int k = 0; k < 7; k++) {
      float fk = float(k), z = 1.0 - 1.45 * (fk + 0.5) / 7.0, r = sqrt(1.0 - z * z), a = fk * 2.39996 + sd * 6.28;
      float br = 0.33 + 0.1 * sin(fk * 4.7 + sd * 20.0) + 0.02 * sin(T * 0.9 + fk * 2.0);
      d = smin(d, length(q - vec3(cos(a) * r, z, sin(a) * r) * 0.62) - br, 0.07);
    }
  } else if (ty < 1.5) {                 // Glanzklumpen: zaehfluessig
    vec3 w = q + 0.13 * sin(q.yzx * 3.1 + T * 0.45 + sd * 9.0) + 0.05 * sin(q.zxy * 6.3 - T * 0.3);
    d = smin(length(w) - 0.62, length(w - vec3(0.6, 0.2, -0.1)) - 0.36, 0.35);
    d = smin(d, length(w - vec3(-0.45, 0.42, 0.25)) - 0.36, 0.3);
    d = smin(d, length(w - vec3(-0.1, 0.1, -0.65)) - 0.32, 0.3) * 0.75;
  } else if (ty < 2.5) {                 // Seeigel: 62 Nadeln durch Faltung (Ikosaeder), Laenge und Richtung verzogen
    float l = length(q);
    d = l - 0.36;
    if (l < 2.0) {
      vec3 u = q / max(l, 0.01);
      float len = 0.98 + 0.28 * sin(u.x * 7.0 + sd * 30.0) * sin(u.y * 6.0 + 1.0) + 0.16 * sin(u.z * 11.0 - sd * 9.0) + 0.14 * uHigh;
      vec3 w = q + 0.09 * l * sin(q.zxy * 2.3 + sd * 17.0 + 0.4 * sin(T * 0.5));
      const vec3 nc = vec3(-0.5, -0.809017, 0.309017);
      for (int k = 0; k < 5; k++) { w.xy = abs(w.xy); w -= 2.0 * min(0.0, dot(w, nc)) * nc; }
      float a = clamp(w.z, 0.0, len), b = clamp(dot(w, vec3(0.52573, 0.0, 0.85065)), 0.0, len * 1.12), c = clamp(dot(w, vec3(0.0, 0.35682, 0.93417)), 0.0, len * 0.85);
      float s = length(w - vec3(0.0, 0.0, a)) - 0.075 * (1.0 - a / len);
      s = min(s, length(w - vec3(0.52573, 0.0, 0.85065) * b) - 0.075 * (1.0 - b / (len * 1.12)));
      s = min(s, length(w - vec3(0.0, 0.35682, 0.93417) * c) - 0.06 * (1.0 - c / (len * 0.85)));
      d = smin(d, s - 0.006, 0.09) * 0.72;
    }
  } else if (ty < 3.5) {                 // Koralle: dicke Finger mit runden Kuppen
    float sw = 0.07 * sin(T * 0.4 + sd * 6.0);
    d = length(q * vec3(1.0, 1.3, 1.0)) - 0.42;
    for (int k = 0; k < 5; k++) {
      float fk = float(k), a = fk * 1.2566 + 0.5 * sin(fk * 3.0 + sd * 12.0), h = 0.35 + 0.4 * fract(fk * 0.618 + sd);
      vec3 e = vec3(cos(a) * 0.85, h + sw, sin(a) * 0.85), m = e * vec3(0.55, 0.25, 0.55);
      d = smin(d, sdCap(q, m * 0.3, m, 0.2), 0.16);
      d = smin(d, sdCap(q, m, e, 0.16), 0.12);
      d = smin(d, length(q - e) - 0.2, 0.1);
    }
  } else if (ty < 4.5) {                 // Moospolster
    d = length(q) - 0.52;
    for (int k = 0; k < 5; k++) {
      float fk = float(k), a = fk * 1.2566 + sd * 6.28;
      d = smin(d, length(q - vec3(cos(a) * 0.55, 0.12 + 0.2 * sin(fk * 2.6 + sd * 8.0), sin(a) * 0.55)) - 0.36, 0.06);
    }
    d = smin(d, length(q - vec3(0.0, 0.45, 0.0)) - 0.36, 0.06);
  } else if (ty < 5.5) {                 // Glasbirnen
    d = 1e3;
    for (int k = 0; k < 3; k++) {
      float fk = float(k), a = fk * 2.0944 + sd * 6.28;
      vec3 e = vec3(cos(a) * 0.45, 0.35 + 0.25 * sin(fk * 2.0 + sd * 9.0), sin(a) * 0.45);
      d = min(d, smin(length((q - e) * vec3(1.0, 0.85, 1.0)) - 0.4 - 0.015 * sin(T * 0.8 + fk * 2.0), sdCap(q, vec3(0.0, -0.6, 0.0), e, 0.07), 0.25));
    }
    d *= 0.9;
  } else if (ty < 6.5) {                 // Chrom: fluessiges Metall mit Durchbruechen
    vec3 w = q + 0.12 * sin(q.zxy * 4.0 + T * 0.35 + sd * 7.0);
    vec3 g = w * 4.4 + sd * 20.0;
    float gy = dot(sin(g), cos(g.yzx)) * 0.2;
    d = smin(-smin(-(length(w) - 0.82), 0.09 - abs(gy) , 0.12), length(q) - 0.38, 0.12) * 0.55;
  } else if (ty < 7.5) {                 // Porenschwamm: knochige Aeste voller Loecher
    d = sdCap(q, vec3(0.0, -0.5, 0.0), vec3(0.0, 0.2, 0.0), 0.3);
    for (int k = 0; k < 3; k++) {
      float fk = float(k), a = fk * 2.0944 + sd * 6.28;
      vec3 e = vec3(cos(a) * 0.62, 0.45 + 0.25 * sin(fk * 5.0 + sd * 11.0), sin(a) * 0.62);
      d = smin(d, sdCap(q, vec3(0.0, 0.05, 0.0), e, 0.19), 0.15);
      d = smin(d, length(q - e) - 0.27, 0.08);
    }
    vec3 c = fract(q * 3.6 + 0.35 * sin(q.yzx * 3.0 + sd * 5.0)) - 0.5;
    d = -smin(-d, (length(c) - 0.3) / 3.6, 0.05) * 0.7;
  } else {                               // Ranken: gedrehte Fuehler mit Leuchtspitzen
    d = length(q + vec3(0.0, 0.35, 0.0)) - 0.34;
    float y = clamp(q.y, -0.3, 1.25), tw = y * (1.6 + sd) + 0.35 * sin(T * 0.5 + y * 2.0 + sd * 6.0);
    vec3 w = q; w.xz = rot(tw) * w.xz;
    float a = atan(w.z, w.x), sg = 6.2831853 / 7.0;
    a = mod(a, sg) - sg * 0.5;
    vec2 e = length(w.xz) * vec2(cos(a), sin(a));
    float rr = 0.2 + 0.32 * (y + 0.3) + 0.2 * sin(y * 3.0 + sd * 4.0) * y;
    float th = length(vec3(e.x - rr, e.y, q.y - y)) - mix(0.075, 0.03, (y + 0.3) / 1.55);
    th = min(th, length(vec3(e.x - rr, e.y, q.y - 1.25)) - 0.085);
    d = smin(d, th * 0.6, 0.08);
  }
  return d;
}
float rBound(float ty){ return ty > 1.5 && ty < 2.5 ? 1.78 : ty > 7.5 ? 1.5 : 1.18; }
// Kern: zerkluefteter Fels, aus dem alles waechst
float rCore(vec3 p){
  float g = 0.7 + 0.3 * uRGlow.w;
  vec3 r = vec3(1.3, 0.7, 0.42) * g, w = p + 0.07 * sin(p.yzx * 5.0 + 1.3) + 0.035 * sin(p.zxy * 11.0);
  float a = length(w / r), b = length(w / (r * r));
  return a * (a - 1.0) / max(b, 1e-3) * 0.75;
}
float rmap(vec3 p, float seam){
  float m = 10.0, m2 = 10.0;
  for (int k = 0; k < 12; k++) {
    if (RC[k] < 0.5) continue;
    vec4 o = uRPos[k];
    vec4 mt = uRMat[k];
    vec3 q = p - o.xyz;
    float bd = length(q) - o.w * rBound(mt.x);
    if (bd > 0.06) { if (bd < m) m2 = min(m2, m), m = bd; else m2 = min(m2, bd); continue; }   // ausserhalb der Huelle reicht deren Abstand
    if (seam < 0.5 && bd > m) continue;
    vec3 up = uRUp[k], rt = uRRight[k];
    q = vec3(dot(q, rt), dot(q, up), dot(q, cross(rt, up))) / o.w;
    float d = rSDF(q, mt.x, mt.y) * o.w;
    if (d < m) { m2 = m; m = d; RQ = q; RM = mt; RS = o.w; }
    else m2 = min(m2, d);
  }
  float c = rCore(p);
  RK = smoothstep(0.02, -0.02, c - m);
  RD2 = max(m, min(m2, c)) - min(m, c);
  if (c < m) RD2 = m - c;
  return smin(m, c, 0.05);
}
void rCull(vec3 ro, vec3 rd){
  for (int k = 0; k < 12; k++) {
    vec4 o = uRPos[k];
    vec3 q = o.xyz - ro;
    float b = max(0.0, dot(q, rd)), R = o.w * rBound(uRMat[k].x) + 0.07;
    RC[k] = o.w > 0.0 && dot(q, q) - b * b < R * R ? 1.0 : 0.0;
  }
}
// Studio: spiegelt sich in Glanz, Chrom und Glas. Die Softboxen sind die beiden Hauptlichter, also schlagen auch die Spiegelungen im Takt
vec3 rEnv(vec3 d, float rough){
  vec3 c = mix(uC0 * 0.35, mix(uC1, uC2, 0.5 + 0.5 * d.x), smoothstep(-0.5, 0.9, d.y)) * (uRGlow.z * 0.9 + 0.1 * uRGlow.x);
  for (int l = 0; l < 2; l++) {
    vec3 L = uRDir[l].xyz;
    vec3 a = normalize(cross(L, vec3(0.1, 1.0, 0.2))), b = cross(a, L);
    float z = dot(d, L);
    vec2 s = abs(vec2(dot(d, a), dot(d, b)));
    float box = smoothstep(0.42 + rough, 0.34 - rough * 0.5, s.x) * smoothstep(0.26 + rough, 0.18 - rough * 0.5, s.y) * step(0.0, z);
    c += uRCol[l].rgb * uRDir[l].w * (box * 2.2 + 0.25 * max(0.0, z));
  }
  return c;
}
float rShadow(vec3 ro, vec3 rd){
  float s = 1.0, t = 0.03;
  for (int k = 0; k < 16; k++) {
    float h = rmap(ro + rd * t, 0.0);
    s = min(s, 9.0 * h / t);
    t += clamp(h, 0.025, 0.16);
    if (s < 0.02 || t > 1.5) break;
  }
  return clamp(s, 0.0, 1.0);
}
vec3 rHaze(vec2 p, vec3 rt, vec3 up){
  // Dunst hinter dem Riff: faengt das Licht, das Riff steht davor als Silhouette
  float n = fbm(p * 2.2 + vec2(uRGlow.y * 0.03, -uRGlow.y * 0.02)), n2 = fbm(p * 4.0 - uRGlow.y * 0.025 + n);
  vec3 cc = mix(uC1, uC2, smoothstep(0.3, 0.7, n)); float mx = max(cc.r, max(cc.g, cc.b)) + 0.01;
  cc = cc * cc / mx;                                   // satte Farbe statt Braun
  vec3 c = mix(uC0, cc, n) * 0.10 * (0.4 + n2);
  for (int l = 0; l < 2; l++) {
    vec2 s = vec2(dot(uRDir[l].xyz, rt), dot(uRDir[l].xyz, up)) * 0.42;
    float r = length(p - s);
    c += mix(cc, uRCol[l].rgb, 0.12) * uRDir[l].w * (0.2 + 0.6 * uRCol[l].a) * exp(-r * r * 3.2) * (0.35 + 0.9 * n2);
  }
  return c;
}
vec3 scene(vec2 uv, vec2 p){
  p = rot(uRCam.w) * p;
  float cy = cos(uRCam.x), sy = sin(uRCam.x), cp = cos(uRCam.y), sp = sin(uRCam.y);
  vec3 ro = vec3(sy * cp, sp, cy * cp) * uRCam.z;
  vec3 fw = normalize(-ro), rt = normalize(cross(fw, vec3(0.0, 1.0, 0.0))), up = cross(rt, fw);
  vec3 rd = normalize(fw * 1.95 + rt * p.x + up * p.y);
  vec3 bg = rHaze(p, rt, up);
  // Huellellipsoid des Riffs
  vec3 er = vec3(2.15, 1.45, 1.35), eo = ro / er, ed = rd / er;
  float A = dot(ed, ed), B = dot(eo, ed), H = B * B - A * (dot(eo, eo) - 1.0);
  if (H < 0.0) return bg;
  float t = max(0.0, (-B - sqrt(H)) / A), tmax = (-B + sqrt(H)) / A, h = 1.0, px = 0.45 / uRes.y;
  rCull(ro, rd);
  float hit = 0.0;
  for (int k = 0; k < 80; k++) {
    h = rmap(ro + rd * t, 0.0);
    if (h < px * t) { hit = 1.0; break; }
    t += h * 0.92;
    if (t > tmax) break;
  }
  if (hit < 0.5) return bg;
  vec3 pos = ro + rd * t;
  for (int k = 0; k < 12; k++) RC[k] = uRPos[k].w > 0.0 ? 1.0 : 0.0;
  vec3 n = vec3(0.0);
  for (int k = 0; k < 4; k++) {
    float fk = float(k);
    vec3 e = 0.5773 * (2.0 * vec3(mod(floor((fk + 3.0) / 2.0), 2.0), mod(floor(fk / 2.0), 2.0), mod(fk, 2.0)) - 1.0);
    n += e * rmap(pos + e * 0.0016, 0.0);
  }
  n = normalize(n);
  float ao = 1.0;
  for (int k = 1; k < 4; k++) { float e = 0.055 * float(k * k) * 0.6; ao -= (e - rmap(pos + n * e, 0.0)) / e * 0.3; }
  ao = clamp(ao, 0.0, 1.0); ao *= ao * 0.4 + 0.6;
  rmap(pos, 1.0);
  vec3 q = RQ; vec4 M = RM; float core = RK, seam = smoothstep(0.075, 0.0, RD2), ty = M.x, sd = M.y;

  // Material: Farbe, Glanz, Durchscheinen, Koernung (Frequenz, Tiefe)
  vec3 al = vec3(0.95, 0.24, 0.42); float gl = 0.75, ss = 0.6, bf = 26.0, ba = 0.25, metal = 0.0, glass = 0.0;
  if (ty > 0.5) { al = vec3(1.0, 0.27, 0.03); gl = 1.0; ss = 0.45; bf = 9.0; ba = 0.25; }
  if (ty > 1.5) { al = mix(vec3(0.3, 0.1, 0.85), vec3(0.95, 0.5, 1.0), smoothstep(0.4, 1.2, length(q))); gl = 0.7; ss = 0.5; bf = 20.0; ba = 0.1; }
  if (ty > 2.5) { al = vec3(1.0, 0.72, 0.03); gl = 1.0; ss = 0.5; bf = 7.0; ba = 0.3; }
  if (ty > 3.5) { al = vec3(0.42, 0.5, 0.1); gl = 0.05; ss = 0.15; bf = 34.0; ba = 1.1; }
  if (ty > 4.5) { al = vec3(0.1, 0.85, 0.45); gl = 1.0; ss = 0.0; bf = 5.0; ba = 0.25; glass = 1.0; }
  if (ty > 5.5) { al = vec3(0.9, 0.92, 0.97); gl = 1.0; ss = 0.0; bf = 6.0; ba = 0.12; metal = 1.0; glass = 0.0; }
  if (ty > 6.5) { al = vec3(0.82, 0.78, 0.72); gl = 0.35; ss = 0.25; bf = 30.0; ba = 0.7; metal = 0.0; }
  if (ty > 7.5) { al = mix(vec3(0.03, 0.09, 0.2), vec3(0.15, 0.8, 0.75), smoothstep(0.3, 1.2, q.y)); gl = 0.9; ss = 0.3; bf = 12.0; ba = 0.15; }
  al = max(hueRot(al, M.z), 0.0);
  al = mix(al, al * (0.35 + 1.3 * mix(uC1, uC2, sd)), 0.3 * (1.0 - metal));   // Farbwelt der Musik faerbt mit
  // Kern: dunkler, poriger Fels; die Gebilde gehen in ihn ueber
  vec3 bp = mix(q, pos * 2.4, core);
  al = mix(al, vec3(0.13, 0.12, 0.15) + 0.12 * uC0, core); gl = mix(gl, 0.3, core); ss *= 1.0 - core; metal *= 1.0 - core; glass *= 1.0 - core;
  bf = mix(bf, 11.0, core); ba = mix(ba, 1.3, core);
  // Koernung: feine Oberflaeche aus Rauschen, dreht nur die Normale
  float n0 = n3(bp * bf);
  vec3 gr = vec3(n3(bp * bf + vec3(0.35, 0.0, 0.0)), n3(bp * bf + vec3(0.0, 0.35, 0.0)), n3(bp * bf + vec3(0.0, 0.0, 0.35))) - n0;
  n = normalize(n - (gr - n * dot(gr, n)) * ba * 1.1);
  float big = n3(bp * 3.1 + sd * 30.0);
  al *= 0.72 + 0.56 * big;
  al *= mix(1.0, 0.55 + 0.75 * n0, clamp(ba, 0.0, 1.0));
  // Tropfen aus Chrom auf dem Glanzklumpen
  if (ty > 0.5 && ty < 1.5) { float dr = smoothstep(0.84, 0.88, n3(q * 9.0 + sd * 50.0)) * (1.0 - core); metal = max(metal, dr); al = mix(al, vec3(0.9), dr); }

  vec3 V = -rd, rf = reflect(rd, n);
  float nv = max(dot(n, V), 0.0), fr = pow(1.0 - nv, 5.0);
  vec3 dif = vec3(0.0), spec = vec3(0.0), thru = vec3(0.0);
  for (int l = 0; l < 2; l++) {
    vec3 L = uRDir[l].xyz, C = uRCol[l].rgb * uRDir[l].w * (1.75 + 1.4 * uRCol[l].a);
    float nl = dot(n, L), sh = 1.0;
    if (uRDir[l].w > 0.06 && nl > -0.35) { rCull(pos, L); sh = rShadow(pos + n * 0.012, L); }
    float w = 0.45 * ss;
    dif += C * max(0.0, (nl + w) / (1.0 + w)) * mix(sh, 1.0, 0.15 * ss) * mix(vec3(1.0), 0.6 + 0.8 * al, ss * (1.0 - max(nl, 0.0)));
    vec3 hv = normalize(L + V);
    float nh = max(dot(n, hv), 0.0);
    spec += C * sh * max(nl, 0.0) * (pow(nh, mix(10.0, 260.0, gl * gl)) * mix(0.12, 2.6, gl) + pow(nh, mix(6.0, 40.0, gl)) * 0.22 * gl);
    thru += C * pow(max(dot(-V, L), 0.0), 3.0) * pow(1.0 - nv, 2.0) * (0.25 + ss);     // Gegenlicht scheint durch die Raender
  }
  vec3 amb = mix(uC0 + 0.10, mix(uC1, uC2, 0.5 + 0.5 * n.x) * 0.6 + 0.35, 0.5 + 0.5 * n.y) * uRGlow.z * 1.5;
  vec3 env = rEnv(rf, 0.35 * (1.0 - gl));
  vec3 c = al * (amb * ao + dif * (0.55 + 0.45 * ao)) * (1.0 - metal) * (1.0 - 0.75 * glass);
  c += spec * (1.0 - metal) + al * thru * 0.9;
  c += env * mix(0.04 + 0.96 * fr, 1.0, 0.0) * gl * ao * 0.75 * (1.0 - metal);
  // Chrom: gestauchte Spiegelung mit dunklen Baendern, dazu die Farben der Nachbarschaft
  if (metal > 0.01) {
    float bnd = smoothstep(0.35, 0.65, vnoise(rf.xy * 3.0 + rf.z * 2.0 + pos.xy * 1.5));
    float lit = 0.5 * (uRDir[0].w + uRDir[1].w);
    vec3 nb = mix(vec3(0.95, 0.3, 0.45), vec3(1.0, 0.65, 0.2), vnoise(rf.yz * 2.0 + 5.0)) * smoothstep(0.2, 0.7, vnoise(rf.xz * 2.3 + pos.yx));
    c += metal * al * (env * (0.5 + 0.9 * bnd) + (0.75 * bnd * bnd + 0.35 * nb) * (0.9 * lit + uRGlow.z)) * (0.35 + 0.65 * ao) + metal * spec;
  }
  // Glas: Rand faengt Licht, im Inneren leuchten Fasern
  if (glass > 0.01) {
    vec3 rr = refract(rd, n, 0.72);
    float fib = pow(1.0 - abs(2.0 * vnoise(vec2(atan(q.z, q.x) * 5.0 + sd * 9.0, q.y * 2.5 + n.x * 1.5)) - 1.0), 6.0);
    c += glass * (al * (rEnv(rr, 0.1) * 0.9 + dif * 0.35 * (1.0 - nv) + (uRDir[0].w + uRDir[1].w) * 0.10) + env * (0.08 + 0.7 * fr) + hueRot(al, 0.35) * fib * (0.1 + 0.9 * uRGlow.x) * nv);
  }
  // Leuchtadern: laufen in den Fugen zwischen den Gebilden und durch die Risse im Kern, vom Zentrum nach aussen
  vec3 neon = mix(mix(vec3(0.05, 0.9, 1.0), uC2, 0.35), vec3(0.25, 1.0, 0.7), big);
  float run = 0.45 + 0.55 * sin(length(pos.xy * vec2(0.7, 1.0)) * 9.0 - uRGlow.y * 2.6 + big * 4.0);
  float cr = pow(1.0 - abs(2.0 * n3(pos * 4.2 + 3.0) - 1.0), 14.0) * core;
  c += neon * (seam * seam * 0.55 + cr * 1.1) * run * (0.15 + 1.6 * uRGlow.x);
  if (ty > 7.5) c += al * smoothstep(1.12, 1.25, q.y) * (1.0 - core) * (0.05 + 0.5 * nv) * (0.15 + 1.3 * uRGlow.x);    // Fuehlerspitzen
  c += mix(neon, al, 0.3) * fr * uRGlow.x * uRGlow.x * 0.9;                                    // Neon-Schlag: Kanten
  c += al * M.w * (1.0 - core) * (0.22 + 0.5 * nv + 0.5 * fr) * (0.4 + 0.6 * ao);             // Punktlicht auf ein Gebilde
  // Tiefe: hinten geht das Riff in den Dunst ueber
  c = mix(c, bg, 0.3 * smoothstep(uRCam.z - 0.1, uRCam.z + 0.9, t)) * 1.35;
  return c / (1.0 + 0.22 * max(c.r, max(c.g, c.b)));                                              // Lichter weich begrenzen, Farbe bleibt
}`,

  hyper: `
vec3 scene(vec2 uv, vec2 p){
  float speed = 1.6 + 2.5 * uLevel + 1.2 * uPulse;
  float hz = 0.0;                                   // Fluchtpunkt
  float ay = abs(p.y - hz);
  // Boden und Decke als Tunnel: Perspektive, Gitter rast auf einen zu
  float z = 0.32 / max(ay, 0.004);
  float x = p.x * z;
  float zz = z + uTime * speed * 1.2;
  float fade = smoothstep(14.0, 2.0, z);
  float gx = exp(-sq(fract(x * 0.5 + 0.5) - 0.5) * 900.0 / max(1.0, z * 0.25));
  float gz = exp(-sq(fract(zz * 0.25) - 0.5) * 700.0 / max(1.0, z * 0.25));
  vec3 grid = mix(uC1, uC2, 0.5 + 0.5 * sin(zz * 0.2)) * (gx * 0.8 + gz * (0.6 + 0.9 * uPulse)) * fade;
  // Lichtbahn in der Mitte des Bodens (Endless Runner): Leitplanken und Lauflicht
  float lane = smoothstep(1.3, 1.1, abs(x)) * step(p.y, hz);
  float rails = exp(-sq((abs(x) - 1.2) * 6.0)) * step(p.y, hz);
  float dash = step(0.5, fract(zz * 0.5)) * exp(-x * x * 40.0) * step(p.y, hz);
  vec3 col = grid + (uC2 * rails * 1.2 + vec3(1.0) * dash * 0.6) * fade + uC0 * lane * 0.25 * fade;
  // Sternstreifen, die vom Fluchtpunkt aus auseinanderziehen
  vec2 d = p - vec2(0.0, hz);
  float r = length(d), a = atan(d.y, d.x);
  for (int i = 0; i < 2; i++) {
    float fi = float(i);
    float n = 90.0 + fi * 60.0;
    float cell = floor((a + 3.1416) / 6.2832 * n);
    float h = hash(vec2(cell, fi * 3.0));
    float ca = (cell + 0.5) / n * 6.2832 - 3.1416;
    float da = abs(a - ca) * r;
    float ph = fract(h * 7.0 + uTime * (0.3 + 0.2 * fi) * speed * 0.35);
    float sr = ph * ph * 1.5;
    float len = 0.03 + 0.4 * ph * ph * (0.5 + 0.3 * speed);
    float st = smoothstep(sr - len, sr, r) * smoothstep(sr + 0.01, sr, r) * smoothstep(0.004, 0.0, da) * step(0.5, h);
    col += mix(vec3(1.0), uC2, 0.4) * st * (0.5 + ph) * smoothstep(0.02, 0.12, ay + 0.05);
  }
  // Leuchten am Horizont
  col += uC2 * exp(-ay * 14.0) * (0.35 + 0.5 * uBass) + uC1 * exp(-r * 6.0) * 0.3;
  return col;
}`,

  galaxy: `
vec3 galaxy(vec2 q, float seed){
  q = rot(seed * 6.2832) * q;
  q.y /= 0.42 + 0.3 * fract(seed * 7.3);          // geneigte Scheibe
  float r = length(q) + 1e-3, a = atan(q.y, q.x);
  float arms = pow(0.5 + 0.5 * cos(2.0 * (a - 2.4 * log(r)) - uTime * 0.08), 3.0);
  float dust = fbm(q * 3.5 + seed * 20.0);
  float disc = exp(-r * 1.7);
  vec3 c = mix(uC1, uC2, smoothstep(0.1, 1.0, arms * dust * 1.6)) * arms * disc * (0.4 + 1.2 * dust) * 1.6;
  // Sterne in den Armen
  vec2 g = q * 28.0;
  float st = step(0.985, hash(floor(g) + seed)) * smoothstep(0.35, 0.0, length(fract(g) - 0.5)) * (0.4 + arms);
  c += vec3(1.0) * st * disc * 1.5;
  c += mix(vec3(1.0, 0.92, 0.8), uC2, 0.3) * exp(-r * r * 40.0) * (1.2 + uBass);   // heller Kern
  return c;
}
vec3 scene(vec2 uv, vec2 p){
  vec3 col = vec3(0.0);
  // zwei Galaxien, versetzt: eine kommt aus der Ferne naeher, waechst, man fliegt durch, die naechste taucht auf
  for (int i = 0; i < 2; i++) {
    float fi = float(i);
    float t = uTime * 0.018 + fi * 0.5;
    float ph = fract(t), id = floor(t) * 2.0 + fi;
    float sc = 0.06 * exp(ph * 4.6);               // 0,06 .. 6
    float fade = smoothstep(0.0, 0.18, ph) * smoothstep(1.0, 0.78, ph);
    vec2 dir = vec2(cos(id * 2.4), sin(id * 1.7)) * 0.35;
    vec2 c = dir * (1.0 - ph);                       // driftet beim Naeherkommen in die Mitte
    col += galaxy((p - c) / sc, fract(id * 0.618)) * fade;
  }
  // Sternfeld im Hintergrund, zieht langsam radial vorbei (Tiefe)
  float r = length(p), a = atan(p.y, p.x);
  float z = fract(0.15 / max(r, 0.02) * 0.0 + uTime * 0.03);
  vec2 g = vec2(a * 30.0, log(r + 0.01) * 18.0 - uTime * 0.6);
  float h = hash(floor(g));
  col += vec3(0.8, 0.85, 1.0) * step(0.97, h) * smoothstep(0.4, 0.0, length(fract(g) - 0.5)) * smoothstep(0.05, 0.4, r) * 0.7;
  col += uC0 * 0.25;
  return col;
}`,

  space: `
vec3 scene(vec2 uv, vec2 p){
  float r = length(p) + 1e-3;
  float a = atan(p.y, p.x);
  float speed = 1.0 + 1.5 * uLevel + 0.8 * uPulse;
  float z = 0.35 / r + uTime * 0.9;
  // Tunnelwaende aus Nebel, nahtlos ueber den Winkel
  vec2 wc = vec2(cos(a), sin(a)) * 1.6;
  float w1 = fbm(wc + vec2(z * 0.8, 0.0));
  float w2 = fbm(wc * 2.0 - vec2(0.0, z * 1.3) + 5.0);
  float depthFade = smoothstep(0.0, 0.6, r);
  vec3 col = pal(w1 * 0.8 + z * 0.02) * sq(w1) * 1.6 * depthFade;
  col += pal(w2 + 0.4) * pow(w2, 3.0) * 1.2 * depthFade;
  // Sternenschlieren, die auf einen zufliegen
  for (int i = 0; i < 3; i++) {
    float fi = float(i);
    float n = 70.0 + fi * 40.0;
    float cell = floor((a + 3.1416) / 6.2832 * n);
    float h = hash(vec2(cell, fi * 7.0));
    float ca = (cell + 0.5) / n * 6.2832 - 3.1416;
    float da = abs(a - ca) * r;
    float ph = fract(h * 10.0 + uTime * (0.25 + 0.15 * fi) * speed * 0.4);
    float sr = ph * ph * 1.6;
    float len = 0.02 + 0.25 * ph * ph * speed * 0.5;
    float along = smoothstep(sr - len, sr, r) * smoothstep(sr + 0.01, sr, r);
    float star = along * smoothstep(0.004 + 0.004 * ph, 0.0, da) * step(0.55, h);
    col += mix(vec3(1.0), uC2, 0.3) * star * (0.6 + ph);
  }
  // Zentrum: Ziel des Flugs
  col += uC2 * exp(-r * 9.0) * (0.5 + uBass);
  return col;
}`,

  biocyber: `
vec2 hash2(vec2 p){ return vec2(hash(p), hash(p + 17.31)); }
vec3 scene(vec2 uv, vec2 p){
  float t = uTime * 0.2;
  // organische Zellen / Adern (Voronoi)
  vec2 q = p * 3.0 + vec2(0.0, t * 0.3);
  vec2 ip = floor(q), fp = fract(q);
  float d1 = 8.0, d2 = 8.0;
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
    vec2 g = vec2(float(i), float(j));
    vec2 o = hash2(ip + g);
    o = 0.5 + 0.4 * sin(t * 2.0 + 6.2831 * o);
    float d = length(g + o - fp);
    if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) d2 = d;
  }
  float vein = exp(-(d2 - d1) * 14.0);
  vec3 org = uC0 * 0.25 + pal(d1 * 0.3 + t * 0.1) * 0.25 * (1.0 - d1) + uC1 * vein * (0.5 + 0.6 * uMid);
  // Leiterbahnen mit Datenpulsen
  float gs = 9.0;
  vec2 cq = p * gs;
  vec2 cell = floor(cq), f = fract(cq) - 0.5;
  // durchgehende Bahnen in Zeilen und Spalten, in Abschnitten von 4 Zellen
  float h = hash(cell + 3.0);
  float w = 0.05;
  float hz = step(0.55, hash(vec2(cell.y, floor(cell.x / 4.0))));
  float vt = step(0.62, hash(vec2(cell.x + 50.0, floor(cell.y / 4.0))));
  float trH = hz * smoothstep(w, 0.0, abs(f.y));
  float trV = vt * smoothstep(w, 0.0, abs(f.x));
  float tr = max(trH, trV);
  float along = trH >= trV ? cq.x + cell.y * 3.1 : cq.y + cell.x * 2.3;
  float pad = smoothstep(0.16, 0.12, length(f)) * max(hz * vt, step(0.9, hash(cell + 9.0)) * max(hz, vt));
  float padRing = pad * (1.0 - smoothstep(0.08, 0.05, length(f)));
  float pulse = pow(fract(along * 0.18 - uTime * 0.5 * (0.5 + uLevel) + h * 3.0), 12.0);
  vec3 cyber = vec3(0.0);
  cyber += uC2 * tr * (0.25 + 1.6 * pulse * (0.6 + uHigh));
  cyber += mix(uC2, vec3(1.0), 0.4) * padRing * (0.6 + uPulse);
  // Wachstumsfront: wo organisch, wo elektronisch
  float g = fbm(p * 1.1 + vec2(t * 0.15, -t * 0.1));
  float mask = smoothstep(0.42, 0.58, g);
  float front = exp(-sq((g - 0.5) * 18.0));
  vec3 col = mix(org, cyber + org * 0.25, mask);
  col += mix(uC1, uC2, 0.5) * front * (0.35 + 0.5 * uBass);
  return col;
}`,

  river: `
vec3 scene(vec2 uv, vec2 p){
  float t = uTime * 0.25;
  vec3 col = uC0 * 0.18;
  for (int i = 0; i < 3; i++) {
    float fi = float(i);
    vec2 q = p * (1.0 + fi * 0.35) + vec2(-t * (0.6 + fi * 0.25), fi * 3.7);
    vec2 wq = q * 0.9 + vec2(0.0, t * 0.15);
    float warp = vnoise(wq) * 0.7 + vnoise(wq * 2.1 + 5.0) * 0.3 - 0.5;
    float v = p.y * (2.2 + fi) + warp * (2.2 + 1.8 * uMid) + 0.25 * sin(p.x * 1.7 + t + fi);
    float line = 1.0 - abs(fract(v) - 0.5) * 2.0;
    float glow = pow(line, 10.0 + fi * 6.0) * (0.5 + 0.9 * uLevel + 0.6 * uPulse);
    float soft = sq(line) * 0.12;
    float shimmer = 0.6 + 0.4 * fbm(q * 3.0 + t);
    col += pal(fi * 0.3 + v * 0.05 + uTime * 0.01) * (glow * shimmer + soft);
  }
  col += uC2 * uBass * 0.12 * (1.0 - abs(p.y));
  col += uC1 * uFlash * 0.25;
  return col;
}`,

  nebula: `
vec3 scene(vec2 uv, vec2 p){
  float t = uTime * 0.05;
  vec2 q = rot(t * 0.4) * p * (1.0 - 0.06 * uBass);
  float w = fbm(q * 1.8 + t);
  float n1 = fbm(q * 1.4 + w * 1.6 + vec2(t * 0.7, -t * 0.4));
  float n2 = fbm(q * 2.6 - w * 1.2 + vec2(7.3, 2.1) - t * 0.5);
  float dust = smoothstep(0.35, 0.75, fbm(q * 4.0 + 3.0 + t));
  vec3 col = pal(n1 * 0.9 + 0.05) * pow(n1, 2.2) * 2.2;
  col += pal(n2 + 0.45) * pow(n2, 3.0) * 1.6;
  col *= 0.55 + 0.6 * dust;
  col *= 0.6 + 0.6 * uLevel;
  // Sterne, funkeln mit den Hoehen
  vec2 g = gl_FragCoord.xy / 3.0;
  vec2 cell = floor(g);
  float h = hash(cell);
  float star = step(0.992, h) * smoothstep(0.5, 0.0, length(fract(g) - 0.5));
  star *= 0.5 + 0.5 * sin(uTime * 3.0 + h * 60.0) * (0.4 + uHigh);
  col += vec3(star) * (0.6 + uHigh);
  // Kern, atmet mit dem Bass
  col += mix(uC1, uC2, 0.6) * exp(-length(p) * (3.5 - uBass * 1.5)) * (0.25 + 0.9 * uBass + 0.4 * uPulse);
  return col;
}`,

  rays: `
vec3 scene(vec2 uv, vec2 p){
  float t = uTime * 0.2;
  vec2 src = vec2(0.35 * sin(t * 0.37), 0.75 + 0.05 * sin(t * 0.5));
  vec2 d = p - src;
  float a = atan(d.x, -d.y);
  float r = length(d);
  float r1 = fbm(vec2(a * 5.0, t * 0.6));
  float r2 = fbm(vec2(a * 11.0 + 4.0, -t * 0.9));
  float rays = pow(r1, 2.5) * 1.6 + pow(r2, 3.0) * (0.8 + 1.2 * uHigh);
  float fall = exp(-r * 0.9) * smoothstep(0.0, 0.15, r);
  float haze = fbm(p * 1.6 + vec2(t * 0.3, -t * 0.2));
  vec3 col = uC0 * 0.3 * haze;
  col += mix(uC1, uC2, clamp(rays * 0.6, 0.0, 1.0)) * rays * fall * (0.5 + 0.8 * uLevel + 0.5 * uPulse) * (0.6 + 0.8 * haze);
  col += uC2 * exp(-r * 5.0) * (0.4 + uBass);
  col += uC1 * uFlash * 0.2;
  return col;
}`,

  aurora: `
vec3 scene(vec2 uv, vec2 p){
  float t = uTime * 0.18;
  vec3 col = uC0 * 0.12 * (1.0 - uv.y);
  for (int i = 0; i < 4; i++) {
    float fi = float(i);
    float base = -0.3 + fi * 0.14 + 0.5 * (vnoise(vec2(p.x * 0.9 + fi * 3.1, t * (0.6 + fi * 0.2))) - 0.5)
               + 0.08 * sin(p.x * 2.5 + uTime * 0.4 + fi * 2.0);
    float dy = p.y - base;
    float curtain = smoothstep(-0.02, 0.03, dy) * exp(-max(dy, 0.0) * (3.5 - 1.5 * uMid));
    float streak = pow(fbm(vec2(p.x * 12.0 + fi * 7.0 + 2.0 * vnoise(vec2(p.x * 2.0, t)), t * 1.5)), 1.5) * 1.8;
    col += pal(fi * 0.22 + p.x * 0.1 + uTime * 0.01) * curtain * streak * (0.4 + 0.7 * uLevel + 0.5 * uPulse) * 0.7;
  }
  // Sterne im Himmel
  vec2 g = gl_FragCoord.xy / 3.0;
  float h = hash(floor(g));
  col += vec3(step(0.995, h) * smoothstep(0.5, 0.0, length(fract(g) - 0.5))) * 0.6 * smoothstep(0.0, 0.4, p.y);
  return col;
}`,

  pulse: `
vec3 scene(vec2 uv, vec2 p){
  float r = length(p);
  float a = atan(p.y, p.x);
  vec3 bg = mix(uC0 * 0.35, uC1 * 0.45, 0.5 + 0.5 * sin(a * 2.0 + uTime * 0.4)) * (0.3 + 0.7 * uLevel);
  float ringR = (1.0 - uPulse) * 1.15;
  float ring = exp(-sq((r - ringR) * 12.0)) * uPulse;
  float ring2 = exp(-sq((r - ringR * 0.55) * 18.0)) * uPulse * 0.6;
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
    float beam = exp(-sq((a - ang) / w)) * smoothstep(0.0, 0.08, r) * exp(-r * (1.9 - 1.3 * s));
    col += pal(fi / 16.0 + uTime * 0.02) * beam * (0.3 + 1.8 * s);
  }
  col += uC0 * 0.25 * (1.0 - uv.y) * (0.3 + uLevel);
  col += mix(uC1, uC2, 0.5) * exp(-r * 6.0) * (0.3 + uBass);
  col += pal(0.5) * uFlash * 0.3;
  return col;
}`,

  // Huepfer: Figur aus Lichtpartikeln rennt ueber eine Lichtlandschaft, springt auf den Beat (Position aus dem Renderer)
  hopper: `
uniform vec4 uChar;      // Figur: x, y, Stauchen (+ breit, - lang), Drehung
uniform vec3 uTrail[10]; // Leuchtspur: x, y, Alter 0..1
uniform vec3 uLand;      // Landestaub: x, y, Alter 0..1
uniform float uScroll;   // zurueckgelegter Weg
float gH(float x){ return -0.2 + 0.09 * sin(x * 1.1) + 0.045 * sin(x * 2.7 + 1.3) + 0.02 * sin(x * 5.9 + 0.7); }
float ridgeY(float x, float k, float base, float amp){ return base + amp * (fbm(vec2(x * k, base * 7.0)) - 0.5); }
vec3 scene(vec2 uv, vec2 p){
  // Himmel: dunkler Verlauf, zum Horizont heller
  vec3 col = mix(uC0 * 0.9 + uC1 * 0.12, uC0 * 0.25, smoothstep(-0.25, 0.55, p.y));
  // Sternenstaub, kaum Parallaxe, funkelt mit den Hoehen
  vec2 sp = vec2(p.x + uScroll * 0.05, p.y) * 26.0;
  vec2 id = floor(sp);
  float h = hash(id);
  vec2 so = (vec2(hash(id + 1.3), hash(id + 2.7)) - 0.5) * 0.6;
  float star = step(0.85, h) * exp(-dot(fract(sp) - 0.5 - so, fract(sp) - 0.5 - so) * 90.0);
  col += mix(uC2, vec3(1.0), 0.5) * star * (0.35 + 0.35 * sin(uTime * 2.0 + h * 40.0) + 0.6 * uHigh);
  // zwei ferne Huegelketten (Parallaxe)
  for (int i = 0; i < 2; i++) {
    float fi = float(i);
    float k = 0.25 + 0.3 * fi;
    float y = ridgeY(p.x + uScroll * k, 1.2 + fi, 0.12 - 0.13 * fi, 0.35);
    float d = p.y - y;
    col = mix(col, mix(uC0, uC1, 0.15 + 0.2 * fi) * (0.35 + 0.2 * fi), smoothstep(0.004, -0.004, d));
    col += mix(uC1, uC2, fi) * exp(-abs(d) * 70.0) * (0.15 + 0.1 * fi) * (0.7 + 0.6 * uLevel);
  }
  // Boden: leuchtende Kante, darunter laufende Lichtfugen
  float xw = p.x + uScroll;
  float g = gH(xw);
  float d = p.y - g;
  float under = smoothstep(0.003, -0.003, d);
  float fug = exp(-sq((fract(xw * 3.0) - 0.5) * 14.0)) * exp(d * 6.0);
  col = mix(col, uC0 * 0.15 + uC1 * 0.12 * fug * (0.5 + uBass), under);
  col += mix(uC2, vec3(1.0), 0.3) * exp(-abs(d) * 110.0) * (0.6 + 0.9 * uPulse + 0.4 * uBass);
  col += uC2 * exp(-abs(d) * 18.0) * 0.12 * (1.0 - under);
  // Leuchtspur hinter der Figur
  for (int i = 0; i < 10; i++) {
    vec3 t = uTrail[i];
    float a = 1.0 - t.z;
    if (a <= 0.0) continue;
    vec2 q = p - t.xy;
    col += mix(uC1, uC2, float(i) / 10.0) * exp(-dot(q, q) / (0.0005 + 0.0025 * t.z)) * a * a * 0.45;
  }
  // Landestaub: Funken fliegen in kleinen Boegen auseinander
  if (uLand.z < 1.0) {
    float tl = uLand.z * 0.6;
    for (int k = 0; k < 7; k++) {
      float fk = float(k);
      float hk = hash(vec2(fk, 4.2));
      vec2 sp2 = uLand.xy + vec2((fk / 6.0 - 0.5) * 0.7 * tl, (0.25 + 0.25 * hk) * tl - 1.3 * tl * tl);
      vec2 q = p - sp2;
      col += mix(uC2, vec3(1.0), 0.4) * exp(-dot(q, q) / 0.00004) * sq(1.0 - uLand.z) * 0.9;
    }
  }
  // Figur: weicher Kern, darum kreisende Lichtpartikel, zwei Augen in Laufrichtung
  vec2 q = rot(uChar.w) * (p - uChar.xy);
  q.x /= 1.0 + uChar.z;
  q.y /= 1.0 - uChar.z;
  float R = 0.055;
  float rq = length(q);
  vec3 body = mix(uC2, vec3(1.0), 0.45);
  float core = exp(-rq * rq / (R * R) * 2.2);
  float halo = exp(-rq / R * 1.6) * 0.35;
  float dots = 0.0;
  for (int k = 0; k < 9; k++) {
    float fk = float(k);
    float hk = hash(vec2(fk, 1.7));
    float a = fk * 2.39996 + uTime * (0.8 + 1.4 * hk) * (mod(fk, 2.0) < 0.5 ? 1.0 : -1.0);
    vec2 o = vec2(cos(a), sin(a)) * R * (0.7 + 0.7 * hk) * (1.0 + 0.35 * uPulse);
    vec2 e = q - o;
    dots += exp(-dot(e, e) / 0.00005) * (0.6 + 0.6 * hk);
  }
  vec2 e1 = q - vec2(0.013, 0.012), e2 = q - vec2(0.032, 0.010);
  float eyes = (exp(-dot(e1, e1) / 0.00006) + exp(-dot(e2, e2) / 0.00006)) * smoothstep(R * 1.1, R * 0.5, rq);
  col += body * (core * 1.4 + halo) * (0.9 + 0.5 * uLevel) + mix(uC1, vec3(1.0), 0.5) * dots;
  col *= 1.0 - 0.9 * clamp(eyes * 1.5, 0.0, 1.0);
  col += pal(uTime * 0.02) * uFlash * 0.3;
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
