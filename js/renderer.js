/* WebGL-Renderer: zeichnet den aktiven Modus, Ueberblendung, Blitze, Strobe, Blackout. */
window.SV = window.SV || {};

(function () {
  const hexToRgb = h => {
    const n = parseInt(h.replace('#', ''), 16);
    return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
  };

  function rgbToHsl([r, g, b]) {
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
    let h = 0, s = 0;
    const l = (mx + mn) / 2;
    if (mx !== mn) {
      const d = mx - mn;
      s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn);
      if (mx === r) h = (g - b) / d + (g < b ? 6 : 0);
      else if (mx === g) h = (b - r) / d + 2;
      else h = (r - g) / d + 4;
      h /= 6;
    }
    return [h, s, l];
  }
  function hslToRgb([h, s, l]) {
    if (s === 0) return [l, l, l];
    const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
    const p = 2 * l - q;
    const f = t => {
      t = (t % 1 + 1) % 1;
      if (t < 1 / 6) return p + (q - p) * 6 * t;
      if (t < 1 / 2) return q;
      if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
      return p;
    };
    return [f(h + 1 / 3), f(h), f(h - 1 / 3)];
  }
  const adjust = (rgb, hueDeg, sat) => {
    const hsl = rgbToHsl(rgb);
    hsl[0] += hueDeg / 360;
    hsl[1] = Math.max(0, Math.min(1, hsl[1] * sat));
    return hslToRgb(hsl);
  };
  const TRANS = { blend: 0, dissolve: 1, radial: 2, zoom: 3 };
  const ZERO16 = new Array(16).fill(0);
  const lerp3 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

  /* Palette aus der Stimmung: bilineare Mischung der vier Ecken */
  function moodPalette(arousal, bright) {
    const m = SV.theme.mood;
    const out = [];
    for (let i = 0; i < 3; i++) {
      const low = lerp3(hexToRgb(m.calmDark[i]), hexToRgb(m.calmBright[i]), bright);
      const high = lerp3(hexToRgb(m.hotDark[i]), hexToRgb(m.hotBright[i]), bright);
      out.push(lerp3(low, high, arousal));
    }
    return out;
  }

  class Renderer {
    constructor(canvas, opts) {
      this.canvas = canvas;
      this.pixelRatio = opts.pixelRatio || 1;
      this.getInput = opts.getInput; // () => ({ f, s })
      this.clips = opts.clips || null; // SV.ClipDeck oder null
      this.vtex = new Map();           // Clip -> Textur
      const gl = canvas.getContext('webgl', {
        alpha: false, antialias: false, premultipliedAlpha: false,
        preserveDrawingBuffer: !!opts.preserve, powerPreference: 'high-performance'
      });
      if (!gl) throw new Error('WebGL nicht verfügbar');
      this.gl = gl;
      const hp = gl.getShaderPrecisionFormat(gl.FRAGMENT_SHADER, gl.HIGH_FLOAT);
      this.precision = hp && hp.precision > 0 ? 'highp' : 'mediump';
      this.programs = {};
      for (const m of SV.MODES) this.programs[m.id] = this._program(SV.SHADERS[m.id]);
      this.fbProg = this._rawProgram(SV.FEEDBACK_SHADER, ['uScene', 'uHist', 'uRes', 'uFb', 'uZoom', 'uRot', 'uHue', 'uTime', 'uDrift']);
      this.presentProg = this._rawProgram(SV.PRESENT_SHADER, ['uTex', 'uRes', 'uIntensity', 'uStrobe', 'uMaxLum', 'uStrobeCol']);
      this.transType = 0;
      this.transSeed = 0;
      const buf = gl.createBuffer();
      this.buf = buf;
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]), gl.STATIC_DRAW);

      this.R = SV.theme.render;
      this.L = SV.limits;
      this.gov = new SV.FlashGovernor(this.L.maxFlashesPerSecond);
      this.strobeCol = hexToRgb(this.R.strobeColor);
      this.t = 0;
      this.pulse = 0;
      this.flash = 0;
      this.black = 1;
      this.lastBeat = null;
      this.lastStrobe = 0;
      this.strobeUntil = 0;
      this.cur = null;
      this.prev = null;
      this.fade = 1;
      this.pal = null;
      this.burst = 0;
      this.burstPos = [0, 0];
      this.burstSeed = 0;
      this.lastBurst = 0;
      this.trip = 0;
      this.scale = SV.theme.render.startScale || 0.75;
      this.ftAvg = 1 / 60;
      this.adaptT = 0;
      this.goodFor = 0;
      this.lastDraw = 0;
      this.maxFps = 0;
      this.sm = null;
      this.last = performance.now();
      this.fps = 60;
      this.running = false;
    }

    _program(sceneSrc) {
      const names = ['uRes', 'uTime', 'uBass', 'uLowMid', 'uMid', 'uHigh', 'uLevel', 'uPulse', 'uFlash', 'uPhase', 'uBeat',
        'uArousal', 'uBright', 'uC0', 'uC1', 'uC2', 'uSpec',
        'uSway', 'uKick', 'uBurst', 'uTrip', 'uBurstSeed', 'uBurstPos', 'uRole', 'uProg', 'uTrans', 'uTSeed',
        'uVid0', 'uVid1', 'uVidAsp', 'uVidMix'];
      return this._rawProgram(SV.SHADER_HEAD + sceneSrc + SV.SHADER_TAIL, names);
    }

    _rawProgram(src, names) {
      const gl = this.gl;
      const vs = 'attribute vec2 a; void main(){ gl_Position = vec4(a, 0.0, 1.0); }';
      const fs = 'precision ' + this.precision + ' float;\n' + src;
      const sh = (type, src) => {
        const s = gl.createShader(type);
        gl.shaderSource(s, src);
        gl.compileShader(s);
        if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
        return s;
      };
      const p = gl.createProgram();
      gl.attachShader(p, sh(gl.VERTEX_SHADER, vs));
      gl.attachShader(p, sh(gl.FRAGMENT_SHADER, fs));
      gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
      const u = {};
      for (const n of names) u[n] = gl.getUniformLocation(p, n);
      return { p, u, a: gl.getAttribLocation(p, 'a') };
    }

    start() {
      if (this.running) return;
      this.running = true;
      const loop = now => {
        if (!this.running) return;
        // gedrosselt (z. B. Vorschau, waehrend das Ausgabefenster laeuft)
        if (!this.maxFps || now - this.lastDraw >= 1000 / this.maxFps - 2) {
          this.lastDraw = now;
          this.frame(now);
        }
        requestAnimationFrame(loop);
      };
      requestAnimationFrame(loop);
    }
    stop() { this.running = false; }

    _resize() {
      const c = this.canvas;
      const dpr = (window.devicePixelRatio || 1) * this.pixelRatio;
      const w = Math.max(1, Math.round(c.clientWidth * dpr));
      const h = Math.max(1, Math.round(c.clientHeight * dpr));
      if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
    }

    _targetPalette(f, s, sp) {
      let pal;
      if (s.autoPalette) {
        // Stil zieht die gemessene Energie in seine Richtung
        if (sp.palette) {
          // eigene Farbwelt des Stils, Klangfarbe waehlt zwischen dunkler und heller Variante
          const d = sp.palette.dark.map(hexToRgb), b = sp.palette.bright.map(hexToRgb);
          pal = d.map((c, i) => lerp3(c, b[i], f.brightness));
        } else {
          const ar = sp.energy == null ? f.arousal : f.arousal * 0.4 + sp.energy * 0.6;
          pal = moodPalette(ar, f.brightness);
        }
      }
      else pal = (SV.theme.palettes[s.palette] || SV.theme.palettes.Nacht).map(hexToRgb);
      const hue = (s.hue || 0) + (s.accentHue || 0);
      if (hue || s.saturation !== 1) pal = pal.map(c => adjust(c, hue, s.saturation));
      return pal;
    }

    frame(now) {
      const inp = this.getInput();
      const s = inp.s;
      // ohne Musik (kein Audio oder Stille): sanftes Atmen statt Stillstand
      const idle = !inp.f.active || inp.f.silent;
      let f = idle ? Object.assign({}, inp.f, {
        level: 0.45 + 0.15 * Math.sin(now * 0.0004), bass: 0.2 + 0.1 * Math.sin(now * 0.00027 + 1),
        mid: 0.3 + 0.1 * Math.sin(now * 0.00031 + 2), high: 0.2
      }) : inp.f;
      let dt = (now - this.last) / 1000;
      this.last = now;
      if (dt <= 0) return;
      if (dt > 0.1) dt = 0.1;
      this.fps += (1 / dt - this.fps) * 0.05;
      const R = this.R, L = this.L;
      const sp = s.styleP || SV.theme.styleNeutral;

      // Beat-Ereignisse
      const strobe = s.strobe || { active: false };
      if (this.lastBeat === null) this.lastBeat = f.beatCount;
      const newBeat = f.beatCount !== this.lastBeat;
      if (newBeat) {
        this.lastBeat = f.beatCount;
        this.pulse = 1;
        const every = sp.flashEvery || 1;
        if (!strobe.active && s.flashAmount * sp.flash > 0 && f.beatCount % every === 0 && this.gov.allow(now)) this.flash = 1;
        // kleine Explosion bei hartem Bass, je nach Stil haeufiger
        const motion = s.motion == null ? 1 : s.motion;
        const chance = (sp.burst || 0) * motion * (0.3 + 0.7 * (f.level || 0)) * (0.3 + 0.7 * (s.reactivity == null ? 0.3 : s.reactivity));
        if (chance > 0 && (f.bass || 0) > 0.5 && now - this.lastBurst > R.burstMinGapSec * 1000 && Math.random() < chance) {
          this.burst = 1;
          this.lastBurst = now;
          this.burstPos = [(Math.random() - 0.5) * 1.0, (Math.random() - 0.5) * 0.6];
          this.burstSeed = Math.random() * 100;
        }
      }
      this.burst = Math.max(0, this.burst - dt / 0.9);
      // Psychedelik waechst mit der Energie der Musik, weich nachgezogen
      const tripTarget = Math.min(1, (s.trip || 0) + (sp.trip || 0) * (0.3 + 0.7 * (f.arousal || 0)) * (f.active ? 1 : 0.3));
      this.trip += (tripTarget - this.trip) * (1 - Math.exp(-dt / 2));
      this.pulse *= Math.exp(-dt / (sp.pulseDecaySec || R.pulseDecaySec));

      // Audio-Einfluss glaetten: "fliessend" (lange Zeitkonstante) bis "direkt"
      const react = s.reactivity == null ? 0.3 : s.reactivity;
      const tau = 0.7 + (0.04 - 0.7) * react;
      const ks = 1 - Math.exp(-dt / tau);
      if (!this.sm) this.sm = { bass: 0, lowMid: 0, mid: 0, high: 0, level: 0, slow: 0.3, spec: new Array(16).fill(0) };
      const sm = this.sm;
      for (const key of ['bass', 'lowMid', 'mid', 'high', 'level']) sm[key] += ((f[key] || 0) - sm[key]) * ks;
      if (f.spec) for (let i = 0; i < 16; i++) sm.spec[i] += ((f.spec[i] || 0) - sm.spec[i]) * ks;
      sm.slow += ((f.level || 0) - sm.slow) * (1 - Math.exp(-dt / 2.5));
      this.react = react;
      f = Object.assign({}, f, { bass: sm.bass, lowMid: sm.lowMid, mid: sm.mid, high: sm.high, level: sm.level, spec: sm.spec });
      this.flash *= Math.exp(-dt / R.flashDecaySec);

      // Strobe: Takt am Beat ausgerichtet, nie schneller als strobeMaxHz
      let strobeVal = 0;
      if (strobe.active) {
        const beatSec = 60 / Math.max(40, f.bpm || 120);
        let interval = beatSec / 2;
        while (1 / interval > L.strobeMaxHz) interval *= 2;
        const minGap = Math.max(interval, 1 / L.strobeMaxHz) * 1000;
        const since = now - this.lastStrobe;
        const due = (newBeat && since > minGap * 0.95) || since >= minGap;
        if (due && this.gov.allow(now)) {
          this.lastStrobe = now;
          this.strobeUntil = now + L.strobeOnMs;
        }
      }
      if (now < this.strobeUntil) strobeVal = 1;

      // Blackout
      const blackTarget = s.blackout ? 0 : 1;
      this.black += (blackTarget - this.black) * (1 - Math.exp(-dt / (R.blackoutFadeSec / 3)));

      // Palette weich nachziehen
      const target = this._targetPalette(f, s, sp);
      if (!this.pal) this.pal = target;
      const k = 1 - Math.exp(-dt / (R.paletteBlendSec / 3));
      this.pal = this.pal.map((c, i) => lerp3(c, target[i], k));

      // Musikalische Zeit: schneller bei mehr Energie
      // Bewegungstempo folgt nur dem langsam geglaetteten Pegel: kein Ruckeln bei jedem Schlag
      this.t += dt * (s.speed || 1) * (sp.speed || 1) * (0.6 + 0.7 * this.sm.slow);

      // Moduswechsel als DJ-Uebergang: Typ je Stil, Dauer in Beats (bei sicherem Tempo) oder Sekunden
      const mode = this.programs[s.mode] ? s.mode : SV.MODES[0].id;
      if (this.cur === null) this.cur = mode;
      if (mode !== this.cur) {
        // mitten in einem Uebergang: das sichtbarere Bild wird zum alten
        this.prev = this.fade < 0.5 && this.prev ? this.prev : this.cur;
        this.cur = mode;
        this.fade = 0;
        const types = sp.transitions || R.transitions;
        this.transType = TRANS[types[Math.floor(Math.random() * types.length)]] || 0;
        this.transSeed = Math.random() * 50;
      }
      if (this.fade < 1) {
        const beatBased = sp.transitionBeats && !idle && (f.bpmConf > 0.3 || f.bpmLocked);
        const rate = beatBased ? (f.bpm / 60) / sp.transitionBeats : 1 / (sp.modeFadeSec || R.modeFadeSec);
        this.fade = Math.min(1, this.fade + dt * rate);
      }

      // Feedback: Spuren, Sog, Farbdrift. Kick zieht den Sog kurz an.
      const motion = s.motion == null ? 1 : s.motion;
      const fbOn = SV.flags.feedback !== false;
      const fb = fbOn ? Math.min(0.97, (sp.feedback || 0) + this.trip * 0.12) : 0;
      const zoom = 1 + ((sp.fbZoom || 1) - 1 + this.pulse * (sp.kick || 0) * 0.02 * motion) * dt * 60;
      const rotA = ((sp.fbRot || 0) + this.trip * 0.004) * dt * 60 * (s.speed || 1);
      const hueA = this.trip * 0.035 * dt * 60;

      this._resize();
      const gl = this.gl;
      this._clipFrame(s, f, dt);
      const CW = this.canvas.width, CH = this.canvas.height;
      this._adapt(dt);
      // interne Aufloesung: weiche Bilder brauchen keine volle Pixelzahl, hochskaliert wird linear
      const maxPx = SV.theme.render.maxRenderPixels || 1280 * 720;
      let sc = this.scale * Math.min(1, Math.sqrt(maxPx / (CW * CH)));
      const W = Math.max(16, Math.round(CW * sc)), H = Math.max(16, Math.round(CH * sc));
      this.iw = W;
      this.ih = H;
      this._targets(W, H);
      const flashAmt = (0.3 + 0.7 * this.react) * this.flash * (s.flashAmount || 0) * (sp.flash == null ? 1 : Math.min(1, sp.flash)) * L.flashMaxContrast;
      const common = { f, s, flashAmt, sp, motion };

      // 1) Szene (mit Uebergang) in Textur
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.tg.scene.fb);
      gl.viewport(0, 0, W, H);
      gl.disable(gl.BLEND);
      if (this.fade < 1 && this.prev && this.prev !== this.cur) {
        this._draw(this.prev, 0, this.fade, common);
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
        this._draw(this.cur, 1, this.fade, common);
        gl.disable(gl.BLEND);
      } else {
        this._draw(this.cur, 0, 0, common, true);
      }

      // 2) Feedback: Szene + verschobene, verblassende Vergangenheit
      const src = this.tg.hist[this.hi], dst = this.tg.hist[1 - this.hi];
      gl.bindFramebuffer(gl.FRAMEBUFFER, dst.fb);
      let pr = this.fbProg;
      gl.useProgram(pr.p);
      this._quad(pr);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.tg.scene.tex);
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, src.tex);
      gl.uniform1i(pr.u.uScene, 0);
      gl.uniform1i(pr.u.uHist, 1);
      gl.uniform2f(pr.u.uRes, W, H);
      gl.uniform1f(pr.u.uFb, Math.pow(fb, dt * 60));
      gl.uniform1f(pr.u.uZoom, zoom);
      gl.uniform1f(pr.u.uRot, rotA);
      gl.uniform1f(pr.u.uHue, hueA);
      gl.uniform1f(pr.u.uTime, this.t);
      gl.uniform1f(pr.u.uDrift, (sp.sway || 0) * motion + this.trip);
      gl.drawArrays(gl.TRIANGLES, 0, 6);
      this.hi = 1 - this.hi;

      // 3) Ausgabe: Helligkeit, Blackout, Strobe (Strobe nie in die Spuren)
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, CW, CH);
      pr = this.presentProg;
      gl.useProgram(pr.p);
      this._quad(pr);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, dst.tex);
      gl.uniform1i(pr.u.uTex, 0);
      gl.uniform2f(pr.u.uRes, CW, CH);
      gl.uniform1f(pr.u.uIntensity, (s.intensity == null ? 1 : s.intensity) * this.black * (sp.dim || 1));
      gl.uniform1f(pr.u.uStrobe, strobeVal);
      gl.uniform1f(pr.u.uMaxLum, L.maxBrightness);
      gl.uniform3fv(pr.u.uStrobeCol, this.strobeCol);
      gl.drawArrays(gl.TRIANGLES, 0, 6);
    }

    /* Clips: Zustand nachziehen, neue Videobilder in Texturen laden (nur wenn ein Clip-Modus sichtbar ist) */
    _clipFrame(s, f, dt) {
      this.vid = null;
      if (!this.clips) return;
      const isClip = id => { const m = SV.MODES.find(x => x.id === id); return !!m && m.kind === 'clip'; };
      const need = isClip(this.cur) || (this.fade < 1 && isClip(this.prev));
      this.clips.update(s, f, dt, need);
      const sl = this.clips.slots();
      const gl = this.gl;
      for (const [c, tex] of this.vtex) {
        if (c !== sl.cur && c !== sl.prev) { gl.deleteTexture(tex); this.vtex.delete(c); }
      }
      if (!need || !sl.cur) return;
      const up = c => {
        let tex = this.vtex.get(c);
        const first = !tex;
        if (first) {
          tex = gl.createTexture();
          gl.bindTexture(gl.TEXTURE_2D, tex);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
          this.vtex.set(c, tex);
        }
        if (first || c.fresh || !c.rvfc) {
          c.fresh = false;
          gl.bindTexture(gl.TEXTURE_2D, tex);
          gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
          try { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, c.video); } catch (e) { /* Bild noch nicht bereit */ }
          gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
        }
        return { tex, asp: c.video.videoWidth / Math.max(1, c.video.videoHeight) };
      };
      const a = up(sl.cur);
      const b = sl.prev && sl.mix > 0.001 ? up(sl.prev) : a;
      this.vid = { a, b, mix: sl.prev ? sl.mix : 0 };
    }

    /* Aufloesung so regeln, dass die Bildrate bei ~60 fps bleibt */
    _adapt(dt) {
      if (this.maxFps) return;
      this.ftAvg += (dt - this.ftAvg) * 0.1;
      this.adaptT += dt;
      if (this.adaptT < 0.5) return;
      this.adaptT = 0;
      if (this.ftAvg > 1 / 50) { this.scale = Math.max(0.3, this.scale * 0.85); this.goodFor = 0; }
      else if (this.ftAvg < 1 / 57) {
        this.goodFor += 0.5;
        if (this.goodFor >= 3) { this.scale = Math.min(1, this.scale * 1.07); this.goodFor = 0; }
      }
    }

    _quad(pr) {
      const gl = this.gl;
      gl.bindBuffer(gl.ARRAY_BUFFER, this.buf);
      gl.enableVertexAttribArray(pr.a);
      gl.vertexAttribPointer(pr.a, 2, gl.FLOAT, false, 0, 0);
    }

    _targets(W, H) {
      if (this.tg && this.tg.w === W && this.tg.h === H) return;
      const gl = this.gl;
      const make = () => {
        const tex = gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D, tex);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, W, H, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        const fb = gl.createFramebuffer();
        gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
        gl.clearColor(0, 0, 0, 1);
        gl.clear(gl.COLOR_BUFFER_BIT);
        return { tex, fb };
      };
      if (this.tg) for (const t of [this.tg.scene, ...this.tg.hist]) { gl.deleteTexture(t.tex); gl.deleteFramebuffer(t.fb); }
      this.tg = { w: W, h: H, scene: make(), hist: [make(), make()] };
      this.hi = 0;
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    }

    /* role 0 = ausgehend/voll, 1 = eingehend; prog = Fortschritt des Uebergangs */
    _draw(modeId, role, prog, { f, s, flashAmt, sp, motion }, solo) {
      const gl = this.gl;
      const pr = this.programs[modeId];
      gl.useProgram(pr.p);
      this._quad(pr);
      const u = pr.u;
      gl.uniform2f(u.uRes, this.iw, this.ih);
      gl.uniform1f(u.uTime, this.t);
      gl.uniform1f(u.uBass, f.bass || 0);
      gl.uniform1f(u.uLowMid, f.lowMid || 0);
      gl.uniform1f(u.uMid, f.mid || 0);
      gl.uniform1f(u.uHigh, f.high || 0);
      gl.uniform1f(u.uLevel, f.level || 0);
      gl.uniform1f(u.uPulse, this.pulse * (0.25 + 0.75 * this.react));
      gl.uniform1f(u.uFlash, flashAmt);
      gl.uniform1f(u.uPhase, f.beatPhase || 0);
      gl.uniform1f(u.uBeat, f.beatCount || 0);
      gl.uniform1f(u.uSway, (sp.sway || 0) * motion);
      gl.uniform1f(u.uKick, (sp.kick || 0) * motion * (0.3 + 0.7 * this.react));
      gl.uniform1f(u.uBurst, this.burst);
      gl.uniform1f(u.uTrip, this.trip);
      gl.uniform1f(u.uBurstSeed, this.burstSeed);
      gl.uniform2f(u.uBurstPos, this.burstPos[0], this.burstPos[1]);
      gl.uniform1f(u.uRole, role);
      gl.uniform1f(u.uProg, solo ? 0 : prog);
      gl.uniform1f(u.uTrans, solo ? 0 : this.transType);
      gl.uniform1f(u.uTSeed, this.transSeed);
      gl.uniform1f(u.uArousal, f.arousal || 0);
      gl.uniform1f(u.uBright, f.brightness || 0);
      gl.uniform3fv(u.uC0, this.pal[0]);
      gl.uniform3fv(u.uC1, this.pal[1]);
      gl.uniform3fv(u.uC2, this.pal[2]);
      gl.uniform1fv(u.uSpec, f.spec && f.spec.length === 16 ? f.spec : ZERO16);
      if (this.vid && u.uVid0) {
        gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, this.vid.a.tex);
        gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, this.vid.b.tex);
        gl.activeTexture(gl.TEXTURE0);
        gl.uniform1i(u.uVid0, 2);
        gl.uniform1i(u.uVid1, 3);
        gl.uniform2f(u.uVidAsp, this.vid.a.asp, this.vid.b.asp);
        gl.uniform1f(u.uVidMix, this.vid.mix);
      } else if (u.uVid0) {
        gl.uniform1i(u.uVid0, 2);
        gl.uniform1i(u.uVid1, 3);
        gl.uniform2f(u.uVidAsp, 1.7778, 1.7778);
        gl.uniform1f(u.uVidMix, 0);
      }
      gl.drawArrays(gl.TRIANGLES, 0, 6);
    }
  }

  SV.Renderer = Renderer;
  SV.colorUtil = { hexToRgb, moodPalette, adjust };
})();
