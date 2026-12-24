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

## Steuerpult

Alles liegt auf einem Bildschirm, die Seite scrollt nicht (Ausnahme: Handy quer). Reicht der Platz nicht, scrollt nur der betroffene Bereich.

- **Links: Wer steuert das Bild?** *Von Hand* (Bild bleibt, bis du ein anderes antippst), *Autopilot* (wechselt im Takt, Taste A) oder *Organismus* (Taste D). Darunter steht nur, was dafür gebraucht wird: Musikstil und Modi mit Vorschaubild oder Partyphase, Stimmung und Verhalten des Organismus. Häkchen auf den Kacheln: Modus kommt von selbst dran.
- **Mitte: Reiter** *Bild* (Reaktion, Ablauf, Effekte), *Ton* (Eingang, Pegel, Analyse), *Clips*, *System* (Bildschärfe, Leistung, Tasten, Version).
- **Rechts, immer sichtbar:** Vorschau, Strobe, Blackout, Farbe und Licht.
- **Regler**: Der ganze Balken ist die Griffläche. Maus: klicken oder ziehen. Finger: ziehen, der Wert startet beim alten Stand, Antippen verstellt nichts. Doppelklick setzt auf den Standard (feiner Strich am oberen Rand).
- **?** in der Kopfzeile blendet Erklärungen ein. Fehler erscheinen als rote Zeile unter der Kopfzeile.
- iPad hochkant: Vorschau und Farbe oben. Handy: ein Bereich, Reiterleiste unten.
- Maße in `js/theme.js` unter `ui`. Die Vorschaubilder erzeugt `tools/thumbs.cjs` (nach neuen oder stark geänderten Modi neu laufen lassen).

## Offline-Fassung für den Rechner

`node tools/standalone.mjs` baut `dist/Sound-Visualizer.html`: eine einzige Datei mit allem darin. Per Doppelklick in Chrome oder Edge öffnen, kein Internet und kein Server nötig. Ausgabefenster, eigene Clips und gespeicherte Regler funktionieren wie auf der Webseite. Die Datei aktualisiert sich nicht selbst, nach einem neuen Build neu erzeugen. `dist/` liegt nicht im Repo.

## Modi und Charakter

Organisch: Hyperraum (Endless Runner: Lichtbahn, Gitter-Tunnel, Sternstreifen), Galaxienflug (Galaxien kommen näher, man fliegt hindurch), Zellnebel (Membranen treiben aus der Mitte, gespiegelt, Fasern, Plasmakern), Plasmafasern (gespiegelte Lichtfäden aus dem Kern), Gegenlicht (Prismen-Lichtfächer hinter Schattenformen), Partynebel, Ölfilm, Tinte, Lavalampe, Metamorphose (Schleierflächen, wandelnde Lemniskate), Raumflug, Bio-Cyber (Adern werden Leiterbahnen), Fluss, Kosmos, Lichtschein, Polarlicht, Wasser, Farbflächen, Folie. Geometrisch: Beat-Puls, Formen, Laserstrahlen.
Rund um einen gleißenden Lichtpunkt (Version 40): **Projektor** (Taste Ü, ein Lichtpunkt wirft ein fließendes Bild in Rauchschwaden, die Strahlen biegen sich mit), **Lichtfäden** (Taste -, 16 durchlaufende Fäden schwingen je mit einem Frequenzband), **Zeichenraum** (Taste ß, einzelne Zeichen schweben frei auf einen zu, dahinter ein Strahlenkranz), **Dämmerung** (Taste Komma, Glutwolken, Bäume und Wasser, am Rand zerfällt die Landschaft in Splitter). Keine Vorhänge oder Stoffbahnen, das ist gewollt. Sie tragen in `SV.MODES` das Merkmal `rigid`: Spiegelungen, Strudel, Wiegen und Drehung bleiben aus, damit Horizont, Fäden und Schrift gerade stehen.

Zeile „Auswahl“ im Steuerpult: Organisch / Gemischt / Geometrisch (Taste C). Er filtert die Modus-Auswahl und den Autopilot.

