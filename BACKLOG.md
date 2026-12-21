# Backlog

## Leitplanken

- **Bauen und Bewirtschaften stehen im Vordergrund.** Neue Inhalte müssen sofort sichtbar und ohne lange Erklärung verständlich sein.
- Bestehende Rohstoffe, Gebäude und Bedienelemente wiederverwenden. Keine neuen Währungen oder komplexen Verwaltungen.
- **Funktionsgebäude haben genau eine klare Regel und einen großen, sichtbaren Umkreis.** Gleiche Boni stapeln nicht.
- Kleine Schritte mit Tests und einer kurzen Probe mit den Kindern, bevor weitere Systeme dazukommen.
- **Kein Markt, kein Handel und kein Tribute.**
- **Solo- und Mehrspieler-Komfort bleibt unverändert.** Dazu gehören auch Bots, Chat, Matchmaking, Ranglisten, Speicherstände und Replays. Ausgenommen ist der umgesetzte freundliche Koop-Modus.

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
- **Ausbau für jedes Gebäude:** 23 Gebäude haben jeweils genau einen kaufenbaren Ausbau mit sichtbarer Wirkung und goldenem Stern. „Härterer Stahl“ steigert das Schmiede-Reparaturtempo um 10 %, „Blütenpracht“ den Bienenstock von 6 auf 9 Nahrung/min.
- **Freundlicher Koop-Modus:** Host-Schalter in der Lobby, gemeinsame Sicht, kein Beschuss/PvP und keine automatische Siegesrunde. Die Einstellung bleibt nach einem Neustart erhalten.

### Grafik- und Lager-Update

- **Neuer Brunnen-Vektorstil:** Steinring mit einzelnen Steinen, animiertem Wasserglanz, Holzpfosten, Ziegeldach, Seil, Eimer und Besitzerfarbe. Heilfunktion und Radius bleiben unverändert.
- **Windmühle als Nahrungslager:** Dorfbewohner geben Nahrung an der nächstgelegenen passenden Windmühle ab. Sägewerk und Mine behalten ihre vorhandenen Holz- beziehungsweise Stein-/Eisen-Ablagen; Basis und Silo nehmen weiterhin alles an.

### Wege-Optik, Bauraster und Dorfdekor

- **Wege nach Entwicklungsstufe:** Stufe 1 Erdweg, Stufe 2 Schotter, ab Stufe 3 Pflaster. Bestehende Wege verwenden die aktuelle Besitzerstufe; Tempo, Routing und Kosten bleiben unverändert.
- **Optionales 40er-Bauraster:** ▦ oben schaltet zwischen freiem Platzieren und Raster um, standardmäßig aus und lokal gespeichert. 1×1-, 2×2- und 3×3-Footprints werden von Client und Server gleich geprüft; direkte Nachbarschaft ist erlaubt, Überlappungen und Fehlausrichtung nicht. Wie in `mylittlefarm` erscheint während des Bauens das gesamte sichtbare Raster; der Footprint wird unter dem Finger zentriert und jede Zelle einzeln mit Abstand und hellem Rand markiert.
- **Gebäudeböden und Grenzen:** Dezenter abgerundeter Boden mit Besitzerkante unter fertigen Gebäuden und Baustellen (außer Mauern, Toren und Wegen). Rastergebäude zeigen den vollen Footprint, freie Gebäude einen schmalen Rand. Die Bodenoptik folgt wie die Wege der Besitzerstufe (Erde, Schotter, Pflaster) und verändert keine Spielregeln.
- **Neue Grafik:** Schafweide mit Zaun, Tor, Unterstand und animierten Schafen; Bienenstock mit Holzbeute, Dach, Flugloch, Landebrett und Bienen; Dorfplatz mit Pflaster, Flagge, Bänken und Blumen. Alle bisherigen Funktionen bleiben erhalten.
- **Gemüsebeet (Auswahl 1):** 20 Holz + 10 Nahrung, 5 s, 120 HP, passiv +4 Nahrung/min; Ausbau Kräuterbeet +6/min.
- **Blumenbeet (Auswahl 6):** 25 Holz + 10 Nahrung, 5 s, 120 HP, +10 % Ertrag eigener fertiger Bienenstöcke im Radius 420, nicht stapelnd; Ausbau Bunte Blumenpracht +20 %.

## Jetzt: Spielprobe und Balance

- Mit den Kindern prüfen, ob die 420er-Radien groß genug sind und ob weniger zentrale Gebäude dadurch wirklich ausreichen.
- Passive Nahrung, Weg-Tempo, Reparaturkosten, Gebäude-Ausbauten und Denkmal-Bonus in echten Partien beobachten.
- Prüfen, ob Touch-Zoom und direktes Weiterziehen auf iPhone/iPad angenehm funktionieren und ob der freundliche Modus für gemeinsames Bauen ausreicht.
- Den neuen Brunnenstil in der späteren Spielprobe beurteilen und beobachten, ob Windmühlen als Nahrungslager die Laufwege spürbar verkürzen.
- Prüfen, ob die Wegstile, das optionale Raster und die neuen Beete auf Touch-Geräten gut lesbar und einfach zu bedienen sind; passive Erträge und Blumenbeet-Boni in echten Partien beobachten.
- Erst danach über weitere Gebäude oder stärkere Boni entscheiden.

## Optionale nächste Ideen

### Weitere Dekoelemente mit Funktion

- **Obstbaum:** erneuerbare Äpfel, die Dorfbewohner wie andere Ressourcen ernten und abliefern.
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
- Weitere Änderungen am Solo- und Mehrspieler-Komfort außer dem umgesetzten freundlichen Koop-Modus
- Große Zivilisations- und Technologiebäume
- Kampagnen und Szenario-Editor
