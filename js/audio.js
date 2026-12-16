/* Audio-Eingang und Analyse: Frequenzbaender, Onsets, BPM, Beat-Phase, Stimmung. */
window.SV = window.SV || {};

(function () {
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const ENV_RATE = 100;            // Abtastrate der Onset-Huellkurve (Hz)
  const ENV_LEN = 6 * ENV_RATE;    // 6 s Verlauf fuer die Tempo-Schaetzung
  const SPEC_BANDS = 16;

  class AudioEngine {
    constructor() {
      this.ctx = null;
      this.stream = null;
      this.running = false;
      this.gain = 1;
      this.sensitivity = 1;
      this.deviceLabel = '';
      this.tempoRange = { min: 70, max: 187, center: 120 };
      this.f = {
        active: false, silent: true,
        level: 0, bass: 0, lowMid: 0, mid: 0, high: 0,
        spec: new Array(SPEC_BANDS).fill(0),
        onsetCount: 0, beatCount: 0, beatPhase: 0,
        bpm: 120, bpmConf: 0, bpmLocked: false,
        arousal: 0.5, brightness: 0.5, inputDb: -100, onsetRate: 0, punch: 0.5
      };
    }

    static supported() {
      return !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia);
    }

    async listInputs() {
      const d = await navigator.mediaDevices.enumerateDevices();
      return d.filter(x => x.kind === 'audioinput');
    }

    async start(deviceId) {
      // iPad/iPhone (WebKit): Mikrofonfreigabe und AudioContext muessen direkt im Tipp starten,
      // vor jedem await, sonst lehnt der Browser ohne Nachfrage ab. Deshalb hier nichts vorher abwarten.
      const AC = window.AudioContext || window.webkitAudioContext;
      const ctx = new AC({ latencyHint: 'interactive' });
      const resumed = ctx.state === 'suspended' ? ctx.resume().catch(() => {}) : null;
      // Sprachverarbeitung aus: sie zerstoert Musiksignale
      const c = { echoCancellation: false, noiseSuppression: false, autoGainControl: false };
      if (deviceId) c.deviceId = { exact: deviceId };
      let stream;
      try {
        stream = await navigator.mediaDevices.getUserMedia({ audio: c, video: false });
      } catch (e) {
        // gemerkter Eingang existiert nicht mehr: Standard-Mikrofon nehmen
        if (deviceId && (e.name === 'OverconstrainedError' || e.name === 'NotFoundError')) {
          try { stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false }, video: false }); }
          catch (e2) { try { ctx.close(); } catch (x) { /* egal */ } throw e2; }
        } else {
          // manche Geraete lehnen die Zusatzoptionen ab: einfach nur Audio
          if (e.name === 'OverconstrainedError' || e.name === 'TypeError') {
            try { stream = await navigator.mediaDevices.getUserMedia({ audio: true }); } catch (e3) { try { ctx.close(); } catch (x) { /* */ } throw e3; }
          } else { try { ctx.close(); } catch (x) { /* egal */ } throw e; }
        }
      }
      await this.stop();   // alten Eingang erst jetzt abbauen
      if (resumed) await resumed;
      this.ctx = ctx;
      this.stream = stream;
      this.src = ctx.createMediaStreamSource(this.stream);
      this.gainNode = ctx.createGain();
      this.gainNode.gain.value = this.gain;
      this.an = ctx.createAnalyser();
      this.an.fftSize = 2048;
      this.an.smoothingTimeConstant = 0;
      // stummer Ausgang, damit jeder Browser den Graphen sicher verarbeitet (keine Rueckkopplung)
      this.mute = ctx.createGain();
      this.mute.gain.value = 0;
      this.src.connect(this.gainNode);
      this.gainNode.connect(this.an);
      this.an.connect(this.mute);
      this.mute.connect(ctx.destination);

      const track = this.stream.getAudioTracks()[0];
      this.deviceLabel = track ? track.label : '';
      this._init();
      this.running = true;
      this.f.active = true;
      this.last = performance.now();
      this.timer = setInterval(() => this._tick(), 10);
      this.tempoTimer = setInterval(() => this._tempo(), 250);
    }

    async stop() {
      clearInterval(this.timer);
      clearInterval(this.tempoTimer);
      if (this.stream) this.stream.getTracks().forEach(t => t.stop());
      if (this.ctx) { try { await this.ctx.close(); } catch (e) { /* egal */ } }
      this.ctx = null;
      this.stream = null;
      this.running = false;
      this.f.active = false;
      this.f.silent = true;
    }

    setGain(g) {
      this.gain = g;
      if (this.gainNode) this.gainNode.gain.value = g;
    }

    setLock(on) { this.f.bpmLocked = !!on; }

    /* Suchbereich der Tempo-Erkennung (aus dem Stil). Aktuelles Tempo per Oktave hineinschieben. */
    setTempoRange(r) {
      const cur = this.tempoRange;
      if (cur && cur.min === r.min && cur.max === r.max && cur.center === r.center) return;
      this.tempoRange = { min: r.min, max: r.max, center: r.center };
      if (this.f.bpmLocked) return;
      // Oktave waehlen, die der bevorzugten Mitte am naechsten liegt und im Bereich ist
      const b = this.f.bpm;
      let best = b, bd = Infinity;
      for (const c of [b / 2, b, b * 2]) {
        if (c < r.min * 0.97 || c > r.max * 1.03) continue;
        const d = Math.abs(Math.log2(c / r.center));
        if (d < bd) { bd = d; best = c; }
      }
      this.f.bpm = clamp(best, r.min, r.max);
      this.candCount = 0;
    }

    /* Tap-Tempo: setzt BPM und Phase, sperrt die automatische Erkennung */
    tap() {
      const now = performance.now();
      this.taps = (this.taps || []).filter(t => now - t < 2500);
      this.taps.push(now);
      this.phase = 0;
      this.f.beatCount++;
      if (this.taps.length >= 2) {
        const iv = [];
        for (let i = 1; i < this.taps.length; i++) iv.push(this.taps[i] - this.taps[i - 1]);
        const avg = iv.reduce((a, b) => a + b, 0) / iv.length;
        this.f.bpm = clamp(60000 / avg, 50, 220);
        this.f.bpmConf = 1;
        this.f.bpmLocked = true;
      }
    }

    _init() {
      const sr = this.ctx.sampleRate;
      const n = this.an.frequencyBinCount;
      const hz = sr / this.an.fftSize;
      const bin = f => clamp(Math.round(f / hz), 1, n - 1);
      this.n = n;
      this.hz = hz;
      this.db = new Float32Array(n);
      this.mag = new Float32Array(n);
      this.prev = new Float32Array(n);
      this.td = new Float32Array(this.an.fftSize);
      this.r = {
        bass: [bin(30), bin(150)], lowMid: [bin(150), bin(500)],
        mid: [bin(500), bin(2000)], high: [bin(2000), bin(10000)]
      };
      this.specEdges = [];
      for (let i = 0; i <= SPEC_BANDS; i++) this.specEdges.push(bin(40 * Math.pow(12000 / 40, i / SPEC_BANDS)));
      for (let i = 1; i <= SPEC_BANDS; i++) if (this.specEdges[i] <= this.specEdges[i - 1]) this.specEdges[i] = this.specEdges[i - 1] + 1;
      this.peak = { bass: 1e-4, lowMid: 1e-4, mid: 1e-4, high: 1e-4, level: 1e-3, flux: 1e-3, bflux: 1e-3, spec: 1e-4 };
      this.env = new Float32Array(ENV_LEN);
      this.envPos = 0;
      this.envFill = 0;
      this.envAcc = 0;
      this.oHist = [];
      this.above = false;
      this.lastOnset = 0;
      this.onsetTimes = [];
      this.phase = 0;
      this.cand = 0;
      this.candCount = 0;
      this.longBright = 0.5;
      this.shortLevel = 0;
      this.lastBeatAt = 0;
    }

    _norm(key, v, dt, decaySec, floor) {
      const p = Math.max(v, this.peak[key] * Math.exp(-dt / decaySec), floor);
      this.peak[key] = p;
      return clamp(v / p, 0, 1);
    }

    _tick() {
      if (!this.an) return;
      const now = performance.now();
      let dt = (now - this.last) / 1000;
      this.last = now;
      if (dt <= 0) return;
      if (dt > 0.2) dt = 0.2;
      const f = this.f;

      // Pegel aus dem Zeitsignal
      this.an.getFloatTimeDomainData(this.td);
      let s = 0;
      for (let i = 0; i < this.td.length; i++) s += this.td[i] * this.td[i];
      const rms = Math.sqrt(s / this.td.length);
      f.inputDb = rms > 0 ? 20 * Math.log10(rms) : -100;
      const silent = rms < 0.0015; // ca. -56 dBFS
      f.silent = silent;

      // Spektrum
      this.an.getFloatFrequencyData(this.db);
      const n = this.n, bassEnd = this.r.bass[1];
      let flux = 0, bflux = 0, csum = 0, wsum = 0;
      for (let i = 1; i < n; i++) {
        const d = this.db[i];
        const m = d > -160 ? Math.pow(10, d / 20) : 0;
        const df = Math.log1p(1000 * m) - Math.log1p(1000 * this.prev[i]);
        if (df > 0) {
          flux += df;
          if (i <= bassEnd) bflux += df;
        }
        this.prev[i] = m;
        this.mag[i] = m;
        csum += i * m;
        wsum += m;
      }

      const band = (a, b) => {
        let q = 0;
        for (let i = a; i <= b; i++) q += this.mag[i] * this.mag[i];
        return Math.sqrt(q / (b - a + 1));
      };
      const env = (cur, target, att, rel) => cur + (target - cur) * (1 - Math.exp(-dt / (target > cur ? att : rel)));
      const floorB = 0.0008;
      f.bass = env(f.bass, this._norm('bass', band(...this.r.bass), dt, 8, floorB), 0.01, 0.12);
      f.lowMid = env(f.lowMid, this._norm('lowMid', band(...this.r.lowMid), dt, 8, floorB * 0.6), 0.01, 0.12);
      f.mid = env(f.mid, this._norm('mid', band(...this.r.mid), dt, 8, floorB * 0.4), 0.01, 0.12);
      f.high = env(f.high, this._norm('high', band(...this.r.high), dt, 8, floorB * 0.2), 0.005, 0.08);
      f.level = env(f.level, this._norm('level', rms, dt, 20, 0.01), 0.02, 0.25);

      // 16 logarithmische Baender mit Hoehen-Ausgleich, gemeinsame Normierung (Form bleibt erhalten)
      const raw = [];
      let mx = 0;
      for (let i = 0; i < SPEC_BANDS; i++) {
        const v = band(this.specEdges[i], this.specEdges[i + 1]) * (1 + i * 0.35);
        raw.push(v);
        if (v > mx) mx = v;
      }
      this.peak.spec = Math.max(mx, this.peak.spec * Math.exp(-dt / 6), floorB);
      for (let i = 0; i < SPEC_BANDS; i++) f.spec[i] = env(f.spec[i], clamp(raw[i] / this.peak.spec, 0, 1), 0.01, 0.15);

      // Onset-Staerke: Bass-Flux stark gewichtet (Kick), Gesamt-Flux fuer den Rest
      const o = silent ? 0 :
        0.6 * this._norm('bflux', bflux, dt, 4, 0.5) + 0.4 * this._norm('flux', flux, dt, 4, 5);

      // Huellkurve mit fester Rate fuer die Tempo-Schaetzung
      this.envAcc += dt;
      while (this.envAcc >= 1 / ENV_RATE) {
        this.env[this.envPos] = o;
        this.envPos = (this.envPos + 1) % ENV_LEN;
        if (this.envFill < ENV_LEN) this.envFill++;
        this.envAcc -= 1 / ENV_RATE;
      }

      // Onset-Erkennung: adaptive Schwelle ueber die letzte Sekunde
      this.oHist.push(o);
      if (this.oHist.length > 100) this.oHist.shift();
      let mean = 0;
      for (const v of this.oHist) mean += v;
      mean /= this.oHist.length;
      let vr = 0;
      for (const v of this.oHist) vr += (v - mean) * (v - mean);
      const sd = Math.sqrt(vr / this.oHist.length);
      const thr = mean + sd * (1.6 / clamp(this.sensitivity, 0.3, 3)) + 0.05;
      const isAbove = o > thr;
      const clockMode = f.bpmLocked || f.bpmConf > 0.3;
      if (isAbove && !this.above && now - this.lastOnset > 120 && !silent) {
        this.lastOnset = now;
        f.onsetCount++;
        this.onsetTimes.push(now);
        if (clockMode) {
          // Phase sanft auf den Onset ziehen
          let e = this.phase > 0.5 ? this.phase - 1 : this.phase;
          if (Math.abs(e) < 0.2 && !f.bpmLocked) this.phase -= e * 0.25;
          else if (Math.abs(e) < 0.2) this.phase -= e * 0.1;
        } else if (now - this.lastBeatAt > 280) {
          // ohne sicheres Tempo: Onsets direkt als Beat
          f.beatCount++;
          this.lastBeatAt = now;
          this.phase = 0;
        }
      }
      this.above = isAbove;

      // Beat-Uhr
      this.phase += dt * f.bpm / 60;
      if (this.phase >= 1) {
        this.phase -= Math.floor(this.phase);
        if (clockMode && !silent) {
          f.beatCount++;
          this.lastBeatAt = now;
        }
      }
      if (this.phase < 0) this.phase += 1;
      f.beatPhase = this.phase;

      // Stimmung: Energie (Tempo, Onset-Dichte, Pegel) und Klangfarbe (spektraler Schwerpunkt)
      while (this.onsetTimes.length && now - this.onsetTimes[0] > 4000) this.onsetTimes.shift();
      const onsetRate = this.onsetTimes.length / 4;
      f.onsetRate = onsetRate;
      if (!silent && wsum > 0) {
        const centroidHz = (csum / wsum) * this.hz;
        const br = clamp(Math.log2(centroidHz / 300) / Math.log2(4000 / 300), 0, 1);
        this.longBright += (br - this.longBright) * (1 - Math.exp(-dt / 4));
        const tempoPart = clamp((f.bpm - 80) / 80, 0, 1) * (clockMode ? 1 : 0.5);
        const ar = 0.4 * tempoPart + 0.35 * clamp(onsetRate / 4, 0, 1) + 0.25 * f.level;
        f.arousal += (ar - f.arousal) * (1 - Math.exp(-dt / 4));
      }
      f.brightness = this.longBright;
    }

    /* Tempo per Autokorrelation der Onset-Huellkurve, 70 bis 187 BPM */
    _tempo() {
      const f = this.f;
      if (!this.env || f.bpmLocked || this.envFill < 300 || f.silent) {
        if (f.silent && !f.bpmLocked) f.bpmConf *= 0.85;
        return;
      }
      const L = this.envFill;
      const x = new Float32Array(L);
      const start = (this.envPos - L + ENV_LEN) % ENV_LEN;
      let mean = 0;
      for (let i = 0; i < L; i++) { x[i] = this.env[(start + i) % ENV_LEN]; mean += x[i]; }
      mean /= L;
      let r0 = 0;
      for (let i = 0; i < L; i++) { x[i] -= mean; r0 += x[i] * x[i]; }
      r0 /= L;
      // Perkussivitaet: wie spitz die Onset-Huellkurve ist (Drums hoch, Flaechen niedrig)
      let mx = 0;
      for (let i = 0; i < L; i++) if (x[i] > mx) mx = x[i];
      const crest = r0 > 0 ? mx / Math.sqrt(r0) : 0;
      f.punch += (clamp((crest - 2) / 4, 0, 1) - f.punch) * 0.2;
      if (r0 < 1e-6) return;
      const ac = lag => {
        let s = 0;
        for (let i = 0; i + lag < L; i++) s += x[i] * x[i + lag];
        return s / (L - lag);
      };
      const tr = this.tempoRange;
      const minLag = Math.max(2, Math.floor(60 * ENV_RATE / tr.max));
      const maxLag = Math.ceil(60 * ENV_RATE / tr.min);
      const acv = new Float32Array(maxLag * 2 + 2);
      for (let l = minLag - 1; l <= Math.min(maxLag * 2 + 1, L - 1); l++) acv[l] = ac(l);
      let best = -1, bestScore = -Infinity;
      for (let l = minLag; l <= maxLag; l++) {
        const bpm = 60 * ENV_RATE / l;
        const prior = Math.exp(-0.5 * Math.pow(Math.log2(bpm / tr.center) / 0.6, 2));
        const score = (acv[l] + 0.5 * (acv[2 * l] || 0)) * (0.5 + 0.5 * prior);
        if (score > bestScore) { bestScore = score; best = l; }
      }
      if (best < 0) return;
      // Parabel-Interpolation fuer Sub-Sample-Genauigkeit
      const a = acv[best - 1], b = acv[best], c = acv[best + 1];
      const den = a - 2 * b + c;
      const off = den !== 0 ? clamp(0.5 * (a - c) / den, -0.5, 0.5) : 0;
      const bpm = 60 * ENV_RATE / (best + off);
      // Hinweis auf doppeltes Tempo: Korrelation beim halben Abstand relativ zum gewaehlten
      const half = Math.round((best + off) / 2);
      if (half >= 26) {
        const ev = clamp(ac(half) / Math.max(1e-9, b), 0, 1.5);
        f.doubleEvidence = (f.doubleEvidence || 0) + (ev - (f.doubleEvidence || 0)) * 0.2;
      } else f.doubleEvidence = 0;
      const conf = clamp(b / r0, 0, 1);
      f.bpmConf += (conf - f.bpmConf) * 0.3;
      if (conf < 0.12) return;

      const cur = f.bpm;
      const near = (x1, x2) => Math.abs(x1 - x2) / x2 < 0.04;
      if (near(bpm, cur)) {
        f.bpm = cur + (bpm - cur) * 0.25;
        this.candCount = 0;
      } else if (this.cand && near(bpm, this.cand)) {
        // neues Tempo erst nach Bestaetigung; Oktavspruenge (doppelt/halb) brauchen laenger
        this.candCount++;
        const octave = near(bpm, cur * 2) || near(bpm, cur / 2);
        // Oktavsprung nur, wenn er naeher an der bevorzugten Mitte des Stils liegt
        const c = this.tempoRange.center;
        if (octave && Math.abs(Math.log2(cur / c)) <= Math.abs(Math.log2(bpm / c))) this.candCount = 0;
        else if (this.candCount >= (octave ? 12 : 6)) { f.bpm = bpm; this.candCount = 0; }
      } else {
        this.cand = bpm;
        this.candCount = 1;
      }
    }
  }

  SV.AudioEngine = AudioEngine;
})();