Über allen Modi liegen gemeinsame Ebenen:
- **Reaktion** (Regler, Standard fließend): wie stark und schnell das Bild der Musik folgt. Fließend glättet den Audio-Einfluss über ~0,5 s, das Bewegungstempo folgt nur dem langsamen Pegel.
- **Bewegung** (Regler): Wiegen bei Ambient, Pumpen auf Kick/Bass, kleine Explosionen bei harter Musik.
- **Psychedelik** (Regler, addiert zum Stilwert): Verzerrung, Farbwirbel, ab der Hälfte Kaleidoskop. Wächst automatisch mit der Energie der Musik.
- **Nachleuchten/Feedback**: Spuren, Sog nach außen, Farbdrift. Strobe läuft nie in die Spuren.
- **Übergänge** wie beim DJ: Blende, Auflösen, Kreis, Sog. Dauer in Beats (z. B. 16 bei Techno), sonst in Sekunden. Der Autopilot wechselt auf Taktgrenzen.
- **Kontrast**: Nach einem Drop für 8 Takte Komplementärfarben.

## Organismus

Im Steuerpult oben links „Organismus“ wählen (Taste D). Direkt starten: `?view=dashboard&org=1`. Ist der Organismus an, ersetzt er den Autopiloten. Bei aus läuft alles wie vorher.

- **Gattungen statt Moduswechsel**: Jedes Kapitel (1,5 bis 6 Minuten) bekommt eine neue Gattung, also einen Modus. Sie wächst über viele Takte aus der alten heraus („Verwachsen“: keimt an zwei Stellen, wächst entlang organischer Adern, an der Wachstumsfront leuchtet eine Membran). Meist folgt eine verwandte Gattung (z. B. Zellnebel → Plasmafasern → Bio-Cyber), selten eine ferne (Mutation). Die letzten 4 Gattungen sind gesperrt.
- **Partybogen** mit 7 Stationen: Ankommen (Disco, Pop-House), Einstimmen (Deep House), Aufbau (Tech House, Melodic), Peak (Techno, Trance), Rave (Hard Techno, DnB), Ausklang (Afterhour, dunkel), Chill-out (Ambient). Jede Station setzt Tempo, Pumpen/Wiegen, Psychedelik, Nachleuchten, Blitze, bevorzugte Gattungen und eine Farbgeschichte (Keimen, Wachsen, Blühen, Hochblüte, Ekstase, Welken, Ruhen). Zwischen den Stationen wird stufenlos gemischt.
- **Steuerung der Phase**: *Folgt Musik* (Standard): Die Station kommt vor allem aus dem Tempo (Grenzen 116/122/126/136 BPM). Lautstärke im Vergleich zum bisherigen Abend schiebt um eine Station. Gewechselt wird höchstens eine Station je Schritt, nach 45 s Bestätigung und frühestens 3 min nach dem letzten Wechsel. Nach 6 min Peak/Rave gilt der Peak als erreicht, danach führt sinkende Energie in den Ausklang statt zurück zum Ankommen. *Abendverlauf*: läuft über die gewählte Dauer. *Fest*: Stations-Knopf antippen, die Phase bleibt dort.
- **Stimmung** (Auto oder Knopf): Funky, Tief, Hart, Atmosphärisch, Introspektiv, aus Tempo, Pulssicherheit, Perkussivität, Anschlagsdichte, Klangfarbe und Energie über ~30 s erkannt. Gewechselt wird erst, wenn eine andere Stimmung 30 s deutlich vorne liegt. Sie färbt Farbton, Sättigung, Tempo, Wiegen/Pumpen und die Wahl der Gattungen.
- **Spannungsbogen** je Kapitel: verengen, entsättigen, abdunkeln, schneller werden. Die Auflösung kommt auf dem Drop oder am Kapitelende: Farbe blüht auf, Partikel, neue Form. Ein steigender Pegel (Build-up) baut zusätzlich Spannung auf.
- **Pointen** (Regler Überraschung, 0 = nie): etwa alle 3 bis 10 min, immer auf dem Taktanfang: Stillstand, Farbkippen, Spiegelwelt, Sturz, Luft anhalten, Sprung. Helligkeit ändert sich dabei über mindestens einen halben Beat, die Blitzgrenzen bleiben.
- **Ein Körper** (Version 34, in 35 neu geformt): Der Organismus ist ein Wesen in einer zähen Flüssigkeit mit einem einzigen Strömungsfeld. Dieses Feld bewegt alles: die Masse, das Bild der Gattung, die Lebewesen, die Sporen und die Glut. Nichts liegt mehr als Ebene darüber.
  - Gestalt: ein Kern und bis zu zehn Arme mit Nebenarmen. Die Arme fließen langsam an, werden schneller, schieben dabei Stoff vor sich her, verzweigen sich und ziehen sich wieder zurück. Knospen schnüren sich ab, ziehen einen Bogen und verschmelzen wieder. Über das ganze Kapitel kommen Arme dazu, der Kern wächst. Der Körper füllt nie einfach das Bild. Geführt in `js/body.js` (`_form`), Werte in `theme.js` → `organism.body.form`.
  - Das Bild der Gattung hängt am Kern statt am Bildschirm und legt sich um die Wölbung. Die Farbe läuft vom Kern zu den Spitzen. Dunkle Stellen einer Gattung glimmen in der Farbe der Stimmung. Die Belichtung passt sich träge an, damit helle und dunkle Gattungen ähnlich hell wirken.
  - Dicke ist echte Tiefe unter der Oberfläche: Ein Licht beleuchtet alles, die Haut spiegelt nass, dünne Ränder leuchten. Um den Körper liegt Wasser mit einem ruhigen Lichtnetz, vom Körper beschienen.
  - Lebewesen sitzen als einzelne Organe im Körper, große im dicken Kern, kleine am Rand, dazwischen nackte Haut. Sporen lösen sich vom Rand, von Lebewesen und aus Glut, sind so hell wie der Stoff, aus dem sie stammen, und verschwinden hinter dem dicken Körper. Regler „Partikel“ steuert die Menge.
  - Gattungswechsel: Die neue Gattung breitet sich als Front im Stoff aus. Der Körper zieht die Arme ein und fließt in neuer Gestalt wieder aus.
  - 3D-Gattungen (Riff) sind selbst der Körper und bleiben klar.
  - Musik: Energie macht die Arme schneller, Höhen verstärken den Glanz. Die Reaktion auf den Schlag steuert der Regler „Beat-Reaktion“.
