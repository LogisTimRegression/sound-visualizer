/* Zentrales Theme: alle Design- und Startwerte an einer Stelle. */
window.SV = window.SV || {};

SV.theme = {
  // Oberflaeche des Steuerpults
  ui: {
    bg: '#0b0c10', panel: '#15171e', panel2: '#1e2130', line: '#2a2e3d',
    text: '#e8e8ee', muted: '#8a8fa0', accent: '#7c5cff', accent2: '#00d4c8',
    danger: '#ff4d5e', warn: '#ffb020', ok: '#2ecc71',
    radius: '10px', font: 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif'
  },

  // Feste Paletten: je drei Farben (dunkel, mittel, Akzent)
  palettes: {
    'Nacht':     ['#140f55', '#6a2cff', '#00e5ff'],
    'Glut':      ['#3a0000', '#ff3d00', '#ffc400'],
    'Ozean':     ['#001b2e', '#0077b6', '#90e0ef'],
    'Neon':      ['#ff006e', '#8338ec', '#3a86ff'],
    'Wald':      ['#0b2e13', '#2ecc71', '#f1fa8c'],
    'Abendrot':  ['#2d0a3a', '#ff5e62', '#ffc371'],
    'Eis':       ['#0a0f1f', '#a0c4ff', '#ffffff'],
    'Mono':      ['#000000', '#7a7a7a', '#ffffff']
  },

  // Automatische Farbwahl: Ecken der Stimmungsmatrix
  // Energie (ruhig .. energisch) x Klangfarbe (dunkel .. hell)
  mood: {
    calmDark:   ['#0a0630', '#3b1c8c', '#4cc9f0'],
    calmBright: ['#06302b', '#2ec4b6', '#ffe5a8'],
    hotDark:    ['#2a0010', '#d0006f', '#ff7a00'],
    hotBright:  ['#1a0040', '#ff2e88', '#ffe600']
  },

  // Render-Verhalten
  render: {
    pulseDecaySec: 0.22,     // wie schnell der Beat-Impuls abklingt
    flashDecaySec: 0.12,     // wie schnell ein Beat-Blitz abklingt
    paletteBlendSec: 3.0,    // Farbuebergang bei Stimmungs- oder Palettenwechsel
    modeFadeSec: 1.2,        // Ueberblendung zwischen Modi
    blackoutFadeSec: 0.3,
    previewPixelRatio: 0.75, // Aufloesung der Vorschau (spart GPU)
    outputPixelRatio: 1.0,   // Aufloesung der Ausgabe relativ zum Bildschirm
    strobeColor: '#ffffff'
  },

  // Stilrichtungen. palette: eigene Farbwelt bei "Farbe nach Stimmung" (dunkel..hell nach Klangfarbe).
  // "auto" erkennt den Stil aus BPM, Energie und Onset-Dichte.
  // bpm: Suchbereich der Tempo-Erkennung, center = bevorzugtes Tempo (gegen Oktavfehler)
  // speed/flash: Faktoren auf die Regler, flashEvery: Blitz nur jeden n-ten Beat, pulseDecaySec: Abklingen des Beat-Impulses
  // energy: Stimmungs-Energie fuer die Farbwahl (null = nur gemessen), modeFadeSec: Ueberblendung
  // minBars: Autopilot wechselt fruehestens nach so vielen Takten, modes: Gewichte im Autopilot
  styles: {
    ambient: {
      name: 'Ambient', bpm: { min: 60, max: 120, center: 85 },
      palette: { dark: ['#050a24', '#1d3a6e', '#5fa8d3'], bright: ['#062a2a', '#3aa89a', '#cfe8dc'] },
      speed: 0.45, flash: 0, pulseDecaySec: 0.8, energy: 0.1, modeFadeSec: 4.0, minBars: 32,
      modes: { pulse: 0, fields: 1, shapes: 0.15, waves: 1, beams: 0.2, foil: 0.9 }
    },
    house: {
      name: 'House', bpm: { min: 110, max: 130, center: 124 },
      palette: { dark: ['#2a0a3a', '#c2185b', '#ff9e40'], bright: ['#3a0f4a', '#ff5e62', '#ffd166'] },
      speed: 0.9, flash: 0.7, pulseDecaySec: 0.25, energy: 0.6, modeFadeSec: 1.5, minBars: 8,
      modes: { pulse: 1, fields: 0.7, shapes: 0.6, waves: 0.5, beams: 0.8, foil: 0.4 }
    },
    techno: {
      name: 'Techno', bpm: { min: 125, max: 150, center: 134 },
      palette: { dark: ['#000000', '#d00020', '#ffffff'], bright: ['#02040c', '#0057ff', '#e8f4ff'] },
      speed: 1.2, flash: 0.9, pulseDecaySec: 0.16, energy: 0.8, modeFadeSec: 0.8, minBars: 8,
      modes: { pulse: 1, fields: 0.2, shapes: 1, waves: 0.3, beams: 1, foil: 0.2 }
    },
    fast: {
      name: 'Schnell', bpm: { min: 150, max: 190, center: 172 },
      palette: { dark: ['#0a0018', '#7d00ff', '#39ff14'], bright: ['#140028', '#ff00c8', '#00ffd5'] },
      speed: 1.7, flash: 1.0, flashEvery: 2, pulseDecaySec: 0.10, energy: 1.0, modeFadeSec: 0.4, minBars: 8,
      modes: { pulse: 1, fields: 0.1, shapes: 1, waves: 0.2, beams: 1, foil: 0.1 }
    }
  },
  // Neutrale Werte, solange Auto noch keinen Stil erkannt hat
  styleNeutral: {
    name: 'Neutral', bpm: { min: 70, max: 187, center: 120 },
    speed: 1, flash: 0.8, pulseDecaySec: 0.22, energy: null, modeFadeSec: 1.2, minBars: 8,
    modes: { pulse: 1, fields: 1, shapes: 1, waves: 1, beams: 1, foil: 1 }
  },

  // Startwerte des Steuerpults (werden danach im Browser gespeichert)
  defaults: {
    style: 'auto',     // auto | ambient | house | techno | fast
    mode: 'pulse',
    autopilot: true,
    autopilotBars: 16,
    rotation: { pulse: true, fields: true, shapes: true, waves: true, beams: true, foil: true },
    autoPalette: true,
    palette: 'Nacht',
    hue: 0,            // Farbton-Verschiebung in Grad
    saturation: 1.0,
    intensity: 0.85,
    speed: 1.0,
    flashAmount: 0.6,  // Staerke der Beat-Blitze (0 = aus)
    gain: 1.0,
    sensitivity: 1.0
  }
};
