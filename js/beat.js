/* Schlag-Regie des Organismus: macht aus dem erkannten Beat Ausholen, Treffer, Druckwellen und Lichtstoss.
   Laeuft je Einzelbild im Renderer; body.js bewegt damit Kern, Arme und Stroemung, body-shaders.js Haut und Licht.
   Staerke k (0..1) kommt aus dem Regler "Beat-Reaktion" (organism.js), Werte in theme.js `organism.body.beat`. */
window.SV = window.SV || {};

(function () {
  const PEAK = 1.55;   // gleicht aus, was der weiche Anstieg vom Treffer wegnimmt: Spitze liegt bei etwa 1
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const sst = x => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };

  class BeatDriver {
    constructor() {
      this.C = SV.theme.organism.body.beat;
      this.last = null; this.n = 0; this.on = 0;       // gezaehlte Schlaege, Wechsel gerade/ungerade fuer die Arme
      this.raw = 0; this.hit = 0;                       // Treffer: Rohwert, weich angefahren
      this.lRaw = 0; this.light = 0;                    // Lichtstoss (nur mit Freigabe des Blitz-Waechters)
      this.wind = 0; this.bass = 0; this.slow = 0; this.pres = 0; this.k = 0; this.since = 9;
      this.waves = Array.from({ length: 4 }, () => ({ t: 9, a: 0 })); this.wi = 0;
      this.r = new Float32Array(4).fill(9); this.a = new Float32Array(4);
      this.dir = 1; this.sway = 0; this.swayV = 0; this.lampT = 0; this.lamp = 0;
      this.fired = false;
    }

    /* f: rohe Audiowerte, k: Staerke 0..1, light(): Blitz-Waechter, gibt true zurueck, wenn ein Lichtstoss erlaubt ist */
    update(dt, f, k, idle, light) {
      const C = this.C, bps = Math.max(0.5, (f.bpm || 120) / 60), clock = !idle && (f.bpmLocked || f.bpmConf > 0.3);
      const e = tau => 1 - Math.exp(-dt / tau);
      this.k += ((idle ? 0 : k) - this.k) * e(0.4);
      // Wie viel Kick steckt gerade in der Musik? Im Break wird der Koerper ruhiger, mit dem Kick schlaegt er wieder zu
      const b = idle ? 0 : f.bass || 0;
      this.pres = b > this.pres ? this.pres + (b - this.pres) * e(0.03) : this.pres * Math.exp(-dt / C.presenceSec);
      const pres = C.breakFloor + (1 - C.breakFloor) * sst((this.pres - 0.12) / 0.4);
      // Schlag: bei sicherem Tempo leadMs vor dem Beat ausloesen, das gleicht Analyse und Bildausgabe aus
      const lead = clock ? Math.min(0.3, C.leadMs / 1000 * bps) : 0;
      const n = (f.beatCount || 0) + (clock && f.beatPhase > 1 - lead ? 1 : 0);
      if (this.last === null || n < this.last - 1) this.last = n;
      this.since += dt;
      this.fired = false;
      if (n > this.last) {
        this.last = n;
        if (!idle) this._strike(n, pres * C.accents[n % 4] * (n % 16 === 0 ? 1.2 : 1), bps, light);
      } else if (b - this.slow > C.offbeat && this.since > 0.16 && this.since * bps > 0.2 && (!clock || f.beatPhase < 0.8)) {
        this.raw = Math.max(this.raw, 0.55 * pres);      // Bass-Schlag neben dem Beat: kleiner Ruck ohne Welle und Licht
        this.since = 0;
      }
      this.slow += (b - this.slow) * e(0.09);
      this.raw *= Math.exp(-dt * bps / C.decayBeats);
      this.hit += (this.raw - this.hit) * e(C.attackSec);
      this.lRaw *= Math.exp(-dt * bps / C.lightBeats);
      this.light += (this.lRaw - this.light) * e(C.attackSec);
      // Ausholen: im letzten Viertel vor dem Schlag langsam beginnend, immer schneller
      const w = clock ? clamp((f.beatPhase + lead - 0.62) / 0.38, 0, 1) : 0;
      this.wind += ((n > (f.beatCount || 0) ? 0 : w * w) * pres - this.wind) * e(0.03);
      // Druckwellen laufen beschleunigt vom Kern bis ueber die Armspitzen, mehrere gleichzeitig
      const T = C.waveBeats / bps;
      this.waves.forEach((o, i) => { o.t += dt; const u = o.t / T; this.r[i] = u < 1.2 ? 1.25 * Math.pow(u, C.waveEase) : 9; this.a[i] = u < 1.2 ? o.a * this.k * (1 - sst((u - 0.6) / 0.6)) : 0; });
      // Tanzschritt: gefederter Ausschlag, jeden Schlag zur anderen Seite
      const om = 2.6 * bps * 2;
      this.swayV += ((this.dir * this.pres - this.sway) * om * om - 1.3 * om * this.swayV) * Math.min(dt, 0.03);
      this.sway += this.swayV * Math.min(dt, 0.03);
      if (idle) this.sway *= Math.exp(-dt / 0.6);
      this.lamp += (this.lampT - this.lamp) * e(0.07);
    }

    _strike(n, a, bps, light) {
      this.fired = true; this.n = n; this.on = n % 2; this.since = 0;
      const fast = bps > this.C.fastBpm / 60;
      if (fast && n % 2) a *= this.C.fastSoft;         // sehr schnelles Tempo: halbes Zeitmass, jeder zweite Schlag nur angedeutet
      this.raw = Math.max(this.raw, a * PEAK);
      this.dir = -this.dir;
      if (this.k > 0.02) this.lampT += this.k * this.C.lamp * a;   // das Licht springt mit jedem Schlag weiter
      // Ohne Freigabe leuchtet auch die Welle kaum, die Bewegung bleibt
      const lit = (!fast || n % 2 === 0) && this.k > 0.05 && light();
      if (lit) this.lRaw = a * PEAK;
      this.waves[this.wi] = { t: 0, a: lit ? a : a * 0.2 }; this.wi = (this.wi + 1) % 4;
    }
  }

  SV.BeatDriver = BeatDriver;
})();