- **Herzlicht** (Regler, Standard 60 %, 0 = aus): Der Kern ist ein Projektor. Er strahlt sein eigenes Bild als Lichtfächer ins Wasser, Arme und Knospen werfen Schatten, dünne Ränder leuchten durch. Der Grundwert folgt träge Pegel und Spannung, vor einem Ereignis sammelt sich das Licht und bricht dann heraus. Der Schlag kommt obendrauf und läuft über den Blitz-Wächter. Bei 3D-Gattungen (Riff) und während einer Teilung ist es aus. Werte in `theme.js` → `organism.body.ray`, Schalter `heartLight` in `flags.js`.
- **Beat-Reaktion** (Regler, Standard 70 %, 0 = aus): Kurz vor jedem Schlag holt der Körper Schwung und zieht sich zusammen. Auf dem Schlag schwillt der Kern, die Arme schnellen im Wechsel vor (gerade und ungerade Schläge), der Körper wippt zur anderen Seite, das Bild kommt einen Ruck näher, das Licht springt weiter und eine Druckwelle läuft beschleunigt bis über die Armspitzen. Auch das Bild der Gattung folgt direkter.
  - Bis etwa zur Mitte zählt, wie treibend Partyphase und Stimmung sind (Ambient bleibt ruhig). Bei 100 % schlägt jede Phase voll zu.
  - Im Break ohne Kick beruhigt sich der Körper, mit dem Kick schlägt er wieder zu. Ohne Musik gibt es keine Schläge.
  - Bei sicherem Tempo löst der Schlag 50 ms vor dem erwarteten Beat aus (`leadMs`), das gleicht Analyse und Beamer aus. Wirkt das Bild zu früh oder zu spät, dort ändern.
  - Lichtstöße laufen über den Blitz-Wächter (höchstens 3 pro Sekunde). Ab 155 BPM schlägt nur jeder zweite Beat voll zu.
  - Logik in `js/beat.js`, Werte in `theme.js` → `organism.body.beat`.
