# Sound Visualizer

Musik-Visualizer für den Beamer. Läuft komplett im Browser (Web Audio + WebGL), ohne Server, ohne Netzwerk, ohne Installation.

## Starten

Seite öffnen und eine Ansicht wählen:

| Ansicht | URL | Wofür |
|---|---|---|
| Steuerpult | `?view=dashboard` | Laptop: Steuerung + Vorschau auf dem Laptop, „Ausgabefenster öffnen“ startet die Beamer-Ausgabe |
| Ausgabe | `?view=output` | Nur Bild. Auf den Beamer ziehen, klicken oder `F` = Vollbild |
| Alles in einem | `?view=solo` | iPad gespiegelt: Vollbild-Ausgabe, Tippen blendet die Steuerung ein |

Steuerpult und Ausgabe synchronisieren sich über `BroadcastChannel` im selben Browser. Kein WLAN nötig.

**Windows (Chrome/Edge):** Steuerpult öffnen → Audio starten → „Ausgabefenster öffnen“. Mit Erlaubnis zur Fensterverwaltung legt Chrome das Fenster direkt auf den zweiten Bildschirm, sonst hinziehen. Auf das Ausgabefenster klicken = Vollbild.

**iPad Pro 2022 (M2):** Zwei Wege.
1. *Stage Manager mit erweitertem Bildschirm* (iPadOS 16.2+): Steuerpult öffnen, „Ausgabefenster öffnen“, den neuen Tab als eigenes Fenster auf den Beamer-Bildschirm ziehen. ⚠️ Noch nicht auf echter Hardware getestet.
2. *Gespiegelt* (sicher): `?view=solo` öffnen. Tipp aufs Bild blendet die Steuerung ein, das Publikum sieht sie dann auch. Als Web-App zum Home-Bildschirm hinzufügen, dann ohne Safari-Leiste.

## Modi und Charakter

Organisch: Zellnebel (Membranen treiben aus der Mitte, gespiegelt, Fasern, Plasmakern), Plasmafasern (gespiegelte Lichtfäden aus dem Kern), Gegenlicht (Prismen-Lichtfächer hinter Schattenformen), Partynebel, Ölfilm, Tinte, Lavalampe, Metamorphose (Schleierflächen, wandelnde Lemniskate), Raumflug, Bio-Cyber (Adern werden Leiterbahnen), Fluss, Kosmos, Lichtschein, Polarlicht, Wasser, Farbflächen, Folie. Geometrisch: Beat-Puls, Formen, Laserstrahlen.
Schalter „Charakter“ im Steuerpult: Organisch / Gemischt / Geometrisch (Taste C). Er filtert die Modus-Auswahl und den Autopilot.

Über allen Modi liegen gemeinsame Ebenen:
- **Reaktion** (Regler, Standard fließend): wie stark und schnell das Bild der Musik folgt. Fließend glättet den Audio-Einfluss über ~0,5 s, das Bewegungstempo folgt nur dem langsamen Pegel.
- **Bewegung** (Regler): Wiegen bei Ambient, Pumpen auf Kick/Bass, kleine Explosionen bei harter Musik.
- **Psychedelik** (Regler, addiert zum Stilwert): Verzerrung, Farbwirbel, ab der Hälfte Kaleidoskop. Wächst automatisch mit der Energie der Musik.
- **Nachleuchten/Feedback**: Spuren, Sog nach außen, Farbdrift. Strobe läuft nie in die Spuren.
- **Übergänge** wie beim DJ: Blende, Auflösen, Kreis, Sog. Dauer in Beats (z. B. 16 bei Techno), sonst in Sekunden. Der Autopilot wechselt auf Taktgrenzen.
- **Kontrast**: Nach einem Drop für 8 Takte Komplementärfarben.

## Eigene Clips

Karte „Clips“ im Steuerpult: „Clips laden“ oder Videos aufs Steuerpult ziehen. Die Dateien bleiben im Browser auf diesem Gerät, in voller Qualität, nichts wird hochgeladen und nichts kommt ins Repo. Nach Neuladen der Seite neu wählen.

