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
  const TRANS = { blend: 0, dissolve: 1, radial: 2, zoom: 3, grow: 4, puddle: 5 };
  // Zufallsfaktor fuer Dauern: chaos 0 = immer 1, chaos 1 = etwa x0,3 bis x3
  const gauss = () => { let u = 0; for (let i = 0; i < 4; i++) u += Math.random(); return (u - 2) / 0.58; };
  const jitter = chaos => Math.exp(gauss() * chaos * 0.6);
  const MAXP = 16;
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
      this.par = gl.getExtension('KHR_parallel_shader_compile');   // Uebersetzen, ohne die Seite anzuhalten
      this.booted = false;             // erstes Bild gezeichnet
      this.shown = 0;                  // Sekunden mit Bild
      this.lost = false;
      this.okS = null;                 // letzter Zustand, fuer den alles bereit war
      const hp = gl.getShaderPrecisionFormat(gl.FRAGMENT_SHADER, gl.HIGH_FLOAT);
      this.precision = hp && hp.precision > 0 ? 'highp' : 'mediump';
      this.programs = {};
      this.bad = {};                   // Modi, die dieses Geraet nicht uebersetzen kann
      this.warm = SV.MODES.map(m => m.id);   // Modi entstehen bei Bedarf (_mode), auf dem Rechner danach nach und nach alle
      this.fbProg = this._rawProgram(SV.FEEDBACK_SHADER, ['uScene', 'uHist', 'uRes', 'uFb', 'uZoom', 'uRot', 'uHue', 'uTime', 'uDrift', 'uP', 'uPC', 'uPN', 'uPT',
        'uLife', 'uLPx', 'uLifeAmt', 'uLifePulse', 'uLifeRefr', 'uLifeOne', 'uLC1', 'uLC2',
        'uBangP', 'uBangSeed', 'uBangK2', 'uBangC', 'uBangV', 'uBangW']);
      this.lifeSim = this._rawProgram(SV.LIFE_SIM, ['uA', 'uB', 'uGrid', 'uMass', 'uMassOn', 'uBodyC', 'uPass', 'uInit', 'uT', 'uFK', 'uInter', 'uFlowD', 'uSeed', 'uBang', 'uBangK', 'uBangV', 'uGrowL']);
      this.bang = null;
      this.bangSeen = null;
      this.partSeedSeen = 0;
      this.path = null;
      this.lifeView = this._rawProgram(SV.LIFE_VIEW, ['uA', 'uB', 'uGrid']);
      this.lifeT = 0;
      this.lifeAmt = 0;
      this.lifeSeedSeen = 0;
      this.lifeQ = [];
      this.lifeFK = null;
      this.presentProg = this._rawProgram(SV.PRESENT_SHADER, ['uTex', 'uRes', 'uIntensity', 'uStrobe', 'uMaxLum', 'uStrobeCol', 'uRain', 'uRainT',
        'uBg', 'uVid0', 'uVid1', 'uVid0p', 'uVid1p', 'uVidK', 'uVidAsp', 'uVidMix', 'uBeatT', 'uTime', 'uC0', 'uC1', 'uC2',
        'uLevel', 'uBass', 'uPulse', 'uTrip', 'uEdge']);
      this.copyProg = this._rawProgram('uniform sampler2D uTex; uniform vec2 uRes; void main(){ gl_FragColor = texture2D(uTex, gl_FragCoord.xy / uRes); }', ['uTex', 'uRes']);
      // Organismus als ein Koerper (body.js); null = Geraet kann es nicht, dann bisheriger Weg
      this.body = null;                // entsteht erst, wenn der Organismus laeuft (_needBody)
      this.bodyNew = null;             // Koerper, dessen Programme noch uebersetzt werden
      this.bodyOff = !SV.Body || SV.flags.oneBody === false;
      this.pulseRaw = 0;
      this.beatT = 0;
      this.durF = 1;
      this.shape = { a: 0, b: 0, k: 0, next: 32, morphing: false };
      this.parts = [];
      this.partBuf = new Float32Array(MAXP * 4);
      this.partCol = new Float32Array(MAXP * 3);
      this.partTy = new Float32Array(MAXP * 4);
      this.rainT = 0;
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
      this.dim = 1;
      this.bgK = 0;
      this.evo = null;
      this.hop = null;
      this.reef = null;
      this.solid = Object.fromEntries(SV.MODES.map(m => [m.id, !!m.solid]));
      this.rigid = Object.fromEntries(SV.MODES.map(m => [m.id, !!(m.rigid || m.solid)]));
      this.rigidK = 0;               // dasselbe fuer Bilder mit Horizont oder Schrift: Sog und Drehung der Spuren wuerden sie verschmieren
      this.solidK = 0;               // weicher Anteil: Nachleuchten und Sog bei 3D-Modi zuruecknehmen
      this.trailBuf = new Float32Array(30).fill(1);
      this.scale = SV.theme.render.startScale || 0.75;
      this.cls = 0;                    // 0 = weiche Bilder, 1 = 3D-Modi: jede Klasse regelt ihre Aufloesung selbst
      this.scales = [this.scale, SV.theme.reef.startScale];
      this.heldFor = 0;
      this.helds = 0;                  // jedes Mal laenger bis zum naechsten Versuch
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
        'uVid0', 'uVid1', 'uVid0p', 'uVid1p', 'uVidK', 'uVidAsp', 'uVidMix', 'uBeatT', 'uShape',
        'uEvoF', 'uEvoP', 'uEvoZ', 'uGrow', 'uGrowA', 'uGrowR', 'uGrowK', 'uChar', 'uTrail', 'uLand', 'uScroll',
        'uRPos', 'uRUp', 'uRRight', 'uRMat', 'uRDir', 'uRCol', 'uRCam', 'uRGlow'];
      return this._rawProgram(SV.SHADER_HEAD + sceneSrc + SV.SHADER_TAIL, names);
    }

    _rawProgram(src, names, vsrc) {
      const gl = this.gl;
      const vs = vsrc || 'attribute vec2 a; void main(){ gl_Position = vec4(a, 0.0, 1.0); }';
      const fs = 'precision ' + this.precision + ' float;\n' + src;
      const sh = (type, src) => {
        const s = gl.createShader(type);
        gl.shaderSource(s, src);
        gl.compileShader(s);
        return s;
      };
      const p = gl.createProgram(), v = sh(gl.VERTEX_SHADER, vs), fr = sh(gl.FRAGMENT_SHADER, fs);
      gl.attachShader(p, v);
      gl.attachShader(p, fr);
      gl.linkProgram(p);
      return { p, u: null, a: -1, names, v, fr };   // Status erst in _ready abfragen, die Abfrage haelt sonst die Seite an
    }

    /* Ist das Programm fertig? Mit KHR_parallel_shader_compile ohne Warten, sonst wartet die Abfrage hier. Wirft bei Fehlern. */
    _ready(pr) {
      if (pr.u) return true;
      const gl = this.gl;
      if (this.par && !gl.getProgramParameter(pr.p, this.par.COMPLETION_STATUS_KHR)) return false;
      if (!gl.getProgramParameter(pr.p, gl.LINK_STATUS)) {
        if (gl.isContextLost()) return false;
        throw new Error(gl.getShaderInfoLog(pr.fr) || gl.getShaderInfoLog(pr.v) || gl.getProgramInfoLog(pr.p) || 'Shader nicht verfügbar');
      }
      gl.deleteShader(pr.v); gl.deleteShader(pr.fr);
      pr.u = {};
      for (const n of pr.names) pr.u[n] = gl.getUniformLocation(pr.p, n);
      pr.a = gl.getAttribLocation(pr.p, 'a');
      return true;
    }

    /* Modus anfordern. true = kann gezeichnet werden */
    _mode(id) {
      if (this.bad[id]) return false;
      const pr = this.programs[id] || (this.programs[id] = this._program(SV.SHADERS[id]));
      try { return this._ready(pr); } catch (e) {
        if (this.gl.isContextLost()) return false;
        console.warn('Modus ' + id + ' nicht verfuegbar', e);
        this.bad[id] = true;
        return false;
      }
    }

    /* Koerper des Organismus anfordern. true = bereit oder auf diesem Geraet nicht moeglich (dann bisheriger Weg) */
    _needBody() {
      if (this.body || this.bodyOff) return true;
      try {
        if (!this.bodyNew) this.bodyNew = SV.Body.create(this);
        if (!this.bodyNew) { this.bodyOff = true; return true; }
        if (!this.bodyNew.ready()) return false;
        this.body = this.bodyNew;
      } catch (e) {
        if (this.gl.isContextLost()) return false;
        console.warn('Koerper nicht verfuegbar', e);
        this.bodyOff = true;
      }
      this.bodyNew = null;
      return true;
    }

    /* Zustand, der sich jetzt zeichnen laesst: fehlt noch ein Programm, laeuft das bisherige Bild weiter.
       null = beim Start ist noch nichts bereit. Blackout, Strobe und Helligkeit gelten immer sofort. */
    _usable(s) {
      let ok = true;
      for (const pr of [this.fbProg, this.lifeSim, this.lifeView, this.presentProg, this.copyProg]) if (!this._ready(pr)) ok = false;
      if (!ok) return null;
      let mode = SV.SHADERS[s.mode] ? s.mode : SV.MODES[0].id;
      const has = this._mode(mode);
      if (this.bad[mode]) {            // Geraet kann den Modus nicht: beim bisherigen bleiben oder den naechsten guten nehmen
        const alt = this.cur && !this.bad[this.cur] ? this.cur : (SV.MODES.find(m => !m.clip && !this.bad[m.id]) || SV.MODES[0]).id;
        if (this.bad[alt]) throw new Error('Kein Modus läuft auf diesem Gerät');
        ok = this._mode(alt);
        s = Object.assign({}, s, { mode: alt });
      } else ok = has;
      if (s.body && !this._needBody()) ok = false;
      if (ok) {
        // auf dem Rechner den Rest im Hintergrund vorbereiten, hoechstens ein Programm gleichzeitig
        if (SV.perf.precompile && this.shown > 2 && this.warm.length && (this.bad[this.warm[0]] || this._mode(this.warm[0]))) this.warm.shift();
        else if (SV.perf.precompile && !this.warm.length && SV.flags.organism) this._needBody();
        this.okS = Object.assign({}, s);
        return s;
      }
      return this.okS && Object.assign({}, this.okS, { blackout: s.blackout, strobe: s.strobe, intensity: s.intensity });
    }

    start() {
      if (this.running) return;
      this.running = true;
      const loop = now => {
        if (!this.running) return;
        // gedrosselt (z. B. Vorschau, waehrend das Ausgabefenster laeuft)
        if (!this.maxFps || now - this.lastDraw >= 1000 / this.maxFps - 2) {
          this.lastDraw = now;
          // ein Fehler im Bild darf die Schleife nicht still beenden
          try { if (!this.lost) this.frame(now); } catch (e) {
            if (!this.gl.isContextLost()) { this.running = false; this.error = e; console.error(e); return; }
          }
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
      const hue = (s.hue || 0) + (s.accentHue || 0) + (this.evo ? this.evo.hue : 0);
      if (hue || s.saturation !== 1) pal = pal.map(c => adjust(c, hue, s.saturation));
      return pal;
    }

    frame(now) {
      const inp = this.getInput();
      const s = this._usable(inp.s);
      if (!s) { this.last = now; return; }
      this.booted = true;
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
      this.shown += dt;
      this.fps += (1 / dt - this.fps) * 0.05;
      const R = this.R, L = this.L;
      const sp = s.styleP || SV.theme.styleNeutral;

      const raw = f;   // ungeglaettet, fuer die Lichtregie des Riffs

      // Beat-Ereignisse
      const strobe = s.strobe || { active: false };
      if (this.lastBeat === null) this.lastBeat = f.beatCount;
      const newBeat = f.beatCount !== this.lastBeat;
      if (newBeat) {
        this.lastBeat = f.beatCount;
        this.pulseRaw = 1;
        const every = sp.flashEvery || 1;
        if (!strobe.active && !this.solid[this.cur] && !(this.body && s.body && s.body.beat > 0.05) && s.flashAmount * sp.flash > 0 && f.beatCount % every === 0 && this.gov.allow(now)) this.flash = 1;
        // kleine Explosion bei hartem Bass, je nach Stil haeufiger (nur mit flags.bursts)
        const motion = s.motion == null ? 1 : s.motion;
        const chance = (sp.burst || 0) * motion * (0.3 + 0.7 * (f.level || 0)) * (0.3 + 0.7 * (s.reactivity == null ? 0.3 : s.reactivity));
        if (SV.flags.bursts && chance > 0 && (f.bass || 0) > 0.5 && now - this.lastBurst > R.burstMinGapSec * 1000 && Math.random() < chance) {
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
      // Beat-Impuls mit weichem Anstieg (~70 ms) statt Sprung: kein Zucken
      this.pulseRaw *= Math.exp(-dt / (sp.pulseDecaySec || R.pulseDecaySec));
      this.pulse += (this.pulseRaw - this.pulse) * (1 - Math.exp(-dt / 0.07));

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
      this.t += dt * (s.speed || 1) * (sp.speed || 1) * (0.6 + 0.7 * this.sm.slow) * (this.evo ? this.evo.tempo : 1);

      // Beat-Zeit: laeuft im Tempo der Musik weiter (ohne Musik ruhig mit 0,5 Beats/s), Bewegungen haengen daran
      const chaos = s.chaos == null ? 0.4 : s.chaos;
      const bps = !idle && (f.bpmConf > 0.2 || f.bpmLocked) ? (f.bpm || 120) / 60 : 0.5;
      this.beatT += dt * bps * Math.min(2, s.speed || 1);
      this._shapes(dt, bps, chaos, newBeat);
      this._evolve(dt, bps, chaos, s, idle);
      if (this.cur === 'hopper' || this.prev === 'hopper') this._hopper(dt, bps, newBeat, s, idle);
      if (!(this.body && s.body)) this._particles(dt, s, f, newBeat, chaos);
      this.rainT += dt * (0.6 + 0.4 * this.sm.slow) * Math.min(2, s.speed || 1);

      // Moduswechsel als DJ-Uebergang: Typ je Stil, Dauer in Beats (bei sicherem Tempo) oder Sekunden
      // Urknall (Organismus): Schockwelle in der Lebensebene, Partikel fliegen strahlenfoermig, neue Gattung waechst aus dem Zentrum
      const BO = this.body && s.body && s.life ? s.body : null;
      const bng = !BO && s.life && s.life.bang;
      if (bng && bng.id !== this.bangSeen) {
        const fresh = this.bangSeen !== null;   // beim ersten Kontakt (z. B. spaet geoeffnete Ausgabe) nur uebernehmen
        this.bangSeen = bng.id;
        if (fresh) {
          const asp0 = this.canvas.width / Math.max(1, this.canvas.height);
          this.bang = { x: bng.x, y: bng.y, t: 0, px: (bng.x - 0.5) * asp0, py: bng.y - 0.5, ring: (bng.kind || 0) < 4.5, kind: bng.kind || 0, seed: Math.random() * 100, look: this._bangLook() };
        }
      }
      if (this.bang) { if (!this.bang.freeze) this.bang.t += dt; if (this.bang.t > this.bang.look.end) this.bang = null; }
      // Fortschritt (Organismus): belebtes Gebiet und Verzweigung je Kapitel. Das alte Kapitel behaelt beim
      // Uebergang seinen Stand, das neue beginnt klein am Keim.
      const G = BO ? null : s.grow;   // der Koerper waechst selbst
      if (G && G.amt > 0 && SV.flags.growth !== false) {
        const asp1 = this.canvas.width / Math.max(1, this.canvas.height);
        if (!this.gr || G.n !== this.gr.n) {
          this.grOld = this.gr ? Object.assign({}, this.gr) : null; this.grOldT = 0;
          const GT0 = SV.theme.organism.growth;
          this.gr = { n: G.n, g: G.g, dis: G.dis, ux: G.x, uy: G.y, x: (G.x - 0.5) * asp1, y: G.y - 0.5, amt: G.amt, seed: Math.floor(Math.random() * 40),
            t: 0, T: G.T || 15, R: GT0.reveal[0] };
        } else {
          const k = 1 - Math.exp(-dt / 0.8);
          this.gr.g += (G.g - this.gr.g) * k; this.gr.dis += (G.dis - this.gr.dis) * k; this.gr.amt += (G.amt - this.gr.amt) * k;
        }
        // Pfuetze: eigene Uhr, damit die Ausbreitung nie springt; beschleunigt bis ueber den Bildrand
        const GT1 = SV.theme.organism.growth;
        this.gr.t += dt;
        this.gr.R = GT1.reveal[0] + (GT1.reveal[1] - GT1.reveal[0]) * Math.pow(Math.min(1.2, this.gr.t / this.gr.T), GT1.ease);
        if (this.grOld && (this.grOldT += dt) > 15) this.grOld = null;
      } else { this.gr = null; this.grOld = null; }
      const mode = SV.SHADERS[s.mode] ? s.mode : SV.MODES[0].id;
      if (this.cur === null) this.cur = mode;
      if (mode !== this.cur) {
        // mitten in einem Uebergang: das sichtbarere Bild wird zum alten
        this.prev = this.fade < 0.5 && this.prev ? this.prev : this.cur;
        this.cur = mode;
        this.fade = 0;
        if (BO) this.body.change = true;
        const types = sp.transitions || R.transitions;
        this.transType = this.gr && this.gr.t < this.gr.T * 0.5 ? 5 : TRANS[types[Math.floor(Math.random() * types.length)]] || 0;   // im Organismus traegt die Pfuetze den Wechsel
        this.transSeed = Math.random() * 50;
        // Ursprung des Verwachsens: Zentrum des Urknalls oder eine zufaellige Stelle
        this.burstPos = this.bang ? [this.bang.px, this.bang.py] : this.gr ? [this.gr.x, this.gr.y] : [(Math.random() - 0.5) * 0.9, (Math.random() - 0.5) * 0.6];
        // Dauer: Regler "Uebergangstempo" und, je nach Zufall, mal kuerzer, mal laenger
        this.durF = jitter(chaos) / Math.max(0.1, s.transSpeed || 1);
      }
      if (this.fade < 1) {
        const beatBased = sp.transitionBeats && !idle && (f.bpmConf > 0.3 || f.bpmLocked);
        const rate = beatBased ? (f.bpm / 60) / sp.transitionBeats : 1 / (sp.modeFadeSec || R.modeFadeSec);
        this.fade = Math.min(1, this.fade + dt * rate / this.durF);
        // Pfuetze: der Wechsel dauert so lange wie die Ausbreitung, das Alte loest sich dabei auf
        if (BO) this.fade = Math.min(0.999, this.fade);   // der Koerper meldet, wann der Wechsel durch ist
        else if (this.transType === 5 && this.gr) this.fade = Math.min(1, Math.max(0, this.gr.t / (this.gr.T * 1.15)));
      }

      // Riff: Lebenslauf der Gebilde und Lichtregie, vom erkannten Beat gesteuert
      if (this.cur === 'reef' || (this.prev === 'reef' && this.fade < 1)) {
        if (!this.reef) this.reef = new SV.Reef();
        this.reef.update(raw, { dt, now, idle, sp, react: this.react, pal: this.pal, gov: this.gov, strobe: strobe.active, speed: (s.speed || 1) * (sp.speed || 1),
          grow: this.gr ? { n: this.gr.n, g: this.gr.g } : BO ? { n: BO.n, g: BO.g } : null, zoom: this.evo.zoom, rot: this.evo.rot });
      }
      this.rigidK += ((this.rigid[this.cur] ? 1 : 0) - this.rigidK) * (1 - Math.exp(-dt / 0.6));
      this.solidK += ((this.solid[this.cur] ? 1 : 0) - this.solidK) * (1 - Math.exp(-dt / 0.6));

      // Feedback: Spuren, Sog, Farbdrift. Kick zieht den Sog kurz an.
      const motion = s.motion == null ? 1 : s.motion;
      const fbOn = SV.flags.feedback !== false;
      const SK = this.solidK, RK = Math.max(SK, 0.85 * this.rigidK);
      const fb = fbOn ? Math.min(0.97, (sp.feedback || 0) + this.trip * 0.12) * (1 - 0.75 * SK) * (1 - 0.45 * (this.rigidK - SK)) : 0;
      const zoom = 1 + ((sp.fbZoom || 1) - 1 + this.pulse * (sp.kick || 0) * 0.02 * motion) * dt * 60 * (1 - RK);
      const rotA = ((sp.fbRot || 0) + this.trip * 0.004) * dt * 60 * (s.speed || 1) * (1 - 0.85 * this.rigidK);
      const hueA = this.trip * 0.035 * dt * 60;

      this._resize();
      const gl = this.gl;
      this._clipFrame(s, f, dt);
      const CW = this.canvas.width, CH = this.canvas.height;
      const cls = this.solid[this.cur] || (this.fade < 1 && this.solid[this.prev]) ? 1 : 0;
      if (cls !== this.cls) { this.scales[this.cls] = this.scale; this.scale = this.scales[cls]; this.cls = cls; this.badFor = this.goodFor = 0; this.hunt = null; }
      this._adapt(dt);
      // interne Aufloesung: weiche Bilder brauchen keine volle Pixelzahl, hochskaliert wird linear
      const Q = SV.theme.render.quality || {};
      const maxPx = Q[s.quality] || SV.theme.render.maxRenderPixels || 1280 * 720;
      const capPx = cls ? Math.min(maxPx, SV.theme.reef.maxPixels) : maxPx;   // Raymarching ist teuer
      const fit = Math.sqrt(capPx / (CW * CH));   // die Stufe gilt dem Pixelbudget: kleine Leinwaende (Vorschau) bleiben scharf
      const sc = Math.min(1, this.scale * fit);
      this.effScale = 1 / fit;
      const W = Math.max(16, Math.round(CW * sc)), H = Math.max(16, Math.round(CH * sc));
      this.iw = W;
      this.ih = H;
      this._targets(W, H);
      const flashAmt = (0.3 + 0.7 * this.react) * this.flash * (s.flashAmount || 0) * (sp.flash == null ? 1 : Math.min(1, sp.flash)) * L.flashMaxContrast;
      const common = { f, s, flashAmt, sp, motion };

      let dst;
      if (BO) dst = this._bodyFrame(BO, { dt, s, f, sp, raw, common, idle, now, strobe: strobe.active }, W, H);
      else {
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

      // 1b) Lebensebene weiterleben lassen (eigenes Gitter)
      const lifeOn = this._life(dt, s, f);
      gl.viewport(0, 0, W, H);

      // 2) Feedback: Szene + verschobene, verblassende Vergangenheit
      const src = this.tg.hist[this.hi];
      dst = this.tg.hist[1 - this.hi];
      gl.bindFramebuffer(gl.FRAMEBUFFER, dst.fb);
      const pr = this.fbProg;
      gl.useProgram(pr.p);
      this._quad(pr);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.tg.scene.tex);
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, src.tex);
      gl.uniform1i(pr.u.uScene, 0);
      gl.uniform1i(pr.u.uHist, 1);
      gl.uniform2f(pr.u.uRes, W, H);
      // neues Kapitel im Organismus: die Spuren des alten Bildes laufen in den ersten Sekunden ab, die Pfuetze beginnt auf dunklem Grund
      gl.uniform1f(pr.u.uFb, Math.pow(fb, dt * 60));
      gl.uniform1f(pr.u.uZoom, zoom);
      gl.uniform1f(pr.u.uRot, rotA);
      gl.uniform1f(pr.u.uHue, hueA);
      gl.uniform1f(pr.u.uTime, this.t);
      gl.uniform1f(pr.u.uDrift, (sp.sway || 0) * motion + this.trip);
      gl.uniform4fv(pr.u.uP, this.partBuf);
      gl.uniform3fv(pr.u.uPC, this.partCol);
      gl.uniform4fv(pr.u.uPT, this.partTy);
      gl.uniform1f(pr.u.uPN, this.parts.length);
      gl.uniform1f(pr.u.uLifeAmt, lifeOn ? this.lifeAmt : 0);
      if (lifeOn) {
        const lg = this.lg;
        gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, lg.view.tex);
        gl.uniform1i(pr.u.uLife, 2);
        gl.uniform2f(pr.u.uLPx, 1.5 / lg.w, 1.5 / lg.h);
        gl.uniform1f(pr.u.uLifePulse, this.pulse);
        gl.uniform1f(pr.u.uLifeRefr, (s.life && s.life.refract) || 0.05);
        gl.uniform1f(pr.u.uLifeOne, this.gr ? SV.theme.organism.growth.outsideLife : 0);
        gl.uniform3fv(pr.u.uLC1, this.pal[1]);
        gl.uniform3fv(pr.u.uLC2, this.pal[2]);
      }
      const BG = this.bang;
      gl.uniform4f(pr.u.uBangP, BG ? BG.px : 0, BG ? BG.py : 0, BG ? BG.t : 0, BG ? Math.min(1, (BG.look.end - BG.t) / 2) : 0);
      if (BG) { gl.uniform4fv(pr.u.uBangV, BG.look.v); gl.uniform4fv(pr.u.uBangW, BG.look.w); gl.uniform1f(pr.u.uBangSeed, BG.seed); gl.uniform1f(pr.u.uBangK2, BG.kind); gl.uniform3fv(pr.u.uBangC, this.pal[2]); }
      gl.drawArrays(gl.TRIANGLES, 0, 6);
      this.hi = 1 - this.hi;
      }
      let pr;

      // 3) Ausgabe: Helligkeit, Blackout, Strobe (Strobe nie in die Spuren)
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, CW, CH);
      pr = this.presentProg;
      gl.useProgram(pr.p);
      this._quad(pr);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, dst.tex);
      gl.uniform1i(pr.u.uTex, 0);
      gl.uniform2f(pr.u.uRes, CW, CH);
      gl.uniform3f(pr.u.uEdge, 1 / W, 1 / H, SV.flags.smoothEdges === false ? 0 : SK);
      // Stil-Abdunklung weich nachziehen (Stilwechsel ohne Helligkeitssprung)
      this.dim += ((sp.dim || 1) - this.dim) * (1 - Math.exp(-dt / 1.5));
      gl.uniform1f(pr.u.uIntensity, (s.intensity == null ? 1 : s.intensity) * this.black * this.dim);
      gl.uniform1f(pr.u.uStrobe, strobeVal);
      gl.uniform1f(pr.u.uMaxLum, L.maxBrightness);
      gl.uniform3fv(pr.u.uStrobeCol, this.strobeCol);
      gl.uniform1f(pr.u.uRain, SV.flags.rainLayer === false ? 0 : (s.rain || 0));
      gl.uniform1f(pr.u.uRainT, this.rainT);
      // Clip als Hintergrund unter jedem Modus
      // weich ein- und ausblenden, damit der Hintergrund nie schlagartig verschwindet
      this.bgK += ((this.bgOn && this.vid ? s.clipBg : 0) - this.bgK) * (1 - Math.exp(-dt / 0.6));
      const bg = this.vid && this.bgK > 0.002 ? this.bgK : 0;
      gl.uniform1f(pr.u.uBg, bg);
      gl.uniform1f(pr.u.uBeatT, this.beatT * 0.7);  // Hintergrund bewegt sich langsamer: Tiefe
      gl.uniform1f(pr.u.uTime, this.t);
      gl.uniform3fv(pr.u.uC0, this.pal[0]); gl.uniform3fv(pr.u.uC1, this.pal[1]); gl.uniform3fv(pr.u.uC2, this.pal[2]);
      this._bindVid(pr.u, bg > 0);
      gl.uniform1f(pr.u.uLevel, this.sm.level);
      gl.uniform1f(pr.u.uBass, this.sm.bass);
      gl.uniform1f(pr.u.uPulse, this.pulse * (0.25 + 0.75 * this.react));
      gl.uniform1f(pr.u.uTrip, this.trip);
      gl.drawArrays(gl.TRIANGLES, 0, 6);
    }

    /* Organismus als ein Koerper: Stroemung und Masse, dann die Gattung(en) als Pigmentquelle, dann Licht */
    _bodyFrame(B, { dt, s, f, sp, raw, common, idle, now, strobe }, W, H) {
      const gl = this.gl, bd = this.body, asp = this.canvas.width / Math.max(1, this.canvas.height);
      gl.disable(gl.BLEND);
      const q = {
        energy: this.sm.slow, high: idle ? 0 : this.sm.high, raw, idle,
        gate: () => { if (strobe || this.solid[this.cur] || !this.gov.allow(now)) return false; if ((s.flashAmount || 0) > 0) this.flash = 1; return true; },   // Lichtstoss und Beat-Blitz teilen sich eine Freigabe; das Riff hat seine eigene Lichtregie
        speed: Math.min(2, s.speed || 1) * (sp.speed || 1), trail: Math.min(1, sp.feedback || 0),
        film: Math.min(1, this.trip * 0.75), life: Math.min(1, this.lifeAmt * 1.6), lifeTex: this.lg ? this.lg.view : null, spores: SV.flags.particleLayer === false ? 0 : (s.particles || 0), solid: this.solidK
      };
      bd.flow(dt, B, q, W, H, asp);
      if (this.fade < 1 && !bd.transitioning()) this.fade = 1;
      const two = this.fade < 1 && this.prev && this.prev !== this.cur;
      const scene = (id, t) => { gl.bindFramebuffer(gl.FRAMEBUFFER, t.fb); gl.viewport(0, 0, W, H); this._draw(id, 0, 0, common, true); };
      scene(two ? this.prev : this.cur, this.tg.scene);
      if (two) scene(this.cur, bd.sceneB);
      this._life(dt, s, f);
      const out = this.tg.hist[1 - this.hi];
      out.w = W; out.h = H;
      bd.render(out, this.tg.scene, two, this.lg.view, B, q, this.pal);
      this.hi = 1 - this.hi;
      return out;
    }

    /* Gegenlicht: Schattenform wechselt alle paar Takte und morpht ueber zwei Takte in die naechste */
    _shapes(dt, bps, chaos, newBeat) {
      const sh = this.shape, N = SV.theme.render.prismShapes || 6;
      if (sh.morphing) {
        sh.k = Math.min(1, sh.k + dt * bps / 8);
        if (sh.k >= 1) { sh.a = sh.b; sh.k = 0; sh.morphing = false; }
      } else if (this.beatT >= sh.next) {
        sh.b = (sh.a + 1 + Math.floor(Math.random() * (N - 1))) % N;
        sh.morphing = true;
        // berechenbar: alle 8 Takte; mit Zufall auch nach 4 oder 16
        const r = Math.random();
        const bars = r < chaos * 0.3 ? 4 : r > 1 - chaos * 0.3 ? 16 : 8;
        sh.next = this.beatT + 8 + bars * 4;
      }
    }

    /* Wandel: jede Phrase neue Zielwerte fuer Form, Groesse, Drehung, Farbnuance, Pulsieren und Tempo.
       Die Form morpht ueber morphBeats in die naechste, alles andere gleitet weich (kein Sprung). */
    _evolve(dt, bps, chaos, s, idle) {
      const E = SV.theme.render.evolution;
      const on = SV.flags.evolution !== false;
      const amt = on ? (s.evolve == null ? 0.6 : s.evolve) : 0;
      const tv = on ? (s.tempoVar == null ? 0.4 : s.tempoVar) : 0;
      const formIds = ['plain', 'mirror', 'kaleido', 'swirl', 'lens', 'waves', 'tiles', 'twist'];
      const pickForm = not => {
        const w = formIds.map((id, i) => i === not ? 0 : Math.max(0, E.forms[id] || 0));
        let r = Math.random() * w.reduce((a, b) => a + b, 0);
        for (let i = 0; i < w.length; i++) { r -= w[i]; if (r <= 0) return i; }
        return 0;
      };
      if (!this.evo) {
        this.evo = { a: 0, b: 0, k: 0, sa: 0.5, sb: 0.5, morphing: false, next: E.phraseBeats / 2,
          zoomT: 0, zoomL: 0, rotT: 0, rot: 0, hueT: 0, hue: 0, perA: 4, perB: 4, perK: 1,
          tempoT: 0, tempoL: 0, tempo: 1, zoom: 1, breath: 0, amt: 0 };
      }
      const e = this.evo;
      // Organismus: Aufloesung eines Spannungsbogens stoesst sofort eine neue Form an
      if (s.orgKick != null && s.orgKick !== this.orgKick) {
        if (this.orgKick != null && !e.morphing && amt > 0) e.next = this.beatT;
        this.orgKick = s.orgKick;
      }
      if (e.morphing) {
        e.k = Math.min(1, e.k + dt * bps / E.morphBeats);
        if (e.k >= 1) { e.a = e.b; e.sa = e.sb; e.k = 0; e.morphing = false; }
      } else if (this.beatT >= e.next) {
        // neue Phrase
        e.b = pickForm(e.a);
        e.sb = Math.random();
        e.morphing = true;
        const [z0, z1] = E.zoom;
        e.zoomT = Math.log(z0) + Math.random() * (Math.log(z1) - Math.log(z0));
        e.rotT = (Math.random() * 2 - 1) * E.rot;
        e.hueT = (Math.random() * 2 - 1) * E.hue;
        e.perA = e.perK < 0.5 ? e.perA : e.perB;
        e.perB = E.breathePeriods[Math.floor(Math.random() * E.breathePeriods.length)];
        e.perK = 0;
        const steps = E.tempo;
        e.tempoT = Math.log(steps[Math.floor(Math.random() * steps.length)]);
        const r = Math.random();
        const beats = r < chaos * 0.3 ? E.phraseBeats / 2 : r > 1 - chaos * 0.3 ? E.phraseBeats * 2 : E.phraseBeats;
        e.next = this.beatT + E.morphBeats + beats;
      }
      // weich gleiten: Zeitkonstante etwa ein Takt
      const tau = Math.max(0.5, 4 / Math.max(0.25, bps));
      const k = 1 - Math.exp(-dt / tau);
      e.zoomL += (e.zoomT - e.zoomL) * k;
      e.rot += (e.rotT - e.rot) * k * 0.5;
      e.hue += (e.hueT * amt - e.hue) * k * 0.5;
      e.tempoL += (e.tempoT - e.tempoL) * k * 0.5;
      e.perK = Math.min(1, e.perK + dt * bps / E.morphBeats);
      e.amt += (amt - e.amt) * (1 - Math.exp(-dt / 1.0));
      e.zoom = Math.exp(e.zoomL * e.amt);
      e.tempo = Math.exp(e.tempoL * tv);
      // Pulsieren: Atmen im Takt, Periode wechselt je Phrase (1 bis 8 Beats), ohne Musik ruhig
      const osc = per => 0.5 - 0.5 * Math.cos(this.beatT * 2 * Math.PI / per);
      const br = osc(e.perA) * (1 - e.perK) + osc(e.perB) * e.perK;
      e.breath = br * E.breathe * e.amt * (idle ? 0.5 : 0.4 + 0.6 * this.sm.slow);
    }

    /* Lebensebene: Gray-Scott-Reaktions-Diffusion auf eigenem Gitter, lebt ueber Moduswechsel hinweg.
       s.life (vom Organismus): amt, f, k (Wachstumsart), rate (Schritte pro Frame bei 60 fps), seeds [{id, x, y, r}] */
    _life(dt, s, f) {
      const L = s.life;
      const target = L && L.amt > 0 ? L.amt : 0;
      this.lifeAmt += (target - this.lifeAmt) * (1 - Math.exp(-dt / 1.5));
      if (this.lifeAmt < 0.003 && !target && !(this.body && s.body && !this.lg)) return false;
      const gl = this.gl;
      const asp = this.canvas.width / Math.max(1, this.canvas.height);
      const TO = SV.theme.organism, inB = this.body && s.body;
      const GH = inB ? TO.body.lifeGrid : TO && TO.life ? TO.life.grid : 160;
      const GW = Math.max(32, Math.round(GH * asp));
      if (!this.lg || this.lg.w !== GW || this.lg.h !== GH) {
        if (this.lg) for (const t of [...this.lg.A, ...this.lg.B, this.lg.view]) { gl.deleteTexture(t.tex); gl.deleteFramebuffer(t.fb); }
        const make = filter => {
          const tex = gl.createTexture();
          gl.bindTexture(gl.TEXTURE_2D, tex);
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, GW, GH, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
          const fb = gl.createFramebuffer();
          gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
          gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
          return { tex, fb };
        };
        this.lg = { w: GW, h: GH, A: [make(gl.NEAREST), make(gl.NEAREST)], B: [make(gl.NEAREST), make(gl.NEAREST)], view: make(gl.LINEAR), i: 0, init: true };
        // Erstbesiedelung: wenige Keime beider Arten
        for (let n = 0; n < 8; n++) this.lifeQ.push([Math.random(), Math.random(), 0.03 + Math.random() * 0.04, n % 2 ? 2 : 1]);
      }
      const lg = this.lg, inBody = this.body && s.body && this.body.grid;
      lg.view.w = GW; lg.view.h = GH;
      if (inBody && !lg.init) this.body.carryLife(lg);   // dieselbe Stroemung wie der Koerper
      if (L && L.seeds) for (const sd of L.seeds) if (sd.id > this.lifeSeedSeen) { this.lifeSeedSeen = sd.id; 
        // im Koerper keimt Leben dort, wo Koerper ist: am Kern oder entlang eines Arms
        const P = inBody ? this.body.spot() : null;
        this.lifeQ.push([P ? P[0] : sd.x, P ? P[1] : sd.y, sd.r, sd.sp || 1]);
      }
      if (this.lifeQ.length > 24) this.lifeQ.splice(0, this.lifeQ.length - 24);
      // Wachstumsarten und Wechselwirkung gleiten (Formen verwandeln sich, statt zu springen)
      const T = L ? [L.fa, L.ka, L.fb, L.kb, L.inter[0], L.inter[1], L.inter[2], L.flow, L.desert] : [0.037, 0.06, 0.03, 0.062, 0, 0, 0, 0.3, 0.004];
      if (!this.lifeFK || this.lifeFK.length !== T.length) this.lifeFK = T.slice();
      const kk = 1 - Math.exp(-dt / (L && L.glide ? L.glide : 8));
      for (let i = 0; i < T.length; i++) this.lifeFK[i] += (T[i] - this.lifeFK[i]) * kk;
      const v = this.lifeFK;
      const steps = Math.max(1, Math.min(20, Math.round((L ? L.rate : 4) * (inBody ? 0.7 : 1) * dt * 60 * (0.6 + 0.8 * (this.sm ? this.sm.level : 0.3)))));
      const pr = this.lifeSim;
      gl.useProgram(pr.p);
      this._quad(pr);
      gl.viewport(0, 0, GW, GH);
      gl.disable(gl.BLEND);
      gl.uniform2f(pr.u.uGrid, GW, GH);
      gl.uniform4f(pr.u.uFK, v[0], v[1], v[2], v[3]);
      gl.uniform3f(pr.u.uInter, v[4], v[5], v[6]);
      gl.uniform2f(pr.u.uFlowD, inBody ? 0 : v[7], v[8]);
      gl.uniform1i(pr.u.uMass, 2);
      gl.uniform1f(pr.u.uMassOn, inBody ? 1 : 0);
      if (inBody) gl.uniform3f(pr.u.uBodyC, this.body.img[0], this.body.img[1], 1 / SV.BODY.guard);
      if (inBody) { gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, this.body.M[0].tex); }
      this.flowV = Math.min(0.12, v[7] / GH * steps / Math.max(1 / 120, dt));   // Driftgeschwindigkeit der Lebewesen (Bildhoehen/s) fuer die Partikel
      gl.uniform1i(pr.u.uA, 0);
      gl.uniform1i(pr.u.uB, 1);
      const B = this.bang;
      if (B && B.t < B.look.v[0] * 1.3) { gl.uniform4f(pr.u.uBang, B.x, B.y, B.t, 1); gl.uniform4fv(pr.u.uBangV, B.look.v); }
      else gl.uniform4f(pr.u.uBang, 0, 0, 0, 0);
      gl.uniform1f(pr.u.uBangK, B ? B.kind : 0);
      const GRL = this.gr, GTL = SV.theme.organism.growth;
      if (GRL) gl.uniform4f(pr.u.uGrowL, GRL.ux, GRL.uy, GRL.R, GRL.amt);
      else gl.uniform4f(pr.u.uGrowL, 0, 0, 0, 0);
      const seedBuf = new Float32Array(16);
      for (let n = 0; n < steps; n++) {
        seedBuf.fill(0);
        if (n === 0) for (let j = 0; j < 4 && this.lifeQ.length; j++) seedBuf.set(this.lifeQ.shift(), j * 4);
        gl.uniform4fv(pr.u.uSeed, seedBuf);
        gl.uniform1f(pr.u.uInit, lg.init ? 1 : 0);
        this.lifeT += 1;
        gl.uniform1f(pr.u.uT, this.lifeT * 0.05);
        gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, lg.A[lg.i].tex);
        gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, lg.B[lg.i].tex);
        for (const pass of [0, 1]) {
          gl.uniform1f(pr.u.uPass, pass);
          gl.bindFramebuffer(gl.FRAMEBUFFER, (pass ? lg.B : lg.A)[1 - lg.i].fb);
          gl.drawArrays(gl.TRIANGLES, 0, 6);
        }
        lg.init = false;
        lg.i = 1 - lg.i;
      }
      const pv = this.lifeView;
      gl.useProgram(pv.p);
      this._quad(pv);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, lg.A[lg.i].tex);
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, lg.B[lg.i].tex);
      gl.uniform1i(pv.u.uA, 0);
      gl.uniform1i(pv.u.uB, 1);
      gl.uniform2f(pv.u.uGrid, GW, GH);
      gl.bindFramebuffer(gl.FRAMEBUFFER, lg.view.fb);
      gl.drawArrays(gl.TRIANGLES, 0, 6);
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.tg.hist[1 - this.hi].fb);
      return true;
    }

    /* Huepfer: Figur rennt mit dem Tempo, springt auf Beats (kleiner Hopser 1 Beat, grosser Sprung 2 Beats,
       manchmal mit Salto), landet auf dem Beat, staucht beim Aufkommen, zieht eine Leuchtspur */
    _hopper(dt, bps, newBeat, s, idle) {
      const C = SV.theme.render.hopper;
      const g = x => -0.2 + 0.09 * Math.sin(x * 1.1) + 0.045 * Math.sin(x * 2.7 + 1.3) + 0.02 * Math.sin(x * 5.9 + 0.7);
      const asp = this.canvas.width / Math.max(1, this.canvas.height);
      if (!this.hop) this.hop = { scroll: 0, v: C.run[0], air: false, t0: 0, dur: 1, h: 0, g0: 0, sq: 0, squash: 0, spin: 0, flip: false,
        trail: [], trailT: 0, land: [0, 0, 1], x: 0, y: 0 };
      const H = this.hop;
      H.x = C.x * asp;
      const R = C.radius;
      const energy = idle ? 0.25 : this.sm.slow;
      const vT = (C.run[0] + (C.run[1] - C.run[0]) * energy) * Math.min(2, Math.max(0.5, bps / 2)) * (this.evo ? this.evo.tempo : 1) * Math.min(2, s.speed || 1);
      H.v += (vT - H.v) * (1 - Math.exp(-dt / 1.2));
      H.scroll += H.v * dt;
      const wx = H.scroll + H.x;
      if (H.air) {
        const ph = (this.beatT - H.t0) / H.dur;
        if (ph >= 1) {
          H.air = false;
          H.sq = Math.min(0.38, 0.12 + H.h * 1.0);
          H.land = [H.x, g(wx), 0];
          H.spin = 0;
        } else {
          const remain = (1 - ph) * H.dur / Math.max(0.1, bps);
          const g1 = g(wx + H.v * remain);
          H.y = H.g0 + (g1 - H.g0) * ph + H.h * 4 * ph * (1 - ph) + R;
          H.squash = -0.16 * Math.sin(Math.PI * ph);
          H.spin = H.flip ? -2 * Math.PI * ph * ph * (3 - 2 * ph) : 0;
        }
      }
      if (!H.air) {
        H.sq *= Math.exp(-dt / 0.14);
        const bob = 0.006 * Math.abs(Math.sin(this.beatT * Math.PI * 2));
        H.y = g(wx) + R * (1 - 0.5 * H.sq) + bob;
        H.squash = H.sq + 0.03 * Math.sin(this.beatT * Math.PI * 4);
        if (newBeat || (idle && this.beatT - H.t0 > 2)) {
          const r = Math.random();
          if (r < 0.3 + 0.55 * energy) {
            const big = Math.random() < 0.15 + 0.4 * energy;
            H.dur = big ? 2 : 1;
            H.h = big ? C.jump[0] + Math.random() * (C.jump[1] - C.jump[0]) : C.hop[0] + Math.random() * (C.hop[1] - C.hop[0]);
            H.flip = big && Math.random() < C.flipChance;
            H.air = true;
            H.g0 = g(wx);
          }
          H.t0 = this.beatT;
        }
      }
      // Spur und Staub wandern mit der Landschaft nach links
      for (const t of H.trail) { t[0] -= H.v * dt; t[2] += dt / 0.45; }
      H.land[0] -= H.v * dt;
      H.land[2] += dt / 0.6;
      H.trailT += dt;
      if (H.trailT >= 0.035) {
        H.trailT = 0;
        H.trail.unshift([H.x, H.y, 0]);
        if (H.trail.length > 10) H.trail.pop();
      }
      this.trailBuf.fill(1);
      for (let i = 0; i < H.trail.length; i++) this.trailBuf.set([H.trail[i][0], H.trail[i][1], Math.min(1, H.trail[i][2])], i * 3);
    }

    /* Partikel: tauchen teils auf dem Beat (erwartbar), teils zufaellig auf (Ueberraschung), breiten sich aus,
       manche saeen beim Verblassen neue in der Naehe */
    _particles(dt, s, f, newBeat, chaos) {
      const amt = SV.flags.particleLayer === false ? 0 : (s.particles || 0);
      const P = this.parts;
      const asp = this.canvas.width / Math.max(1, this.canvas.height);
      const spawn = (x, y, gen) => {
        if (P.length >= MAXP) return null;
        const c = this.pal[1 + Math.floor(Math.random() * 2)];
        const w = Math.random() < 0.3 ? [1, 1, 1] : c;
        // Form, Art des Verschwindens, Zufallswert, Dichte: jedes Ereignis anders
        // Formen ohne Ring (wirkte wie ein Stempel); jede Wolke liegt in eigener Tiefe
        const ty = [[0, 2, 3, 4][Math.floor(Math.random() * 4)], Math.floor(Math.random() * 5), Math.random(), 0.25 + Math.random() * 0.6];
        const q = { x, y, z: 0.6 + Math.random() * 0.9, age: 0, ty, life: 2.5 + Math.random() * 5.5 * (1 - 0.4 * this.react), size: (0.08 + Math.pow(Math.random(), 1.5) * 0.6) * (gen ? 0.6 : 1),
          col: [w[0] * 0.8 + 0.2, w[1] * 0.8 + 0.2, w[2] * 0.8 + 0.2], gen, seeded: false, vx: (Math.random() - 0.5) * 0.03, vy: (Math.random() - 0.5) * 0.03 };
        P.push(q);
        return q;
      };
      // Bahn: eine durchgehende Linie, deren Richtung leicht zufaellig wandert, aber nie springt.
      // Am Bildrand dreht sie sanft zur Mitte. Partikel entstehen an ihrer Spitze und ziehen mit ihr.
      if (!this.path) this.path = { x: 0, y: 0, a: Math.random() * 6.283, w: 0 };
      const pa = this.path;
      // im Organismus bleibt die Bahn in der Pfuetze: Partikel entstehen aus dem Stoff, nicht als eigene Ebene darueber
      const GP = this.gr, cx = GP ? GP.x : 0, cy = GP ? GP.y : 0, lim = GP ? Math.max(0.12, Math.min(1, GP.R * 0.5 / 0.4)) : 1;
      const halfW = asp * 0.5 * 0.85 * lim, halfH = 0.4 * lim;
      pa.w += -pa.w * dt / 2.5 + (0.5 + chaos) * Math.sqrt(dt) * gauss() * 0.6;
      const edge = Math.max(Math.abs(pa.x - cx) / halfW, Math.abs(pa.y - cy) / halfH);
      if (edge > 0.65) {
        let da = Math.atan2(cy - pa.y, cx - pa.x) - pa.a;
        da = Math.atan2(Math.sin(da), Math.cos(da));
        pa.w += da * (edge - 0.65) * 5 * dt;
      }
      pa.w = Math.max(-1.6, Math.min(1.6, pa.w));
      pa.a += pa.w * dt;
      const spd = (0.05 + 0.12 * (f.level || 0)) * Math.min(2, s.speed || 1);
      const dir = [Math.cos(pa.a), Math.sin(pa.a)];
      pa.x += dir[0] * spd * dt; pa.y += dir[1] * spd * dt;
      const onPath = (back, gen) => {
        const j = 0.035;
        const q = spawn(pa.x - dir[0] * back + (Math.random() - 0.5) * j, pa.y - dir[1] * back + (Math.random() - 0.5) * j, gen);
        if (q) { q.vx = dir[0] * spd * 0.5 + (Math.random() - 0.5) * 0.01; q.vy = dir[1] * spd * 0.5 + (Math.random() - 0.5) * 0.01; }
      };
      if (amt > 0) {
        // Beat: jeder 4. Schlag setzt einen Punkt auf die Bahn (berechenbar)
        if (newBeat && f.beatCount % 8 === 0 && Math.random() < amt * 0.6 * (1 - chaos * 0.6)) onPath(0, 0);
        // Ereignisse entlang der Bahn, dichter bei Energie, manchmal ein Schauer entlang der Spur
        const rate = 0.35 * amt * (0.15 + 0.9 * chaos) * (0.4 + (f.level || 0));   // seltener: jedes Ereignis soll zaehlen
        if (Math.random() < rate * dt) {
          onPath(0, 0);
          if (Math.random() < chaos * 0.12) for (let i = 1; i <= 3; i++) onPath(i * 0.07, 1);
        }
        // Organismus: wo ein Lebewesen keimt, leuchtet es auf
        const L = s.life;
        if (L && L.amt > 0 && L.seeds) for (const sd of L.seeds) if (sd.id > this.partSeedSeen) {
          this.partSeedSeen = sd.id;
          if (Math.random() < 0.12) spawn((sd.x - 0.5) * asp, sd.y - 0.5, 1);
        }
        // Urknall: Ring aus Partikeln fliegt strahlenfoermig nach aussen
        if (this.bang && this.bang.ring) {
          this.bang.ring = false;
          const n = this.bang.kind === 4 ? 3 : 8, a0 = Math.random() * 6.283;
          for (let i = 0; i < n; i++) {
            const a = a0 + i * 6.283 / n + (Math.random() - 0.5) * 0.4;
            const q = spawn(this.bang.px + Math.cos(a) * 0.05, this.bang.py + Math.sin(a) * 0.05, 1);
            if (q) {   // startet fast stehend und beschleunigt nach aussen
              const ra = this.bang.look.ringAcc, ac = ra[0] + Math.random() * (ra[1] - ra[0]), tw = this.bang.kind === 1 ? 0.3 : 0;
              q.vx = Math.cos(a) * 0.015; q.vy = Math.sin(a) * 0.015;
              q.ax = (Math.cos(a) - Math.sin(a) * tw) * ac; q.ay = (Math.sin(a) + Math.cos(a) * tw) * ac;
            }
          }
        }
      }
      for (let i = P.length - 1; i >= 0; i--) {
        const q = P[i];
        q.age += dt / q.life;
        if (q.ax) { q.vx += q.ax * dt; q.vy += q.ay * dt; }
        // Tiefe: Wolken kommen langsam naeher (wachsen, ziehen perspektivisch nach aussen) und treiben in derselben
        // Stroemung wie die Lebewesen, nahe schneller als ferne
        const z0 = q.z, z1 = Math.max(0.3, z0 - dt * 0.05 * (0.6 + (f.level || 0)));
        q.z = z1; q.x *= z0 / z1; q.y *= z0 / z1;
        const fa = SV.lifeFlow(q.x, q.y, asp, this.lifeT * 0.05), fv = (this.flowV || 0.02) / z1;
        q.x += (q.vx + Math.cos(fa) * fv) * dt; q.y += (q.vy + Math.sin(fa) * fv) * dt;
        if (!q.seeded && q.age > 0.45 && q.gen < 2 && Math.random() < 0.1 + chaos * 0.2) {
          q.seeded = true;
          const n = 1 + Math.floor(Math.random() * 2);
          for (let j = 0; j < n; j++) {
            const a = Math.random() * 6.283, r = q.size * (0.8 + Math.random() * 0.6);
            spawn(q.x + Math.cos(a) * r, q.y + Math.sin(a) * r, q.gen + 1);
          }
        }
        if (q.age >= 1) P.splice(i, 1);
      }
      this.partBuf.fill(0);
      const k = amt > 0 ? Math.min(1, 0.4 + amt) : 0;
      for (let i = 0; i < P.length; i++) {
        const q = P[i];
        const dz = Math.max(0.35, Math.min(1.3, 1.3 - 0.5 * q.z));   // ferne Wolken dunkler (Tiefennebel)
        this.partBuf.set([q.x, q.y, q.age, q.size / q.z], i * 4);
        this.partCol.set([q.col[0] * k * dz, q.col[1] * k * dz, q.col[2] * k * dz], i * 3);
        this.partTy.set(q.ty, i * 4);
      }
    }

    /* Urknall-Aussehen: jedes Mal neu aus der Bandbreite in theme.js gezogen */
    _bangLook() {
      const L = (SV.theme.organism && SV.theme.organism.bangLook) || {};
      const R = (k, d) => { const r = L[k] || d; return r[0] + Math.random() * (r[1] - r[0]); };
      const dur = R('dur', [2.4, 4.6]), sw = (L.swirl == null ? 0.7 : L.swirl) * (Math.random() * 2 - 1);
      return {
        v: [dur, R('ease', [1.7, 2.8]), R('sparks', [0.2, 0.65]), R('smoke', [0.35, 1.4])],
        w: [sw, R('front', [0.6, 1.7]), R('debris', [0.3, 0.8]), R('warm', [0, 1])],
        ringAcc: L.ringAcc || [0.1, 0.3],
        end: dur * 1.25 + (L.tail || 2.5)
      };
    }

    /* Clips: Zustand nachziehen, neue Videobilder in Texturen laden (nur wenn ein Clip-Modus sichtbar ist) */
    _clipFrame(s, f, dt) {
      this.vid = null;
      if (!this.clips) return;
      const isClip = id => { const m = SV.MODES.find(x => x.id === id); return !!m && m.kind === 'clip'; };
      this.bgOn = SV.flags.clips !== false && s.clipsEnabled !== false && (s.clipBg || 0) > 0.001 && (s.clipCount || 0) > 0
        && !(s.clipCfg && s.clipCfg[s.clipKey] && s.clipCfg[s.clipKey].bg === false);
      const need = this.bgOn || isClip(this.cur) || (this.fade < 1 && isClip(this.prev));
      this.clips.update(s, f, dt, need);
      const sl = this.clips.slots();
      const gl = this.gl;
      if (!this.clips.clips.length) this.lastVid = null;
      // Noch kein Videobild bereit (Clip-Wechsel, Schleifenende): letztes Bild stehen lassen statt Schwarz
      if (!sl.cur) { this.vid = need ? this.lastVid || null : null; return; }
      for (const [c, tex] of this.vtex) {
        if (c !== sl.cur && c !== sl.prev) { for (const t of tex.tex) gl.deleteTexture(t); this.vtex.delete(c); }
      }
      if (!need || !sl.cur) return;
      const now = performance.now();
      const mk = () => {
        const t = gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D, t);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        return t;
      };
      // Frame-Blending: jedes neue Videobild wird ueber die Dauer eines Videobildes aus dem vorherigen eingeblendet.
      // Bei Zeitlupe (wenige neue Bilder pro Sekunde) ergibt das fliessende Bewegung statt stehender Einzelbilder.
      const up = c => {
        let e = this.vtex.get(c);
        const first = !e;
        if (first) { e = { tex: [mk(), mk()], i: 0, t: now, iv: 1000 / 30 }; this.vtex.set(c, e); }
        if (first || c.fresh || !c.rvfc) {
          c.fresh = false;
          if (!first) {
            const d = now - e.t;
            if (d > 4 && d < 1000) e.iv += (d - e.iv) * 0.2;
            e.i = 1 - e.i;
          }
          e.t = now;
          gl.bindTexture(gl.TEXTURE_2D, e.tex[e.i]);
          gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
          try { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, c.video); } catch (er) { /* Bild noch nicht bereit */ }
          gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
          if (first) { gl.bindTexture(gl.TEXTURE_2D, e.tex[1]); try { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, c.video); } catch (er) { /* */ } }
        }
        const k = c.rvfc ? Math.min(1, (now - e.t) / Math.max(8, e.iv)) : 1;
        return { tex: e.tex[e.i], texP: e.tex[1 - e.i], k, asp: c.video.videoWidth / Math.max(1, c.video.videoHeight) };
      };
      const a = up(sl.cur);
      const b = sl.prev && sl.mix > 0.001 ? up(sl.prev) : a;
      this.vid = { a, b, mix: sl.prev ? sl.mix : 0 };
      this.lastVid = this.vid;
    }

    /* Videotexturen binden: Einheiten 2/3 aktuelle Bilder, 4/5 vorherige Bilder */
    _bindVid(u, on) {
      const gl = this.gl;
      gl.uniform1i(u.uVid0, 2); gl.uniform1i(u.uVid1, 3);
      if (u.uVid0p) { gl.uniform1i(u.uVid0p, 4); gl.uniform1i(u.uVid1p, 5); }
      if (on && this.vid) {
        const v = this.vid;
        gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, v.a.tex);
        gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, v.b.tex);
        gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D, v.a.texP);
        gl.activeTexture(gl.TEXTURE5); gl.bindTexture(gl.TEXTURE_2D, v.b.texP);
        gl.activeTexture(gl.TEXTURE0);
        gl.uniform2f(u.uVidAsp, v.a.asp, v.b.asp);
        gl.uniform1f(u.uVidMix, v.mix);
        if (u.uVidK) gl.uniform2f(u.uVidK, v.a.k, v.b.k);
      } else {
        gl.uniform2f(u.uVidAsp, 1.7778, 1.7778);
        gl.uniform1f(u.uVidMix, 0);
        if (u.uVidK) gl.uniform2f(u.uVidK, 1, 1);
      }
    }

    /* Aufloesung so regeln, dass die Bildrate bei ~60 fps bleibt */
    _adapt(dt) {
      if (this.maxFps) return;
      if (SV.perf.precompile && this.warm.length && this.shown < 20) return;   // Aussetzer beim Vorbereiten der Modi sind keine Last
      this.ftAvg += (dt - this.ftAvg) * 0.1;
      this.adaptT += dt;
      if (this.adaptT < 0.5) return;
      this.adaptT = 0;
      const RF = SV.theme.reef, solid = this.cls === 1;
      const min = solid ? RF.minScale : 0.3, slow = 1 / (solid ? RF.minFps : 48);
      // Drosselt das Geraet selbst (Stromsparmodus: 30 Bilder/s), bringt weniger Aufloesung nichts: dieses Tempo hinnehmen
      if (this.heldFor > 0) {
        this.heldFor -= 0.5;
        if (this.ftAvg < this.held * 1.15) { this.badFor = 0; return; }
        this.heldFor = 0;
      }
      if (this.ftAvg > slow) {
        this.badFor = (this.badFor || 0) + 0.5; this.goodFor = 0;
        // weit unter Soll (unter 25 fps): sofort einen groesseren Schritt statt langsam heranzutasten
        const fast = this.ftAvg > 1 / 25 && this.badFor >= 1;
        if (!fast && this.badFor < 1.5) return;
        this.badFor = 0;
        const from = Math.min(this.scale, this.effScale || 1);   // was darueber liegt, wirkt auf dieser Leinwand nicht
        if (!this.hunt) this.hunt = { scale: this.scale, from, ft: this.ftAvg };
        const H = this.hunt;
        if (this.ftAvg < H.ft * 0.9) { H.scale = this.scale; H.from = from; H.ft = this.ftAvg; }   // hat geholfen, von hier weiter
        const next = Math.max(min, from * (fast ? 0.72 : 0.9));
        if (from <= H.from * 0.62 || (next >= from && from < H.from * 0.8)) {
          // deutlich weniger Pixel und trotzdem nicht schneller: an den Pixeln liegt es nicht, Aufloesung zurueck
          this.scale = H.scale; this.held = this.ftAvg; this.heldFor = 60 * Math.pow(2, Math.min(4, this.helds++)); this.hunt = null;
          return;
        }
        this.scale = next;
      } else {
        this.badFor = 0; this.hunt = null;
        if (this.ftAvg >= 1 / 57) return;
        this.goodFor += 0.5;
        if (this.goodFor >= (this.scale < 0.6 ? 4 : 8)) { this.scale = Math.min(1, this.scale * (this.scale < 0.6 ? 1.08 : 1.05)); this.goodFor = 0; }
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
      const old = this.tg;
      const tg = { w: W, h: H, scene: make(), hist: [make(), make()] };
      // Spuren in die neue Aufloesung uebernehmen, sonst springt das Bild bei der Anpassung
      if (old) {
        const pr = this.copyProg;
        gl.useProgram(pr.p);
        this._quad(pr);
        gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, old.hist[this.hi].tex);
        gl.uniform1i(pr.u.uTex, 0);
        gl.uniform2f(pr.u.uRes, W, H);
        gl.viewport(0, 0, W, H);
        for (const t of tg.hist) { gl.bindFramebuffer(gl.FRAMEBUFFER, t.fb); gl.drawArrays(gl.TRIANGLES, 0, 6); }
        for (const t of [old.scene, ...old.hist]) { gl.deleteTexture(t.tex); gl.deleteFramebuffer(t.fb); }
      }
      this.tg = tg;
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
      const solid = this.solid[modeId], rigid = this.rigid[modeId];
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
      gl.uniform1f(u.uSway, rigid ? 0 : (sp.sway || 0) * motion);
      gl.uniform1f(u.uKick, solid ? 0 : (sp.kick || 0) * motion * (0.3 + 0.7 * this.react));
      gl.uniform1f(u.uBurst, this.burst);
      gl.uniform1f(u.uTrip, rigid ? this.trip * SV.theme.reef.trip : this.trip);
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
      if (u.uBeatT) gl.uniform1f(u.uBeatT, this.beatT);
      if (u.uShape) gl.uniform3f(u.uShape, this.shape.a, this.shape.b, this.shape.k);
      if (u.uGrowA) {
        const GR = this.gr;   // altes und neues Bild in derselben Pfuetze: das Alte verschwindet mit dem trockenen Grund
        gl.uniform1f(u.uGrowA, GR ? GR.amt : 0);
        if (GR) {
          const GT = SV.theme.organism.growth;
          gl.uniform4f(u.uGrow, GR.g, GR.dis, GR.x, GR.y);
          gl.uniform4f(u.uGrowR, GR.R, solid ? 0 : GT.refract, GT.outsideLife, GT.edge);
          gl.uniform4f(u.uGrowK, rigid ? 1 : GT.zoom[0], rigid ? 1 : GT.zoom[1], rigid ? 0 : GT.folds, GR.seed + Math.min(0.99, GT.outside));
        }
      }
      if (u.uEvoZ) {
        const e = this.evo;
        gl.uniform3f(u.uEvoF, e.a, e.b, e.k * e.k * (3 - 2 * e.k));
        gl.uniform2f(u.uEvoP, e.sa, e.sb);
        gl.uniform4f(u.uEvoZ, e.zoom, e.rot, e.breath, rigid ? 0 : e.amt);
      }
      if (u.uRPos && this.reef) this.reef.apply(gl, u);
      if (u.uChar && this.hop) {
        const h = this.hop;
        gl.uniform4f(u.uChar, h.x, h.y, h.squash, h.spin);
        gl.uniform3fv(u.uTrail, this.trailBuf);
        gl.uniform3f(u.uLand, h.land[0], h.land[1], Math.min(1, h.land[2]));
        gl.uniform1f(u.uScroll, h.scroll);
      }
      if (u.uVid0) this._bindVid(u, !!this.vid);
      gl.drawArrays(gl.TRIANGLES, 0, 6);
    }
  }

  SV.Renderer = Renderer;
  SV.colorUtil = { hexToRgb, moodPalette, adjust };
})();