- **Acht Ereignisse** am Kapitelende: Urknall (fünf Formen), Kollaps, Riss, Flutwelle, Teilung (zwei Tochterkörper), Blüte, Sporenflug, Häutung. Art und Ort stehen schon am Kapitelanfang fest (Statuszeile). In den letzten 8 Beats holt der Körper dort Schwung: Er zieht die Arme ein und sammelt sich, das Wasser weicht zurück, die Ufer zerren. Ein Ereignis ist eine Kraft im Stoff mit beschleunigender Front. Werte in `theme.js` → `organism.body`.
- **Ohne Halbfloat-Texturen** (sehr alte Geräte) oder mit `oneBody: false` in `flags.js` läuft der bisherige Weg mit einzelnen Ebenen. Die folgenden Punkte zu Urknall-Aussehen, Partikeln und Spiegelstufen gelten dann.
- **Lebensebene** (Regler, Start 60 %): Über allen Gattungen lebt durchgehend eine Reaktions-Diffusion (Gray-Scott), die über Kapitelwechsel hinweg bestehen bleibt. Lebewesen keimen (Kapitelanfang, Drop, etwa alle 4 Takte), wachsen, teilen sich und sterben ab. Die Wachstumsart wechselt je Kapitel: Blasen, Punkte, Zellteilung, Koralle, Würmer, Adern, Wogen. Sie gleitet weich und wandert langsam. Unter Spannung wuchert es, nach der Auflösung stirbt es teilweise ab und keimt neu. Das Bild der Gattung fließt um die Lebewesen herum, ihre Körper leuchten und füllen dunkle Flächen, die Membranen atmen im Takt.
- **Zwei Arten im Wechselspiel**: In der Lebensebene leben zwei Arten mit eigener Farbe und Form, die sich einen Nährstoff teilen. Jedes Kapitel bringt eine neue Art, die auf die bisherige trifft. Sie frisst sie, verdrängt sie sanft oder verschmilzt mit ihr; an den Berührungsstellen leuchtet es. Manchmal geht das schnell. Die alte Art zieht sich im Lauf des Kapitels zurück. Eine langsame Strömung lässt das Muster ständig driften, und wandernde Wüstenzonen lassen Leben absterben. So läuft das Bild nicht dauerhaft voll, und in ruhigen Phasen sind es oft nur wenige Elemente.
- **Crescendo und Urknall**: Ein Kapitel ist ein Bogen. Die Lebensebene füllt sich wie ein Puzzle (mehr Nahrung im Lauf des Kapitels). In den letzten 8 Beats zieht sich alles zusammen: Sog nach innen, langsamer, dunkler, Wachstum am schnellsten. Auf dem Taktanfang folgt der Urknall in voller Auflösung: ein Feuerball mit ausgefranster Front, Hitzeflimmern, hunderte Funken mit eigenem Tempo, Trümmerbrocken und Rauch. In der Lebensebene fegt eine Front die Lebewesen weg, in wechselnder Form (Ring, Blume, drei Herde, Wischer quer, organischer Zerfall). Partikel fliegen nach außen, das Bild bekommt einen Schub nach außen, die neue Gattung wächst aus dem Zentrum, und zwei Beats später keimt dort neues Leben. Wie oft ein Kapitel so endet, hängt von der Phase ab (Ankommen 30 %, Peak 55 %, Chill-out 20 %). Sonst gibt es einen weichen Übergang. Ein Drop, der ein Kapitel beendet, ist in 60 % der Fälle ein Urknall. Die Statuszeile sagt, ob das laufende Kapitel mit einem Urknall oder einer Auflösung endet.
- **Modus Riff** (Taste Ä): ein Stock aus glänzenden, organischen 3D-Gebilden, die aus einem gemeinsamen Kern wachsen, echt räumlich gerechnet, mit weichen Schatten. 12 Plätze, 9 Arten: Traubenblasen, Glanzklumpen, Seeigel (62 Nadeln), Koralle, Moospolster, Glasbirnen, Chrom, Porenschwamm, Ranken. Lebenslauf und Lichtregie laufen in `js/reef.js`, Werte in `theme.js` → `reef`.
  - Leben: Gebilde wachsen langsam an und werden schneller, drängen Nachbarn zur Seite und werden einzeln durch eine andere Art abgelöst. Das Riff ist nie leer und springt nie auf eine neue Anordnung um. Im Organismus folgt die Zahl der Gebilde dem Kapitel.
  - Licht: Jeder erkannte Beat setzt ein Licht an eine neue Stelle (vorne, Seite, oben, unten, Gegenlicht), das vorige klingt aus. Höhen lassen einzelne Gebilde aufleuchten, jeder 16. Schlag zeigt nur Leuchtadern und Kanten. Ein Grundlicht bleibt immer. Volle Lichtschläge kommen höchstens alle 0,4 s und laufen über den Blitz-Wächter. Bei ruhiger Musik wandert das Licht nur.
  - Die 2D-Verzerrungen (Wandel-Formen, Wiegen, Spiegelachsen) sind für Modi mit `solid: true` aus, weil sie das 3D-Bild zerreißen. Größe und Drehung aus dem Wandel werden zur Kamerafahrt.
