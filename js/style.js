/* Stilrichtung: manuell gewaehlt oder automatisch aus BPM, Energie und Onset-Dichte erkannt. */
window.SV = window.SV || {};

(function () {
  class StyleDetector {
    constructor() { this.reset(); }
    reset() { this.cur = null; this.cand = null; this.candSince = 0; this.loudSince = null; }

    /* Grobe Regeln. Bewusst einfach und nachvollziehbar, Feinheiten ueber theme.js-Bereiche. */
    guess(f) {
      const conf = f.bpmConf, bpm = f.bpm, rate = f.onsetRate || 0;
      // Ambient: kein stabiler Puls und wenig Energie, oder kaum perkussive Spitzen
      if (f.punch < 0.45 || (conf < 0.3 && f.arousal < 0.6 && f.punch < 0.6) || (conf < 0.18 && rate < 1.5)) return 'ambient';
      // schnell: hohes Tempo, oder halbes Tempo erkannt, aber starker Puls beim doppelten (DnB)
      if (bpm >= 150 || (bpm < 105 && (f.doubleEvidence || 0) > 0.6) || (bpm < 100 && rate > 5)) return 'fast';
      if (bpm >= 128) return 'techno';
      return 'house';
    }

    update(f, now) {
      if (!f.active) return this.cur;
      // leise oder still: Hintergrund / Beisammensein
      const quiet = f.silent || f.inputDb < -45;
      if (!quiet) this.loudSince = now;
      if (this.loudSince == null) this.loudSince = now;
      const g = now - this.loudSince > 8000 ? 'lounge' : quiet ? this.cur : this.guess(f);
      if (!g) return this.cur;
      if (g === this.cur) { this.cand = null; return this.cur; }
      if (g !== this.cand) { this.cand = g; this.candSince = now; }
      // erste Erkennung nach 3 s, Wechsel erst wenn der neue Stil 6 s stabil ist
      const hold = this.cur ? 6000 : 5000;
      if (now - this.candSince >= hold) { this.cur = g; this.cand = null; }
      return this.cur;
    }
  }

  /* Aktive Stil-Parameter fuer Renderer und Autopilot */
  function resolveStyle(choice, detected) {
    const S = SV.theme.styles;
    if (choice !== 'auto' && S[choice]) return { id: choice, auto: false, p: S[choice] };
    if (detected && S[detected]) {
      // Auto: Parameter des erkannten Stils, Tempo-Suche aber breit lassen (nur Mitte verschieben)
      const p = Object.assign({}, S[detected]);
      p.bpm = { min: 70, max: 190, center: S[detected].bpm.center };
      return { id: detected, auto: true, p };
    }
    return { id: null, auto: true, p: SV.theme.styleNeutral };
  }

  SV.StyleDetector = StyleDetector;
  SV.resolveStyle = resolveStyle;
})();
