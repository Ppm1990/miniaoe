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
- **Ausbau für jedes Gebäude:** 21 Gebäude haben jeweils genau einen kaufenbaren Ausbau mit sichtbarer Wirkung und goldenem Stern. „Härterer Stahl“ steigert das Schmiede-Reparaturtempo um 10 %, „Blütenpracht“ den Bienenstock von 6 auf 9 Nahrung/min.
- **Freundlicher Koop-Modus:** Host-Schalter in der Lobby, gemeinsame Sicht, kein Beschuss/PvP und keine automatische Siegesrunde. Die Einstellung bleibt nach einem Neustart erhalten.

### Grafik- und Lager-Update

- **Neuer Brunnen-Vektorstil:** Steinring mit einzelnen Steinen, animiertem Wasserglanz, Holzpfosten, Ziegeldach, Seil, Eimer und Besitzerfarbe. Heilfunktion und Radius bleiben unverändert.
- **Windmühle als Nahrungslager:** Dorfbewohner geben Nahrung an der nächstgelegenen passenden Windmühle ab. Sägewerk und Mine behalten ihre vorhandenen Holz- beziehungsweise Stein-/Eisen-Ablagen; Basis und Silo nehmen weiterhin alles an.

## Jetzt: Spielprobe und Balance

- Mit den Kindern prüfen, ob die 420er-Radien groß genug sind und ob weniger zentrale Gebäude dadurch wirklich ausreichen.
- Passive Nahrung, Weg-Tempo, Reparaturkosten, Gebäude-Ausbauten und Denkmal-Bonus in echten Partien beobachten.
- Prüfen, ob Touch-Zoom und direktes Weiterziehen auf iPhone/iPad angenehm funktionieren und ob der freundliche Modus für gemeinsames Bauen ausreicht.
- Den neuen Brunnenstil in der späteren Spielprobe beurteilen und beobachten, ob Windmühlen als Nahrungslager die Laufwege spürbar verkürzen.
- Erst danach über weitere Gebäude oder stärkere Boni entscheiden.

## Optionale nächste Ideen

### Wege-Optik nach Entwicklungsstufe

- **Stufe 1:** brauner Erdweg mit unregelmäßigen Rändern und kleinen Erdspuren.
- **Stufe 2:** heller Schotterweg mit sichtbaren Steinchen.
- **Ab Stufe 3:** gepflasterter Weg mit regelmäßigen Steinen und klaren Rändern.
- Zunächst **rein kosmetisch**: Tempo, Routing und Kosten bleiben unverändert. Bestehende Wege dürfen mit der aktuellen Stufe mitwachsen, damit der Fortschritt im ganzen Dorf sichtbar wird.

### Strukturierte Platzierung im Bauraster

- Die aktuelle freie Platzierung mit 10er-Schritten und zusätzlichem Abstandspuffer durch ein **optionales 40er-Raster** ergänzen; freies Platzieren soll als Alternative erhalten bleiben.
- Einfache **1×1-, 2×2- und 3×3-Grundflächen** mit grüner/roter Kästchenvorschau einführen. Als erster Schritt Häuser auf eine einheitliche 2×2-Grundfläche standardisieren.
- Client und Server müssen dieselben Rasterregeln verwenden: direkte Nachbarschaft ist erlaubt, Überlappungen werden verständlich abgelehnt.

### Grafik-Überarbeitung für vorhandene Gebäude

- **Schafweide:** stabilerer Holzzaun mit Tor und kleinem Unterstand, grasende Schafe mit Kopf, Beinen und kleinen Bewegungen; passive Nahrung bleibt unverändert.
- **Bienenstock:** Holzbeute mit Dach, Flugloch und Landebrett, dazu kleine Bienen und Blumen; passive Nahrung bleibt unverändert.
- **Dorfplatz** (als „Marktplatz“ bezeichnet): gepflasterte Platzoptik mit Flagge, Bänken und Blumen. Weiterhin ohne eigene Markt- oder Handelsfunktion.

### Dekoelemente mit Funktion – konkrete Vorschläge

- **Gemüsebeet:** passiv +4 Nahrung pro Minute.
- **Obstbaum:** erneuerbare Äpfel, die Dorfbewohner wie andere Ressourcen ernten und abliefern.
- **Laternenpfahl:** +160 Sicht ohne Angriff.
- **Spielplatz mit Schaukel:** wartende Dorfbewohner regenerieren außerhalb von Kämpfen +1 LP/s im kleinen, sichtbaren Umkreis.
- **Vogelscheuche:** +10 % Feld-Ernte im Umkreis, ohne Stapelung.
- **Blumenbeet:** +10 % Ertrag eines Bienenstocks im Umkreis, ohne Stapelung.
- Erst nach einer kurzen Auswahl und Spielprobe zwei oder drei davon umsetzen. Jede Deko erhält genau eine verständliche Funktion und verwendet bestehende Rohstoffe ohne neue Verwaltung.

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