- **Ereignisse**: Ein Kapitel kann mit einem von vier Ereignissen enden, nie zweimal dieselbe Art hintereinander: Urknall (fünf Formen), Kollaps (das Bild wird spiralförmig ins Zentrum gesogen, Lichtschlieren strömen ein, ein Kern verdichtet sich und verströmt weich), Riss (eine gezackte Bruchlinie läuft immer schneller durchs Bild, die Hälften klaffen auf, Glut und Splitter) und Flutwelle (eine Wasserwand rollt übers Bild, Gischt, vorausfliegende Tropfen, dahinter gebrochenes Licht und ein Lichtnetz). Alle starten langsam und beschleunigen, die letzten Beats davor sind ein Crescendo. Gewichte in `theme.js` → `organism.events`.
- **Partikel**: selten, jede Wolke liegt in eigener Tiefe (kommt langsam näher, ferne dunkler, zwei Kornlagen mit Parallaxe) und treibt in derselben Strömung wie die Lebewesen. Keine Ring-Wolken mehr.
- **Urknall-Tempo**: Der Urknall startet fast stehend und wird immer schneller, bis die Front aus dem Bild ist. Er bremst nie ab. Dauer, Beschleunigung, Funkendichte, Drall, Frontbreite, Trümmer, Rauch und Glut werden bei jedem Knall neu aus einer Bandbreite gezogen (`theme.js` → `organism.bangLook`), damit keiner wie der vorige aussieht.
- **Fortschritt** (Regler im Organismus, Standard 80 %): Jedes Kapitel beginnt an einem einzigen Keim. Von dort läuft es wie ausgegossenes Wasser aus: Die Pfütze füllt zuerst die Senken eines unsichtbaren, unebenen Bodens, schiebt Zungen vor, die sich verbinden, und wird immer schneller, bis das Bild nach 10 bis 24 Sekunden bedeckt ist. Die Wasserlinie bricht das Bild leicht und hat eine ruhige Lichtkante ohne Pulsieren. Trockener Grund bleibt dunkel, das alte Bild versickert zu Kapitelbeginn rasch. Die Lebewesen laufen mit dem Wasser mit (jeden Takt neue Keime an der Wasserlinie). Ein Stoff statt Ebenen: Die Lebewesen bestehen aus dem Bild der Gattung selbst (vergrößert, verdichtet, leicht eingefärbt), zwischen ihnen ist dasselbe Bild nur gedämpft. Partikel entstehen nur in der Pfütze, der Wandel ist im Organismus gedämpft, und beim Gattungswechsel kommt das Neue mit dem Wasser, das Alte bleibt außerhalb der Pfütze stehen und löst sich in Löcher auf, nie schlagartig. Gleichzeitig wird das Bild stufenweise verzweigter: erst nah und einfach, dann mit jeder Stufe eine Spiegelachse mehr und weiter herausgezoomt. Die neue Art wird im Lauf des Kapitels wuchernder. Am Ende räumt ein Urknall das Bild leer, oder es löst sich auf: Löcher fressen sich hinein, die Lebewesen sterben ab. Dann beginnt das nächste Kapitel wieder klein. Werte in `theme.js` → `organism.growth`, Schalter `growth` in `flags.js`.
- **Partikel auf einer Bahn** (alle Modi): Partikel entstehen an der Spitze einer durchgehenden Linie, die leicht zufällig wandert, aber nie springt, und am Rand zur Mitte dreht. Sie ziehen in deren Richtung. Im Organismus leuchten sie zusätzlich dort auf, wo Lebewesen keimen.
- **Dauer**: Die Statuszeile zeigt, seit wann die Phase läuft, wann sie frühestens wechselt (Folgt Musik) oder wann die nächste kommt (Abendverlauf), dazu Restzeit und Gesamtlänge des Kapitels. Regler „Kapitellänge“ (automatisch oder 0,5–10 min) und „Phase dauert mindestens“ (1–20 min, Folgt Musik).
- **Genom**: Farbton, Sättigung, Tempo, Nachleuchten, Psychedelik, Partikeldichte und die Farbvariante wandern langsam zufällig (Ornstein-Uhlenbeck). Lebendigkeit macht Kapitel kürzer und die Wanderung schneller.
- **Halten** friert die Gattung ein, **Nächstes Kapitel** (Taste .) wechselt auf dem nächsten Taktanfang. Statuszeile und „Verlauf“ zeigen Phase, Stimmung, Kapitel, Pointen. Der Zufallskeim steht im Verlauf und in der Browser-Konsole.
- Manuelle Regler (Helligkeit, Farbton, Sättigung, Partikel, Psychedelik, Zufall, Wandel) wirken weiter, der Organismus legt sich darüber. Eine feste Palette (Farbe nach Stimmung aus) hat Vorrang vor der Farbgeschichte. Ein fester Stil wirkt nur noch auf die Tempo-Erkennung.
- Werte in `js/theme.js` unter `organism`, Schalter `organism` in `js/flags.js`, Logik in `js/organism.js`.

