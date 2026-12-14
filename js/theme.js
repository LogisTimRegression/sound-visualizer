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

  // Startwerte des Steuerpults (werden danach im Browser gespeichert)
  defaults: {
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