- **Clip-Modi** (erscheinen erst mit geladenen Clips, unabhängig vom Charakter): Gegenlicht (helle Stellen strahlen, Dunkles wirft Schatten), Farbwandel (Helligkeit in Stimmungsfarben, Nebeltextur, wandernde Konturen), Neonkontur (nur leuchtende Umrisse), Verflüssigt (verwirbelt, Farbkanäle getrennt, schillernd). Tasten H J K N.
- **Als Hintergrund (Tiefe)** (Regler, Start 40 %): der laufende Clip liegt unter jedem Modus, abgedunkelt, in die Stimmungsfarben gezogen, bewegt sich langsamer als der Vordergrund.
- **Clip-Modi einmischen** (Schalter, Standard aus): Clips sind optional. Aus = alle bisherigen Modi wie gehabt, geladene Clips warten. An = Clip-Modi kommen dazu, Anteil im Autopilot per Regler „Clip-Anteil“.
- **Nur Clip-Modi**: Autopilot und Auswahl nur noch mit Clips.
- Clip-Ende: kein harter Sprung an den Anfang, der Clip blendet in sich selbst von vorn über.
- **Clip-Wechsel**: Autopilot wechselt den Clip alle n Takte auf dem Taktanfang, mit Überblendung. „Nächster“ oder Taste V wechselt sofort.
- **Abspieltempo**, optional „Tempo folgt Musik“ (ruhig ×0,8 bis energisch ×1,25).
- Querformat füllt das Bild, Hochformat (Handyvideos) füllt die Höhe und wird seitlich gespiegelt angesetzt.
- **Clip-Ordner** (Chrome/Edge am Rechner): einmal „Clip-Ordner wählen“, der Browser merkt sich den Ordner. Beim nächsten Start „Ordner verbinden“ klicken (Freigabe), dann werden alle Videos daraus geladen. Safari/iPad: Einzelne Clips oder Drag-and-drop.
- Das Ausgabefenster bekommt die Dateien direkt vom Steuerpult, wenn es über „Ausgabefenster öffnen“ gestartet wurde. Ein von Hand geöffnetes `?view=output` bekommt keine Clips.
- Formate: was der Browser abspielt. iPhone-Videos (HEVC/.mov) laufen in Safari; in Chrome/Edge unter Windows nur mit Hardware-Dekodierung, sonst in der Kamera „Maximale Kompatibilität“ (H.264) wählen. 4K geht, 1080p schont den Laptop.
- Werte in `js/theme.js` unter `clips`, Schalter `clips` in `js/flags.js`.

## Sog: Ebenen und Zufall

Karte „Sog“ im Steuerpult:
- **Regenscheibe**: Tropfen rennen stockend über das Bild, brechen es, die Scheibe dazwischen ist leicht beschlagen. Liegt über jedem Modus.
- **Partikel**: Ereignisse aus vielen feinen Körnern unterschiedlicher Größe (einzelne große, weiche Lichtpunkte), verteilt als Wolke, Ring, Spirale, Fächer oder Strom. Körner ploppen nacheinander auf und verflüchtigen sich je Ereignis anders: ausblenden, schrumpfen, funkeln, verwehen, von innen auflösen. Jeder 4. Beat erwartbar, dazu zufällig; manche säen beim Verblassen neue.
- **Zufall**: 0 = berechenbar (Wechsel auf festen Phrasen, gleiche Übergangsdauer), 1 = überraschend (Dauer mal kurz, mal lang, Wechsel nach halber oder doppelter Phrase, Partikel-Schauer).
- **Übergangstempo**: Faktor auf alle Übergangsdauern.

Clips: Kamerafahrt im Takt (Zoom, Schwenk, Drehung, Pumpen auf dem Beat), Clip-Wechsel fließen entlang organischer Kanten ineinander (Regler „Clip-Übergang“). Gegenlicht: sechs Schattenformen, die alle paar Takte ineinander morphen.

