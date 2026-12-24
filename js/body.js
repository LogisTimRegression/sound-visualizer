/* Koerper des Organismus: Stroemung, Masse, Pigment, Sporen und Licht auf der GPU (Shader in body-shaders.js).
   Ein Geschwindigkeitsfeld bewegt alles. Braucht Halbfloat-Texturen (WebGL 1 mit Erweiterung); fehlen sie,
   bleibt SV.Body.create() null und der Renderer nimmt den bisherigen Weg mit einzelnen Ebenen. */
window.SV = window.SV || {};

(function () {
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const lerp = (a, b, k) => a + (b - a) * k;
  const KINDS = ['bang', 'implode', 'rift', 'flood', 'divide', 'bloom', 'spores', 'molt'];
  const EVU = ['uEk', 'uEp', 'uEt', 'uEs', 'uEf', 'uPre'];
  const STD = ['uPx', 'uAsp', 'uDt', 'uTime', 'uGB'];
  const FRM = ['uArm', 'uArmB', 'uCore'], ARMS = 15;
  const sst = x => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
  const swell = x => sst(Math.pow(clamp(x, 0, 1), 1.35));   // startet langsam, wird schneller, laeuft weich aus

  class Body {
    /* Programme uebersetzen im Hintergrund; erst wenn alle fertig sind, darf der Koerper zeichnen */
    ready() { let ok = true; for (const k in this.p) if (!this.R._ready(this.p[k])) { ok = false; if (!this.R.par) break; } return ok; }

    static create(R) {
      const gl = R.gl;
      const hf = gl.getExtension('OES_texture_half_float');
      if (!hf || !gl.getExtension('OES_texture_half_float_linear')) return null;
      gl.getExtension('EXT_color_buffer_half_float');
      if (gl.getParameter(gl.MAX_VERTEX_TEXTURE_IMAGE_UNITS) < 4 || R.precision !== 'highp') return null;
      const b = new Body(R, hf.HALF_FLOAT_OES);
      const t = b._tex(8, 8, true);
      const ok = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
      b._free(t);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      if (!ok) return null;
      b._build();
      return b;
    }

    constructor(R, HALF) {
      this.R = R; this.gl = R.gl; this.HALF = HALF;
      this.C = SV.theme.organism.body;
      this.time = Math.random() * 200;
      this.ev = null; this.evSeen = null; this.n = null;
      this.arms = Array.from({ length: ARMS }, () => ({ st: 'idle', t: 0, len: 0, v: 0, a: 0, curl: 0, w: 0.08, ph: Math.random() * 6.28, wait: 0, ox: 0, oy: 0, max: 0, T: 6, par: -1, at: 0 }));
      this.armBuf = new Float32Array(ARMS * 4); this.armBufB = new Float32Array(ARMS * 4); this.coreBuf = new Float32Array(9);
      this.pos = [0, 0]; this.img = [0, 0]; this.core = 0; this.age = 0; this.buds = [{ t: -8 }, { t: -20 }]; this.split = null; this.grow = 0; this.wait = 0; this.sp = 1; this.statK = 0;
      this.nw = { x: 0, y: 0, t: 0, T: 8, on: false };
      this.size = 0.4; this.holes = 0; this.pre = 0; this.preS = 0; this.kick = 0; this.high = 0; this.beat = new SV.BeatDriver(); this.lean = [0, 0];
      this.heart = [0, 0]; this.light = 0; this.init = true; this.resetNew = false;
    }

    _tex(w, h, half, nearest) {
      const gl = this.gl, tex = gl.createTexture(), f = nearest ? gl.NEAREST : gl.LINEAR;
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, half ? this.HALF : gl.UNSIGNED_BYTE, null);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, f);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, f);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      const fb = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
      gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
      return { tex, fb, w, h, gb: 1 };
    }
    _free(t) { if (t) { this.gl.deleteTexture(t.tex); this.gl.deleteFramebuffer(t.fb); } }

    _build() {
      const B = SV.BODY, P = (src, names) => this.R._rawProgram(src, STD.concat(names));
      const DR = EVU.concat(FRM, ['uV', 'uBase', 'uHeart']);
      this.p = {
        advect: P(B.advect, DR), diverge: P(B.diverge, ['uV']), jacobi: P(B.jacobi, ['uP', 'uD', 'uK']), project: P(B.project, ['uP', 'uV']),
        total: P(B.total, DR), mass: P(B.mass, EVU.concat(FRM, ['uW', 'uM', 'uLife', 'uLifeH', 'uSize', 'uWv', 'uWa'])),
        aux: P(B.aux, EVU.concat(['uW', 'uX', 'uM', 'uNew', 'uAuxP'])),
        pigment: P(B.pigment, ['uW', 'uX', 'uM', 'uC', 'uSa', 'uSb', 'uPig', 'uTwo', 'uHab', 'uImg']),
        lifeAdv: P(B.lifeAdv, ['uW', 'uL', 'uLG']), spores: P(B.spores, ['uW', 'uX', 'uM', 'uS', 'uLife', 'uSp']),
        shade: P(B.shade, ['uX', 'uM', 'uC', 'uLife', 'uG', 'uMPx', 'uLPx', 'uC0', 'uC1', 'uC2', 'uLight', 'uSh', 'uHeart', 'uBt', 'uWv', 'uWa', 'uStat', 'uRay', 'uRayK']),
        ray: P(B.ray, ['uM', 'uC', 'uCr', 'uC2']),
        stat: P(B.stat, ['uC', 'uM', 'uOld', 'uK']),
        blur: P(B.blur, ['uC', 'uDir']),
        dots: this.R._rawProgram(B.sporeFS, ['uS', 'uC', 'uW', 'uX', 'uM', 'uH', 'uAsp', 'uAmt', 'uTimeS', 'uC2', 'uLight', 'uHeart', 'uBt'], B.sporeVS)
      };
      const gl = this.gl, N = this.C.spores, ids = new Float32Array(N * N * 2);
      for (let i = 0; i < N * N; i++) { ids[i * 2] = (i % N + 0.5) / N; ids[i * 2 + 1] = (Math.floor(i / N) + 0.5) / N; }
      this.ids = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, this.ids);
      gl.bufferData(gl.ARRAY_BUFFER, ids, gl.STATIC_DRAW);
      this.S = [this._tex(N, N, false, true), this._tex(N, N, false, true)];
      this.Q = [this._tex(1, 1, true, true), this._tex(1, 1, true, true)];
      this.sceneB = null;
    }

    _alloc(W, H, asp) {
      const C = this.C, even = x => Math.max(16, Math.round(x));
      if (!this.grid || Math.abs(this.asp - asp) > 0.01) {
        for (const t of this.all || []) this._free(t);
        const pair = (h, half) => [this._tex(even(h * asp), h, half), this._tex(even(h * asp), h, half)];
        this.V = pair(C.flowGrid, true); this.P = pair(C.flowGrid, true); this.D = this._tex(even(C.flowGrid * asp), C.flowGrid, true);
        this.W = this._tex(even(C.flowGrid * asp), C.flowGrid, true);
        this.M = pair(C.massGrid, true); this.X = pair(C.massGrid, true);
        this.G = pair(C.glowGrid, false);
        this.L = this._tex(even(C.ray.grid * asp), C.ray.grid, false);
        this.all = [this.L, ...this.V, ...this.P, this.D, this.W, ...this.M, ...this.X, ...this.G];
        for (const t of [...this.V, ...this.P, this.D, this.W, ...this.M, ...this.X]) t.gb = SV.BODY.guard;
        this.asp = asp; this.grid = true; this.init = true;
      }
      if (!this.C2 || this.C2[0].w !== W || this.C2[0].h !== H) {
        const old = this.C2;
        this.C2 = [this._tex(W, H, true), this._tex(W, H, true)];
        this._free(this.sceneB); this.sceneB = this._tex(W, H, false);
        if (old) {   // Bild in die neue Aufloesung uebernehmen, kein Sprung
          const gl = this.gl, pr = this.R.copyProg;
          gl.useProgram(pr.p); this.R._quad(pr);
          gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, old[0].tex);
          gl.uniform1i(pr.u.uTex, 0); gl.uniform2f(pr.u.uRes, W, H);
          gl.bindFramebuffer(gl.FRAMEBUFFER, this.C2[0].fb); gl.viewport(0, 0, W, H);
          gl.drawArrays(gl.TRIANGLES, 0, 6);
          old.forEach(t => this._free(t));
        }
      }
    }

    /* Zustand aus dem Organismus nachziehen: Kapitel, Pfuetze, Ereignis, Ankuendigung */
    _state(b, dt, mode) {
      const C = this.C, asp = this.asp;
      const px = [(b.x - 0.5) * asp, b.y - 0.5];
      if (b.n !== this.n) {
        const first = this.n === null;
        this.n = b.n;
        const E = b.ev, fresh = E && E.id !== this.evSeen && !first;
        if (E) this.evSeen = E.id;
        if (fresh) {
          const k = KINDS.indexOf(E.kind), Q = C.events[E.kind];
          this.ev = { k, Q, t: 0, T: E.T, x: (E.x - 0.5) * asp, y: E.y - 0.5, a: E.ang, seed: E.seed, form: E.form, petals: E.petals };
        }
        this._reform(first, first || (fresh && this.ev.Q.clear > 0), px, b);
        this.nw = { x: px[0], y: px[1], t: 0, T: b.T, on: !fresh, live: true };
        this.resetNew = !first;
        if (first) { this.nw.live = false; this.size = 0.2; }
      }
      else if (this.change && !this.nw.live) {   // Gattung von Hand gewechselt: waechst aus dem Herz heraus
        this.nw = { x: this.heart[0], y: this.heart[1], t: 0, T: 7, on: true, live: true }; this.resetNew = true;
      }
      this.change = false;
      if (this.nw.live) {
        this.nw.t += dt;
        const done = this.nw.on ? this.nw.t > this.nw.T * 1.15 : !this.ev;
        if (done) this.nw.live = false;
      }
      let e = this.ev;
      if (e) {
        e.t += dt;
        const u = e.t / e.T, Q = e.Q;
        const w = clamp((u - Q.start) / (1 - Q.start), 0, 1.25);
        const R = u < Q.start ? 0 : C.reach * Math.pow(w, Q.ease);
        e.speed = (R - (e.R || 0)) / Math.max(1e-3, dt); e.R = R; e.u = Math.min(1, u);
        e.act = clamp((1.2 - u) / 0.2, 0, 1);
        if (u >= 1.2) this.ev = null;
      }
      const s1 = 1 - Math.exp(-dt / 2.5);
      this.size += (b.size - this.size) * s1;
      this.holes += (b.dis - this.holes) * s1;
      this.next = b.next;
      this.pre = this.ev ? 0 : b.pre;
      this.preS += (this.pre - this.preS) * (1 - Math.exp(-dt / (this.pre ? 0.15 : 0.45)));   // Schwung klingt aus, statt mit dem Ereignis abzureissen
    }

    /* Neues Kapitel: nach einem raeumenden Ereignis beginnt der Koerper als Keim am Ort des Geschehens.
       Sonst zieht er die Arme ein, sammelt sich und fliesst in neuer Gestalt wieder aus. */
    _reform(first, clears, px, b) {
      const e = this.ev;
      if (clears) {
        this.wait = first ? 0 : e.T * e.Q.regrow; this.age = 0; this.core = 0;
        this.at = first ? px : [e.x, e.y]; this.jump = !first; if (first) { this.pos = px.slice(); this.img = px.slice(); }
        for (const A of this.arms) { A.st = 'idle'; A.len = 0; A.v = 0; A.wait = 0.3 + Math.random() * 2; }
        this.buds.forEach((o, i) => { o.t = -10 - i * 12 - Math.random() * 8; });
      } else {
        this.age = 0; this.at = null; this.wait = 0;
        const kind = e ? KINDS[e.k] : '';
        const n = kind === 'bloom' ? e.petals : 0;
        this.arms.forEach((A, i) => {
          if (A.st !== 'idle') this._pull(A, 1.6 + Math.random() * 2.4);
          A.wait = Math.random() * 2;
          if (i < n) A.next = { a: i * 6.2832 / n, w: 0.075, T: 3.5, reach: 0.8 };   // Bluete: Blaetter bleiben als Arme stehen
        });
        if (kind === 'divide') this.split = { t: 0, a: e.a, x: e.x, y: e.y };
      }
    }
    _pull(A, T) { A.st = 'back'; A.t = 0; A.from = A.len; A.T = T; }

    /* Gestalt weiterfuehren: Kern wandert und waechst, Arme fliessen vor und zurueck, Knospen loesen sich und verschmelzen wieder */
    _form(dt, b, q) {
      const C0 = this.C, C = C0.form, asp = this.asp, R = Math.random, u = b.g || 0;
      const sp = lerp(0.65, 1.45, q.energy) * clamp(q.speed, 0.4, 1.8), d = dt * sp;
      if (this.wait > 0) {
        this.wait -= dt;
        if (this.wait <= 0 && this.jump) { this.pos = this.at.slice(); this.jump = false; }
      }
      const live = this.wait <= 0;
      // Schlag: Kern schwillt, Koerper wippt, Arme schnellen im Wechsel vor (gerade Schlaege die einen, ungerade die anderen)
      const BC = C0.beat, bt = this.beat, K = bt.k, punch = 1 + K * (BC.core * bt.hit - BC.wind * bt.wind);
      this.lean = [K * BC.dance * bt.sway, -K * BC.dance * (0.7 * bt.hit - 0.5 * bt.wind)];
      const ox = this.lean[0], oy = this.lean[1];
      if (live) this.age += d;
      this.roam = (this.roam || 0) + d;
      const tw = this.roam * 0.11, roam = sst(this.age / 14);
      const tgt = [lerp(this.at ? this.at[0] : this.pos[0], C.roam[0] * asp * Math.sin(tw * 1.3 + 1), roam), lerp(this.at ? this.at[1] : this.pos[1], C.roam[1] * Math.sin(tw * 1.9), roam)];
      // Kern: waechst ueber das ganze Kapitel, in Schueben; vor einem Ereignis zieht er sich zusammen
      const surge = 0.5 + 0.5 * Math.sin(this.roam * 0.36);
      const rc = (C.core[0] + (C.core[1] - C.core[0]) * clamp((this.size - 0.2) / 0.45, 0, 1.15)) * (0.92 + 0.12 * surge) * (1 - 0.18 * this.preS);
      this.core += ((live ? rc * swell(0.25 + this.age / (C.pourSec * 0.6)) : 0) - this.core) * (1 - Math.exp(-dt / 0.9));
      const ks = 1 - Math.exp(-dt / 2.2);
      for (const i of [0, 1]) this.pos[i] += (tgt[i] - this.pos[i]) * ks * (live ? 1 : 0);
      for (const i of [0, 1]) this.img[i] += (this.pos[i] - this.img[i]) * (1 - Math.exp(-dt / 1.6));
      this.heart = this.pos;

      const main = 10, nMain = Math.round(lerp(C.arms[0], C.arms[1], sst(u * 1.3))), nSub = Math.round(5 * sst((u + 0.1) / 0.6));
      const fold = 1 - 0.4 * sst(this.preS) - 0.5 * sst(b.dis || 0);
      this.arms.forEach((A, i) => {
        const sub = i >= main, l0 = A.len;
        if (A.st === 'idle') {
          A.wait -= live ? d : 0;
          const par = sub ? this.arms[(i - main + (A.n || 0)) % main] : null;
          const may = live && A.wait <= 0 && (sub ? i - main < nSub && par.st === 'hold' && par.len > 0.25 : i < nMain || (A.next && !this.ev)) && (b.dis || 0) < 0.1 && this.preS < 0.1;
          if (may) {
            const N = A.next; A.next = null; A.n = (A.n || 0) + 1;
            if (sub) {
              A.par = this.arms.indexOf(par); A.at = 0.45 + 0.35 * R();
              A.a = (R() < 0.5 ? -1 : 1) * (0.6 + 0.6 * R()); A.w = par.w * (0.55 + 0.25 * R()); A.max = 0.18 + 0.28 * R(); A.curl = (R() - 0.5) * 3;
            } else {
              // freieste Richtung suchen, damit sich Arme nicht stapeln
              let best = -1, a = 0;
              for (let k = 0; k < 7; k++) {
                const c = R() * 6.2832; let m = 9;
                for (let j = 0; j < main; j++) if (j !== i && this.arms[j].st !== 'idle') m = Math.min(m, Math.abs(Math.atan2(Math.sin(c - this.arms[j].a), Math.cos(c - this.arms[j].a))));
                if (m + R() * 0.3 > best) { best = m; a = c; }
              }
              A.par = -1; A.a = N ? N.a : a;
              const c = Math.cos(A.a), z = Math.sin(A.a);
              const reach = Math.min((asp * 0.5 - this.pos[0] * Math.sign(c)) / Math.max(0.05, Math.abs(c)), (0.5 - this.pos[1] * Math.sign(z)) / Math.max(0.05, Math.abs(z)));
              A.max = clamp(reach * (N ? N.reach : C.reach[0] + (C.reach[1] - C.reach[0]) * R()) * (0.65 + 0.45 * u), 0.2, 1.1);
              A.w = N ? N.w : C.width[0] + (C.width[1] - C.width[0]) * R() * (0.6 + 0.4 * u); A.curl = (R() < 0.5 ? -1 : 1) * (0.35 + 0.75 * R()) / Math.max(0.6, A.max * 1.5);
            }
            A.st = 'grow'; A.t = 0; A.T = (N ? N.T : C.pourSec * (0.45 + 0.5 * R())) * (sub ? 0.7 : 1);
          }
        } else if (A.st === 'grow') {
          A.t += d; A.len = A.max * swell(A.t / A.T);
          if (A.t >= A.T) { A.st = 'hold'; A.t = 0; A.T = C.holdSec[0] + (C.holdSec[1] - C.holdSec[0]) * R(); }
        } else if (A.st === 'hold') {
          A.t += d; A.len = A.max * (1 + 0.06 * Math.sin(A.t * 0.7) * sst(A.t / 3));
          if (A.t >= A.T || (sub && this.arms[A.par].st === 'back')) this._pull(A, 5 + 4 * R());
        } else {
          A.t += d; A.len = A.from * (1 - sst(A.t / A.T));
          if (A.t >= A.T) { A.st = 'idle'; A.len = 0; A.wait = 1 + 4 * R(); }
        }
        A.v += ((A.len - l0) / Math.max(1e-3, dt) - A.v) * (1 - Math.exp(-dt / 0.2));
        // Ansatz: Kern oder Stelle auf dem Elternarm
        const mine = i % 2 === bt.on ? 1 : 0.3, hB = A.hb || 0;
        A.hb = hB + (mine * bt.hit - hB) * (1 - Math.exp(-dt / 0.03));
        const reachB = 1 + K * (BC.arms * A.hb - 0.5 * BC.wind * bt.wind), swing = K * BC.whip * A.hb * (i % 4 < 2 ? 1 : -1);
        let x = this.pos[0] + ox, y = this.pos[1] + oy, a = swing + A.a + 0.16 * Math.sin(this.roam * 0.23 + A.ph) + (sub ? 0 : this.roam * 0.012);
        if (sub && A.par >= 0) {
          const P = this.arms[A.par], X = P.shown * A.at, dx = Math.cos(P.dir), dy = Math.sin(P.dir), c = P.curl * X * X;
          x = P.x + dx * X - dy * c; y = P.y + dy * X + dx * c; a += P.dir + Math.atan(2 * P.curl * X);
        }
        A.x = x; A.y = y; A.dir = a; A.shown = A.len * fold * reachB;
        this.armBuf.set([x, y, a, A.shown], i * 4); this.armBufB.set([A.curl, A.w * (sub ? 1 : 1 - 0.15 * this.preS) * (1 + 0.3 * K * A.hb), A.v + A.shown * K * BC.arms * (A.hb - hB) / Math.max(1e-3, dt) * 0.5, A.ph], i * 4);
      });

      // Kern und Knospen. Eine Knospe schnuert sich ab, zieht einen Bogen und wird wieder aufgenommen.
      this.coreBuf.fill(0); const core = this.core * punch, cx = this.pos[0] + ox, cy = this.pos[1] + oy;
      this.coreBuf.set([cx, cy, core], 0);
      this.buds.forEach((o, i) => {
        if (live && !this.split) o.t += d;
        const T = o.T || 22;
        if (o.t > T) { o.t = -6 - R() * 14; o.T = 16 + R() * 12; o.a = R() * 6.28; o.w = (R() < 0.5 ? -1 : 1) * (0.1 + 0.12 * R()); o.r = 0.055 + 0.05 * R(); o.d = 0.36 + 0.2 * R(); }
        if (o.t <= 0) return;
        if (!o.r) { o.a = R() * 6.28; o.w = 0.15; o.r = 0.08; o.d = 0.42; }
        const k = o.t / T, D = (o.d + this.core * 0.5) * sst(Math.min(k / 0.45, (1 - k) / 0.4)) * fold, a = o.a + o.w * o.t;
        this.coreBuf.set([cx + Math.cos(a) * D * 1.25 * punch, cy + Math.sin(a) * D * 0.85 * punch, o.r * punch * sst(Math.min(k, 1 - k) / 0.12)], 3 + i * 3);
      });
      const S = this.split;
      if (S) {   // Teilung: zwei gleich grosse Koerper, die auseinandergehen und spaeter wieder verschmelzen
        S.t += dt;
        const T = 17, k = S.t / T, D = 0.44 * sst(Math.min(S.t / 5, (T - S.t) / 6)), dx = Math.cos(S.a), dy = Math.sin(S.a);
        this.coreBuf.set([cx - dx * D, cy - dy * D, core, cx + dx * D, cy + dy * D, core * sst(Math.min(k, 1 - k) / 0.1), 0, 0, 0]);
        for (let i = 0; i < ARMS; i++) if (this.arms[i].par < 0) { const g = Math.cos(this.arms[i].dir - S.a) > 0 ? 1 : -1; this.armBuf[i * 4] += g * dx * D; this.armBuf[i * 4 + 1] += g * dy * D; this.arms[i].x += g * dx * D; this.arms[i].y += g * dy * D; }
        if (S.t > T) { this.split = null; this.buds.forEach((o, i) => { o.t = -8 - 10 * i; }); }
      }
    }

    /* Laeuft gerade ein Gattungswechsel? Dann braucht das Pigment beide Bilder. */
    transitioning() { return this.nw.live; }

    _ev(u) {
      const gl = this.gl, e = this.ev;
      if (!e && this.pre > 0) this.nextS = this.next;
      const n = !e && this.preS > 0.002 ? this.nextS : null;
      if (e) {
        gl.uniform1f(u.uEk, e.k); gl.uniform4f(u.uEp, e.x, e.y, e.a, e.seed);
        gl.uniform4f(u.uEt, e.u, e.R, Math.min(2.5, e.speed), e.act); gl.uniform4f(u.uEs, e.Q.push, e.Q.clear, e.Q.heat, e.Q.width);
        gl.uniform2f(u.uEf, e.form, e.petals); gl.uniform1f(u.uPre, this.preS);
      } else {
        gl.uniform1f(u.uEk, n ? KINDS.indexOf(n.kind) : 0);
        gl.uniform4f(u.uEp, n ? (n.x - 0.5) * this.asp : 0, n ? n.y - 0.5 : 0, n ? n.ang : 0, n ? n.seed : 0);
        gl.uniform4f(u.uEt, 0, 0, 0, 0); gl.uniform4f(u.uEs, 0, 0, 0, 0.1); gl.uniform2f(u.uEf, n ? n.form : 0, n ? n.petals : 5);
        gl.uniform1f(u.uPre, n ? this.preS : 0);
      }
    }

    /* Durchgang: Programm, Ziel, Texturen { uName: textur } */
    _pass(pr, dst, tex, set) {
      const gl = this.gl, u = pr.u;
      gl.useProgram(pr.p);
      this.R._quad(pr);
      gl.bindFramebuffer(gl.FRAMEBUFFER, dst.fb);
      gl.viewport(0, 0, dst.w, dst.h);
      gl.uniform2f(u.uPx, 1 / dst.w, 1 / dst.h);
      gl.uniform1f(u.uAsp, this.asp); gl.uniform1f(u.uDt, this.dt); gl.uniform1f(u.uTime, this.time); gl.uniform1f(u.uGB, dst.gb || 1);
      let i = 0;
      for (const [n, t] of Object.entries(tex)) { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t.tex); gl.uniform1i(u[n], i++); }
      if (u.uEk) this._ev(u);
      if (u.uArm) { gl.uniform4fv(u.uArm, this.armBuf); gl.uniform4fv(u.uArmB, this.armBufB); gl.uniform3fv(u.uCore, this.coreBuf); }
      if (set) set(u, gl);
      gl.drawArrays(gl.TRIANGLES, 0, 6);
    }

    /* Teil 1, vor Lebensebene und Bild: Stroemung und Masse */
    flow(dt, b, q, W, H, asp) {
      const C = this.C, p = this.p;
      this.dt = dt = Math.min(dt, 0.066);
      this._alloc(W, H, asp);
      this._state(b, dt);
      this.beat.update(dt, q.raw, b.beat || 0, q.idle, q.gate);
      this._form(dt, b, q);
      this.time += dt * lerp(0.6, 1.5, q.energy) * q.speed;
      const base = C.flow * lerp(0.6, 1.5, q.energy) * q.speed * (1 + 0.5 * b.tension);
      const bt = this.beat, BC = C.beat, K = bt.k;
      this.kick = K * (BC.push * bt.hit * bt.hit - 0.5 * bt.wind);
      const swirl = K * BC.swirl * bt.hit * bt.hit * bt.dir;
      const drv = (u, gl) => { gl.uniform4f(u.uBase, base, this.kick, C.vorticity, swirl); gl.uniform2f(u.uHeart, this.heart[0], this.heart[1]); };
      const swap = a => a.reverse();
      this._pass(p.advect, this.V[1], { uV: this.V[0] }, drv); swap(this.V);
      this._pass(p.diverge, this.D, { uV: this.V[0] });
      for (let i = 0; i < C.pressure; i++) { this._pass(p.jacobi, this.P[1], { uP: this.P[0], uD: this.D }, (u, gl) => gl.uniform1f(u.uK, i ? 1 : 0.8)); swap(this.P); }
      this._pass(p.project, this.V[1], { uP: this.P[0], uV: this.V[0] }); swap(this.V);
      this._pass(p.total, this.W, { uV: this.V[0] }, drv);
      const steps = this.init ? 30 : 1;   // Erststart: Dicke einschwingen lassen
      for (let i = 0; i < steps; i++) {
        this._pass(p.mass, this.M[1], { uW: this.W, uM: this.M[0], uLife: q.lifeTex || this.S[0] }, (u, gl) => {
          gl.uniform1f(u.uLifeH, q.lifeTex ? q.life : 0);
          gl.uniform4f(u.uSize, this.holes, BC.bump, K * Math.max(bt.hit, bt.wind), 11);
          gl.uniform4fv(u.uWv, bt.r); gl.uniform4fv(u.uWa, bt.a);
        }); swap(this.M);
      }
      this._pass(p.aux, this.X[1], { uW: this.W, uX: this.X[0], uM: this.M[0] }, (u, gl) => {
        const n = this.nw, R = 0.03 + C.reach * Math.pow(clamp(n.t / n.T, 0, 1.3), C.frontEase);
        gl.uniform4f(u.uNew, n.x, n.y, R, n.live && n.on ? 1 : 0);
        gl.uniform3f(u.uAuxP, C.springSec, C.maxWarp, this.resetNew ? 1 : 0);
      }); swap(this.X);
      this.resetNew = false; this.init = false;
    }

    /* Teil 2: Pigment, Sporen, Beleuchtung. Ergebnis landet in out (Framebuffer des Renderers). */
    render(out, sceneA, two, life, b, q, pal) {
      const C = this.C, p = this.p, dt = this.dt, gl = this.gl;
      const M = this.M[0], X = this.X[0], swap = a => a.reverse(), solid = q.solid;
      this._pass(p.pigment, this.C2[1], { uW: this.W, uX: X, uM: M, uC: this.C2[0], uSa: sceneA, uSb: this.sceneB }, (u, gl) => {
        gl.uniform2f(u.uImg, this.img[0] * (1 - solid), this.img[1] * (1 - solid));
        gl.uniform4f(u.uPig, lerp(lerp(C.soak[0], C.soak[1], q.trail), 0.05, solid) * (1 - 0.6 * this.beat.k), lerp(1, 0.08, solid), C.smokeSec, solid);
        gl.uniform1f(u.uTwo, two ? 1 : 0); gl.uniform1f(u.uHab, lerp(C.habitat, 0.8, solid));
      }); swap(this.C2);
      const t0 = this.sporeT || 0; this.sporeT = t0 + dt;
      const sp = this.ev && this.ev.k === 6 ? Math.min(1, this.ev.u * 2) * this.ev.act : 0;
      this._pass(p.spores, this.S[1], { uW: this.W, uX: X, uM: M, uS: this.S[0], uLife: life }, (u, gl) => gl.uniform4f(u.uSp, sp, t0, this.sporeT, Math.random() * 50)); swap(this.S);

      // ein Licht fuer alles, wandert langsam und springt mit dem Schlag weiter
      this.light += dt * 0.13 * q.speed;
      const bt = this.beat, BC = C.beat, K = bt.k, lamp = bt.lamp;
      const lx = 0.62 * Math.cos(this.light + 2.2 + lamp), ly = 0.45 + 0.25 * Math.sin(this.light * 0.7 + lamp * 1.3), ll = Math.hypot(lx, ly, 0.75);
      const L = [lx / ll, ly / ll, 0.75 / ll];
      const beat = u => {   // Bildruck, Helligkeit, Wellenleuchten
        gl.uniform4f(u.uHeart, this.heart[0], this.heart[1], 0, 0);
        gl.uniform4f(u.uBt, K * BC.zoom * (bt.hit - 0.35 * bt.wind) * (1 - 0.5 * solid), lerp((1 - K * BC.dark) * (1 + K * BC.flare * bt.light), 1, solid), K * bt.light, BC.wave);
      };
      this.high += (q.high - this.high) * (1 - Math.exp(-dt / 0.08));
      const col = (u, gl) => { gl.uniform3fv(u.uC0, pal[0]); gl.uniform3fv(u.uC1, pal[1]); gl.uniform3fv(u.uC2, pal[2]); gl.uniform3fv(u.uLight, L); };
      this._pass(p.stat, this.Q[1], { uC: this.C2[0], uM: M, uOld: this.Q[0] }, (u, gl) => gl.uniform1f(u.uK, this.statK < 1 ? 1 : 1 - Math.exp(-dt / C.exposeSec))); swap(this.Q); this.statK++;
      // Herzlicht: Grundwert traege, der Schlag kommt nur obendrauf; sammelt sich vor einem Ereignis und bricht dann heraus
      const RY = C.ray, ev = this.ev, S = this.split;
      const want = SV.flags.heartLight === false ? 0 : (b.ray || 0) * (1 - solid) * sst(this.core / 0.1) * (S ? 1 - sst(Math.min(S.t / 1.8, (17 - S.t) / 4)) : 1)
        * (RY.base + RY.energy * q.energy + RY.tension * (b.tension || 0) + RY.event * (ev ? ev.act * sst(ev.u * 1.5) : sst(this.preS) * 0.5));
      this.rayK = (this.rayK || 0) + (want - (this.rayK || 0)) * (1 - Math.exp(-dt / RY.sec));
      const rk = this.rayK * (1 + K * RY.beat * bt.light);
      if (rk > 0.004) this._pass(p.ray, this.L, { uM: M, uC: this.C2[0] }, (u, gl) => { gl.uniform3f(u.uCr, this.heart[0] + this.lean[0], this.heart[1] + this.lean[1], this.core); gl.uniform3fv(u.uC2, pal[2]); });
      this._pass(p.shade, out, { uX: X, uM: M, uC: this.C2[0], uLife: life, uG: this.G[0], uStat: this.Q[0], uRay: this.L }, (u, gl) => {
        col(u, gl); gl.uniform1f(u.uRayK, rk);
        gl.uniform2f(u.uMPx, 1 / M.w, 1 / M.h); gl.uniform2f(u.uLPx, 1 / life.w, 1 / life.h);
        gl.uniform4f(u.uSh, q.life, q.film, solid, this.high); beat(u); gl.uniform4fv(u.uWv, bt.r); gl.uniform4fv(u.uWa, bt.a);
      });
      // Sporen: gehoeren zum Stoff (Farbe, Licht, Stroemung), liegen aber in eigener Tiefe
      const amt = q.spores > 0 ? clamp(q.spores * (1 + (this.ev ? this.ev.Q.heat * this.ev.act : 0)) + sp * 0.8, 0, 1) : 0;
      if (amt > 0.003) {
        const pr = p.dots, u = pr.u, N = C.spores;
        gl.useProgram(pr.p);
        gl.bindBuffer(gl.ARRAY_BUFFER, this.ids);
        gl.enableVertexAttribArray(pr.a); gl.vertexAttribPointer(pr.a, 2, gl.FLOAT, false, 0, 0);
        [['uS', this.S[0]], ['uC', this.C2[0]], ['uW', this.W], ['uX', X], ['uM', M]].forEach(([n, t], i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t.tex); gl.uniform1i(u[n], i); });
        beat(u); gl.uniform1f(u.uH, out.h); gl.uniform1f(u.uAsp, this.asp); gl.uniform1f(u.uAmt, amt); gl.uniform1f(u.uTimeS, this.sporeT);
        gl.uniform3fv(u.uC2, pal[2]); gl.uniform3fv(u.uLight, L);
        gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
        gl.drawArrays(gl.POINTS, 0, N * N);
        gl.disable(gl.BLEND);
      }
      // Lichtschein fuer das naechste Bild: beleuchtet das Wasser um den Koerper
      const G = this.G;
      this._pass(p.blur, G[1], { uC: out }, (u, gl) => gl.uniform2f(u.uDir, 2.2 / G[0].w, 0));
      this._pass(p.blur, G[0], { uC: G[1] }, (u, gl) => gl.uniform2f(u.uDir, 0, 2.2 / G[0].h));
    }

    /* Zufaellige Stelle im Koerper (uv im Bild) */
    spot() {
      const on = this.arms.filter(A => A.shown > 0.15), A = on.length && Math.random() < 0.6 ? on[Math.floor(Math.random() * on.length)] : null;
      const t = Math.random(), r = this.core * 0.8 * Math.sqrt(Math.random()), a = A ? A.dir : t * 6.2832, d = A ? A.shown * t * 0.9 : r;
      const x = (A ? A.x : this.pos[0]) + Math.cos(a) * d, y = (A ? A.y : this.pos[1]) + Math.sin(a) * d;
      return [clamp(x / this.asp + 0.5, 0.02, 0.98), clamp(y + 0.5, 0.02, 0.98)];
    }

    /* Lebewesen mit dem Stoff mitziehen (einmal je Bild) */
    carryLife(lg) {
      for (const L of [lg.A, lg.B]) {
        this._pass(this.p.lifeAdv, L[1 - lg.i], { uW: this.W, uL: L[lg.i] }, (u, gl) => gl.uniform2f(u.uLG, lg.w, lg.h));
      }
      lg.i = 1 - lg.i;
    }
  }

  SV.Body = Body;
  SV.EVENT_KINDS = KINDS;
})();
