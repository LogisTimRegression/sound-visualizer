/* Riff: Lebenslauf der Gebilde und Lichtregie. Laeuft einmal pro Bild auf der CPU, der Shader (shaders.js, reef) zeichnet nur.
   Gebilde wachsen aus einem gemeinsamen Kern, draengen sich gegenseitig zur Seite und werden einzeln abgeloest,
   das Riff ist nie leer. Licht: zwei Hauptlichter, dazu Leuchtadern und Punktlicht, gesetzt von erkannten Beats.
   Werte in theme.js -> reef. */
window.SV = window.SV || {};

(function () {
  const N = 12;
  const hexRgb = h => { const n = parseInt(h.slice(1), 16); return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]; };
  const norm = v => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

  class Reef {
    constructor() {
      this.K = SV.theme.reef;
      this.objs = null;
      this.t = 0;
      this.idleT = 0;
      this.chapter = null;
      this.punch = 0;
      this.lastBeat = null;
      this.lastHit = -1e9;
      this.lastSpot = -1e9;
      this.hiAvg = 0;
      this.hits = 0;
      this.veins = 0;
      this.look = 0;
      this.lights = [0, 1].map(i => ({ env: 0.5 - 0.3 * i, tgt: 0, dir: norm(this.K.lights[i].dir), to: norm(this.K.lights[i].dir), col: [1, 1, 1], colTo: [1, 1, 1], back: 0, backTo: 0 }));
      this.lastLight = 0;
      // Puffer fuer den Shader
      this.uPos = new Float32Array(N * 4);
      this.uUp = new Float32Array(N * 3);
      this.uRight = new Float32Array(N * 3);
      this.uMat = new Float32Array(N * 4);
      this.uDir = new Float32Array(8);
      this.uCol = new Float32Array(8);
      this.uCam = [0, 0, 4, 0];
      this.uGlow = [0, 0, 0, 1];
    }

    /* Platz i im Riff: Sonnenblumen-Anordnung auf einer flachen, breiten Kuppel, die zur Kamera zeigt */
    _place(i) {
      const r = Math.sqrt((i + 0.35) / N), a = i * 2.39996 + this.turn;
      return [Math.cos(a) * r * 1.42, Math.sin(a) * r * 0.68, 0.62 * Math.sqrt(1 - r * r) - 0.12 + (Math.random() - 0.5) * 0.16];
    }

    /* neues Gebilde auf Platz o: Art, die es gerade am seltensten gibt, nie dieselbe wie vorher */
    _seed(o) {
      const types = this.K.types;
      const cnt = types.map((_, k) => this.objs.filter(x => x && x !== o && x.type === k).length);
      let best = 0, bs = 1e9;
      types.forEach((t, k) => {
        if (!t.weight || k === o.type) return;
        const s = (cnt[k] + Math.random() * 0.9) / t.weight;
        if (s < bs) { bs = s; best = k; }
      });
      const T = types[best];
      o.type = best;
      o.seed = Math.random();
      o.hue = (Math.random() - 0.5) * 2 * this.K.hueVar;
      o.size = T.size[0] + Math.random() * (T.size[1] - T.size[0]);
      o.home = this._place(o.i);
      o.up = norm([o.home[0] * 0.8 + (Math.random() - 0.5) * 0.5, o.home[1] * 1.5 + (Math.random() - 0.5) * 0.5, 0.35 + o.home[2] * 0.6]);
      o.spin = Math.random() * 6.28;
      o.growSec = this._range(this.K.growSec);
      o.life = this._range(this.K.lifeSec);
      o.age = 0;
      o.old = false;
    }
    _range(r) { return r[0] + Math.random() * (r[1] - r[0]); }

    _reset() {
      this.dist = null;
      this.turn = Math.random() * 6.28;
      this.objs = new Array(N).fill(null);
      for (let i = 0; i < N; i++) {
        const o = { i, type: -1, u: 0, v: [0, 0, 0], kick: 0, spot: 0, wait: 0 };
        this.objs[i] = o;
        this._seed(o);
        // Einstieg: die inneren stehen schon halb, die aeusseren kommen nacheinander dazu
        o.u = i < this.K.startWith ? 0.62 + 0.25 * Math.random() : 0;
        o.wait = i < this.K.startWith ? 0 : (i - this.K.startWith) * this.K.staggerSec * (0.6 + 0.8 * Math.random());
        o.age = Math.random() * 0.5 * o.life;
        o.pos = o.home.map(x => x * (0.4 + 0.6 * o.u));
      }
    }

    /* f: rohe Audiowerte (ungeglaettet), k: { dt, now, idle, sp, react, pal, gov, strobe, grow, bps, zoom, rot, speed } */
    update(f, k) {
      const K = this.K, dt = k.dt;
      if (!this.objs || k.now - (this.lastNow || 0) > 4000) this._reset();
      this.lastNow = k.now;
      const mv = Math.min(2, k.speed || 1);
      this.t += dt * mv;

      // ---- Lebenslauf ----
      const G = k.grow;
      if (G && this.chapter !== null && G.n !== this.chapter) this.objs.forEach(o => { o.old = true; o.wait = Math.random() * 5; });   // neues Kapitel: alle werden nacheinander abgeloest
      this.chapter = G ? G.n : null;
      const beat = this.lastBeat !== null && f.beatCount !== this.lastBeat;
      this.lastBeat = f.beatCount;
      for (const o of this.objs) {
        if (o.wait > 0) o.wait -= dt * mv;
        o.age += dt * mv;
        if (!G && o.u >= 1 && o.age > o.life && !this.objs.some(x => x.old)) o.old = true;           // immer nur eines auf einmal
        const allowed = !G || G.g >= (o.i - 3) / N * 0.75;           // im Organismus folgt die Zahl dem Kapitel
        const want = o.old || !allowed ? 0 : 1;
        if (o.wait <= 0) {
          if (want) o.u = Math.min(1, o.u + dt * mv / o.growSec);
          else o.u = Math.max(0, o.u - dt * mv / K.retractSec);
        }
        if (o.old && o.u <= 0) { this._seed(o); o.wait = 0.5 + Math.random() * 2; }
        // langsamer Start, dann schneller, weicher Schluss
        const x = o.u * o.u, s = x * (3 - 2 * x) * 0.6 + x * 0.4;
        o.s = s;
        o.kick *= Math.exp(-dt / 0.28);
        o.spot *= Math.exp(-dt / 0.35);
        o.r = o.size * s * (1 + 0.05 * o.kick);
      }
      // Draengen: Nachbarn schieben sich zur Seite, eine Feder zieht zurueck an den eigenen Platz
      const reach = K.types;
      for (const o of this.objs) {
        const a = [0, 0, 0];
        for (let c = 0; c < 3; c++) a[c] = (o.home[c] * (0.35 + 0.65 * o.s) - o.pos[c]) * 5;
        for (const p of this.objs) {
          if (p === o || p.r < 0.01) continue;
          const d = [o.pos[0] - p.pos[0], o.pos[1] - p.pos[1], o.pos[2] - p.pos[2]], l = Math.hypot(...d) + 1e-4;
          const need = (o.r * reach[o.type].body + p.r * reach[p.type].body) * K.overlap;
          if (l < need) for (let c = 0; c < 3; c++) a[c] += d[c] / l * (need - l) * 26;
        }
        for (let c = 0; c < 3; c++) o.v[c] = (o.v[c] + a[c] * dt) * Math.exp(-dt * 3.2);
      }
      for (const o of this.objs) for (let c = 0; c < 3; c++) o.pos[c] += o.v[c] * dt;
      // Bildmitte: der Schwerpunkt des Riffs bleibt vor der Kamera
      let mx = 0, my = 0, mw = 1e-3;
      for (const o of this.objs) { mx += o.pos[0] * o.r; my += o.pos[1] * o.r; mw += o.r; }
      // Abstand so, dass das Riff das Bild fuellt, ohne oben und unten anzustossen (Nadeln duerfen hinausragen)
      let ex = 0.9, ey = 0.6;
      for (const o of this.objs) { const b = o.r * K.types[o.type].body; ex = Math.max(ex, Math.abs(o.pos[0]) + b); ey = Math.max(ey, Math.abs(o.pos[1]) + b); }
      const want = clamp(Math.max(ey / K.fill[1], ex / K.fill[0]) * 1.95 + 0.6, 3.4, 6.2);
      this.dist = this.dist == null ? want : this.dist + (want - this.dist) * (1 - Math.exp(-dt / 3));
      const gm = 1 - Math.exp(-dt / 1.5);
      for (const o of this.objs) { o.pos[0] -= mx / mw * gm; o.pos[1] -= my / mw * gm; }

      this._light(f, k, beat);

      // ---- Kamera: wiegt um das Riff, faehrt langsam vor und zurueck; Wandel (Groesse, Drehung) wird zur Kamerafahrt ----
      const zm = clamp(Math.pow(k.zoom || 1, 0.45), 0.85, 1.16);
      this.uCam[0] = K.camYaw * Math.sin(this.t * 0.11) + 0.12 * Math.sin(this.t * 0.043 + 1);
      this.uCam[1] = 0.1 + K.camPitch * Math.sin(this.t * 0.083 + 2);
      this.uCam[2] = this.dist / zm;
      this.uCam[3] = 0.25 * (k.rot || 0) + 0.05 * Math.sin(this.t * 0.061);

      // ---- Puffer ----
      for (const o of this.objs) {
        const i = o.i;
        const w = 0.09, ti = this.t;
        const up = norm([o.up[0] + w * Math.sin(ti * 0.5 + i * 2.1), o.up[1] + w * Math.sin(ti * 0.43 + i), o.up[2]]);
        const sp = o.spin + 0.15 * Math.sin(ti * 0.21 + i);
        const h = Math.abs(up[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
        const e1 = norm(cross(h, up)), e2 = cross(up, e1), c = Math.cos(sp), s = Math.sin(sp);
        this.uPos.set([o.pos[0], o.pos[1], o.pos[2], o.r > 0.012 ? o.r : 0], i * 4);
        this.uUp.set(up, i * 3);
        this.uRight.set([e1[0] * c + e2[0] * s, e1[1] * c + e2[1] * s, e1[2] * c + e2[2] * s], i * 3);
        this.uMat.set([o.type, o.seed, o.hue, o.spot], i * 4);
      }
    }

    /* Lichtregie. Jeder Schlag setzt das gerade dunklere der beiden Hauptlichter an eine neue Stelle, das andere klingt aus.
       Zwischen den Schlaegen bleibt immer ein Grundlicht. Volle Schlaege laufen ueber den Blitz-Waechter. */
    _light(f, k, beat) {
      const K = this.K, dt = k.dt;
      // Schlagkraft: ruhige Musik = Licht wandert, energische Musik = Licht schlaegt
      const e = k.idle ? 0 : clamp(0.55 * (f.level || 0) + 0.6 * (f.arousal || 0), 0, 1);
      const style = Math.min(1, 0.15 + (k.sp.flash == null ? 0.8 : k.sp.flash) * 1.1);
      const pT = clamp(e * 1.6, 0, 1) * style * (0.8 + 0.2 * k.react);
      this.punch += (pT - this.punch) * (1 - Math.exp(-dt / 2.5));
      const P = this.punch;
      const pick = not => { let i; do { i = Math.floor(Math.random() * K.lights.length); } while (i === not); return i; };
      const setLight = (L, id) => {
        const D = K.lights[id];
        L.to = norm(D.dir.map(x => x + (Math.random() - 0.5) * 0.35));
        const pc = k.pal[1 + Math.floor(Math.random() * 2)], own = hexRgb(D.color), mx = Math.max(0.2, ...pc);
        L.colTo = own.map((c, i) => c + (pc[i] / mx - c) * D.tint);
        L.backTo = D.back ? 1 : 0;
        if (L.env < 0.3 && P > 0.3) { L.dir = L.to; L.col = L.colTo; L.back = L.backTo; }   // im Dunkeln umsetzen
        this.lastLight = id;
      };
      this.calmT = (this.calmT || 0) + dt;
      if (beat && !k.strobe) {
        this.hits++;
        for (const o of this.objs) if (Math.random() < 0.3) o.kick = Math.max(o.kick, 0.4 + 0.6 * P);
        const full = P > 0.25 && k.now - this.lastHit > K.hitMinGapSec * 1000 && k.gov.allow(k.now);
        if (full) {
          this.lastHit = k.now;
          this.calmT = 0;
          const n = this.hits % 16;
          if (n === K.neonBeat) this.veins = 1;                       // Neon-Schlag: nur Adern und Kanten
          else {
            const L = this.lights[0].env < this.lights[1].env ? this.lights[0] : this.lights[1];
            for (const M of this.lights) if (M !== L) M.tgt *= 0.3;      // das vorige Licht macht Platz: jeder Schlag zeigt eine andere Seite
            setLight(L, n === 0 ? 0 : pick(this.lastLight));
            L.tgt = n === 0 ? 1.15 : 0.75 + 0.35 * Math.random();
            this.veins = Math.max(this.veins, Math.random() < 0.35 ? 0.7 : 0.15);
          }
        }
      }
      // Hoehen (Hi-Hat, Snare): ein einzelnes Gebilde leuchtet kurz auf, nur lokal
      const hi = f.high || 0;
      if (!k.idle && !k.strobe && hi > this.hiAvg * 1.35 + 0.06 && k.now - this.lastSpot > K.spotMinGapSec * 1000) {
        this.lastSpot = k.now;
        const c = this.objs.filter(o => o.s > 0.5);
        if (c.length) c[Math.floor(Math.random() * c.length)].spot = 0.35 + 0.65 * P;
      }
      this.hiAvg += (hi - this.hiAvg) * (1 - Math.exp(-dt / 0.35));
      // ruhig: alle paar Sekunden gleitet ein Licht an eine neue Stelle
      if (P <= 0.3 && this.calmT > K.calmMoveSec) { this.calmT = 0; setLight(this.lights[this.hits++ % 2], pick(this.lastLight)); }
      const floor = K.floor[0] + (K.floor[1] - K.floor[0]) * P;
      const decay = K.decaySec[0] + (K.decaySec[1] - K.decaySec[0]) * P;
      this.lights.forEach((L, i) => {
        L.tgt *= Math.exp(-dt / decay);
        const calm = (0.5 + 0.35 * Math.sin(this.t * 0.35 + i * 3.1)) * (1 - P) * (1 - P);
        const want = Math.max(L.tgt, calm, floor * (i ? 0.6 : 1));
        L.env += (want - L.env) * (1 - Math.exp(-dt / (want > L.env ? K.attackSec : 0.06)));
        const g = 1 - Math.exp(-dt / 1.6);
        L.dir = norm(L.dir.map((x, c) => x + (L.to[c] - x) * g));
        L.col = L.col.map((x, c) => x + (L.colTo[c] - x) * g);
        L.back += (L.backTo - L.back) * g;
        this.uDir.set([...L.dir, L.env], i * 4);
        this.uCol.set([...L.col, L.back], i * 4);
      });
      this.veins *= Math.exp(-dt / 0.45);
      this.uGlow[0] += (Math.max(this.veins, 0.16 + 0.1 * (1 - P)) - this.uGlow[0]) * (1 - Math.exp(-dt / 0.06));
      this.uGlow[1] = this.t;
      this.uGlow[2] = floor;
      this.uGlow[3] = this.objs.reduce((a, o) => a + o.s, 0) / N;
    }

    apply(gl, u) {
      gl.uniform4fv(u.uRPos, this.uPos);
      gl.uniform3fv(u.uRUp, this.uUp);
      gl.uniform3fv(u.uRRight, this.uRight);
      gl.uniform4fv(u.uRMat, this.uMat);
      gl.uniform4fv(u.uRDir, this.uDir);
      gl.uniform4fv(u.uRCol, this.uCol);
      gl.uniform4fv(u.uRCam, this.uCam);
      gl.uniform4fv(u.uRGlow, this.uGlow);
    }
  }
  SV.Reef = Reef;
})();