## Eigene Clips

Reiter „Clips“ im Steuerpult: Ordner wählen, einzelne Clips laden oder Videos aufs Steuerpult ziehen. Die Dateien bleiben im Browser auf diesem Gerät, in voller Qualität, nichts wird hochgeladen und nichts kommt ins Repo. Nach Neuladen der Seite neu wählen.

- **Clip-Modi** (erscheinen erst mit geladenen Clips, unabhängig vom Charakter): Gegenlicht (helle Stellen strahlen, Dunkles wirft Schatten), Farbwandel (Helligkeit in Stimmungsfarben, Nebeltextur, wandernde Konturen), Neonkontur (nur leuchtende Umrisse), Verflüssigt (verwirbelt, Farbkanäle getrennt, schillernd). Tasten H J K N.
- **Verwendung**: Aus, Hintergrund (Standard), Einmischen oder Nur Clips. Taste X schaltet zwischen Aus und der letzten Wahl um.
- **Hintergrund-Stärke** (Regler, Start 40 %): der laufende Clip liegt unter jedem Modus, abgedunkelt, in die Stimmungsfarben gezogen, bewegt sich langsamer als der Vordergrund.
- **Einmischen**: Clip-Modi kommen zu den anderen dazu, Anteil per Regler „Anteil im Autopilot“. **Nur Clips**: Autopilot und Auswahl nur noch mit Clips.
- Clip-Ende: kein harter Sprung an den Anfang, der Clip blendet in sich selbst von vorn über.
- **Wechsel**: der Clip wechselt alle n Takte (oder aus) auf dem Taktanfang, mit Überblendung. „Nächster Clip“ oder Taste V wechselt sofort.
- **Abspieltempo**, optional „Tempo folgt Musik“ (ruhig ×0,8 bis energisch ×1,25).
- Querformat füllt das Bild, Hochformat (Handyvideos) füllt die Höhe und wird seitlich gespiegelt angesetzt.
- **Clip-Ordner** (Chrome/Edge am Rechner): einmal „Clip-Ordner wählen“, der Browser merkt sich den Ordner. Beim nächsten Start „Ordner verbinden“ klicken (Freigabe), dann werden alle Videos daraus geladen. Safari/iPad: Einzelne Clips oder Drag-and-drop.
- Das Ausgabefenster bekommt die Dateien direkt vom Steuerpult, wenn es über „Ausgabefenster öffnen“ gestartet wurde. Ein von Hand geöffnetes `?view=output` bekommt keine Clips.
- Formate: was der Browser abspielt. iPhone-Videos (HEVC/.mov) laufen in Safari; in Chrome/Edge unter Windows nur mit Hardware-Dekodierung, sonst in der Kamera „Maximale Kompatibilität“ (H.264) wählen. 4K geht, 1080p schont den Laptop.
- Werte in `js/theme.js` unter `clips`, Schalter `clips` in `js/flags.js`.

