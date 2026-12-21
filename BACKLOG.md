# Backlog

## Leitplanken

- **Bauen und Bewirtschaften stehen im Vordergrund.** Neue Inhalte müssen sofort sichtbar und ohne lange Erklärung verständlich sein.
- Bestehende Rohstoffe, Gebäude und Bedienelemente wiederverwenden. Keine neuen Währungen oder komplexen Verwaltungen.
- **Funktionsgebäude haben genau eine klare Regel und einen großen, sichtbaren Umkreis.** Gleiche Boni stapeln nicht.
- Kleine Schritte mit Tests und einer kurzen Probe mit den Kindern, bevor weitere Systeme dazukommen.
- **Kein Markt, kein Handel und kein Tribute.**
- **Solo- und Mehrspieler-Komfort bleibt schlank.** Bots, Chat, Matchmaking, Ranglisten und Replays sind nicht geplant; der einzelne automatische Spielstand, der freundliche Koop-Modus und Late Join sind dagegen umgesetzt.

## Umgesetzt in den Dorf-Updates

### Reparieren und Schmiede

- Eigene beschädigte Gebäude per Button oder Dorfbewohner-Rechtsklick reparieren.
- Kosten nach tatsächlich reparierten HP; Abbruch jederzeit möglich.
- Schmiede im Umkreis von 420: +50 % Reparaturtempo und −20 % Kosten.

### Funktionsgebäude

- **Weg:** +75 % Tempo; die Routenberechnung vergleicht Weg-Umweg und direkte Grasroute.
- **Brunnen:** +2 LP/s im Umkreis von 420, erst 5 Sekunden nach dem letzten Schaden.
- **Bienenstock:** +6 Nahrung pro Minute.
- **Aussichtsturm:** 520 Sicht ohne Angriff.
- **Dorfplatz:** +25 % Sammel-, Bau- und Reparaturtempo im Umkreis von 420.
- **Sägewerk:** Holz-Ablage und +50 % Holzernte im Umkreis von 420.
- **Mine:** Stein-/Eisen-Ablage und +50 % Abbau im Umkreis von 420.
- **Schafweide:** +15 Nahrung pro Minute ohne Tierjagd oder Mikro.
- **Denkmal:** dauerhaft +10 Einheitenlimit, solange es steht; nur eines pro Spieler.
- **Windmühle:** der Feldradius wurde ebenfalls auf 420 vergrößert.

### Mauern und Wege als Strecke

- Ziehen statt Einzelklicken, mit Segmentvorschau und Gesamtkosten.
- Ein atomarer `buildMany`-Auftrag pro Strecke; ungültige Strecken bauen nichts.
- Bis zu 200 Segmente und ausreichend lange Bauwarteschlangen.
- Neue Wege lösen eine neue Routenberechnung für bereits laufenden Aufträge aus.

### Komfort- und Koop-Update

- **Zoomen während des Streckenbaus:** Mausrad, Mittelklick und Zwei-Finger-Zoom bleiben aktiv; eine begonnene Strecke bleibt beim Touch-Zoom erhalten.
- **Kleine Hindernisse:** Bäume und Beerenbüsche werden nach erfolgreicher Gesamtprüfung abgeräumt und ihre restlichen Rohstoffe gutgeschrieben. Dichte Wälder, Felsen, Gold und Gebäude blockieren weiterhin atomar.
- **Direkt weiterbauen:** Nach jeder Strecke kann sofort die nächste gezogen werden, ohne das Gebäude erneut auszuwählen. Esc beendet den Modus.
- **Ausbau für jedes Gebäude:** 24 Gebäude haben jeweils genau einen kaufenbaren Ausbau mit sichtbarer Wirkung und goldenem Stern. „Härterer Stahl“ steigert das Schmiede-Reparaturtempo um 10 %, „Blütenpracht“ den Bienenstock von 6 auf 9 Nahrung/min.
- **Freundlicher Koop-Modus:** Host-Schalter in der Lobby, gesamte Karte ohne Nebel und ohne Sichtlimits bei Befehlen, kein Beschuss/PvP und keine automatische Siegesrunde. Die Einstellung bleibt nach einem Neustart erhalten.

### Spielstand und Late Join

- **Ein automatischer Spielstand pro Server:** atomare JSON-Datei alle 5 Sekunden und beim sauberen Beenden; automatisches Laden beim Start. Lokal unter `data/miniaoe-save.json`, in Docker im benannten Volume `miniaoe-data` unter `/data`.
- **Dauerhaft gespeicherte Familienwelt:** Offline-Spieler verlieren im Speichermodus nach beliebig langer Pause weder Platz noch Einheiten oder Gebäude. Der bisherige Name nimmt Rohstoffe, Gebäude, Upgrades und Erkundung auch nach einem Serverneustart wieder ein; der Browser merkt sich den Namen. Host-Rechte liegen beim ersten verbundenen Spieler.
- **Neustart nur mit Löschwarnung:** ↻ ist ausdrücklich als „Neue Welt“ gekennzeichnet und warnt vor dem Löschen aller Gebäude, Einheiten und Rohstoffe. Zum Weiterbauen wird der Dialog abgebrochen.
- **Nachträglich beitreten:** Neue Namen erhalten während einer laufenden Partie bei freiem Slot und ausreichend entferntem Startplatz eine fertige Basis, 3 Dorfbewohner, Normal-Startvorräte und nahe Ressourcen. Nur kleine Bäume/Büsche im unmittelbaren Startumkreis werden ohne Gutschrift abgeräumt; dichte Wälder, Mineralvorkommen und fremde Felder bleiben geschützt. Ein Solo-Test wird dadurch zur Mehrspielerpartie; im freundlichen Modus ist der Neuling automatisch verbunden.
- **Weiterhin schlank:** keine mehreren Speicherplätze, Cloud-Synchronisation, Replays, Bots, Chat, Matchmaking oder Ranglisten.

