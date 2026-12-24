/* Feature-Flags und Sicherheitsgrenzen.
   Features werden hier aus- und eingeschaltet (ausblenden statt loeschen). */
window.SV = window.SV || {};

SV.flags = {
  // Welche Modi es gibt. false = Modus verschwindet aus Dashboard und Autopilot.
  modes: { fog: true, oil: true, ink: true, lava: true, metamorph: true, space: true, biocyber: true, river: true, nebula: true, rays: true, aurora: true, waves: true, fields: true, foil: true, pulse: true, shapes: true, beams: true,
           cells: true, fibers: true, hyper: true, galaxy: true, reef: true, projector: true, threads: true, glyphs: true, dusk: true, prism: true, hopper: true, cliprays: true, clipmap: true, clipedge: true, clipmelt: true },
  clips: true,
  rainLayer: true,          // Ebene Regenscheibe (Regler im Steuerpult)
  particleLayer: true,      // Ebene Partikel (Regler im Steuerpult)              // Eigene Videoclips laden (Karte "Clips" und Clip-Modi)
  autopilot: true,
  organism: true,           // Organismus: Bild entwickelt sich selbst weiter, Partybogen und DJ-Stimmungen (Karte Organismus)          // Autopilot-Funktion verfuegbar
  autopilotStrobe: false,   // Darf der Autopilot selbst Strobe ausloesen? (aus: Strobe nur per Taste)
  bursts: false,            // Zufaellige Explosionsringe auf harten Bass (Tim: aus, 2026-12-18)
  smoothEdges: true,        // Kantenglaettung bei 3D-Modi (Riff)
  oneBody: true,            // Organismus als ein Koerper (body.js). false = bisheriger Weg mit einzelnen Ebenen
  heartLight: true,         // Organismus: der Kern strahlt sein Bild wie ein Projektor ins Wasser (Regler Herzlicht)
  growth: true,             // Organismus-Fortschritt: Kapitel wachsen vom Keim aus und verzweigen sich
  evolution: true,          // Wandel: Formen, Groesse, Pulsieren, Tempo aendern sich phrasenweise (Regler im Steuerpult)
  feedback: true,          // Nachleuchten/Spuren-Ebene (kostet etwas GPU)
  preview: true,            // Live-Vorschau im Steuerpult
  tapTempo: true,           // Tap-Taste und BPM-Lock
  keyboardShortcuts: true,  // Tastenkuerzel im Steuerpult
  screenPlacement: true,    // Chrome/Edge: Ausgabefenster automatisch auf zweiten Bildschirm legen
  offlineCache: true,       // Service Worker: App laeuft nach erstem Laden offline
  debugOverlay: false       // Messwerte als Text in der Ausgabe
};

/* Sicherheitsgrenzen gegen Ueberstimulation.
   Orientierung: WCAG 2.3.1 erlaubt hoechstens 3 Blitze pro Sekunde. */
SV.limits = {
  maxFlashesPerSecond: 3,   // harte Obergrenze fuer ALLE Vollbild-Blitze (Beat-Blitz + Strobe), gleitendes 1-s-Fenster
  strobeMaxHz: 2.5,         // Strobe-Frequenz nie hoeher
  strobeOnMs: 50,           // Dauer eines Strobe-Blitzes
  strobeBurstSec: 4,        // laengster Strobe-Stoss am Stueck, danach Zwangspause
  strobeCooldownSec: 8,     // Pause nach einem vollen Stoss
  flashMaxContrast: 0.8,    // maximaler Helligkeitssprung bei Beat-Blitzen (0..1)
  maxBrightness: 1.0        // Deckel fuer die Gesamthelligkeit (0..1)
};