## Sog: Ebenen und Zufall

Reiter „Bild“ im Steuerpult:
- **Regenscheibe**: Tropfen rennen stockend über das Bild, brechen es, die Scheibe dazwischen ist leicht beschlagen. Liegt über jedem Modus.
- **Partikel**: Ereignisse entlang einer durchgehenden Bahn, aus vielen feinen Körnern unterschiedlicher Größe (einzelne große, weiche Lichtpunkte), verteilt als Wolke, Ring, Spirale, Fächer oder Strom. Körner ploppen nacheinander auf und verflüchtigen sich je Ereignis anders: ausblenden, schrumpfen, funkeln, verwehen, von innen auflösen. Jeder 4. Beat erwartbar, dazu zufällig; manche säen beim Verblassen neue.
- **Zufall**: 0 = berechenbar (Wechsel auf festen Phrasen, gleiche Übergangsdauer), 1 = überraschend (Dauer mal kurz, mal lang, Wechsel nach halber oder doppelter Phrase, Partikel-Schauer).
- **Übergänge**: Faktor auf alle Übergangsdauern.

Clips: Kamerafahrt im Takt (Zoom, Schwenk, Drehung, Pumpen auf dem Beat), Clip-Wechsel fließen entlang organischer Kanten ineinander (Regler „Überblendung“). Gegenlicht: sechs Schattenformen, die alle paar Takte ineinander morphen.

## Stile

Im Steuerpult unter „Musikstil“: **Auto**, Gemütlich (keine Musik / Hintergrund), Ambient, House, Techno, Schnell (DnB, Hardstyle).

- **Auto** erkennt den Stil aus Tempo, Puls-Sicherheit, Energie und Perkussivität (stabil nach ca. 5 s, Wechsel erst nach 6 s). Länger als 8 s leise oder still: Gemütlich.
- Ein **fester Stil** grenzt die Tempo-Erkennung ein (z. B. Schnell: 150–190 BPM, verhindert halbe Tempi bei DnB) und setzt Farbwelt, Bewegungstempo, Blitze, Wiegen/Pumpen/Explosionen, Psychedelik-Anteil, Nachleuchten, Übergangsart und -dauer und welche Modi der Autopilot bevorzugt.
- Werte je Stil in `js/theme.js` unter `styles`, Erkennungsregeln in `js/style.js`.

## Audioquellen

| Situation | Lösung |
|---|---|
| Spotify auf demselben Windows-Rechner | „Stereomix“ aktivieren (Sound-Einstellungen → Aufnahme) oder VB-Cable installieren; im Reiter „Ton“ als Eingang wählen |
| DJ-Pult / große Anlage | Booth- oder Rec-Out des Mixers über ein USB-Audiointerface an Laptop oder iPad (USB-C) |
| Nichts davon | Eingebautes Mikrofon; Eingangsverstärkung runter, wenn der Pegel rot wird |

