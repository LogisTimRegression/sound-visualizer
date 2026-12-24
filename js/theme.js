/* Zentrales Theme: alle Design- und Startwerte an einer Stelle. */
window.SV = window.SV || {};

SV.theme = {
  // Oberflaeche des Steuerpults
  ui: {
    bg: '#0b0c10', panel: '#15171e', panel2: '#1e2130', line: '#2a2e3d',
    text: '#e8e8ee', muted: '#8a8fa0', accent: '#7c5cff', accent2: '#00d4c8',
    danger: '#ff4d5e', warn: '#ffb020', ok: '#2ecc71',
    radius: '10px', font: 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif',
    fill: 'rgba(124, 92, 255, .38)', // Fuellung der Regler
    // Masse des Steuerpults (ein Bildschirm ohne Scrollen, Aufteilung in css/app.css)
    gap: '10px',
    ctl: '36px',             // Hoehe von Knoepfen und Reglern mit Maus
    ctlTouch: '40px',        // dieselbe Hoehe auf Touch-Geraeten
    deskMin: '420px',        // darunter (Handy quer) darf die Seite scrollen
    modeTile: '112px',       // Mindestbreite einer Modus-Kachel
    modeTileH: '64px'        // Mindesthoehe einer Modus-Kachel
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
  // Leistungsstufen (js/perf.js): full = Rechner, lite = Tablet und Handy, mini = Notbetrieb nach abgebrochenem Start.
  // theme: ueberschreibt die gleichnamigen Werte dieser Datei. precompile: alle Modi im Hintergrund vorbereiten,
  // sonst erst bei Bedarf. bootOkSec: so lange muss das Bild laufen, bis der Start als geglueckt gilt.
  perf: {
    bootOkSec: 6,
    full: { name: 'Voll', precompile: true },
    lite: { name: 'Leicht', precompile: false, theme: {
      render: { startScale: 0.7, previewPixelRatio: 0.5, quality: { soft: 960 * 540, sharp: 1280 * 800, max: 1920 * 1080 } },
      reef: { maxPixels: 1280 * 960, startScale: 0.8 },
      organism: { body: { flowGrid: 96, massGrid: 240, glowGrid: 54, pressure: 10, spores: 36, ray: { grid: 144 } } }
    } },
    mini: { name: 'Minimal', precompile: false, theme: {
      render: { startScale: 0.6, previewPixelRatio: 0.4, quality: { soft: 640 * 400, sharp: 854 * 534, max: 1280 * 800 } },
      reef: { maxPixels: 800 * 600, startScale: 0.8 },
      organism: { body: { flowGrid: 72, massGrid: 176, glowGrid: 40, pressure: 8, spores: 24, ray: { grid: 96 } } }
    } }
  },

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

  // Riff (js/reef.js): Lebenslauf der Gebilde und Lichtregie
  reef: {
    maxPixels: 1920 * 1080,  // Raymarching ist teuer, darueber wird hochskaliert
    startScale: 0.82,        // Anteil davon (je Kante), mit dem das Riff beginnt
    minScale: 0.6,           // groeber wird es nie, Schaerfe geht hier vor Bildrate
    minFps: 40,              // erst darunter wird die Aufloesung gesenkt
    trip: 0.35,              // Psychedelik wirkt hier gedaempft (bei voller Staerke zerreisst sie das 3D-Bild)
    camYaw: 0.42, camPitch: 0.16,   // Kamera: Schwenk und Neigung (rad)
    fill: [0.82, 0.47],      // Bildfuellung: halbe Breite und Hoehe des Riffs in Bildhoehen (0,5 = Bildrand oben)
    startWith: 6,            // so viele Gebilde stehen beim Einstieg schon halb
    staggerSec: 2.2,         // Abstand, in dem die uebrigen dazukommen
    growSec: [7, 14], retractSec: 6, lifeSec: [45, 120],   // Wachsen, Zurueckziehen, Lebensdauer
    overlap: 0.7,            // wie dicht Nachbarn aneinanderruecken (kleiner = enger)
    hueVar: 0.35,            // Farbstreuung je Gebilde (rad)
    // Arten in der Reihenfolge des Shaders. weight 0 = kommt nicht vor, body: Platzbedarf relativ zur Groesse
    types: [
      { name: 'Trauben', weight: 1.4, size: [0.42, 0.56], body: 0.95 },
      { name: 'Klumpen', weight: 1.1, size: [0.42, 0.54], body: 0.9 },
      { name: 'Seeigel', weight: 1.1, size: [0.38, 0.52], body: 0.75 },
      { name: 'Koralle', weight: 1.1, size: [0.40, 0.50], body: 0.85 },
      { name: 'Moos',    weight: 1.0, size: [0.38, 0.48], body: 0.9 },
      { name: 'Glas',    weight: 0.8, size: [0.36, 0.46], body: 0.85 },
      { name: 'Chrom',   weight: 0.9, size: [0.32, 0.44], body: 0.85 },
      { name: 'Schwamm', weight: 1.0, size: [0.40, 0.50], body: 0.85 },
      { name: 'Ranken',  weight: 0.7, size: [0.34, 0.44], body: 0.75 }
    ],
    // Lichter: Richtung (x rechts, y oben, z zur Kamera), Farbe, Anteil der Musikfarbe, back = Gegenlicht
    lights: [
      { name: 'Front links',  dir: [-0.55, 0.6, 0.75], color: '#fff4e6', tint: 0.1 },
      { name: 'Seite rechts', dir: [0.95, 0.25, 0.35], color: '#ffd9c0', tint: 0.35 },
      { name: 'Oben',         dir: [0.05, 1.0, 0.25],  color: '#ffffff', tint: 0.15 },
      { name: 'Unten',        dir: [0.15, -0.9, 0.45], color: '#7ff0e0', tint: 0.4 },
      { name: 'Kante links',  dir: [-0.95, 0.2, -0.4], color: '#cfe0ff', tint: 0.5, back: true },
      { name: 'Kante rechts', dir: [0.9, 0.45, -0.45], color: '#ffc8f0', tint: 0.5, back: true }
    ],
    floor: [0.45, 0.11],      // Grundlicht bei ruhiger / energischer Musik (nie ganz dunkel)
    attackSec: 0.045,        // Anstieg eines Lichtschlags
    decaySec: [1.4, 0.2],   // Abklingen ruhig / energisch
    hitMinGapSec: 0.4,       // volle Lichtschlaege hoechstens alle 0,4 s (2,5 pro Sekunde), dazu der Blitz-Waechter
    spotMinGapSec: 0.2,      // Punktlichter auf einzelne Gebilde (Hoehen)
    calmMoveSec: 7,          // ruhige Musik: Licht wandert alle n Sekunden weiter
    neonBeat: 11             // dieser von 16 Schlaegen zeigt nur Leuchtadern und Kanten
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
      modes: { fog: 1, oil: 1, ink: 0.8, lava: 1, metamorph: 1, space: 0.2, biocyber: 0.2, river: 0.7, nebula: 1, rays: 0.4, aurora: 0.9, waves: 0.6, fields: 1, foil: 0.3, pulse: 0, shapes: 0, beams: 0, prism: 0.6, cliprays: 0.5, clipmap: 1, clipedge: 0.3, clipmelt: 1, cells: 1, fibers: 0.9, hopper: 0.3, hyper: 0.3, galaxy: 0.8, reef: 0.7, projector: 0.7, threads: 0.2, glyphs: 0.1, dusk: 1 }
    },
    ambient: {
      name: 'Ambient', bpm: { min: 60, max: 120, center: 85 },
      palette: { dark: ['#050a24', '#1d3a6e', '#5fa8d3'], bright: ['#062a2a', '#3aa89a', '#cfe8dc'] },
      speed: 0.45, flash: 0, pulseDecaySec: 0.8, energy: 0.1, modeFadeSec: 8.0, minBars: 32,
      sway: 0.8, kick: 0.15, burst: 0, trip: 0.35, timeSwitchSec: 60,
      transitions: ['dissolve', 'blend'], transitionBeats: 0, feedback: 0.88, fbZoom: 1.003, fbRot: 0.0008,
      modes: { fog: 1, oil: 1, ink: 1, lava: 0.8, metamorph: 1, space: 0.6, biocyber: 0.4, river: 1, nebula: 1, rays: 0.7, aurora: 1, waves: 1, fields: 0.9, foil: 0.8, pulse: 0, shapes: 0.1, beams: 0.1, prism: 0.9, cliprays: 0.8, clipmap: 1, clipedge: 0.5, clipmelt: 1, cells: 1, fibers: 0.9, hopper: 0.4, hyper: 0.4, galaxy: 0.8, reef: 0.7, projector: 1, threads: 0.5, glyphs: 0.4, dusk: 1 }
    },
    house: {
      name: 'House', bpm: { min: 110, max: 130, center: 124 },
      palette: { dark: ['#2a0a3a', '#c2185b', '#ff9e40'], bright: ['#3a0f4a', '#ff5e62', '#ffd166'] },
      speed: 0.9, flash: 0.7, pulseDecaySec: 0.25, energy: 0.6, modeFadeSec: 1.5, minBars: 8,
      sway: 0.3, kick: 0.6, burst: 0.25, trip: 0.4,
      transitions: ['dissolve', 'radial', 'blend'], transitionBeats: 16, feedback: 0.65, fbZoom: 1.006, fbRot: 0.001,
      modes: { fog: 1, oil: 0.9, ink: 0.7, lava: 0.7, metamorph: 0.5, space: 0.7, biocyber: 0.7, river: 0.8, nebula: 0.6, rays: 0.9, aurora: 0.6, waves: 0.6, fields: 0.7, foil: 0.4, pulse: 1, shapes: 0.6, beams: 0.8, prism: 0.9, cliprays: 1, clipmap: 0.8, clipedge: 0.8, clipmelt: 0.7, cells: 1, fibers: 0.9, hopper: 0.9, hyper: 0.9, galaxy: 0.8, reef: 0.7, projector: 0.9, threads: 0.8, glyphs: 0.8, dusk: 0.7 }
    },
    techno: {
      name: 'Techno', bpm: { min: 125, max: 150, center: 134 },
      palette: { dark: ['#000000', '#d00020', '#ffffff'], bright: ['#02040c', '#0057ff', '#e8f4ff'] },
      speed: 1.2, flash: 0.9, pulseDecaySec: 0.16, energy: 0.8, modeFadeSec: 0.8, minBars: 8,
      sway: 0.1, kick: 1.0, burst: 0.6, trip: 0.6,
      transitions: ['zoom', 'radial', 'dissolve'], transitionBeats: 16, feedback: 0.72, fbZoom: 1.012, fbRot: 0.002,
      modes: { fog: 0.9, oil: 0.6, ink: 0.6, lava: 0.4, metamorph: 0.3, space: 1, biocyber: 1, river: 0.6, nebula: 0.5, rays: 1, aurora: 0.3, waves: 0.4, fields: 0.2, foil: 0.2, pulse: 1, shapes: 1, beams: 1, prism: 0.8, cliprays: 1, clipmap: 0.6, clipedge: 1, clipmelt: 0.5, cells: 1, fibers: 0.9, hopper: 0.7, hyper: 0.7, galaxy: 0.8, reef: 0.7, projector: 0.8, threads: 1, glyphs: 1, dusk: 0.4 }
    },
    fast: {
      name: 'Schnell', bpm: { min: 150, max: 190, center: 172 },
      palette: { dark: ['#0a0018', '#7d00ff', '#39ff14'], bright: ['#140028', '#ff00c8', '#00ffd5'] },
      speed: 1.7, flash: 1.0, flashEvery: 2, pulseDecaySec: 0.10, energy: 1.0, modeFadeSec: 0.4, minBars: 8,
      sway: 0.1, kick: 0.8, burst: 1.0, trip: 0.7,
      transitions: ['zoom', 'radial'], transitionBeats: 32, feedback: 0.6, fbZoom: 1.018, fbRot: 0.003,
      modes: { fog: 0.7, oil: 0.6, ink: 0.6, lava: 0.3, metamorph: 0.2, space: 1, biocyber: 0.9, river: 0.7, nebula: 0.4, rays: 0.9, aurora: 0.3, waves: 0.3, fields: 0.1, foil: 0.1, pulse: 1, shapes: 1, beams: 1, prism: 0.6, cliprays: 1, clipmap: 0.5, clipedge: 1, clipmelt: 0.4, cells: 1, fibers: 0.9, hopper: 1, hyper: 1, galaxy: 0.8, reef: 0.7, projector: 0.6, threads: 1, glyphs: 1, dusk: 0.3 }
    }
  },
  // Neutrale Werte, solange Auto noch keinen Stil erkannt hat
  styleNeutral: {
    name: 'Neutral', bpm: { min: 70, max: 190, center: 128 },
    speed: 1, flash: 0.8, pulseDecaySec: 0.22, energy: null, modeFadeSec: 1.2, minBars: 8,
    sway: 0.3, kick: 0.5, burst: 0.2, trip: 0.3,
    transitions: ['blend', 'dissolve', 'radial', 'zoom'], transitionBeats: 8, feedback: 0.7, fbZoom: 1.005, fbRot: 0.001,
    modes: { fog: 1, oil: 1, ink: 1, lava: 1, metamorph: 1, space: 1, biocyber: 1, river: 1, nebula: 1, rays: 1, aurora: 1, waves: 1, fields: 1, foil: 1, pulse: 1, shapes: 1, beams: 1, prism: 1, cliprays: 1, clipmap: 1, clipedge: 1, clipmelt: 1, cells: 1, fibers: 0.9, hopper: 1, hyper: 1, galaxy: 0.8, reef: 0.7, projector: 1, threads: 1, glyphs: 1, dusk: 1 }
  },

  // Organismus: entwickelt sich selbst weiter (js/organism.js). Partybogen aus 7 Stationen, dazwischen stufenlos.
  // Jede Station ist ein Stil-Profil (Felder wie unter styles) plus:
  //   life: Farbgeschichte (Lebenszyklus), zwei Varianten a/b, zwischen denen langsam gedriftet wird
  //   sat: Saettigung, tension: Hoehe des Spannungsbogens je Kapitel (0..1),
  //   chapterBars: Laenge eines Kapitels (Takte), growBars: wie lange die neue Gattung aus der alten herauswaechst
  //   parts: Faktor auf den Partikel-Regler, sub: Genres zur Orientierung
  organism: {
    stations: [
      { name: 'Ankommen', lifeKinds: { bubbles: 1, spots: 1, mitosis: 0.8 }, lifeRate: 6, lifeAmt: 0.75,
         sub: 'Disco, Pop-House, Nu-Disco', life: 'Keimen', bpm: { center: 118 },
        a: ['#1c0b2e', '#ff6fa8', '#ffd36e'], b: ['#0b2a2e', '#3fd6c0', '#ffe9a8'],
        speed: 0.9, flash: 0.25, pulseDecaySec: 0.4, sway: 0.55, kick: 0.4, burst: 0, trip: 0.25, dim: 0.92, sat: 1.0,
        feedback: 0.7, fbZoom: 1.004, fbRot: 0.0006, tension: 0.35, chapterBars: [64, 128], growBars: [16, 32], parts: 1.4,
        modes: { lava: 1, cells: 1, oil: 0.9, hopper: 0.8, fields: 0.8, foil: 0.6, ink: 0.6, waves: 0.6, fog: 0.5, metamorph: 0.5, river: 0.5, projector: 0.6, dusk: 0.5 } },
      { name: 'Einstimmen', lifeKinds: { coral: 1, mitosis: 0.8, worms: 0.6 }, lifeRate: 7, lifeAmt: 0.7,
         sub: 'Deep House, Soulful', life: 'Wachsen', bpm: { center: 122 },
        a: ['#06261f', '#1fa37a', '#ffc46b'], b: ['#0a1838', '#2f8fd6', '#9ff0c8'],
        speed: 1.0, flash: 0.4, pulseDecaySec: 0.3, sway: 0.4, kick: 0.55, burst: 0, trip: 0.32, dim: 0.95, sat: 1.0,
        feedback: 0.72, fbZoom: 1.005, fbRot: 0.0008, tension: 0.5, chapterBars: [64, 128], growBars: [16, 32], parts: 1,
        modes: { river: 1, fog: 1, aurora: 0.9, ink: 0.8, cells: 0.8, prism: 0.8, waves: 0.8, metamorph: 0.7, rays: 0.6, fibers: 0.5, projector: 0.9, dusk: 0.8 } },
      { name: 'Aufbau', lifeKinds: { veins: 1, coral: 0.8, mitosis: 0.7 }, lifeRate: 9, lifeAmt: 0.65,
         sub: 'Tech House, Melodic Techno', life: 'Blühen', bpm: { center: 126 },
        a: ['#2a0838', '#e0207a', '#ff9a3c'], b: ['#140a40', '#8a3cff', '#ff6fd0'],
        speed: 1.15, flash: 0.6, pulseDecaySec: 0.22, sway: 0.2, kick: 0.75, burst: 0, trip: 0.45, dim: 1, sat: 1.1,
        feedback: 0.7, fbZoom: 1.008, fbRot: 0.0012, tension: 0.75, chapterBars: [48, 96], growBars: [8, 24], parts: 0.9,
        modes: { fibers: 1, cells: 0.9, rays: 0.9, prism: 0.9, biocyber: 0.8, space: 0.7, hyper: 0.6, galaxy: 0.6, metamorph: 0.7, fog: 0.7, beams: 0.5, pulse: 0.5, threads: 0.9, projector: 0.8, glyphs: 0.5 } },
      { name: 'Peak', lifeKinds: { mitosis: 1, waves: 0.9, veins: 0.6 }, lifeRate: 12, lifeAmt: 0.6,
         sub: 'Peak-Time Techno, Trance', life: 'Hochblüte', bpm: { center: 132 },
        a: ['#14002e', '#ff1e8c', '#00f0ff'], b: ['#001a2e', '#ffe600', '#ff2e6a'],
        speed: 1.45, flash: 0.9, pulseDecaySec: 0.16, sway: 0.1, kick: 1.0, burst: 0, trip: 0.75, dim: 1, sat: 1.25,
        feedback: 0.72, fbZoom: 1.012, fbRot: 0.002, tension: 1.0, chapterBars: [32, 96], growBars: [8, 16], parts: 0.8,
        modes: { space: 1, biocyber: 1, fibers: 1, rays: 0.9, beams: 0.9, shapes: 0.8, pulse: 0.8, cells: 0.7, prism: 0.7, hopper: 0.6, hyper: 0.6, galaxy: 0.8, reef: 0.7, threads: 0.9, glyphs: 0.7 } },
      { name: 'Rave', lifeKinds: { waves: 1, mitosis: 0.8 }, lifeRate: 16, lifeAmt: 0.55,
         sub: 'Hard Techno, DnB, Hardstyle', life: 'Ekstase', bpm: { center: 150 },
        a: ['#0a0018', '#ff0030', '#ffffff'], b: ['#120030', '#7d00ff', '#39ff14'],
        speed: 1.8, flash: 1.0, flashEvery: 2, pulseDecaySec: 0.1, sway: 0.05, kick: 0.9, burst: 0, trip: 0.9, dim: 1, sat: 1.3,
        feedback: 0.62, fbZoom: 1.018, fbRot: 0.003, tension: 1.0, chapterBars: [32, 64], growBars: [4, 12], parts: 0.7,
        modes: { space: 1, hyper: 1.2, beams: 1, pulse: 1, shapes: 0.9, biocyber: 0.9, fibers: 0.8, hopper: 0.8, rays: 0.7, threads: 0.8, glyphs: 0.8 } },
      { name: 'Ausklang', lifeKinds: { veins: 1, worms: 0.8, coral: 0.5 }, lifeRate: 7, lifeAmt: 0.75,
         sub: 'Afterhour, Hypnotic, Dark', life: 'Welken', bpm: { center: 124 },
        a: ['#120006', '#8a1030', '#d0682c'], b: ['#0a0418', '#4a1a6e', '#c03a6a'],
        speed: 0.85, flash: 0.25, pulseDecaySec: 0.35, sway: 0.4, kick: 0.55, burst: 0, trip: 0.55, dim: 0.75, sat: 0.85,
        feedback: 0.88, fbZoom: 1.004, fbRot: 0.0012, tension: 0.5, chapterBars: [64, 128], growBars: [16, 32], parts: 0.6,
        modes: { metamorph: 1, ink: 1, nebula: 0.9, galaxy: 0.9, fog: 0.8, fibers: 0.7, cells: 0.7, prism: 0.6, biocyber: 0.5, space: 0.5, projector: 0.9, dusk: 0.9, glyphs: 0.5 } },
      { name: 'Chill-out', lifeKinds: { coral: 1, spots: 0.7, bubbles: 0.6 }, lifeRate: 4, lifeAmt: 0.8,
         sub: 'Ambient, Downtempo, Stille', life: 'Ruhen', bpm: { center: 90 },
        a: ['#020818', '#1d3a6e', '#9fb8d8'], b: ['#06141a', '#2a6a74', '#e8d8b0'],
        speed: 0.55, flash: 0, pulseDecaySec: 1.0, sway: 1.0, kick: 0.05, burst: 0, trip: 0.35, dim: 0.7, sat: 0.8,
        feedback: 0.9, fbZoom: 1.002, fbRot: 0.0005, tension: 0.15, chapterBars: [64, 128], growBars: [24, 48], parts: 0.8,
        modes: { aurora: 1, waves: 1, nebula: 1, galaxy: 1, fog: 0.9, river: 0.9, oil: 0.8, fields: 0.8, lava: 0.6, dusk: 1, projector: 0.8 } }
    ],
    // Lebensebene: lebt durchgehend ueber allen Gattungen (Reaktions-Diffusion). Jede Wachstumsart = [feed, kill]
    life: {
      grid: 160,             // Gitterhoehe (Breite nach Seitenverhaeltnis); mehr = feinere Lebewesen, mehr GPU
      refract: 0.22,         // wie stark das Bild der Gattung um die Lebewesen fliesst
      kinds: {
        bubbles: { name: 'Blasen', fk: [0.098, 0.0555] },
        spots:   { name: 'Punkte', fk: [0.03, 0.062] },
        mitosis: { name: 'Zellteilung', fk: [0.0367, 0.0649] },
        coral:   { name: 'Koralle', fk: [0.0545, 0.062] },
        worms:   { name: 'Würmer', fk: [0.078, 0.061] },
        veins:   { name: 'Adern', fk: [0.029, 0.057] },
        waves:   { name: 'Wogen', fk: [0.014, 0.045] }
      },
      seedBars: 4,           // ungefaehr alle n Takte keimt irgendwo ein neues Lebewesen
      // Zwei Arten im Wechselspiel. Je Kapitel kommt eine neue Art und trifft auf die alte.
      // s: Staerke, old/new: Wirkung auf die alte bzw. neue Art (positiv = verliert, negativ = gewinnt), w: Gewicht je Station
      inter: {
        eat:  { name: 'frisst', s: [0.6, 1.4], old: 1, new: -0.5, w: [0.6, 0.8, 1, 1.4, 1.6, 0.8, 0.3] },
        push: { name: 'verdrängt', s: [0.6, 1.0], old: 1, new: 1, w: [1.4, 1.2, 1, 0.7, 0.5, 1, 1.2] },
        fuse: { name: 'verschmilzt mit', s: [0.2, 0.45], old: 0.6, new: -0.3, w: [1, 1, 1, 1, 0.8, 1.2, 1] }
      },
      fastChance: 0.3,       // manchmal passiert das Wechselspiel schnell
      // Wie leer das Bild bleiben darf (Wuestenzonen, in denen Leben abstirbt), je Station 0..1
      sparse: [0.55, 0.45, 0.35, 0.3, 0.3, 0.55, 0.75],
      aging: 0.008,
      expand: 0.007,         // die neue Art wird im Lauf des Kapitels wuchernder und verzweigter (Abschlag auf kill)          // die alte Art zieht sich im Lauf des Kapitels zurueck (Zuschlag auf kill)
      drift: 0.0025          // langsamer Zufallsweg der Wachstumsart (feed/kill), Formen verwandeln sich
    },
    // Koerper: eine zaehe Fluessigkeit, in der Bild, Lebewesen, Partikel und Ereignisse derselbe Stoff sind (js/body.js)
    body: {
      flowGrid: 128, massGrid: 320, glowGrid: 72, pressure: 14,   // Gitterhoehen und Rechenschritte (mehr = feiner, mehr GPU)
      flow: 0.05,            // Grundstroemung
      vorticity: 5,          // wie gern sich Wirbel bilden
      // Reaktion auf den Schlag (js/beat.js). Alle Staerken gelten bei Regler "Beat-Reaktion" = 100 %
      beat: {
        leadMs: 50,          // so viel vor dem erwarteten Beat ausloesen (gleicht Mikrofon, Analyse und Beamer aus)
        attackSec: 0.035, decayBeats: 0.3, lightBeats: 0.35,   // Treffer: Anstieg, Ausklingen von Bewegung und Licht (Beats)
        accents: [1, 0.8, 0.9, 0.8],   // Gewicht je Schlag im Takt
        fastBpm: 155, fastSoft: 0.3,   // ab diesem Tempo schlaegt nur jeder zweite Beat voll zu (Schutz vor Flackern)
        offbeat: 0.35,       // Bass-Sprung, ab dem ein Schlag neben dem Beat zaehlt
        breakFloor: 0.2, presenceSec: 0.8,   // Break ohne Kick: Rest der Reaktion, so lange wirkt der letzte Kick nach
        core: 0.5, wind: 0.16,         // Kern schwillt beim Treffer, zieht sich beim Ausholen zusammen (Anteil)
        arms: 0.5, whip: 0.34,         // Arme schnellen vor (Anteil), schlagen seitlich aus (Bogenmass), im Wechsel
        dance: 0.06,         // Koerper wippt je Schlag zur anderen Seite (Bildhoehen)
        push: 3.4, swirl: 2.2,         // Stoss und Drall in der Stroemung
        zoom: 0.07,          // das ganze Bild kommt einen Ruck naeher
        waveBeats: 1.7, waveEase: 1.25, wave: 2.2, bump: 0.34,  // Druckwelle: Laufzeit, Beschleunigung, Leuchten, Woelbung
        lamp: 1.1,           // Licht springt je Schlag weiter (Bogenmass)
        dark: 0.38, flare: 1.7         // zwischen den Schlaegen dunkler, beim Schlag heller (Anteil)
      },
      // Herzlicht: Strahlen aus dem Kern. grid: Gitterhoehe, base/energy/tension/event: Anteile aus Ruhe, Pegel, Spannung,
      // Ereignis, beat: Zuschlag beim Schlag (ueber den Blitz-Waechter), sec: Traegheit des Grundwerts
      ray: { grid: 216, base: 0.7, energy: 0.6, tension: 0.7, event: 1.5, beat: 0.9, sec: 1.2 },
      springSec: 5,          // so lange behaelt der Stoff eine Verformung
      maxWarp: 0.55,         // groesste Verformung (Bildhoehen)
      soak: [0.12, 0.45],     // Sekunden, bis der Koerper das Bild der Gattung aufnimmt (wenig/viel Nachleuchten); am Rand schneller
      exposeSec: 4,          // Belichtung passt sich so traege an helle und dunkle Gattungen an
      lifeGrid: 116,         // Gitterhoehe der Lebewesen im Koerper (weniger = groessere Zellen)
      // Gestalt: Kernradius (Kapitelanfang/-ende), Zahl der Arme, Laenge (Anteil bis zum Bildrand), Breite, Sekunden zum
      // Ausfliessen, Verweildauer, wie weit der Kern wandert (Breite, Hoehe)
      form: { core: [0.13, 0.22], arms: [6, 10], reach: [0.7, 1.35], width: [0.032, 0.066], pourSec: 7, holdSec: [7, 20], roam: [0.17, 0.12] },
      smokeSec: 2.2,         // abgerissener Stoff verweht so lange im Wasser
      habitat: 0.14,         // Helligkeit der Umgebung (dieselbe Gattung, fern und gedaempft)
      spores: 48,            // Sporen: Kantenlaenge (48 = 2304 Stueck)
      size: [0.34, 0.6],     // Groesse des Koerpers am Kapitelanfang und -ende
      sparse: 0.16,          // Abzug fuer leere Stationen (mal life.sparse)
      frontEase: 1.5,        // Front einer neuen Gattung im Koerper: Beschleunigung
      reach: 2.1,            // so weit laufen Fronten (Bildhoehen, ueber den Rand hinaus)
      // Ereignisse. w: Gewicht je Station (Ankommen..Chill-out), dur: Sekunden, push: Schub, clear: raeumt den Koerper weg,
      // heat: Glut, width: Breite der Front, start: ab diesem Anteil laeuft die Front, ease: Beschleunigung, regrow: neuer Keim ab
      events: {
        bang:    { name: 'Urknall',     w: [0.6, 0.6, 1, 1.4, 1.6, 0.6, 0.2], dur: [2.8, 4.6], push: 0.85, clear: 1, heat: 1, width: 0.12, start: 0.06, ease: 2.2, regrow: 0.35 },
        implode: { name: 'Kollaps',     w: [0.4, 0.6, 1, 1.2, 1, 1, 0.5],     dur: [4, 6],     push: 0.5, clear: 0.7, heat: 0.5, width: 0.14, start: 0.7, ease: 1.5, regrow: 0.72 },
        rift:    { name: 'Riss',        w: [0.2, 0.5, 1, 1.2, 1.3, 1, 0.3],   dur: [3.2, 5],   push: 0.7, clear: 0.9, heat: 0.8, width: 0.09, start: 0, ease: 2.4, regrow: 0.4 },
        flood:   { name: 'Flutwelle',   w: [1, 1.1, 1, 0.9, 0.8, 0.8, 0.9],   dur: [3.6, 6],   push: 0.75, clear: 0, heat: 0.3, width: 0.13, start: 0, ease: 1.5, regrow: 0 },
        divide:  { name: 'Teilung',     w: [1.2, 1.2, 0.9, 0.5, 0.4, 0.8, 1], dur: [5, 7.5],   push: 0.12, clear: 0, heat: 0.15, width: 0.1, start: 0.35, ease: 1.6, regrow: 0 },
        bloom:   { name: 'Blüte',       w: [1.2, 1.2, 1, 0.8, 0.5, 0.6, 1],   dur: [4.5, 7],   push: 0.3, clear: 0, heat: 0.35, width: 0.11, start: 0.05, ease: 1.7, regrow: 0 },
        spores:  { name: 'Sporenflug',  w: [0.8, 0.8, 0.7, 0.6, 0.5, 1.3, 1.4], dur: [5, 8],   push: 0.15, clear: 1, heat: 0.12, width: 0.16, start: 0, ease: 1.4, regrow: 0.45 },
        molt:    { name: 'Häutung',     w: [0.7, 0.9, 1, 1, 0.9, 1.1, 0.6],   dur: [4.5, 7],   push: 0.3, clear: 0, heat: 0.4, width: 0.08, start: 0, ease: 1.6, regrow: 0 }
      }
    },
    modeDefault: 0.3,        // Gewicht fuer Modi, die eine Station nicht nennt
    // Stimmungen: Faerbung ueber der Phase, automatisch aus der Musik erkannt (oder per Knopf uebersteuert).
    // hue: Farbton-Verschiebung, satF/speedF/kickF/swayF/dimF: Faktoren, tripAdd/fbAdd: Zuschlag, modes: Gewichtsfaktoren
    moods: {
      none:   { name: 'Neutral' },
      funky:  { name: 'Funky', hint: 'gute Laune, Disco, House', hue: 18, satF: 1.15, speedF: 1.05, tripAdd: 0, kickF: 1, swayF: 1.2, fbAdd: -0.04,
                modes: { lava: 1.6, hopper: 1.6, cells: 1.3, oil: 1.3, fields: 1.3, foil: 1.2, nebula: 0.6, biocyber: 0.6 } },
      deep:   { name: 'Tief', hint: 'Deep House, Dub, warm und tragend', hue: -25, satF: 0.9, speedF: 0.85, tripAdd: 0, kickF: 0.85, swayF: 1.5, fbAdd: 0.06,
                modes: { river: 1.6, fog: 1.5, waves: 1.4, aurora: 1.3, ink: 1.3, projector: 1.4, dusk: 1.2, beams: 0.4, pulse: 0.4, shapes: 0.4 } },
      hard:   { name: 'Hart', hint: 'Techno, Industrial, Hard', hue: -10, satF: 1.1, speedF: 1.15, tripAdd: 0.1, kickF: 1.2, swayF: 0.6, fbAdd: 0.02,
                modes: { biocyber: 1.6, space: 1.5, beams: 1.5, shapes: 1.4, pulse: 1.4, fibers: 1.2, threads: 1.5, glyphs: 1.6, dusk: 0.4, lava: 0.4, fields: 0.4, foil: 0.5 } },
      atmo:   { name: 'Atmosphärisch', hint: 'Ambient, flächig, kaum Beat', hue: 30, satF: 0.85, speedF: 0.7, tripAdd: 0.05, kickF: 0.4, swayF: 1.6, fbAdd: 0.08, dimF: 0.9,
                modes: { aurora: 1.7, nebula: 1.6, waves: 1.4, prism: 1.4, fog: 1.3, dusk: 1.7, projector: 1.4, glyphs: 0.3, pulse: 0.2, shapes: 0.2, beams: 0.3, hopper: 0.3, hyper: 0.3, galaxy: 0.8, reef: 0.7 } },
      intro:  { name: 'Introspektiv', hint: 'dunkel, hypnotisch, nach innen', hue: -140, satF: 0.7, speedF: 0.8, tripAdd: 0.15, kickF: 0.8, swayF: 1, fbAdd: 0.07, dimF: 0.8,
                modes: { metamorph: 1.7, ink: 1.5, nebula: 1.4, fibers: 1.3, prism: 1.2, projector: 1.5, glyphs: 1.2, hopper: 0.3, lava: 0.4, foil: 0.4 } }
    },
    // Stimmungserkennung: Merkmale werden ueber smoothSec geglaettet, Wechsel erst nach holdSec Vorsprung
    moodDetect: { smoothSec: 30, holdSec: 30, margin: 0.08 },
    // Verwandtschaft der Gattungen: eine neue Gattung waechst meist aus einer verwandten
    kin: {
      river: ['waves', 'aurora', 'ink', 'fibers'], nebula: ['space', 'cells', 'aurora', 'fog'],
      cells: ['fibers', 'lava', 'nebula', 'biocyber', 'metamorph'], fibers: ['biocyber', 'metamorph', 'rays'],
      prism: ['rays', 'aurora', 'metamorph'], rays: ['fog', 'space', 'beams'], aurora: ['fields'],
      fog: ['ink', 'fields'], oil: ['ink', 'foil', 'fields', 'lava'], ink: ['metamorph'], lava: ['fields', 'hopper'],
      space: ['biocyber', 'beams', 'hyper', 'galaxy'], hyper: ['beams', 'hopper', 'pulse'], galaxy: ['nebula', 'cells', 'reef'], reef: ['cells', 'lava', 'galaxy', 'metamorph'], biocyber: ['shapes'], waves: ['oil', 'foil'], hopper: ['pulse'],
      pulse: ['shapes', 'beams'], shapes: ['beams'],
      projector: ['prism', 'aurora', 'threads', 'ink', 'fog'], threads: ['fibers', 'rays', 'biocyber', 'beams', 'glyphs'], glyphs: ['biocyber', 'space', 'hyper', 'projector'],
      dusk: ['aurora', 'waves', 'river', 'fog', 'nebula', 'projector'],
      cliprays: ['prism', 'rays'], clipmap: ['fields', 'fog'], clipedge: ['biocyber', 'beams'], clipmelt: ['oil', 'ink']
    },
    // Urknall: Wahrscheinlichkeit je Station, dass ein Kapitel mit Crescendo und Urknall endet (sonst weicher Uebergang).
    // Ein Drop in der Musik, der ein Kapitel beendet, ist immer ein Urknall.
    bang: [0.3, 0.35, 0.45, 0.55, 0.65, 0.3, 0.2],
    // Aussehen des Urknalls: jeder Wert wird pro Knall zufaellig aus der Bandbreite gezogen, damit keiner wie der
    // vorige wirkt. Bewegung immer beschleunigend: startet langsam, wird immer schneller, bremst nie ab.
    // Fortschritt je Kapitel: alles waechst von einem Keim aus, wird groesser und verzweigter, und am Ende
    // raeumt ein Urknall oder eine Aufloesung das Bild leer, damit das naechste Kapitel wieder klein anfaengt
    growth: {
      // Pfuetze: das belebte Gebiet laeuft wie ausgegossenes Wasser vom Keim aus, fuellt zuerst die Senken eines
      // unsichtbaren Bodens, findet Wege, verbindet sich, und wird dabei immer schneller, bis es aus dem Bild ist
      spreadSec: [7, 14],   // Sekunden, bis das ganze Bild bedeckt ist (pro Kapitel zufaellig)
      reveal: [0.04, 2.4],   // Radius beim Ausgiessen und am Ende der Ausbreitung (Bildhoehen, inkl. Randzugabe)
      ease: 1.35,            // Ausbreitung beschleunigt (hoeher = laenger klein, dann schneller)
      outside: 0.1,          // Helligkeit ausserhalb des belebten Gebiets
      folds: 6,              // so viele Verzweigungsstufen (Spiegelungen) kommen im Lauf eines Kapitels dazu
      zoom: [1.35, 0.7],     // am Anfang nah und einfach, am Ende weit und vielteilig
      edge: 0.25,            // Lichtkante der Wasserlinie (konstant, kein Pulsieren)
      refract: 0.035,        // Brechung an der Wasserlinie
      outsideLife: 0.55,     // Helligkeit des Bildes zwischen den Lebewesen (1 = gleich hell, Bild und Lebewesen als ein Stoff)
      evolveMax: 0.3,        // Wandel-Ebene im Organismus gedaempft, damit nicht mehrere Verformungen uebereinander liegen
      dissolve: 0.86,        // ab diesem Kapitelanteil loest sich das Bild auf (wenn kein Urknall kommt)
      dissolveVar: 0.06      // Bandbreite dafuer
    },
    // Ereignisse am Kapitelende (statt immer nur Urknall): Gewichte, nie zweimal dasselbe hintereinander
    events: { bang: 1, implode: 0.8, rift: 0.7, flood: 0.7 },
    bangLook: {
      dur: [2.4, 4.6],       // Sekunden, bis die Front den Bildrand erreicht
      ease: [1.7, 2.8],      // Beschleunigung (Exponent; hoeher = zaeherer Start, wilderes Ende)
      sparks: [0.2, 0.65],   // Anteil leerer Funkenstrahlen (hoeher = weniger Funken)
      smoke: [0.35, 1.4],    // Rauchmenge
      swirl: 0.7,            // Drall der Funken (+/-)
      front: [0.6, 1.7],     // Breite der Feuerfront
      debris: [0.3, 0.8],    // Anteil leerer Truemmerplaetze
      warm: [0, 1],          // 0 = Farbe der Palette, 1 = weissgluehend
      tail: 2.5,             // Sekunden Ausklingen nach Erreichen des Rands
      ringAcc: [0.1, 0.3]    // Beschleunigung der Partikel im Ring
    },
    crescendoBeats: 8,       // so viele Beats vor dem Urknall zieht sich alles zusammen
    chapterSec: [90, 360],   // Kapitel dauert mindestens/hoechstens so viele Sekunden
    tabu: 4,                 // so viele zuletzt gezeigte Gattungen sind gesperrt
    mutation: 0.12,          // Grundchance, dass eine ferne Gattung kommt (mal Ueberraschung)
    glideSec: 25,            // Partyphase gleitet so weich zum eingestellten Wert (Regler bewegt nie ruckartig)
    evening: { hours: [3, 4, 5, 6, 8], weights: [1.2, 1, 1, 1.2, 0.6, 0.8, 0.6] }, // Abendverlauf: Anteil je Station
    // Folgt Musik: Station vor allem aus dem Tempo (bpm: Grenzen zwischen Ankommen|Einstimmen|Aufbau|Peak|Rave),
    // Lautstaerke relativ zum bisherigen Abend schiebt um bis zu eine Station. Hoechstens eine Station je Schritt,
    // Mindestverweildauer, Bestaetigung. Nach dem Peak fuehrt sinkende Energie in Ausklang statt zurueck zum Ankommen.
    music: { bpm: [116, 122, 126, 136], minDwellMin: 3, holdSec: 45, peakMin: 6, warmupMin: 2 },
    // Pointen: seltene Ueberraschungen, immer auf dem Taktanfang. gapSec: mittlerer Abstand bei Ueberraschung 1 bzw. knapp ueber 0
    pointe: { gapSec: [180, 600], minGapSec: 150,
      // Art: Gewicht, Dauer (Beats), wo im Partybogen (min..max Station)
      kinds: {
        still:   { name: 'Stillstand',   w: 1,   beats: 4,  st: [0, 6] },
        flip:    { name: 'Farbkippen',   w: 1,   beats: 8,  st: [0, 5] },
        mirror:  { name: 'Spiegelwelt',  w: 0.8, beats: 8,  st: [1, 5] },
        dive:    { name: 'Sturz',        w: 0.8, beats: 8,  st: [2, 4] },
        breath:  { name: 'Luft anhalten', w: 0.8, beats: 4, st: [1, 6] },
        jump:    { name: 'Sprung',       w: 0.6, beats: 1,  st: [1, 5] }
      } },
    // Genom: langsame Zufallswege (Ornstein-Uhlenbeck) um das Stationsziel. sigma = typische Abweichung, tau = Traegheit (s)
    genome: { hue: [30, 70], sat: [0.12, 50], speed: [0.25, 40], fb: [0.05, 60], trip: [0.18, 45], parts: [0.4, 30], mix: [1, 90] }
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
    org: false,        // Organismus an (ersetzt den Autopiloten)
    orgPhase: 0,       // Partyphase 0..6 (Ankommen .. Chill-out)
    orgDrive: 'music', // music | evening | manual
    orgHours: 5,       // Abendverlauf: Dauer in Stunden
    orgEveStart: 0,    // Abendverlauf: Startzeit (ms)
    orgMood: 'auto',   // Stimmung: auto | none | funky | deep | hard | atmo | intro
    orgLife: 0.5,      // Lebendigkeit: wie schnell sich Kapitel abloesen
    orgSurprise: 0.4,  // Ueberraschung: wie oft Pointen kommen (0 = nie)
    orgBeat: 0.7,      // Beat-Reaktion: 0 = Koerper ignoriert den Schlag, 1 = so stark wie moeglich
    orgRay: 0.6,       // Herzlicht: Strahlen aus dem Kern (0 = aus)
    orgHold: false,    // Halten: aktuelle Gattung bleibt
    orgChapterMin: 0,  // Kapitellaenge in Minuten (0 = automatisch nach Phase und Lebendigkeit)
    orgPhaseMin: 3,    // Folgt Musik: eine Phase dauert mindestens so viele Minuten
    orgLifeLayer: 0.6, // Lebensebene: Staerke (0 = aus)
    orgGrowth: 0.8,    // Fortschritt: Wachsen vom Keim, Verzweigen, Aufloesen (0 = aus)
    clipSpeed: 0.4,    // Abspieltempo der Clips (0,4 = Zeitlupe, mit Frame-Blending fliessend)
    clipReact: false,   // Abspieltempo folgt leicht der Energie der Musik
    gain: 1.0,
    sensitivity: 1.0
  }
};
