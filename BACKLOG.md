# Backlog

## Leitplanken

- **Bauen und Bewirtschaften stehen im Vordergrund.** Neue Inhalte müssen sofort sichtbar und ohne lange Erklärung verständlich sein.
- Bestehende Rohstoffe, Gebäude und Bedienelemente wiederverwenden. Keine neuen Währungen oder komplexen Verwaltungen.
- **Funktionsgebäude haben genau eine klare Regel und einen großen, sichtbaren Umkreis.** Gleiche Boni stapeln nicht.
- Kleine Schritte mit Tests und einer kurzen Probe mit den Kindern, bevor weitere Systeme dazukommen.
- **Kein Markt, kein Handel und kein Tribute.**
- **Solo- und Mehrspieler-Komfort bleibt unverändert.** Dazu gehören auch Bots, Chat, Matchmaking, Ranglisten, Speicherstände und Replays. Ausgenommen ist der unten vorgesehene freundliche Koop-Modus.

## Umgesetzt im Dorfbau-Update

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

## Jetzt: Spielprobe und Balance

- Mit den Kindern prüfen, ob die 420er-Radien groß genug sind und ob weniger zentrale Gebäude dadurch wirklich ausreichen.
- Passive Nahrung, Weg-Tempo, Reparaturkosten und Denkmal-Bonus in echten Partien beobachten.
- Erst danach über weitere Gebäude oder stärkere Boni entscheiden.

## Optionale nächste Ideen

### Komfort beim Bau von Mauern und Wegen

- **Zoomen während des Streckenbaus:** Auch nach dem Start des Ziehens zoomen können, ohne die begonnene Strecke oder Vorschau zu verlieren.
- **Kleine Hindernisse behandeln:** Ein einzelner Busch oder ein anderes kleines Hindernis soll nicht mehr die gesamte Strecke unbrauchbar machen. Die konkrete Ausweich- oder Freiräumregel wird vor der Umsetzung festgelegt.
- **Direkt die nächste Strecke ziehen:** Nach dem Bauen von beispielsweise fünf Segmenten sofort die nächsten fünf ziehen können, ohne das Gebäude erneut auswählen zu müssen.

### Weiterentwicklungen für alle Gebäude

- Für jedes Gebäude eine klar verständliche Weiterentwicklung mit genau einer sichtbaren Funktion vorsehen, beispielsweise **„Härterer Stahl“ (+10 %) in der Schmiede** und einen passenden Ausbau für den Bienenstock.
- Kosten, Freischaltung und den genauen Wirkungsbereich der Schmiede-Verbesserung vor der Umsetzung festlegen. Keine große Technologieübersicht und keine zusätzlichen Währungen.

### Freundlicher Koop-Modus

- Alle Spieler spielen zusammen **ohne Beschuss und ohne PvP**, mit gemeinsamer Sicht und ohne Friendly Fire.
- Vor der Umsetzung festlegen, ob es optionale computergesteuerte Gegner gibt und wie der gemeinsame Sieg aussieht.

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

- Marktplatz, Ressourcenhandel und Tribute
- Weitere Änderungen am Solo- und Mehrspieler-Komfort außer dem vorgesehenen freundlichen Koop-Modus
- Große Zivilisations- und Technologiebäume
- Kampagnen und Szenario-Editor