### Lager-Update

- **Windmühle als Nahrungslager:** Dorfbewohner geben Nahrung an der nächstgelegenen passenden Windmühle ab. Sägewerk und Mine behalten ihre vorhandenen Holz- beziehungsweise Stein-/Eisen-Ablagen; Basis und Silo nehmen weiterhin alles an.

### Wege-Optik, Bauraster und Dorfdekor

- **Wege nach Entwicklungsstufe:** Stufe 1 Erdweg, Stufe 2 Schotter, ab Stufe 3 Pflaster. Bestehende Wege verwenden die aktuelle Besitzerstufe; Tempo, Routing und Kosten bleiben unverändert.
- **Verbindliches 40er-Bauraster:** Immer aktiv und auch außerhalb des Baumodus sichtbar, ohne Schalter oder Freiraum-Modus. 1×1-, 2×2- und 3×3-Footprints werden von Client und Server mit exakt denselben ungerundeten Positionen erzwungen; direkte Nachbarschaft ist erlaubt, Überlappungen und Fehlausrichtung nicht. Startbasen, Bäume, Beeren, Gold, Stein, Eisen und Wälder sind rastergerecht. Bestehende Speicherstände werden kollisionsfrei auf freie Rasterplätze migriert. Fertiggrafik, Auswahl, Kollision, Wegfindung und Ausbildungs-Spawns verwenden denselben Footprint.
- **Deckende Gebäudeböden ohne Rahmen:** Erde, Schotter oder Pflaster wie bei den Wegen füllen den Footprint vollständig bis zum Rand. Es gibt keine roten Besitzerrahmen und keine neutrale Außenkontur; auch Brunnen, Schafweide, Dorfplatz, Bienenstock, Beete und Pflasterwege verwenden natürliche Materialkanten.
- **Neue Grafik:** Schafweide mit Zaun, Tor, Unterstand und animierten Schafen; Bienenstock mit Holzbeute, Dach, Flugloch, Landebrett und Bienen; Dorfplatz mit Pflaster, Flagge, Bänken und Blumen. Alle bisherigen Funktionen bleiben erhalten.
- **Gemüsebeet (Auswahl 1):** 20 Holz + 10 Nahrung, 5 s, 120 HP, passiv +4 Nahrung/min; Ausbau Kräuterbeet +6/min.
- **Blumenbeet (Auswahl 6):** 25 Holz + 10 Nahrung, 5 s, 120 HP, +10 % Ertrag eigener fertiger Bienenstöcke im Radius 420, nicht stapelnd; Ausbau Bunte Blumenpracht +20 %.

### Raster-, Feld- und Grafik-Release

- **Turm- und Feldraster:** Normale Türme nutzen 1×1, Aussichtstürme und Felder 2×2. Das Getreide verteilt sich über die volle 2×2-Feldfläche; bestehende Speicherstände migrieren die Footprints kollisionsfrei.
- **Obstbaum:** Stufe 1, 20 Holz + 20 Nahrung, 6 s, 160 HP und 1×1. Nach der Fertigstellung liefert er erneuerbare 60 Äpfel pro Zyklus; Dorfbewohner ernten sie als Nahrung und liefern sie an die üblichen Lager ab. Der Ausbau „Reiche Apfelernte“ steigert die Ernte um 25 %.
- **Detaillierte, leichte Hausgrafik:** Dachziegel, Fachwerk und Blumenkästen als statische Vektoren sowie genau eine langsam rotierende Wetterfahne pro Haus. Keine aufwendigen Effekte oder externen Grafikressourcen.

### Obstbaum- und Ton-Polish

- **Obstbäume direkt nebeneinander:** Der verknüpfte Apfelvorrat blockiert die 1×1-Nachbarschaft nicht mehr zusätzlich. Client und Server prüfen weiterhin den Gebäude-Footprint; echte Überlappungen bleiben verboten.
- **Sammel-Ton deaktiviert:** Rohstoffzuwächse lösen keinen Münz-Ton mehr aus, auch nicht bei vielen Dorfbewohnern. UI-Klicks sowie Ausbildungs- und Ereignis-Töne bleiben erhalten; die allgemeine Stummschaltung funktioniert weiter.

### Brunnen-, Haus- und Mauer-Grafik

