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
      const buf = gl.createBuffer();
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
      this.last = performance.now();
      this.fps = 60;
      this.running = false;
    }

    _program(sceneSrc) {
      const gl = this.gl;
      const vs = 'attribute vec2 a; void main(){ gl_Position = vec4(a, 0.0, 1.0); }';
      const fs = 'precision ' + this.precision + ' float;\n' + SV.SHADER_HEAD + sceneSrc + SV.SHADER_TAIL;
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
      const names = ['uRes', 'uTime', 'uBass', 'uLowMid', 'uMid', 'uHigh', 'uLevel', 'uPulse', 'uFlash', 'uPhase', 'uBeat',
        'uIntensity', 'uStrobe', 'uAlpha', 'uArousal', 'uBright', 'uMaxLum', 'uC0', 'uC1', 'uC2', 'uStrobeCol', 'uSpec'];
      const u = {};
      for (const n of names) u[n] = gl.getUniformLocation(p, n);
      return { p, u, a: gl.getAttribLocation(p, 'a') };
    }

    start() {
      if (this.running) return;
      this.running = true;
      const loop = now => {
        if (!this.running) return;
        this.frame(now);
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
      if (s.hue || s.saturation !== 1) pal = pal.map(c => adjust(c, s.hue || 0, s.saturation));
      return pal;
    }

    frame(now) {
      const { f, s } = this.getInput();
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
      }
      this.pulse *= Math.exp(-dt / (sp.pulseDecaySec || R.pulseDecaySec));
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
      this.t += dt * (s.speed || 1) * (sp.speed || 1) * (0.5 + 0.9 * (f.level || 0));

      // Moduswechsel mit Ueberblendung
      const mode = this.programs[s.mode] ? s.mode : SV.MODES[0].id;
      if (this.cur === null) this.cur = mode;
      if (mode !== this.cur) {
        this.prev = this.fade < 1 ? this.prev : this.cur;
        this.cur = mode;
        this.fade = 0;
      }
      if (this.fade < 1) this.fade = Math.min(1, this.fade + dt / (sp.modeFadeSec || R.modeFadeSec));

      this._resize();
      const gl = this.gl;
      gl.viewport(0, 0, this.canvas.width, this.canvas.height);
      gl.disable(gl.BLEND);
      const flashAmt = this.flash * (s.flashAmount || 0) * (sp.flash == null ? 1 : Math.min(1, sp.flash)) * L.flashMaxContrast;
      const common = { f, s, flashAmt, strobeVal };
      if (this.fade < 1 && this.prev && this.prev !== this.cur) {
        this._draw(this.prev, 1, common);
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
        this._draw(this.cur, this.fade, common);
        gl.disable(gl.BLEND);
      } else {
        this._draw(this.cur, 1, common);
      }
    }

    _draw(modeId, alpha, { f, s, flashAmt, strobeVal }) {
      const gl = this.gl;
      const pr = this.programs[modeId];
      gl.useProgram(pr.p);
      gl.enableVertexAttribArray(pr.a);
      gl.vertexAttribPointer(pr.a, 2, gl.FLOAT, false, 0, 0);
      const u = pr.u;
      gl.uniform2f(u.uRes, this.canvas.width, this.canvas.height);
      gl.uniform1f(u.uTime, this.t);
      gl.uniform1f(u.uBass, f.bass || 0);
      gl.uniform1f(u.uLowMid, f.lowMid || 0);
      gl.uniform1f(u.uMid, f.mid || 0);
      gl.uniform1f(u.uHigh, f.high || 0);
      gl.uniform1f(u.uLevel, f.level || 0);
      gl.uniform1f(u.uPulse, this.pulse);
      gl.uniform1f(u.uFlash, flashAmt);
      gl.uniform1f(u.uPhase, f.beatPhase || 0);
      gl.uniform1f(u.uBeat, f.beatCount || 0);
      gl.uniform1f(u.uIntensity, (s.intensity == null ? 1 : s.intensity) * this.black);
      gl.uniform1f(u.uStrobe, strobeVal);
      gl.uniform1f(u.uAlpha, alpha);
      gl.uniform1f(u.uArousal, f.arousal || 0);
      gl.uniform1f(u.uBright, f.brightness || 0);
      gl.uniform1f(u.uMaxLum, this.L.maxBrightness);
      gl.uniform3fv(u.uC0, this.pal[0]);
      gl.uniform3fv(u.uC1, this.pal[1]);
      gl.uniform3fv(u.uC2, this.pal[2]);
      gl.uniform3fv(u.uStrobeCol, this.strobeCol);
      gl.uniform1fv(u.uSpec, f.spec && f.spec.length === 16 ? f.spec : new Array(16).fill(0));
      gl.drawArrays(gl.TRIANGLES, 0, 6);
    }
  }

  SV.Renderer = Renderer;
  SV.colorUtil = { hexToRgb, moodPalette, adjust };
})();
