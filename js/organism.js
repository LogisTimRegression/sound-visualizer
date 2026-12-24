/* Organismus: das Bild entwickelt sich selbst weiter, statt Modi durchzuschalten.
   Zeitebenen: Atem (Beats, Wandel-Ebene im Renderer) / Phrase (Wandel) / Kapitel (neue Gattung waechst aus der alten) /
   Aera (Partyphase). Darueber Spannungsbogen je Kapitel, seltene Pointen und langsame Zufallswege (Genom).
   Laeuft im Steuerpult-Takt und liefert einen abgeleiteten Zustand ("view") fuer den Renderer; der gespeicherte
   Zustand bleibt unberuehrt. Rangfolge: Sicherheitsgrenzen (Renderer) > manuelle Regler > Organismus > Stil. */
window.SV = window.SV || {};

(function () {
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const lerp = (a, b, k) => a + (b - a) * k;
  const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const hexRgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255);
  const rgbHex = c => '#' + c.map(v => Math.round(clamp(v, 0, 1) * 255).toString(16).padStart(2, '0')).join('');
  // Farben im HSL-Raum mischen: Komplementaerfarben laufen ueber den Farbkreis statt ueber Grau
  function hsl([r, g, b]) {
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2;
    if (mx === mn) return [0, 0, l];
    const d = mx - mn, s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn);
    const h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
    return [h / 6, s, l];
  }
  function rgb([h, s, l]) {
    if (!s) return [l, l, l];
    const q = l < 0.5 ? l * (1 + s) : l + s - l * s, p = 2 * l - q;
    const f = t => { t = (t % 1 + 1) % 1; return t < 1 / 6 ? p + (q - p) * 6 * t : t < 0.5 ? q : t < 2 / 3 ? p + (q - p) * (2 / 3 - t) * 6 : p; };
    return [f(h + 1 / 3), f(h), f(h - 1 / 3)];
  }
  const mix3 = (a, b, k) => {
    const A = hsl(a), B = hsl(b);
    let dh = B[0] - A[0];
    if (dh > 0.5) dh -= 1; else if (dh < -0.5) dh += 1;
    // fast graue Farben haben keinen sinnvollen Farbton: den der anderen nehmen
    const h = A[1] < 0.05 ? B[0] : B[1] < 0.05 ? A[0] : A[0] + dh * k;
    return rgb([h, lerp(A[1], B[1], k), lerp(A[2], B[2], k)]);
  };
  // reproduzierbarer Zufall (Seed steht im Log, damit sich ein Verlauf nachstellen laesst)
  function mulberry(seed) {
    let a = seed >>> 0;
    return () => {
      a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  // Wege zwischen den Stationen: nach dem Peak geht es in den Ausklang, nicht zurueck zum Ankommen
  const EDGES = [[0, 1], [1, 2], [2, 3], [3, 4], [2, 5], [3, 5], [4, 5], [5, 6], [1, 5], [6, 0], [6, 1], [5, 2]];
  function nextHop(from, to) {
    if (from === to) return from;
    const prev = { [from]: -1 }, q = [from];
    while (q.length) {
      const x = q.shift();
      for (const [a, b] of EDGES) for (const [u, v] of [[a, b], [b, a]]) {
        if (u !== x || v in prev) continue;
        prev[v] = x;
        if (v === to) { let y = v; while (prev[y] !== from) y = prev[y]; return y; }
        q.push(v);
      }
    }
    return from;
  }

  const now0 = () => performance.now();

  class Organism {
    constructor() {
      this.O = SV.theme.organism;
      // Verwandtschaft symmetrisch machen
      this.kin = {};
      for (const [a, list] of Object.entries(this.O.kin)) for (const b of list) {
        (this.kin[a] = this.kin[a] || new Set()).add(b);
        (this.kin[b] = this.kin[b] || new Set()).add(a);
      }
      this.reset();
    }

    reset() {
      this.seed = (Date.now() % 1000000007) >>> 0;
      this.r = mulberry(this.seed);
      this.ch = null;
      this.hist = [];
      this.log = [];
      this.bc = 0;            // eigener Beat-Zaehler
      this.acc = 0;
      this.lastBC = null;
      this.bps = 0.5;
      this.phase = null;      // tatsaechliche (geglaettete) Partyphase
      this.bloom = 0;         // Aufloesung nach einem Spannungsbogen
      this.build = 0;         // Spannung aus der Musik (steigender Pegel)
      this.kick = 0;          // zaehlt Formwechsel-Impulse fuer die Wandel-Ebene
      this.pointe = null;
      this.nextPointe = 0;
      this.forceNext = false;
      this.g = { hue: 0, sat: 0, speed: 0, fb: 0, trip: 0, parts: 0, mix: 0 };
      this.lv = { s: 0, l: 0, m8: 0, m30: 0 };
      // Erkennung aus der Musik
      this.det = { t: 0, bpm: 120, conf: 0, punch: 0.5, rate: 0, bright: 0.5, ar: 0.5, db: -40 };
      this.dbHist = [];
      this.dbT = 0;
      this.mood = 'none';
      this.moodCand = null; this.moodSince = 0;
      this.moodW = { none: 1 };
      this.moodScores = {};
      this.station = null; this.stCand = null; this.stSince = 0; this.stLast = 0;
      this.phaseSt = null; this.phaseSince = 0;
      // Lebensebene: Wachstumsart, langsamer Zufallsweg, Keime
      this.lifeKind = null; this.lifeDrift = [0, 0];
      this.slots = ['mitosis', 'spots']; this.newest = 1; this.inter = { id: 'push', s: 0.8, fast: false }; this.sparse = 0.5; this.bangKind = 0;
      this.seeds = []; this.seedId = 0;
      this.plan = null; this.event = null; this.evHist = [];
      this.bangN = 0; this.bangPos = [0.5, 0.5]; this.bangEnv = 0; this.seedAt = null;
      this.peakMs = 0; this.peak = false;
      this.since = performance.now();
    }

    _log(text) {
      const d = new Date();
      const hh = String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
      this.log.unshift(hh + ' ' + text);
      if (this.log.length > 8) this.log.pop();
      if (console && console.info) console.info('[Organismus ' + this.seed + '] ' + text);
    }

    _gauss() { let u = 0; for (let i = 0; i < 4; i++) u += this.r(); return (u - 2) / 0.58; }
    _range([a, b]) { return a + (b - a) * this.r(); }

    /* Profil an einer Stelle des Partybogens: Nachbarstationen stufenlos gemischt */
    _profile(phase) {
      const S = this.O.stations;
      const p = clamp(phase, 0, S.length - 1);
      const i = Math.min(S.length - 2, Math.floor(p)), k = sstep(0, 1, p - i);
      const A = S[i], B = S[i + 1];
      const out = { name: (k < 0.5 ? A : B).name, sub: (k < 0.5 ? A : B).sub, life: (k < 0.5 ? A : B).life, modes: {} };
      for (const key of Object.keys(A)) {
        if (typeof A[key] === 'number' && typeof B[key] === 'number') out[key] = lerp(A[key], B[key], k);
      }
      out.flashEvery = k < 0.5 ? A.flashEvery || 1 : B.flashEvery || 1;
      out.bpmCenter = lerp(A.bpm.center, B.bpm.center, k);
      out.chapterBars = [lerp(A.chapterBars[0], B.chapterBars[0], k), lerp(A.chapterBars[1], B.chapterBars[1], k)];
      out.growBars = [lerp(A.growBars[0], B.growBars[0], k), lerp(A.growBars[1], B.growBars[1], k)];
      out.a = A.a.map((h, j) => mix3(hexRgb(h), hexRgb(B.a[j]), k));
      out.b = A.b.map((h, j) => mix3(hexRgb(h), hexRgb(B.b[j]), k));
      const d = this.O.modeDefault;
      for (const id of new Set(Object.keys(A.modes).concat(Object.keys(B.modes)))) {
        out.modes[id] = lerp(A.modes[id] == null ? d : A.modes[id], B.modes[id] == null ? d : B.modes[id], k);
      }
      out.lifeKinds = {};
      for (const id of new Set(Object.keys(A.lifeKinds || {}).concat(Object.keys(B.lifeKinds || {})))) {
        out.lifeKinds[id] = lerp((A.lifeKinds || {})[id] || 0, (B.lifeKinds || {})[id] || 0, k);
      }
      return out;
    }

    /* Stimmung als gewichtete Mischung (weicher Wechsel ueber einige Sekunden) */
    _moodMix() {
      const M = this.O.moods;
      const out = { hue: 0, satF: 1, speedF: 1, tripAdd: 0, kickF: 1, swayF: 1, fbAdd: 0, dimF: 1, modes: {} };
      for (const [id, w] of Object.entries(this.moodW)) {
        const m = M[id];
        if (!m || w < 0.001) continue;
        out.hue += (m.hue || 0) * w;
        out.tripAdd += (m.tripAdd || 0) * w;
        out.fbAdd += (m.fbAdd || 0) * w;
        for (const f of ['satF', 'speedF', 'kickF', 'swayF', 'dimF']) out[f] += ((m[f] == null ? 1 : m[f]) - 1) * w;
        if (m.modes) for (const [mid, x] of Object.entries(m.modes)) out.modes[mid] = (out.modes[mid] || 1) + (x - 1) * w;
      }
      return out;
    }

    /* --- Erkennung aus der Musik: Stimmung und Partyphase --- */
    _listen(f, s, dt, now) {
      const D = this.det;
      const live = f.active && !f.silent;
      if (!live) return;
      D.t += dt;
      const k = x => 1 - Math.exp(-dt / x);
      const ks = k(this.O.moodDetect.smoothSec);
      if (f.bpmConf > 0.3 || f.bpmLocked) D.bpm += ((f.bpm || 120) - D.bpm) * k(15);
      D.conf += ((f.bpmLocked ? 1 : f.bpmConf || 0) - D.conf) * ks;
      D.punch += ((f.punch == null ? 0.5 : f.punch) - D.punch) * ks;
      D.rate += ((f.onsetRate || 0) - D.rate) * ks;
      D.bright += ((f.brightness == null ? 0.5 : f.brightness) - D.bright) * ks;
      D.ar += ((f.arousal == null ? 0.5 : f.arousal) - D.ar) * ks;
      D.db += ((f.inputDb > -100 ? f.inputDb : -60) - D.db) * k(20);
      // Lautstaerke relativ zum bisherigen Abend (Raum, Pegel und Mikrofon unterscheiden sich, absolut taugt nichts)
      this.dbT += dt;
      if (this.dbT >= 2) { this.dbT = 0; this.dbHist.push(D.db); if (this.dbHist.length > 2700) this.dbHist.shift(); }
    }

    _relLoud() {
      const H = this.dbHist;
      if (H.length < this.O.music.warmupMin * 30) return 0.5;
      let below = 0;
      for (const x of H) if (x < this.det.db) below++;
      return below / H.length;
    }

    _detectMood(now) {
      const D = this.det;
      if (D.t < 20) return 'none';
      const bell = (x, a, b, w) => sstep(a - w, a, x) * (1 - sstep(b, b + w, x));
      const conf = clamp(D.conf * 1.4, 0, 1);
      const dens = clamp(D.rate / Math.max(0.8, D.bpm / 60) / 2.5, 0, 1);  // Anschlaege pro Beat: Synkopen, Funk
      const ar = clamp(D.ar, 0, 1), br = clamp(D.bright, 0, 1), pu = clamp(D.punch, 0, 1);
      const pulse = 0.3 + 0.7 * conf;
      const sc = {
        atmo: (1 - conf) * 0.5 + (1 - pu) * 0.3 + (1 - clamp(D.rate / 3, 0, 1)) * 0.2,
        hard: (sstep(124, 138, D.bpm) * 0.45 + pu * 0.25 + ar * 0.2 + (1 - br) * 0.1) * pulse,
        funky: (bell(D.bpm, 104, 126, 8) * 0.35 + br * 0.3 + dens * 0.2 + ar * 0.15) * pulse,
        deep: (bell(D.bpm, 114, 126, 6) * 0.35 + (1 - br) * 0.35 + (1 - pu) * 0.1 + (1 - ar) * 0.2) * pulse,
        intro: ((1 - br) * 0.35 + (1 - ar) * 0.4 + (1 - pu) * 0.25) * (0.5 + 0.5 * conf) * (D.bpm < 126 ? 1 : 0.8)
      };
      this.moodScores = sc;
      let best = 'atmo';
      for (const id of Object.keys(sc)) if (sc[id] > sc[best]) best = id;
      const cur = this.mood === 'none' ? null : this.mood;
      if (!cur) { this.mood = best; this._log('Stimmung erkannt: ' + this.O.moods[best].name); return best; }
      // Hysterese: Wechsel erst, wenn eine andere Stimmung deutlich und lange genug vorne liegt
      if (best !== cur && sc[best] > sc[cur] + this.O.moodDetect.margin) {
        if (this.moodCand !== best) { this.moodCand = best; this.moodSince = now; }
        if (now - this.moodSince > this.O.moodDetect.holdSec * 1000) { this.mood = best; this.moodCand = null; this._log('Stimmung erkannt: ' + this.O.moods[best].name); }
      } else this.moodCand = null;
      return this.mood;
    }

    /* Folgt Musik: Zielstation vor allem aus dem Tempo, Lautstaerke schiebt um eine Station */
    _musicStation(now, dt) {
      const M = this.O.music, D = this.det;
      const cur = this.station == null ? Math.round(this.phase || 0) : this.station;
      if (D.t < 15) return cur;
      const calm = D.conf < 0.25 || this.mood === 'atmo';
      let t;
      if (calm) t = this.peak ? 6 : 0;
      else {
        t = M.bpm.filter(b => D.bpm >= b).length;    // 0..4
        const q = this._relLoud();
        if (q > 0.8 && t < 3) t += 1;                 // lauter als fast der ganze Abend: eine Station hoeher (Rave nur ueber das Tempo)
        if (q < 0.25 && t > 0) t -= 1;
        if (this.peak && t <= 2) t = 5;               // nach dem Peak: sinkende Energie = Ausklang
      }
      // Peak erreicht? (lange genug auf Peak oder Rave)
      if (cur === 3 || cur === 4) this.peakMs += dt * 1000;
      if (!this.peak && this.peakMs > M.peakMin * 60000) { this.peak = true; this._log('Peak erreicht: ab jetzt führt sinkende Energie in den Ausklang'); }
      // Bestaetigung und Mindestverweildauer, hoechstens eine Station je Schritt
      if (t === cur) { this.stCand = null; return cur; }
      if (t !== this.stCand) { this.stCand = t; this.stSince = now; }
      if (now - this.stSince < M.holdSec * 1000 || now - this.stLast < this.dwellMin * 60000) return cur;
      const nx = nextHop(cur, t);
      this.stLast = now;
      this.stCand = null;
      this._log('Partyphase: ' + this.O.stations[cur].name + ' → ' + this.O.stations[nx].name);
      return nx;
    }

    _eveningPhase(s, now) {
      const E = this.O.evening;
      const w = E.weights, tot = w.reduce((a, b) => a + b, 0);
      const x = clamp((Date.now() - (s.orgEveStart || Date.now())) / ((s.orgHours || 5) * 3600000), 0, 1) * tot;
      let acc = 0;
      for (let i = 0; i < w.length; i++) {
        if (x <= acc + w[i]) return Math.min(w.length - 1, i + (x - acc) / w[i] * (i < w.length - 1 ? 1 : 0));
        acc += w[i];
      }
      return w.length - 1;
    }

    /* Abendverlauf: Minuten bis zur naechsten Station */
    _eveLeft(s) {
      const w = this.O.evening.weights, tot = w.reduce((a, b) => a + b, 0);
      const totalMin = (s.orgHours || 5) * 60;
      const el = (Date.now() - (s.orgEveStart || Date.now())) / 60000;
      let acc = 0;
      for (let i = 0; i < w.length; i++) { acc += w[i] / tot * totalMin; if (el < acc) return acc - el; }
      return 0;
    }

    /* --- Takt --- */
    _clock(f, dt) {
      const live = f.active && !f.silent && (f.bpmConf > 0.2 || f.bpmLocked);
      let beat = false, down = false;
      if (live) {
        if (this.lastBC == null) this.lastBC = f.beatCount;
        if (f.beatCount !== this.lastBC) { this.lastBC = f.beatCount; beat = true; this.bc++; down = f.beatCount % 4 === 0; }
        this.bps = (f.bpm || 120) / 60;
      } else {
        // ohne Puls: ruhiger innerer Takt (0,5 Beats/s)
        this.lastBC = f.beatCount;
        this.bps = 0.5;
        this.acc += dt * this.bps;
        if (this.acc >= 1) { this.acc -= 1; beat = true; this.bc++; down = this.bc % 4 === 0; }
      }
      this.live = live;
      return { beat, down };
    }

    /* --- Gattungen --- */
    _pick(s, prof, mm, far) {
      const allowed = SV.MODES.filter(m => SV.modeAllowed(m, s) && s.rotation[m.id] !== false
        && (m.kind !== 'clip' || !s.clipLook || m.id === s.clipLook));
      const kin = this.kin[s.mode] || new Set();
      const w = allowed.map(m => {
        if (m.id === s.mode) return 0;
        let x = prof.modes[m.id] == null ? this.O.modeDefault : prof.modes[m.id];
        x *= mm.modes[m.id] || 1;
        if (this.hist.includes(m.id)) x *= 0.02;                                 // kuerzlich gezeigt: gesperrt
        x *= far ? (kin.has(m.id) ? 0.15 : 1) : (kin.has(m.id) ? 1 : 0.08);    // meist verwandt, selten fern
        if (m.kind === 'clip') x *= 3 * (s.clipShare == null ? 0.5 : s.clipShare);
        return Math.max(0, x);
      });
      const sum = w.reduce((a, b) => a + b, 0);
      if (!sum) return null;
      let r = this.r() * sum;
      for (let i = 0; i < allowed.length; i++) { r -= w[i]; if (r <= 0) return allowed[i].id; }
      return allowed[allowed.length - 1].id;
    }

    /* Keime der Lebensebene: n neue Lebewesen, ueber die ganze Flaeche verteilt (oder um einen Punkt) */
    _seed(n, near, slot) {
      for (let i = 0; i < n; i++) {
        const x = near ? near[0] + (this.r() - 0.5) * 0.25 : this.r(), y = near ? near[1] + (this.r() - 0.5) * 0.25 : this.r();
        const sl = slot != null ? slot : (this.r() < 0.7 ? this.newest : 1 - this.newest);
        this.seeds.push({ id: ++this.seedId, x: (x % 1 + 1) % 1, y: (y % 1 + 1) % 1, r: 0.02 + this.r() * 0.05, sp: sl + 1 });
      }
      if (this.seeds.length > 12) this.seeds.splice(0, this.seeds.length - 12);
    }

    /* Punkt an der Wachstumskante (uv), passend zum belebten Gebiet im Renderer */
    _frontier(u) {
      const G = this.O.growth, o = this.origin || [0.5, 0.5];
      const sec = this.ch ? (this.bc - this.ch.start) / Math.max(0.5, this.bps) : 0;
      const R = Math.min(1.2, G.reveal[0] + (G.reveal[1] - G.reveal[0]) * Math.pow(Math.min(1.2, sec / ((this.ch && this.ch.spread) || 15)), G.ease));
      const a = this.r() * 6.2832, d = R * (0.75 + 0.2 * this.r());
      return [o[0] + Math.cos(a) * d / 1.7, o[1] + Math.sin(a) * d];
    }

    _pickLife(prof) {
      const K = this.O.life.kinds;
      const ids = Object.keys(prof.lifeKinds).filter(id => K[id]);
      const w = ids.map(id => prof.lifeKinds[id] * (this.slots.includes(id) ? 0.25 : 1));
      let r = this.r() * w.reduce((a, b) => a + b, 0);
      for (let i = 0; i < ids.length; i++) { r -= w[i]; if (r <= 0) return ids[i]; }
      return ids[0] || 'mitosis';
    }

    _newChapter(s, prof, mm, reason, quick, far) {
      const lifeF = lerp(1.6, 0.5, s.orgLife == null ? 0.5 : s.orgLife);
      if (far == null) far = this.r() < this.O.mutation * (0.5 + (s.orgSurprise == null ? 0.4 : s.orgSurprise));
      const prev = s.mode;
      const next = this.ch ? this._pick(s, prof, mm, far) : prev;
      const grow = quick ? 4 + Math.round(this.r() * 2) * 4 : Math.round(this._range(prof.growBars) * lifeF) * 4;
      // Kapitellaenge: fest eingestellt (Minuten) oder automatisch nach Phase und Lebendigkeit, zeitlich begrenzt
      const fixMin = s.orgChapterMin || 0;
      const len = fixMin > 0 ? fixMin * 60 * (0.8 + 0.4 * this.r()) * this.bps
        : clamp(this._range(prof.chapterBars) * lifeF * 4, this.O.chapterSec[0] * this.bps, this.O.chapterSec[1] * this.bps);
      // neue Wachstumsart der Lebensebene, neue Lebewesen keimen
      // neue Art nimmt den Platz der aelteren ein und trifft auf die bisherige: fressen, verdraengen, verschmelzen
      this.lifeKind = this._pickLife(prof);
      this.newest = 1 - this.newest;
      this.slots[this.newest] = this.lifeKind;
      const IN = this.O.life.inter, st = clamp(Math.round(this.phase || 0), 0, 6);
      const ids = Object.keys(IN);
      let ri = this.r() * ids.reduce((a, id) => a + IN[id].w[st], 0), iid = ids[0];
      for (const id of ids) { ri -= IN[id].w[st]; if (ri <= 0) { iid = id; break; } }
      const fast = this.r() < this.O.life.fastChance || !!quick;
      this.inter = { id: iid, s: this._range(IN[iid].s) * (fast ? 1.4 : 1), fast };
      this.sparse = clamp(this.O.life.sparse[st] + (this.r() - 0.5) * 0.4, 0, 1);
      // Fortschritt: das Kapitel beginnt an einem einzigen Keim (nach einem Urknall in dessen Zentrum)
      this.origin = this.bangPending ? this.bangPos.slice() : [0.25 + 0.5 * this.r(), 0.28 + 0.44 * this.r()];
      if (!this.bangPending) this._seed(quick ? 2 : 1, this.origin, this.newest);
      this.bangPending = false;
      this.ch = {
        n: this.ch ? this.ch.n + 1 : 1,
        mode: next || prev, prev,
        start: this.bc,
        // Laenge in Takten, aber zeitlich begrenzt (ohne Puls zaehlt ein ruhiger innerer Takt)
        len: Math.max(16, Math.round(len)), t0: now0(),
        amp: prof.tension * (0.6 + 0.4 * this.r()),
        grow: Math.max(4, grow),
        bang: this.r() < this.O.bang[clamp(Math.round(this.phase || 0), 0, 6)],
        dis: this.O.growth.dissolve + (this.r() - 0.5) * 2 * this.O.growth.dissolveVar,
        spread: this._range(this.O.growth.spreadSec)
      };
      this.plan = this.ch.bang ? this._planEvent() : null;   // schon jetzt festlegen, was am Ende passiert
      if (next && next !== prev) {
        this.hist.unshift(prev);
        this.hist = this.hist.slice(0, this.O.tabu);
      }
      if (this.ch.n > 1) { this.bloom = 1; this.kick++; }
      const nm = id => (SV.MODES.find(m => m.id === id) || {}).name || id;
      this._log('Kapitel ' + this.ch.n + (reason ? ' (' + reason + ')' : '') + ': '
        + (next && next !== prev ? nm(prev) + ' → ' + nm(next) + (far ? ', Mutation' : '') : nm(this.ch.mode))
        + ' · Leben: ' + this.O.life.kinds[this.lifeKind].name + ' ' + this.O.life.inter[this.inter.id].name + ' '
        + this.O.life.kinds[this.slots[1 - this.newest]].name + (this.inter.fast ? ' (schnell)' : '') + ' · ~' + Math.round(this.ch.len / this.bps / 6) / 10 + ' min');
      return next && next !== prev ? next : null;
    }

    /* Ereignis planen: Art, Ort, Richtung und Aussehen stehen schon vor der Ankuendigung fest, damit das Bild
       genau dort Schwung holt, wo es gleich passiert. Nie zweimal dieselbe Art hintereinander, die letzten drei selten. */
    _planEvent() {
      const E = this.O.body.events, st = clamp(Math.round(this.phase || 0), 0, 6);
      const past = this.evHist || (this.evHist = []);
      const ids = Object.keys(E).filter(id => id !== past[0]);
      const w = ids.map(id => E[id].w[st] * (past.includes(id) ? 0.25 : 1));
      let x = this.r() * w.reduce((a, c) => a + c, 0), kind = ids[0];
      for (let i = 0; i < ids.length; i++) { x -= w[i]; if (x <= 0) { kind = ids[i]; break; } }
      this.formN = ((this.formN || 0) + 1 + Math.floor(this.r() * 4)) % 5;   // Urknall: nie zweimal dieselbe Form
      const near = kind === 'implode' ? 0.2 : 0.34, wide = kind === 'flood';
      // Dauer: hartes Tempo macht Ereignisse kuerzer, Ambient dehnt sie
      const T = this._range(E[kind].dur) * lerp(1.35, 0.8, clamp((this.det.bpm - 90) / 60, 0, 1));
      return { kind, x: wide ? 0.5 : 0.5 + (this.r() - 0.5) * near, y: wide ? 0.5 : 0.5 + (this.r() - 0.5) * near * 0.9,
        ang: kind === 'divide' ? (this.r() - 0.5) * 0.9 + (this.r() < 0.5 ? 0 : 3.1416) : this.r() * 6.2832, seed: this.r() * 40, form: this.formN, petals: 4 + Math.floor(this.r() * 5), T };
    }

    /* Ereignis ausloesen (auf dem Taktanfang); danach keimt neues Leben am selben Ort */
    _bang() {
      const p = this.plan || this._planEvent(), E = this.O.body.events[p.kind];
      this.plan = null;
      this.evHist = [p.kind].concat(this.evHist || []).slice(0, 3);
      this.lastEvent = p.kind;
      this.bangN++;
      this.event = Object.assign({ id: this.bangN }, p);
      this.bangPos = [p.x, p.y];
      this.bangEnv = 1;
      this.bloom = 1;
      this.seedAt = this.bc + Math.ceil(p.T * this.bps * 0.6);
      this.bangPending = true;
      // Kennzahl fuer den alten Weg ohne Koerper (Geraete ohne Halbfloat): 0-4 Urknallformen, 5 Kollaps, 6 Riss, 7 Flut
      this.bangKind = { bang: p.form, implode: 5, rift: 6, flood: 7, divide: 2, bloom: 1, spores: 4, molt: 3 }[p.kind] + (p.kind === 'rift' || p.kind === 'flood' ? p.ang / 6.2833 * 0.99 : 0);
      this._log(E.name + (p.kind === 'bang' ? ': ' + ['Ring', 'Blume', 'drei Herde', 'einseitig', 'Zerfall'][p.form] : ''));
    }

    _schedulePointe(s, now) {
      const sur = s.orgSurprise == null ? 0.4 : s.orgSurprise;
      if (sur <= 0.01) { this.nextPointe = Infinity; return; }
      const [g1, g0] = this.O.pointe.gapSec;
      const gap = lerp(g0, g1, sur) * (0.6 + 0.8 * this.r());
      this.nextPointe = now + Math.max(this.O.pointe.minGapSec, gap) * 1000;
    }

    /* Hauptschritt: gibt { view, mode } zurueck. mode = neue Gattung oder null */
    update(f, s, dt, now) {
      const O = this.O;
      if (this.phase == null) this.phase = s.orgPhase || 0;
      const { beat, down } = this._clock(f, dt);
      this._listen(f, s, dt, now);

      // Stimmung: automatisch oder per Knopf
      const autoMood = this._detectMood(now);
      const moodId = s.orgMood === 'auto' || !O.moods[s.orgMood] ? autoMood : s.orgMood;
      const km = 1 - Math.exp(-dt / 6);
      for (const id of Object.keys(O.moods)) this.moodW[id] = (this.moodW[id] || 0) + ((id === moodId ? 1 : 0) - (this.moodW[id] || 0)) * km;
      const mm = this._moodMix();

      // Partyphase: Steuerung schreibt den Zielwert, die tatsaechliche Phase gleitet hinterher
      this.dwellMin = s.orgPhaseMin || O.music.minDwellMin;
      if (s.orgDrive === 'music') {
        this.station = this._musicStation(now, dt);
        s.orgPhase = this.station;
      } else if (s.orgDrive === 'evening') {
        if (!s.orgEveStart) s.orgEveStart = Date.now();
        s.orgPhase = this._eveningPhase(s, now);
        this.station = Math.round(s.orgPhase);
      } else this.station = Math.round(s.orgPhase || 0);
      const glide = s.orgDrive === 'music' ? 90 : O.glideSec;
      this.phase += ((s.orgPhase || 0) - this.phase) * (1 - Math.exp(-dt / (glide / 3)));
      const prof = this._profile(this.phase);
      const stNow = Math.round(this.phase);
      if (stNow !== this.phaseSt) { this.phaseSt = stNow; this.phaseSince = now; }

      // Genom: langsame Zufallswege, Lebendigkeit macht sie schneller
      const life = s.orgLife == null ? 0.5 : s.orgLife;
      for (const [key, [sig, tau0]] of Object.entries(O.genome)) {
        const tau = tau0 * lerp(1.8, 0.6, life);
        this.g[key] += -this.g[key] * dt / tau + sig * Math.sqrt(2 * dt / tau) * this._gauss();
      }

      // Pegelverlauf: Build-up (steigend) und Drop (Sprung ueber den Schnitt)
      const L = this.lv, lv = f.active && !f.silent ? f.level || 0 : 0;
      const k = x => 1 - Math.exp(-dt / x);
      L.s += (lv - L.s) * k(0.5); L.l += (lv - L.l) * k(8); L.m8 += (lv - L.m8) * k(4); L.m30 += (lv - L.m30) * k(30);
      const rising = this.live && L.m8 > L.m30 * 1.15 && L.m30 > 0.05;
      this.build += ((rising ? 1 : 0) - this.build) * k(rising ? 10 : 4);
      const drop = this.live && down && L.s > L.l * 1.5 && L.l > 0.08;
      if (drop) L.l = L.s;

      let mode = null;
      if (!this.ch) { this._newChapter(s, prof, mm, 'Start'); this._schedulePointe(s, now); }
      const ch = this.ch;
      if (s.orgHold && down) ch.start += 4;            // Halten: Kapitel-Uhr steht
      const u = (this.bc - ch.start) / ch.len;
      const internal = ch.amp * sstep(0.2, 0.92, u);
      const tension = Math.max(internal, this.build * prof.tension) * (1 - this.bloom);
      this.tension = tension;

      // Kapitelende, Drop-Aufloesung oder Knopf "Naechstes Kapitel" (immer auf dem Taktanfang)
      if (down && !s.orgHold) {
        const age = this.bc - ch.start;
        if (this.forceNext) { this.forceNext = false; mode = this._newChapter(s, prof, mm, 'von Hand'); }
        else if (drop && age >= ch.len * 0.5 && (tension > 0.25 || this.build > 0.3)) { if (this.r() < 0.6) this._bang(); mode = this._newChapter(s, prof, mm, 'Drop', true); this.build = 0; }
        else if (drop) { this.bloom = Math.max(this.bloom, 0.7); this.kick++; this._seed(4, this._frontier(u), this.newest); }
        else if (u >= 1) { const b = ch.bang; if (b) this._bang(); mode = this._newChapter(s, prof, mm, b ? this.O.body.events[this.lastEvent].name : ''); }
        // ab und zu keimt irgendwo ein neues Lebewesen (haelt die Lebensebene am Leben und fuellt leere Flaechen)
        // neue Keime an der Wachstumskante: das Gebiet dehnt sich sichtbar aus
        const spreading = (this.bc - this.ch.start) / Math.max(0.5, this.bps) < (this.ch.spread || 15) * 1.1;
        if (spreading && this.bc % 2 === 0) this._seed(2, this._frontier(u), this.newest);   // das Leben laeuft mit dem Wasser mit
        else if ((this.bc / 4) % O.life.seedBars === 0 && this.r() < 0.7) this._seed(1, this._frontier(u), this.r() < 0.8 ? this.newest : 1 - this.newest);
      } else if (down && this.forceNext) { this.forceNext = false; mode = this._newChapter(s, prof, mm, 'von Hand'); }
      this.bloom *= Math.exp(-dt * this.bps / 8);       // Aufbluehen klingt ueber ~2 Takte ab
      this.bangEnv *= Math.exp(-dt / 1.2);
      if (this.seedAt != null && this.bc >= this.seedAt) { this.seedAt = null; this._seed(2, this.bangPos, this.newest); }
      // Crescendo: in den letzten Beats vor einem Urknall zieht sich alles zusammen
      const left = this.ch.len - (this.bc - this.ch.start);
      const cres = this.ch.bang && !s.orgHold ? clamp(1 - left / O.crescendoBeats, 0, 1) : 0;
      this.cres = cres;

      // im Koerper: Lebewesen besiedeln ihn laufend, solange er waechst (ausserhalb verhungern sie sofort)
      if (SV.flags.oneBody !== false && beat && this.bc % 4 === 0 && u < 0.6) this._seed(1, null, this.newest);

      // Pointe: selten, immer auf dem Taktanfang
      const P = O.pointe;
      if (!this.pointe && !s.orgHold && down && now >= this.nextPointe && now - this.since > 30000) {
        const st = Math.round(this.phase);
        const kinds = Object.entries(P.kinds).filter(([, x]) => st >= x.st[0] && st <= x.st[1]);
        const sum = kinds.reduce((a, [, x]) => a + x.w, 0);
        let r = this.r() * sum, pick = kinds[0];
        for (const kd of kinds) { r -= kd[1].w; if (r <= 0) { pick = kd; break; } }
        if (pick) {
          this.pointe = { id: pick[0], t0: now, beats: pick[1].beats, bps: this.bps };
          this._log('Pointe: ' + pick[1].name);
          if (pick[0] === 'jump') { mode = this._newChapter(s, prof, mm, 'Sprung', true, true) || mode; this.ch.grow = 2; }
        }
        this._schedulePointe(s, now);
      }
      let pe = 0, pid = null;
      if (this.pointe) {
        const p = this.pointe;
        const b = (now - p.t0) / 1000 * p.bps;
        const att = p.id === 'still' ? 0.5 : 1;
        pe = clamp(Math.min(b / att, (p.beats - b) / 1), 0, 1);
        pid = p.id;
        if (b >= p.beats) this.pointe = null;
      }
      const pv = id => (pid === id ? pe : 0);

      // --- abgeleiteter Zustand fuer den Renderer ---
      const mix = 0.5 + 0.5 * Math.tanh(this.g.mix);
      const cols = prof.a.map((c, i) => rgbHex(mix3(c, prof.b[i], mix)));
      const grow = this.ch.grow;
      const sp = {
        name: 'Organismus · ' + prof.name, bpm: { min: 70, max: 190, center: prof.bpmCenter },
        speed: prof.speed * mm.speedF * Math.exp(this.g.speed) * (1 + 0.35 * tension) * lerp(1, 0.06, pv('still')) * (1 + 0.8 * pv('dive'))
          * (1 - 0.35 * cres) * (1 + 0.7 * this.bangEnv),
        flash: prof.flash, flashEvery: prof.flashEvery, pulseDecaySec: prof.pulseDecaySec, energy: null,
        palette: { dark: cols, bright: cols },
        modeFadeSec: Math.min(60, grow / Math.max(0.5, this.bps)), minBars: 0,
        sway: prof.sway * mm.swayF, kick: prof.kick * mm.kickF, burst: 0, trip: prof.trip,
        dim: clamp(prof.dim * mm.dimF * (1 - 0.22 * tension) * (1 + 0.12 * this.bloom) * (1 - 0.65 * pv('breath')) * (1 - 0.25 * cres), 0.15, 1.1),
        transitions: ['grow'], transitionBeats: grow,
        feedback: clamp(prof.feedback + mm.fbAdd + this.g.fb, 0, 0.95),
        // Crescendo: Sog nach innen (implodieren), Urknall: Schub nach aussen
        fbZoom: prof.fbZoom + 0.004 * tension + 0.03 * pv('dive') - 0.008 * cres + 0.03 * this.bangEnv, fbRot: prof.fbRot * (1 + this.g.speed),
        modes: prof.modes
      };
      const view = Object.assign({}, s);
      view.styleP = sp;
      // Beat-Reaktion: unten zaehlt noch, wie treibend Station und Stimmung sind, ganz oben schlaegt jede Phase voll zu
      const bk = s.orgBeat == null ? 0.7 : s.orgBeat;
      const beatK = bk * lerp(clamp(prof.kick * mm.kickF, 0, 1), 1, bk * bk * bk) * (1 - 0.9 * pv('still')) * (1 - 0.7 * pv('breath'));
      view.reactivity = lerp(s.reactivity == null ? 0.3 : s.reactivity, 1, 0.8 * beatK);   // auch das Bild der Gattung folgt direkter
      sp.kick *= 0.5 + bk;
      view.saturation = (s.saturation == null ? 1 : s.saturation) * prof.sat * mm.satF * (1 + this.g.sat) * (1 - 0.3 * tension) * (1 + 0.3 * this.bloom);
      view.hue = (s.hue || 0) + mm.hue + this.g.hue;
      view.accentHue = 180 * pv('flip');
      view.trip = clamp((s.trip || 0) + mm.tripAdd + Math.max(0, this.g.trip) + 0.15 * tension + 0.7 * pv('mirror'), 0, 1);
      view.particles = clamp((s.particles || 0) * prof.parts * Math.exp(this.g.parts) * (1 + 1.2 * this.bloom), 0, 1);
      view.orgKick = this.kick;
      // Lebensebene: Wachstumsart gleitet mit langsamem Zufallsweg, Spannung treibt das Wachstum
      const KA = O.life.kinds[this.slots[0]], KB = O.life.kinds[this.slots[1]];
      for (let i = 0; i < 2; i++) {
        const tau = 60 * lerp(1.8, 0.6, life);
        this.lifeDrift[i] += -this.lifeDrift[i] * dt / tau + O.life.drift * Math.sqrt(2 * dt / tau) * this._gauss();
      }
      const layer = s.orgLifeLayer == null ? 0.7 : s.orgLifeLayer;
      // Fortschritt: g waechst ueber das Kapitel, am Ende loest sich das Bild auf, wenn kein Urknall kommt
      const uu = clamp((this.bc - this.ch.start) / this.ch.len, 0, 1);
      const gw = (SV.flags.growth === false ? 0 : (s.orgGrowth == null ? 0.8 : s.orgGrowth)) * uu;
      const dis = !this.ch.bang && !s.orgHold && gw > 0 ? clamp((uu - this.ch.dis) / (1 - this.ch.dis), 0, 1) : 0;
      const o = this.origin || [0.5, 0.5];
      if (SV.flags.growth !== false && (s.orgGrowth == null ? 0.8 : s.orgGrowth) > 0) view.evolve = Math.min(s.evolve == null ? 0.6 : s.evolve, O.growth.evolveMax);
      view.grow = { T: this.ch.spread || 15, g: uu, dis, x: o[0], y: o[1], n: this.ch.n, amt: SV.flags.growth === false ? 0 : (s.orgGrowth == null ? 0.8 : s.orgGrowth) };
      // Koerper: Groesse waechst ueber das Kapitel, am Ende Loecher (Aufloesung) oder Schwungholen (Ereignis)
      const BD = O.body, growAmt = SV.flags.growth === false ? 0 : (s.orgGrowth == null ? 0.8 : s.orgGrowth);
      view.body = {
        n: this.ch.n, g: uu, x: o[0], y: o[1], T: this.ch.spread || 12, dis, pre: cres, beat: beatK, ray: s.orgRay == null ? 0.6 : s.orgRay, next: this.plan, ev: this.event || null, tension,
        size: lerp(BD.size[1], lerp(BD.size[0], BD.size[1], sstep(0, 0.7, uu)), growAmt) - BD.sparse * this.sparse - 0.45 * dis + 0.08 * this.bloom
      };
      view.life = {
        amt: layer > 0 ? clamp(layer * prof.lifeAmt * (1 + 0.25 * this.bloom), 0, 1) : 0,
        // Lebenszyklus: unter Spannung wuchert es (mehr Nahrung), nach der Aufloesung stirbt es teilweise ab und keimt neu
        // das Puzzle fuellt sich: im Lauf des Kapitels mehr Nahrung, im Crescendo am meisten
        // die alte Art zieht sich im Lauf des Kapitels zurueck, die neue waechst: das Bild laeuft nicht dauerhaft voll
        fa: clamp((KA.fk[0] + this.lifeDrift[0]) * (1 + 0.15 * tension + 0.15 * cres), 0.01, 0.1),
        fb: clamp((KB.fk[0] - this.lifeDrift[0]) * (1 + 0.15 * tension + 0.15 * cres), 0.01, 0.1),
        ka: clamp(KA.fk[1] + this.lifeDrift[1] * 0.4 + 0.009 * this.bloom + (this.newest === 0 ? -O.life.expand * gw : O.life.aging * clamp(u, 0, 1)) + 0.022 * dis, 0.044, 0.08),
        kb: clamp(KB.fk[1] - this.lifeDrift[1] * 0.4 + 0.009 * this.bloom + (this.newest === 1 ? -O.life.expand * gw : O.life.aging * clamp(u, 0, 1)) + 0.022 * dis, 0.044, 0.08),
        inter: (() => {
          const I = O.life.inter[this.inter.id];
          const eOld = I.old, eNew = I.new;
          return [this.inter.s, this.newest === 0 ? eNew : eOld, this.newest === 1 ? eNew : eOld];
        })(),
        flow: lerp(0.15, 0.6, life) * (1 + tension + 2 * this.bangEnv),
        desert: lerp(0.0, 0.014, this.sparse) * (1 - 0.5 * cres) * (1 - 0.6 * gw) + 0.012 * dis + (SV.flags.oneBody !== false ? 0.004 : 0),   // im Koerper mehr freie Haut zwischen den Lebewesen
        glide: this.inter.fast ? 3 : 8,
        rate: prof.lifeRate * (1 + 0.6 * tension + 0.5 * this.bloom + cres) * lerp(0.7, 1.3, life) * (1 - 0.9 * pv('still')) * (this.inter.fast ? 1.6 : 1),
        seeds: this.seeds, refract: O.life.refract,
        bang: { id: this.bangN, x: this.bangPos[0], y: this.bangPos[1], kind: this.bangKind }
      };

      this.info = {
        station: prof.name, sub: prof.sub, life: prof.life, phase: this.phase,
        mood: moodId, moodAuto: autoMood, scores: this.moodScores, chapter: this.ch.n,
        species: this.ch.mode, prev: this.ch.prev, tension, bloom: this.bloom, pointe: pid ? O.pointe.kinds[pid].name : '',
        barsLeft: Math.max(0, Math.round((this.ch.len - (this.bc - this.ch.start)) / 4)),
        chapterLeftSec: Math.max(0, (this.ch.len - (this.bc - this.ch.start)) / this.bps),
        chapterSec: this.ch.len / this.bps,
        phaseMin: (now - this.phaseSince) / 60000,
        dwellLeftMin: s.orgDrive === 'music' ? Math.max(0, this.dwellMin - (now - this.stLast) / 60000) : 0,
        eveLeftMin: s.orgDrive === 'evening' ? this._eveLeft(s) : null,
        bangNext: this.plan ? O.body.events[this.plan.kind].name : '',
        lifeKind: O.life.kinds[this.slots[this.newest]].name + ' ' + O.life.inter[this.inter.id].name + ' ' + O.life.kinds[this.slots[1 - this.newest]].name,
        bpm: this.det.bpm, loud: this._relLoud(), peak: this.peak, seed: this.seed, log: this.log
      };
      return { view, mode };
    }
  }

  SV.Organism = Organism;
})();