- **Hausgrafik zurückgesetzt:** Das zuletzt kritisierte runde Redesign ist vollständig entfernt. Die vorherige Grafik mit Dachziegeln, Fachwerk, Blumenkästen und genau einer sparsamen Wetterfahne ist wiederhergestellt.
- **Heller, ruhiger Brunnen:** Heller Steinring, blaues Wasser mit dezentem Glanz, warmes Dach mit Holzpfosten, kleiner Eimer, zwei Blumen und ein Besitzerfähnchen ersetzen die dunkle, unruhige Variante. Heilfunktion und Radius bleiben unverändert.
- **Schlanke Mauern als Verbinder:** Fertige Mauern und Tore werden automatisch verbunden. Die sichtbaren Strecken sind 8 Pixel schlank; 14 Pixel breite Pfosten gibt es nur an freien Enden, Richtungswechseln und Verzweigungen. Der spielerische 1×1-Footprint, Kollision, Wegfindung und Bauraster bleiben unverändert.

## Jetzt: Spielprobe und Balance

- Mit den Kindern prüfen, ob die 420er-Radien groß genug sind und ob weniger zentrale Gebäude dadurch wirklich ausreichen.
- Passive Nahrung, Weg-Tempo, Reparaturkosten, Gebäude-Ausbauten und Denkmal-Bonus in echten Partien beobachten.
- Prüfen, ob Touch-Zoom und direktes Weiterziehen auf iPhone/iPad angenehm funktionieren und ob der freundliche Modus für gemeinsames Bauen ausreicht.
- Den helleren Brunnen und die schlanken Mauerverbinder in der späteren Spielprobe beurteilen; besonders Ecken, freie Enden und Tore auf Touch-Geräten prüfen. Dabei beobachten, ob Windmühlen als Nahrungslager die Laufwege spürbar verkürzen.
- Prüfen, ob das dauerhaft sichtbare Raster und die neuen Beete auf Touch-Geräten gut lesbar und einfach zu bedienen sind; passive Erträge und Blumenbeet-Boni in echten Partien beobachten.
- In einer Familienpartie Server neu starten, mit denselben Namen wiederbeitreten und einen zusätzlichen Spieler während des Spiels aufnehmen; dabei prüfen, ob Volume, Startplatz und die kurzen Hinweise verständlich sind.
- Erst danach über weitere Gebäude oder stärkere Boni entscheiden.

## Optionale nächste Ideen

### Weitere Grafikvertiefung

- **Zusätzliche Details für weitere Gebäude, Einheiten und Umgebung** können später mit freundlichen Farben und liebevollen Details folgen. Wie bei der Wetterfahne sollen Animationen sparsam bleiben und auf allen Geräten flüssig laufen.

### Weitere Gebäudetypen

- **Obstbaum ist umgesetzt.** Weitere Gebäudetypen mit unterschiedlicher Deko und jeweils einer klar verständlichen Funktion können später folgen. Laternenpfahl, Spielplatz und Vogelscheuche bleiben spätere Ideen.

### Weitere Dekoelemente mit Funktion

- **Laternenpfahl:** +160 Sicht ohne Angriff.
- **Spielplatz mit Schaukel:** wartende Dorfbewohner regenerieren außerhalb von Kämpfen +1 LP/s im kleinen, sichtbaren Umkreis.
- **Vogelscheuche:** +10 % Feld-Ernte im Umkreis, ohne Stapelung.
- **Bereits ausgewählt und umgesetzt:** Gemüsebeet und Blumenbeet. Diese beiden Ideen nicht doppelt als offenes Backlog führen.
- Neue Deko erst nach einer kurzen Spielprobe ergänzen; jede erhält genau eine verständliche Funktion und verwendet bestehende Rohstoffe ohne neue Verwaltung.

### Sichtbare Feld-Verbesserung

- Eine optionale Aufwertung mit deutlich erkennbarem Wechsel der Feldgrafik.
- Ein einziger, verständlicher Ertragsbonus; keine zusätzliche Technologieübersicht.

### Dorfaufträge

- Kleine, freiwillige Ziele wie „Baue zwei Häuser“ oder „Ernte 100 Nahrung vom Feld“.
- Belohnung durch Banner, Gartenschmuck oder andere kosmetische Details mit kleiner Funktion.
- Keine Strafen, kein Zeitdruck und kein Verlust von Rohstoffen.

## Später erst nach erneuter Bewertung

- Jagdbare Tiere in der offenen Karte
- Weitere gut unterscheidbare Einheiten
- Angriffsbewegung und einfache Verhaltensmodi
- Weitere Turm- und Gebäudevarianten

## Derzeit nicht geplant

- Eigener Marktplatz mit Handelsfunktion, Ressourcenhandel und Tribute; der vorhandene Dorfplatz bleibt handelsfrei
- Weitere Komfortfunktionen wie Bots, Chat, Matchmaking, Ranglisten, mehrere Speicherplätze, Cloud-Synchronisation und Replays
- Große Zivilisations- und Technologiebäume
- Kampagnen und Szenario-Editor