## Stile

Im Steuerpult unter „Stil“: **Auto**, Gemütlich (keine Musik / Hintergrund), Ambient, House, Techno, Schnell (DnB, Hardstyle).

- **Auto** erkennt den Stil aus Tempo, Puls-Sicherheit, Energie und Perkussivität (stabil nach ca. 5 s, Wechsel erst nach 6 s). Länger als 8 s leise oder still: Gemütlich.
- Ein **fester Stil** grenzt die Tempo-Erkennung ein (z. B. Schnell: 150–190 BPM, verhindert halbe Tempi bei DnB) und setzt Farbwelt, Bewegungstempo, Blitze, Wiegen/Pumpen/Explosionen, Psychedelik-Anteil, Nachleuchten, Übergangsart und -dauer und welche Modi der Autopilot bevorzugt.
- Werte je Stil in `js/theme.js` unter `styles`, Erkennungsregeln in `js/style.js`.

## Audioquellen

| Situation | Lösung |
|---|---|
| Spotify auf demselben Windows-Rechner | „Stereomix“ aktivieren (Sound-Einstellungen → Aufnahme) oder VB-Cable installieren; im Steuerpult als Quelle wählen |
| DJ-Pult / große Anlage | Booth- oder Rec-Out des Mixers über ein USB-Audiointerface an Laptop oder iPad (USB-C) |
| Nichts davon | Eingebautes Mikrofon; Eingangsverstärkung runter, wenn der Pegel rot wird |

Echo-Unterdrückung, Rauschfilter und automatische Lautstärke sind abgeschaltet, sie würden das Musiksignal verfälschen.

## Konfiguration

- **`js/theme.js`**: alle Design- und Startwerte (Paletten, Stimmungsfarben, Abklingzeiten, Überblendung, Startwerte der Regler).
- **`js/flags.js`**: Feature-Schalter (Modi ein/aus, Autopilot, Vorschau, Offline-Cache …) und die **Sicherheitsgrenzen** für Blitze und Strobe.

## Performance

Bildqualität im Steuerpult (Karte Ausgabe): Weich 720p, Scharf 1080p (Standard), Maximal. Die Szene wird intern höchstens so groß gerendert und weich auf die Ausgabe hochskaliert. Die Auflösung regelt sich automatisch herunter, wenn die Bildrate unter ~50 fps fällt. Die Vorschau im Steuerpult läuft gedrosselt, solange das Ausgabefenster offen ist. Werte in `js/theme.js` (`render.maxRenderPixels`, `startScale`), Nachleuchten abschaltbar in `js/flags.js` (`feedback`).

## Sicherheit

Alle Vollbild-Blitze (Beat-Blitze und Strobe) laufen durch eine gemeinsame Bremse: höchstens 3 pro Sekunde (WCAG 2.3.1). Strobe nur per Taste, max. 2,5 Hz, Stoß max. 4 s, danach Zwangspause. Werte in `js/flags.js`.

## Aufbau

```
index.html        Einstieg, Markup aller Ansichten
css/app.css       Oberfläche (Farben aus theme.js)
js/audio.js       Eingang, Frequenzbänder, Onsets, BPM, Beat-Phase, Stimmung
js/shaders.js     Modi als GLSL-Shader
js/clips.js       Eigene Videoclips (lokal), Überblendung, Abspieltempo
js/renderer.js    WebGL, Überblendung, Blitze, Strobe, Paletten
js/safety.js      Strobe-Stoß/Pause, Blitz-Begrenzung
js/autopilot.js   Moduswechsel auf Phrasen/Drops, Fenster-Bus
js/style.js       Stil-Erkennung und aktive Stil-Parameter
js/app.js         Ansichten und Bedienung
sw.js             Offline-Cache
```

Lokal testen: `python -m http.server` im Ordner, dann `http://localhost:8000` (Mikrofon braucht HTTPS oder localhost).
