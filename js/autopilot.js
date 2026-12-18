/* Autopilot: wechselt Modi auf Phrasengrenzen, frueher bei einem Drop. Plus Fenster-Bus. */
window.SV = window.SV || {};

(function () {
  class Autopilot {
    constructor() { this.reset(); }

    reset() {
      this.lastBeat = null;
      this.beats = 0;
      this.since = performance.now();
      this.short = 0;
      this.long = 0;
      this.force = false;
      this.factor = 1;
    }

    /* Naechster Wechsel: berechenbar nach der eingestellten Taktzahl, mit Zufall auch nach der halben oder doppelten */
    _roll(chaos) {
      const r = Math.random();
      this.factor = r < chaos * 0.3 ? 0.5 : r > 1 - chaos * 0.3 ? 2 : 1;
    }

    /* Gibt einen neuen Modus zurueck oder null */
    update(f, s, dt) {
      const k = x => 1 - Math.exp(-dt / x);
      this.short += ((f.level || 0) - this.short) * k(0.5);
      this.long += ((f.level || 0) - this.long) * k(8);
      if (this.lastBeat === null) this.lastBeat = f.beatCount;
      const now = performance.now();
      let change = this.force;
      this.force = false;
      if (f.beatCount !== this.lastBeat) {
        this.beats += f.beatCount - this.lastBeat;
        this.lastBeat = f.beatCount;
        const bars = this.beats / 4;
        const onDownbeat = this.beats % 4 === 0;
        const minBars = Math.max(s.autopilotBars, (s.styleP && s.styleP.minBars) || 0);
        if (onDownbeat && bars >= Math.max(4, minBars * (this.factor || 1))) change = true;
        // Drop: kurzfristige Energie springt deutlich ueber den Schnitt
        if (onDownbeat && bars >= 4 && this.short > this.long * 1.5 && this.long > 0.08) { change = true; this.dropped = true; }
      }
      // ohne Beats (Stille, Sprache): Zeitfallback
      const spT = s.styleP && s.styleP.timeSwitchSec;
      const fallbackMs = spT ? spT * 1000 : s.autopilotBars * 4 * 500 * 1.5;
      if (!change && now - this.since > fallbackMs) change = true;
      if (!change) return null;

      const enabled = SV.MODES.filter(m => SV.modeAllowed(m, s) && s.rotation[m.id] !== false && m.id !== s.mode
        && (m.kind !== 'clip' || !s.clipLook || m.id === s.clipLook));   // Clip nur in seiner eigenen Darstellung
      if (!enabled.length) return null;
      const ar = f.arousal == null ? 0.5 : f.arousal;
      const sp = s.styleP || SV.theme.styleNeutral;
      // erkannter/gewaehlter Stil bestimmt die Gewichte, ohne Stil entscheidet die Energie
      const weights = enabled.map(m => (s.styleId
        ? 0.01 + Math.pow(sp.modes[m.id] == null ? 0.5 : sp.modes[m.id], 2)
        : 0.15 + (m.energetic ? ar : 1 - ar))
        * (m.kind === 'clip' ? 3 * (s.clipShare == null ? 0.5 : s.clipShare) : 1));  // Clip-Anteil im Autopilot
      let r = Math.random() * weights.reduce((a, b) => a + b, 0);
      let pick = enabled[0];
      for (let i = 0; i < enabled.length; i++) { r -= weights[i]; if (r <= 0) { pick = enabled[i]; break; } }
      this._roll(s.chaos == null ? 0.4 : s.chaos);
      this.beats = 0;
      this.since = now;
      this.long = this.short; // nach dem Wechsel nicht sofort erneut "Drop"
      return pick.id;
    }
  }

  /* Kommunikation zwischen Steuerpult und Ausgabefenster (gleicher Browser, kein Netzwerk) */
  class Bus {
    constructor(name) {
      this.name = name;
      this.handlers = [];
      if ('BroadcastChannel' in window) {
        this.ch = new BroadcastChannel(name);
        this.ch.onmessage = e => this._emit(e.data);
      } else {
        window.addEventListener('storage', e => {
          if (e.key === name && e.newValue) this._emit(JSON.parse(e.newValue).m);
        });
      }
    }
    post(m) {
      if (this.ch) this.ch.postMessage(m);
      else localStorage.setItem(this.name, JSON.stringify({ m, r: Math.random() }));
    }
    on(fn) { this.handlers.push(fn); }
    _emit(m) { for (const h of this.handlers) h(m); }
  }

  /* Modus erlaubt? Feature-Flag und Charakter-Schalter (organisch / gemischt / geometrisch) */
  /* Clip-Modi: nur mit geladenen Clips, unabhaengig vom Charakter. "Nur Clips" blendet alle anderen aus. */
  SV.modeAllowed = (m, s) => {
    if (!m || !SV.flags.modes[m.id]) return false;
    const haveClips = SV.flags.clips !== false && s.clipsEnabled !== false && !!s.clipsOn && (s.clipCount || 0) > 0;
    if (m.kind === 'clip') return haveClips;
    if (haveClips && s.clipOnly) return false;
    return s.character === 'mixed' || (s.character === 'geometric' ? m.kind === 'geo' : m.kind === 'org');
  };

  SV.Autopilot = Autopilot;
  SV.Bus = Bus;
})();