Echo-Unterdrückung, Rauschfilter und automatische Lautstärke sind abgeschaltet, sie würden das Musiksignal verfälschen.

## Konfiguration

- **`js/theme.js`**: alle Design- und Startwerte (Paletten, Stimmungsfarben, Abklingzeiten, Überblendung, Startwerte der Regler).
- **`js/flags.js`**: Feature-Schalter (Modi ein/aus, Autopilot, Vorschau, Offline-Cache …) und die **Sicherheitsgrenzen** für Blitze und Strobe.

## Performance

Bildschärfe im Steuerpult (Reiter System): Weich 720p, Scharf 1080p (Standard), Maximal. Die Szene wird intern höchstens so groß gerendert und weich auf die Ausgabe hochskaliert. Die Auflösung regelt sich automatisch herunter, wenn die Bildrate unter ~50 fps fällt. Die Vorschau im Steuerpult läuft gedrosselt, solange das Ausgabefenster offen ist. Werte in `js/theme.js` (`render.maxRenderPixels`, `startScale`), Nachleuchten abschaltbar in `js/flags.js` (`feedback`).

**3D-Modi (Riff)** regeln ihre Auflösung getrennt von den weichen Modi und werden nie gröber als `reef.minScale` (Werte in `js/theme.js` unter `reef`), Kanten werden geglättet (`smoothEdges` in `js/flags.js`). Bringt weniger Auflösung kein Tempo, etwa weil der Stromsparmodus auf 30 Bilder pro Sekunde drosselt, stellt die Automatik die Auflösung wieder her.

**Leistungsstufen** (`js/perf.js`, Werte in `js/theme.js` unter `perf`): *Voll* für Rechner, *Leicht* für Tablets und Handys (automatisch erkannt), *Minimal* als Notbetrieb. Umschalten im Reiter System oder per URL: `?perf=lite`, `?perf=mini`, `?perf=full`, `?perf=auto`. Bricht der Browser einen Start ab oder entzieht er die Grafik, startet die Seite beim nächsten Mal eine Stufe leichter (gilt eine Woche oder bis zur eigenen Wahl).

Modi werden erst übersetzt, wenn sie gebraucht werden. Bis der neue bereit ist, läuft das bisherige Bild weiter. Auf dem Rechner werden die übrigen Modi nach dem Start im Hintergrund vorbereitet. Kann ein Gerät einen Modus nicht, wird nur dieser übersprungen. Fehler beim Start stehen auf dem Bildschirm.

## Sicherheit

Alle Vollbild-Blitze (Beat-Blitze und Strobe) laufen durch eine gemeinsame Bremse: höchstens 3 pro Sekunde (WCAG 2.3.1). Strobe nur per Taste, max. 2,5 Hz, Stoß max. 4 s, danach Zwangspause. Werte in `js/flags.js`.

## Aufbau

```
index.html        Einstieg, Markup aller Ansichten
css/app.css       Oberfläche (Farben aus theme.js)
js/perf.js        Leistungsstufe je Gerät, Schutz nach abgebrochenem Start
js/audio.js       Eingang, Frequenzbänder, Onsets, BPM, Beat-Phase, Stimmung
js/shaders.js     Modi als GLSL-Shader
js/thumbs.js      Vorschaubilder der Modi (erzeugt mit tools/thumbs.cjs)
js/clips.js       Eigene Videoclips (lokal), Überblendung, Abspieltempo
js/renderer.js    WebGL, Überblendung, Blitze, Strobe, Paletten
js/safety.js      Strobe-Stoß/Pause, Blitz-Begrenzung
js/autopilot.js   Moduswechsel auf Phrasen/Drops, Fenster-Bus
js/style.js       Stil-Erkennung und aktive Stil-Parameter
js/app.js         Ansichten und Bedienung
sw.js             Offline-Cache
```

Lokal testen: `python -m http.server` im Ordner, dann `http://localhost:8000` (Mikrofon braucht HTTPS oder localhost).
