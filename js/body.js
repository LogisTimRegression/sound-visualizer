/* Koerper des Organismus: Stroemung, Masse, Pigment, Sporen und Licht auf der GPU (Shader in body-shaders.js).
   Ein Geschwindigkeitsfeld bewegt alles. Braucht Halbfloat-Texturen (WebGL 1 mit Erweiterung); fehlen sie,
   bleibt SV.Body.create() null und der Renderer nimmt den bisherigen Weg mit einzelnen Ebenen. */
window.SV = window.SV || {};

(function () {
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const lerp = (a, b, k) => a + (b - a) * k;
  const KINDS = ['bang', 'implode', 'rift', 'flood', 'divide', 'bloom', 'spores', 'molt'];
  const EVU = ['uEk', 'uEp', 'uEt', 'uEs', 'uEf', 'uPre'];
  const STD = ['uPx', 'uAsp', 'uDt', 'uTime'];

  class Body {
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
      this.pud = { x: 0, y: 0, R: 0, t: 0, T: 10, seed: 1 };
      this.nw = { x: 0, y: 0, t: 0, T: 8, on: false };
      this.size = 0.4; this.holes = 0; this.pre = 0; this.nerv = 9; this.nervAmp = 0; this.kick = 0; this.high = 0;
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
      return { tex, fb, w, h };
    }
    _free(t) { if (t) { this.gl.deleteTexture(t.tex); this.gl.deleteFramebuffer(t.fb); } }

    _build() {
      const B = SV.BODY, P = (src, names) => this.R._rawProgram(src, STD.concat(names));
      const DR = EVU.concat(['uV', 'uBase', 'uHeart']);
      this.p = {
        advect: P(B.advect, DR), diverge: P(B.diverge, ['uV']), jacobi: P(B.jacobi, ['uP', 'uD', 'uK']), project: P(B.project, ['uP', 'uV']),
        total: P(B.total, DR), mass: P(B.mass, EVU.concat(['uW', 'uM', 'uLife', 'uLifeH', 'uPud', 'uSize', 'uInit'])),
        aux: P(B.aux, EVU.concat(['uW', 'uX', 'uM', 'uNew', 'uAuxP'])),
        pigment: P(B.pigment, ['uW', 'uX', 'uM', 'uC', 'uSa', 'uSb', 'uPig', 'uTwo', 'uHab']),
        lifeAdv: P(B.lifeAdv, ['uW', 'uL', 'uLG']), spores: P(B.spores, ['uW', 'uX', 'uM', 'uS', 'uLife', 'uSp']),
        shade: P(B.shade, ['uX', 'uM', 'uC', 'uLife', 'uG', 'uMPx', 'uLPx', 'uC0', 'uC1', 'uC2', 'uLight', 'uSh', 'uNerv']),
        blur: P(B.blur, ['uC', 'uDir']),
        dots: this.R._rawProgram(B.sporeFS, ['uS', 'uC', 'uW', 'uX', 'uH', 'uAsp', 'uAmt', 'uTimeS', 'uC2', 'uLight'], B.sporeVS)
      };
      const gl = this.gl, N = this.C.spores, ids = new Float32Array(N * N * 2);
      for (let i = 0; i < N * N; i++) { ids[i * 2] = (i % N + 0.5) / N; ids[i * 2 + 1] = (Math.floor(i / N) + 0.5) / N; }
      this.ids = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, this.ids);
      gl.bufferData(gl.ARRAY_BUFFER, ids, gl.STATIC_DRAW);
      this.S = [this._tex(N, N, false, true), this._tex(N, N, false, true)];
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
        this.all = [...this.V, ...this.P, this.D, this.W, ...this.M, ...this.X, ...this.G];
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
        const clears = first || (this.ev && fresh && this.ev.Q.clear > 0);
        if (clears) this.pud = { x: this.ev && fresh ? this.ev.x : px[0], y: this.ev && fresh ? this.ev.y : px[1], t: first ? 0.3 * b.T : -this.ev.T * this.ev.Q.regrow, T: b.T, seed: Math.random() * 40, R: 0 };
        this.nw = { x: px[0], y: px[1], t: 0, T: b.T, on: !fresh, live: true };
        this.resetNew = !first;
        if (first) { this.nw.live = false; this.size = 0.2; }
      }
      else if (this.change && !this.nw.live) {   // Gattung von Hand gewechselt: waechst aus dem Herz heraus
        this.nw = { x: this.heart[0], y: this.heart[1], t: 0, T: 7, on: true, live: true }; this.resetNew = true;
      }
      this.change = false;
      const P = this.pud;
      P.t += dt;
      P.R = P.t < 0 ? -1 : C.puddle[0] + (C.puddle[1] - C.puddle[0]) * Math.pow(Math.min(1.3, P.t / P.T), C.puddleEase);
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
        const R = u < Q.start ? 0 : 0.02 + C.reach * Math.pow(w, Q.ease);
        e.speed = (R - (e.R || 0)) / Math.max(1e-3, dt); e.R = R; e.u = Math.min(1, u);
        e.act = clamp((1.2 - u) / 0.2, 0, 1);
        if (u >= 1.2) this.ev = null;
      }
      const s1 = 1 - Math.exp(-dt / 2.5);
      this.size += (b.size - this.size) * s1;
      this.holes += (b.dis - this.holes) * s1;
      this.next = b.next;
      this.pre = this.ev ? 0 : b.pre;
      const tw = this.R.t * 0.05;
      this.heart = [0.16 * asp * Math.sin(tw * 1.3 + 1), 0.13 * Math.sin(tw * 1.9)];
    }

    /* Laeuft gerade ein Gattungswechsel? Dann braucht das Pigment beide Bilder. */
    transitioning() { return this.nw.live; }

    _ev(u) {
      const gl = this.gl, e = this.ev, n = !e && this.pre > 0 ? this.next : null;
      if (e) {
        gl.uniform1f(u.uEk, e.k); gl.uniform4f(u.uEp, e.x, e.y, e.a, e.seed);
        gl.uniform4f(u.uEt, e.u, e.R, Math.min(2.5, e.speed), e.act); gl.uniform4f(u.uEs, e.Q.push, e.Q.clear, e.Q.heat, e.Q.width);
        gl.uniform2f(u.uEf, e.form, e.petals); gl.uniform1f(u.uPre, 0);
      } else {
        gl.uniform1f(u.uEk, n ? KINDS.indexOf(n.kind) : 0);
        gl.uniform4f(u.uEp, n ? (n.x - 0.5) * this.asp : 0, n ? n.y - 0.5 : 0, n ? n.ang : 0, n ? n.seed : 0);
        gl.uniform4f(u.uEt, 0, 0, 0, 0); gl.uniform4f(u.uEs, 0, 0, 0, 0.1); gl.uniform2f(u.uEf, n ? n.form : 0, n ? n.petals : 5);
        gl.uniform1f(u.uPre, n ? this.pre : 0);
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
      gl.uniform1f(u.uAsp, this.asp); gl.uniform1f(u.uDt, this.dt); gl.uniform1f(u.uTime, this.time);
      let i = 0;
      for (const [n, t] of Object.entries(tex)) { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t.tex); gl.uniform1i(u[n], i++); }
      if (u.uEk) this._ev(u);
      if (set) set(u, gl);
      gl.drawArrays(gl.TRIANGLES, 0, 6);
    }

    /* Teil 1, vor Lebensebene und Bild: Stroemung und Masse */
    flow(dt, b, q, W, H, asp) {
      const C = this.C, p = this.p;
      this.dt = dt = Math.min(dt, 0.04);
      this._alloc(W, H, asp);
      this._state(b, dt);
      this.time += dt * lerp(0.6, 1.5, q.energy) * q.speed;
      const base = C.flow * lerp(0.6, 1.5, q.energy) * q.speed * (1 + 0.5 * b.tension);
      this.kick += (q.pulse * q.kick * C.kick - this.kick) * (1 - Math.exp(-dt / 0.06));
      const drv = (u, gl) => { gl.uniform4f(u.uBase, base, this.kick, C.vorticity, 0); gl.uniform2f(u.uHeart, this.heart[0], this.heart[1]); };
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
          gl.uniform4f(u.uPud, this.pud.x, this.pud.y, this.pud.R, this.pud.seed);
          gl.uniform4f(u.uSize, this.size, this.holes, this.heart[0], this.heart[1]); gl.uniform1f(u.uInit, 0);
        }); swap(this.M);
      }
      this._pass(p.aux, this.X[1], { uW: this.W, uX: this.X[0], uM: this.M[0] }, (u, gl) => {
        const n = this.nw, R = 0.03 + C.reach * Math.pow(clamp(n.t / n.T, 0, 1.3), C.puddleEase);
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
        gl.uniform4f(u.uPig, lerp(lerp(C.soak[0], C.soak[1], q.trail), 0.05, solid), lerp(1, 0.3, solid), C.smokeSec, solid);
        gl.uniform1f(u.uTwo, two ? 1 : 0); gl.uniform1f(u.uHab, lerp(C.habitat, 0.8, solid));
      }); swap(this.C2);
      const t0 = this.sporeT || 0; this.sporeT = t0 + dt;
      const sp = this.ev && this.ev.k === 6 ? Math.min(1, this.ev.u * 2) * this.ev.act : 0;
      this._pass(p.spores, this.S[1], { uW: this.W, uX: X, uM: M, uS: this.S[0], uLife: life }, (u, gl) => gl.uniform4f(u.uSp, sp, t0, this.sporeT, Math.random() * 50)); swap(this.S);

      // ein Licht fuer alles, wandert langsam; Schlag setzt einen Nervenimpuls ab
      this.light += dt * 0.13 * q.speed;
      const lx = 0.62 * Math.cos(this.light + 2.2), ly = 0.45 + 0.25 * Math.sin(this.light * 0.7), ll = Math.hypot(lx, ly, 0.75);
      const L = [lx / ll, ly / ll, 0.75 / ll];
      if (q.beat) { this.nerv = 0; this.nervAmp = q.level * C.nerve; }
      this.nerv += dt * C.nerveSpeed * (0.35 + 1.1 * this.nerv);     // startet langsam, wird schneller
      this.high += (q.high - this.high) * (1 - Math.exp(-dt / 0.08));
      const col = (u, gl) => { gl.uniform3fv(u.uC0, pal[0]); gl.uniform3fv(u.uC1, pal[1]); gl.uniform3fv(u.uC2, pal[2]); gl.uniform3fv(u.uLight, L); };
      this._pass(p.shade, out, { uX: X, uM: M, uC: this.C2[0], uLife: life, uG: this.G[0] }, (u, gl) => {
        col(u, gl);
        gl.uniform2f(u.uMPx, 1 / M.w, 1 / M.h); gl.uniform2f(u.uLPx, 1 / life.w, 1 / life.h);
        gl.uniform4f(u.uSh, q.life, q.film, solid, this.high); gl.uniform4f(u.uNerv, this.nerv, this.nervAmp * Math.exp(-this.nerv * 1.2), this.heart[0], this.heart[1]);
      });
      // Sporen: gehoeren zum Stoff (Farbe, Licht, Stroemung), liegen aber in eigener Tiefe
      const amt = q.spores > 0 ? clamp(q.spores * (1 + (this.ev ? this.ev.Q.heat * this.ev.act : 0)) + sp * 0.8, 0, 1) : 0;
      if (amt > 0.003) {
        const pr = p.dots, u = pr.u, N = C.spores;
        gl.useProgram(pr.p);
        gl.bindBuffer(gl.ARRAY_BUFFER, this.ids);
        gl.enableVertexAttribArray(pr.a); gl.vertexAttribPointer(pr.a, 2, gl.FLOAT, false, 0, 0);
        [['uS', this.S[0]], ['uC', this.C2[0]], ['uW', this.W], ['uX', X]].forEach(([n, t], i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t.tex); gl.uniform1i(u[n], i); });
        gl.uniform1f(u.uH, out.h); gl.uniform1f(u.uAsp, this.asp); gl.uniform1f(u.uAmt, amt); gl.uniform1f(u.uTimeS, this.sporeT);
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
