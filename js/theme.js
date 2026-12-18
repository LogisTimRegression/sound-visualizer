/* Zentrales Theme: alle Design- und Startwerte an einer Stelle. */
window.SV = window.SV || {};

SV.theme = {
  // Oberflaeche des Steuerpults
  ui: {
    bg: '#0b0c10', panel: '#15171e', panel2: '#1e2130', line: '#2a2e3d',
    text: '#e8e8ee', muted: '#8a8fa0', accent: '#7c5cff', accent2: '#00d4c8',
    danger: '#ff4d5e', warn: '#ffb020', ok: '#2ecc71',
    radius: '10px', font: 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif',
    // Layout des Steuerpults: Karten fliessen in Spalten dieser Mindestbreite (Handy 1, iPad 2-3, Laptop 3-5)
    colWidth: '300px', gap: '12px',
    hdrH: '80px',            // Hoehe Kopfzeile + Abstaende; erster Bildschirm = Viewport minus diesen Wert
    screenMin: '560px',      // Mindesthoehe des ersten Bildschirms (darunter wird gescrollt)
    pvRowH: '280px',         // hochkant (iPad): Hoehe der Zeile Stil | Vorschau
    modeTile: '128px'        // Mindestbreite einer Modus-Kachel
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
    'Mono':      ['#000000', '#7a7a7a', '#ffffff'],
    'Drift':     ['#05082a', '#3f46e0', '#ff86e0']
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
    maxRenderPixels: 1280 * 720, // Rueckfall; eigentliche Obergrenze kommt aus quality (Steuerpult)
    quality: { soft: 1280 * 720, sharp: 1920 * 1080, max: 3840 * 2160 }, // Weich / Scharf / Maximal
    startScale: 1.0,        // Startwert der adaptiven Aufloesung (passt sich an, um 60 fps zu halten)
    strobeColor: '#ffffff',
    prismShapes: 6,          // Gegenlicht: Anzahl Schattenformen (Finger, Aeste, Kugeln, Halme, Ring, Welle)
    burstMinGapSec: 1.2,     // Explosionen hoechstens alle 1,2 s (nur wenn flags.bursts an)
    // Wandel: jede Phrase neue Form, Groesse, Drehung, Farbnuance, Pulsieren und Tempo, weich gemorpht
    evolution: {
      phraseBeats: 32,       // neue Zielwerte alle 8 Takte (mit Zufall auch nach 4 oder 16)
      morphBeats: 8,         // Metamorphose in die neue Form dauert 2 Takte
      // Formen mit Gewicht (0 = nie): ohne, Spiegel, Kaleidoskop, Strudel, Linse, Wellen, Spiegelkacheln, Verdrillung
      forms: { plain: 1.2, mirror: 1, kaleido: 1, swirl: 1, lens: 0.8, waves: 1, tiles: 0.6, twist: 0.8 },
      zoom: [0.75, 1.35],    // Groesse der Strukturen (Faktorbereich)
      rot: 0.6,              // Drehung bis +-0,6 rad
      hue: 40,               // Farbnuance bis +-40 Grad
      breathe: 0.06,         // Pulsieren: groesste Skalierung
      breathePeriods: [1, 2, 4, 8], // Pulsieren alle n Beats
      tempo: [0.5, 0.75, 1, 1, 1.5, 2] // Tempostufen (halbes bis doppeltes Tempo), 1 doppelt = haeufiger
    },
    // Huepfer: Partikel-Figur laeuft ueber eine Lichtlandschaft und springt auf den Beat
    hopper: { x: -0.18, radius: 0.055, run: [0.22, 0.6], hop: [0.07, 0.12], jump: [0.2, 0.32], flipChance: 0.35 },
    contrastBars: 8,         // Kontrast-Moment nach einem Drop (Takte)
    transitions: ['blend', 'dissolve', 'radial', 'zoom']  // Uebergangsarten: Blende, Aufloesen, Kreis, Sog
  },

  // Stilrichtungen. palette: eigene Farbwelt bei "Farbe nach Stimmung" (dunkel..hell nach Klangfarbe).
  // "auto" erkennt den Stil aus BPM, Energie und Onset-Dichte.
  // bpm: Suchbereich der Tempo-Erkennung, center = bevorzugtes Tempo (gegen Oktavfehler)
  // speed/flash: Faktoren auf die Regler, flashEvery: Blitz nur jeden n-ten Beat, pulseDecaySec: Abklingen des Beat-Impulses
  // energy: Stimmungs-Energie fuer die Farbwahl (null = nur gemessen), modeFadeSec: Ueberblendung
  // minBars: Autopilot wechselt fruehestens nach so vielen Takten, modes: Gewichte im Autopilot
  // sway/kick/burst/trip: Bewegungscharakter (Wiegen, Pumpen, Explosionen, Psychedelik), 0..1
  // dim: Helligkeitsfaktor, timeSwitchSec: Autopilot-Wechsel ohne Beats
  // transitions/transitionBeats: Uebergangsarten und Dauer in Beats (0 = modeFadeSec in Sekunden)
  // feedback/fbZoom/fbRot: Nachleuchten (0..0.97), Sog nach aussen pro Frame, Drehung pro Frame
  styles: {
    lounge: {
      name: 'Gemütlich', bpm: { min: 60, max: 130, center: 90 },
      palette: { dark: ['#140600', '#7a2408', '#ff9f43'], bright: ['#120b04', '#b5541c', '#ffe0a3'] },
      speed: 0.3, flash: 0, pulseDecaySec: 1.2, energy: 0.1, modeFadeSec: 10.0, minBars: 32,
      sway: 1.0, kick: 0, burst: 0, trip: 0, dim: 0.8, timeSwitchSec: 120,
      transitions: ['blend', 'dissolve'], transitionBeats: 0, feedback: 0.8, fbZoom: 1.002, fbRot: 0.0005,
      modes: { fog: 1, oil: 1, ink: 0.8, lava: 1, metamorph: 1, space: 0.2, biocyber: 0.2, river: 0.7, nebula: 1, rays: 0.4, aurora: 0.9, waves: 0.6, fields: 1, foil: 0.3, pulse: 0, shapes: 0, beams: 0, prism: 0.6, cliprays: 0.5, clipmap: 1, clipedge: 0.3, clipmelt: 1, cells: 1, fibers: 0.9, hopper: 0.3 }
    },
    ambient: {
      name: 'Ambient', bpm: { min: 60, max: 120, center: 85 },
      palette: { dark: ['#050a24', '#1d3a6e', '#5fa8d3'], bright: ['#062a2a', '#3aa89a', '#cfe8dc'] },
      speed: 0.45, flash: 0, pulseDecaySec: 0.8, energy: 0.1, modeFadeSec: 8.0, minBars: 32,
      sway: 0.8, kick: 0.15, burst: 0, trip: 0.35, timeSwitchSec: 60,
      transitions: ['dissolve', 'blend'], transitionBeats: 0, feedback: 0.88, fbZoom: 1.003, fbRot: 0.0008,
      modes: { fog: 1, oil: 1, ink: 1, lava: 0.8, metamorph: 1, space: 0.6, biocyber: 0.4, river: 1, nebula: 1, rays: 0.7, aurora: 1, waves: 1, fields: 0.9, foil: 0.8, pulse: 0, shapes: 0.1, beams: 0.1, prism: 0.9, cliprays: 0.8, clipmap: 1, clipedge: 0.5, clipmelt: 1, cells: 1, fibers: 0.9, hopper: 0.4 }
    },
    house: {
      name: 'House', bpm: { min: 110, max: 130, center: 124 },
      palette: { dark: ['#2a0a3a', '#c2185b', '#ff9e40'], bright: ['#3a0f4a', '#ff5e62', '#ffd166'] },
      speed: 0.9, flash: 0.7, pulseDecaySec: 0.25, energy: 0.6, modeFadeSec: 1.5, minBars: 8,
      sway: 0.3, kick: 0.6, burst: 0.25, trip: 0.4,
      transitions: ['dissolve', 'radial', 'blend'], transitionBeats: 16, feedback: 0.65, fbZoom: 1.006, fbRot: 0.001,
      modes: { fog: 1, oil: 0.9, ink: 0.7, lava: 0.7, metamorph: 0.5, space: 0.7, biocyber: 0.7, river: 0.8, nebula: 0.6, rays: 0.9, aurora: 0.6, waves: 0.6, fields: 0.7, foil: 0.4, pulse: 1, shapes: 0.6, beams: 0.8, prism: 0.9, cliprays: 1, clipmap: 0.8, clipedge: 0.8, clipmelt: 0.7, cells: 1, fibers: 0.9, hopper: 0.9 }
    },
    techno: {
      name: 'Techno', bpm: { min: 125, max: 150, center: 134 },
      palette: { dark: ['#000000', '#d00020', '#ffffff'], bright: ['#02040c', '#0057ff', '#e8f4ff'] },
      speed: 1.2, flash: 0.9, pulseDecaySec: 0.16, energy: 0.8, modeFadeSec: 0.8, minBars: 8,
      sway: 0.1, kick: 1.0, burst: 0.6, trip: 0.6,
      transitions: ['zoom', 'radial', 'dissolve'], transitionBeats: 16, feedback: 0.72, fbZoom: 1.012, fbRot: 0.002,
      modes: { fog: 0.9, oil: 0.6, ink: 0.6, lava: 0.4, metamorph: 0.3, space: 1, biocyber: 1, river: 0.6, nebula: 0.5, rays: 1, aurora: 0.3, waves: 0.4, fields: 0.2, foil: 0.2, pulse: 1, shapes: 1, beams: 1, prism: 0.8, cliprays: 1, clipmap: 0.6, clipedge: 1, clipmelt: 0.5, cells: 1, fibers: 0.9, hopper: 0.7 }
    },
    fast: {
      name: 'Schnell', bpm: { min: 150, max: 190, center: 172 },
      palette: { dark: ['#0a0018', '#7d00ff', '#39ff14'], bright: ['#140028', '#ff00c8', '#00ffd5'] },
      speed: 1.7, flash: 1.0, flashEvery: 2, pulseDecaySec: 0.10, energy: 1.0, modeFadeSec: 0.4, minBars: 8,
      sway: 0.1, kick: 0.8, burst: 1.0, trip: 0.7,
      transitions: ['zoom', 'radial'], transitionBeats: 32, feedback: 0.6, fbZoom: 1.018, fbRot: 0.003,
      modes: { fog: 0.7, oil: 0.6, ink: 0.6, lava: 0.3, metamorph: 0.2, space: 1, biocyber: 0.9, river: 0.7, nebula: 0.4, rays: 0.9, aurora: 0.3, waves: 0.3, fields: 0.1, foil: 0.1, pulse: 1, shapes: 1, beams: 1, prism: 0.6, cliprays: 1, clipmap: 0.5, clipedge: 1, clipmelt: 0.4, cells: 1, fibers: 0.9, hopper: 1 }
    }
  },
  // Neutrale Werte, solange Auto noch keinen Stil erkannt hat
  styleNeutral: {
    name: 'Neutral', bpm: { min: 70, max: 190, center: 128 },
    speed: 1, flash: 0.8, pulseDecaySec: 0.22, energy: null, modeFadeSec: 1.2, minBars: 8,
    sway: 0.3, kick: 0.5, burst: 0.2, trip: 0.3,
    transitions: ['blend', 'dissolve', 'radial', 'zoom'], transitionBeats: 8, feedback: 0.7, fbZoom: 1.005, fbRot: 0.001,
    modes: { fog: 1, oil: 1, ink: 1, lava: 1, metamorph: 1, space: 1, biocyber: 1, river: 1, nebula: 1, rays: 1, aurora: 1, waves: 1, fields: 1, foil: 1, pulse: 1, shapes: 1, beams: 1, prism: 1, cliprays: 1, clipmap: 1, clipedge: 1, clipmelt: 1, cells: 1, fibers: 0.9, hopper: 1 }
  },

  // Eigene Videoclips
  clips: {
    fadeSec: 4,        // Ueberblendung beim Clip-Wechsel (Startwert, Regler im Steuerpult)
    rateMin: 0.8,      // "Tempo folgt Musik": Abspieltempo bei ruhiger Musik (Faktor)
    rateMax: 1.25,     // ... bei energischer Musik
    switchBars: [8, 16, 32, 64] // Auswahl "Clip wechseln alle n Takte"
  },

  // Startwerte des Steuerpults (werden danach im Browser gespeichert)
  defaults: {
    style: 'auto',     // auto | ambient | house | techno | fast
    mode: 'fog',
    autopilot: true,
    autopilotBars: 16,
    character: 'organic', // organic | mixed | geometric
    rotation: {},     // Modus-ID: false = nicht in der Autopilot-Rotation
    autoPalette: true,
    palette: 'Nacht',
    hue: 0,            // Farbton-Verschiebung in Grad
    saturation: 1.0,
    intensity: 0.85,
    speed: 1.0,
    flashAmount: 0.3,  // Staerke der Beat-Blitze (0 = aus)
    reactivity: 0.3,   // 0 = fliessend (stark geglaettet), 1 = direkt auf jeden Schlag
    trip: 0,           // Psychedelik-Regler, wird zum Stilwert addiert
    motion: 1.0,       // Bewegungs-Regler: skaliert Wiegen, Pumpen, Explosionen
    quality: 'sharp',  // soft | sharp | max: Obergrenze der internen Aufloesung
    rain: 0,           // Ebene Regenscheibe 0..1
    particles: 0.35,   // Ebene Partikel 0..1
    chaos: 0.4,        // Zufall: 0 = berechenbar, 1 = ueberraschend
    transSpeed: 1.0,   // Uebergangstempo (Faktor, groesser = schneller)
    evolve: 0.6,       // Wandel: wie stark sich Form, Groesse und Pulsieren phrasenweise aendern (0 = aus)
    tempoVar: 0.4,     // Tempowechsel: halbes/doppeltes Tempo je Phrase (0 = aus)
    clipFadeSec: 4,    // Ueberblendung zwischen Clips
    clipsEnabled: true, // Hauptschalter Clips (Hintergrund und Clip-Modi)
    clipBg: 0.4,       // Clip als Hintergrund unter allen Modi (0 = aus)
    clipsOn: false,    // Clips einmischen (zuschaltbar)
    clipShare: 0.5,    // Anteil der Clip-Modi im Autopilot
    clipAuto: true,    // Clips im Autopilot wechseln
    clipBars: 16,
    clipOnly: false,   // nur Clip-Modi, sobald Clips geladen sind
    clipSpeed: 0.4,    // Abspieltempo der Clips (0,4 = Zeitlupe, mit Frame-Blending fliessend)
    clipReact: false,   // Abspieltempo folgt leicht der Energie der Musik
    gain: 1.0,
    sensitivity: 1.0
  }
};
