# ⚔️ Mini-AoE

Ein Browser-Echtzeit-Strategiespiel für **2–6 Spieler** im gleichen WLAN oder als **Solo-Test** – stark vereinfachtes „Age of Empires“ für die Familie. Ein Server, eine HTML-Datei, keine Installation auf den Clients und keine externen npm-Pakete.

## Features

- **Multiplayer über lokales Netz**, Lobby mit Host, Start ab 2 Spielern; separater Host-Button **„Allein testen“** für eine Solo-Partie
- **Startvorräte pro Spieler**: Der Host vergibt in der Lobby **Minus (75 %)**, **Normal (100 %)** oder **Plus (125 %)**
- **Docker**: `docker compose up --build` genügt; Portainer-Repository-Deployment über `main`
- **Node.js ohne externe Pakete**, WebSocket nach RFC 6455 selbst implementiert
- **Single-File-Client** mit Canvas, ohne Build-Step und ohne externe Ressourcen
- Fünf Rohstoffe: **Holz, Nahrung, Gold, Stein und Eisen**
- **Dezentrale Rohstofflager**: Basis und Silo für alles, Sägewerk für Holz, Mine für Stein/Eisen und Windmühle für Nahrung; Dorfbewohner wählen automatisch das nächstgelegene passende Lager
- Dorfbewohner, Schwertkämpfer, Bogenschützen, Lanzenträger, Zweihänder, Reiter, Ritter, berittene Bogenschützen, Katapulte, Rammböcke und tarnbare Ninjas
- Basis, Kaserne, Bogenschützenhalle, Stall, Werkstatt, Silo, Pfeil- und Aussichtstürme, Mauern, Tore, Felder, Windmühlen, Häuser, Obstbäume, Hecken, Blumenbögen sowie weitere Funktions- und Dorfgebäude
- **Erkennbare Vektorgrafiken**: Pferde mit Reiter oder Bogenschütze, Lanzenträger mit langer Lanze, Katapult mit Wurfarm, Rammbock mit Metallspitze, Zinnen-Türme, kräftige Mauern mit betontem Eckverbinder, Häuser mit Dachziegeln, Fachwerk, Blumenkästen und einer leichten Wetterfahne sowie helle Brunnen mit warmem Dach und blauem Wasser, Schafweide, Bienenstock, Dorfplatz, Gemüsebeet, Blumenbeet und Obstbaum mit eigenen Details und sparsamen Animationen
- **Pfeiltürme ab Stufe 2**: fertige Türme schießen automatisch auf nahe Gegner; beim Auswählen zeigt ein grüner Kreis die Reichweite
- **4200×4200-Karten** mit zufälligen Multiplayer-Startplätzen, vielen Ressourcen, breiten Waldgürteln und kleinen Durchlässen; dichter Wald blockiert und wird durch Holzsammeln gerodet
- **Wegfindung um fertige Gebäude** für Bewegung, Angriffe, Sammel- und Bauaufträge; Tore sind **standardmäßig für alle geschlossen** und können ausdrücklich für eigene/verbündete Einheiten geöffnet werden, Gegner passieren nie
- **Nebel des Krieges**: unerforschtes Gelände schwarz, erkundetes abgedunkelt; verborgene Gegner werden serverseitig nicht übertragen
- **Versteckte Schätze**: Erst eigene oder verbündete Einheiten in der Nähe machen eine Truhe sichtbar, auch ohne Nebel. Rohstoffschätze erscheinen nach 10 Minuten neu, einmalige Deko-Schätze bauen einen Blumenbogen
- **Fünf Entwicklungsstufen** von der Kaserne bis zum Königreich mit globalen Benachrichtigungen und schrittweisen Freischaltungen
- **Drei verständliche Spielstile ab Stufe 2**: Defensive, Angriff oder Masse – als große Pop-ups mit klarem Vorteil und Nachteil, einmalig kostenlos wählbar und in Stufe 4 automatisch verbessert
- **Zivilisation zum Aufbauen**: Felder, Obstbäume, Windmühlen, Häuser, Brunnen, Bienenstock, Schafweide, Dorfplatz, Schmiede, Sägewerk, Mine, Denkmal, Gemüsebeet und Blumenbeet
- **Gebäude reparieren** mit Dorfbewohnern, sichtbaren Kosten und Schmieden-Bonus
- **Ein Ausbau für jedes Gebäude** mit genau einer verständlichen Zusatzfunktion, goldenem Stern und Kosten direkt am ausgewählten Gebäude
- **Mauern, Wege, Hecken und Blumenbögen per Drag** als ganze Strecke mit Vorschau und Gesamtkosten; direktes Weiterziehen, Zoom während des Bauens und automatisches Abräumen kleiner Bäume/Büsche
- **Wiederhol-Baumodus für kleine Bauten:** Felder, Brunnen, Bienenstöcke, Schafweiden, Beete, Obstbäume, Hecken und Blumenbögen bleiben nach dem Platzieren ausgewählt. **Esc** oder denselben Bau-Befehl erneut antippen beendet den Modus; große Gebäude bleiben Einzelplatzierungen. Die letzten acht verwendeten Typen stehen im Baumenü vorn
- **Wege mit 75 % Tempo-Plus** und automatischer Routenwahl; der Ausbau „Fester Fahrweg“ steigert einzelne Segmente auf +125 %. Die Optik wächst rein kosmetisch mit: Erdweg in Stufe 1, Schotter in Stufe 2 und Pflaster ab Stufe 3
- **Verbindliches 40er-Bauraster**: immer sichtbar, ohne Freiraum-Modus; Gebäude, Startbasen, Bäume, Steine, Erze und Wälder sind am Raster ausgerichtet, direkte Nachbarschaft bleibt erlaubt
- **Rahmenlose Gebäudeböden:** deckende Erd-, Schotter- oder Pflasterflächen wie bei den Wegen, exakt bis zum Footprint-Rand und ohne Besitzerrahmen
- **Freundlicher Koop-Modus** auf Host-Wunsch: Start mit Nebel und ohne PvP. Alle verbundenen Spieler stimmen über Nebel aufheben/zurückholen, Angriffsmodus und Rückkehr zum freundlichen Modus ab; beim Angriff kehrt der Nebel zurück
- **Ninjas ab Stufe 3**: freie Platzierung nach der Ausbildung, bei Bewegung sichtbar und im Stillstand für Gegner unsichtbar
- **Verschiebbares Befehlsfeld**: einklappbar, per Griff verschiebbar und bei einer Auswahl automatisch wieder geöffnet
- **Sichtbare Ernte ohne Dauergeräusch**: ein kurzer Ring bestätigt das Sammeln; Rohstoffzuwächse bleiben stumm, während Klicks sowie Ausbildungs- und Ereignis-Töne erhalten bleiben; blockierender Wald wird bei der Wegfindung umlaufen
- **Bündnisse zu zweit**: gegenseitige Anfrage in der Lobby, gemeinsame Sicht, kein Friendly Fire und gemeinsamer Sieg; Tor-Durchlass hängt von der gewählten Tor-Richtlinie ab
- **Einzelaufrüstungen in drei Stufen** für ausgewählte Kampfeinheiten oder Gruppen: Rüstung und Angriff gegen Gold, mit goldener Rüstung in Stufe III sowie Feuerbällen und besseren Pfeilspitzen
- **Schilder für Schwertkämpfer und Lanzenträger:** einmalig 30 Gold pro Einheit, zusätzlich zur Rüstung und mit 20 % weniger Schaden aus direkten Treffern, Flächen und Türmen; als goldenes Schild sichtbar
- **Dorf-Entwicklungen** für Tempo, Traglast, Kampfausbildung, Motivation, Waffen und Werkzeug
- **Glockenruf** holt alle Dorfbewohner zur Basis; **automatische Gruppenformation** stellt Nahkämpfer vorn und Bogenschützen hinten auf. Explizite **Linien- und Blockformationen** bleiben erhalten
- **Dauerhafter Katapult-Flächenbeschuss** mit Umkreiswirkung, dauerhaft sichtbarem Zielkreis, ohne Eigenbeschuss und mit explizitem Stopp
- **Bauabbruch und Abriss**: Baustellen erstatten volle Kosten, fertige Gebäude 25 %
- **Host-Kontrolle**: Partie mit 🏁 beenden oder mit ↻ neu in die Lobby starten
- **Screen Wake Lock mit HTTP-Fallback** gegen automatisches Abschalten: native API oder lokales Canvas-Video/Audio, mit 🔆/📹/🔈-Status und erneuter Aktivierung nach Tab-Wechsel
- Touch-Steuerung für iPhone/iPad, mobiles Command-Raster, ➕-Mehrfachauswahl und Kontrollgruppen
- **Automatischer Spielstand**: atomares JSON-Speichern alle 5 Sekunden und beim Beenden, automatisches Laden beim Serverstart; Schildstände, Modi, Tor-Richtlinien, entdeckte Schätze, Respawn-Warteschlange und Schatzchronik bleiben erhalten. Alte Spielstände werden mit Standardwerten geladen; Docker mit persistentem `miniaoe-data`-Volume
- **Wiederbeitritt und Late Join**: gleicher Name nimmt den gespeicherten Platz wieder ein; neue Spieler können während einer laufenden Partie mit eigener Basis, 3 Dorfbewohnern und Normal-Startvorräten nachrücken
- **Dauerhafter Rejoin**: Offline-Spieler verlieren im Speichermodus weder Platz noch Gebäude; nach kurzer oder langer Pause einfach denselben Namen verwenden

## Schnellstart

### Mit Docker

```bash
docker compose up --build
```

Danach öffnen:

- Server-Rechner: **http://localhost:3000**
- Andere Geräte im WLAN: **http://&lt;IP-des-Servers&gt;:3000**

### Ohne Docker

Voraussetzung: Node.js ≥ 18.

```bash
node server/server.js
# oder: npm start
# Port ändern: PORT=8080 node server/server.js
```

## Portainer

### Repository (empfohlen)

In Portainer **Stacks → Add stack → Repository** wählen:

- Git-URL: `https://github.com/Ppm1990/miniaoe.git`
- Reference: `refs/heads/main`
- Compose-Pfad: `docker-compose.yml`

Die Compose-Datei baut das Image lokal und mountet das benannte Volume **`miniaoe-data`** unter `/data`. Nach einer neuen Version **Pull and redeploy** ausführen und die Spiel-Tabs auf allen Geräten vollständig schließen und neu öffnen. **Das Volume nicht löschen** und den Stack nicht mit „Volumes entfernen“ neu erstellen, sonst wird der gespeicherte Spielstand gelöscht.

### Web-Editor

Auf dem Docker-Host, dessen Daemon Portainer verwendet:

```bash
git clone https://github.com/Ppm1990/miniaoe.git
cd miniaoe
docker build -t mini-aoe:latest .
```

Danach den Inhalt von `portainer.yml` in Portainers Web-Editor einfügen und den Stack deployen. Auch diese Variante verwendet das Volume **`miniaoe-data`** für `/data`. Bei „pull access denied“ fehlt das lokale Image auf genau diesem Host.

## Spielstand und nachträglicher Beitritt

- Der Server speichert die aktuell laufende Partie **alle 5 Sekunden** sowie beim sauberen Beenden. Geschrieben wird zuerst in eine temporäre Datei; erst das anschließende Umbenennen ersetzt den bisherigen Stand atomar. Beim nächsten Serverstart wird die Datei automatisch geladen.
- Ohne Docker liegt der Stand standardmäßig unter **`data/miniaoe-save.json`**; das Verzeichnis wird automatisch angelegt und ist von Git ausgeschlossen. **`DATA_DIR`** ändert das Verzeichnis, **`SAVE_FILE`** den vollständigen Dateipfad und **`SAVE_INTERVAL_MS`** das Speicherintervall.
- Beide mitgelieferten Compose-Dateien setzen **`DATA_DIR=/data`** und verwenden das benannte Volume **`miniaoe-data:/data`**. „Pull and redeploy“ erhält den Stand; das Volume darf beim Update nicht entfernt werden.
- Im Speichermodus bleiben Offline-Spieler **beliebig lange** erhalten: Die frühere 2-Minuten-Frist löscht keine Einheiten oder Gebäude mehr. Nach einer Pause oder einem Serverneustart erhält jeder mit dem bisherigen Namen seinen alten Platz, seine Rohstoffe, Einheiten, Gebäude, Entwicklung und Erkundung zurück. Der Name wird im Browser vorgemerkt. Gespeichert wird alle 5 Sekunden und beim sauberen Beenden; nach einem Update in Portainer **Pull and redeploy** ausführen, Tabs neu öffnen und das Volume behalten.
- **↻ bedeutet ausdrücklich „Neue Welt“:** Der Host erhält eine Warnung, dass dabei die aktuelle Welt mit allen Gebäuden, Einheiten und Rohstoffen gelöscht wird. Zum Weiterbauen diesen Dialog abbrechen und später mit demselben Namen anmelden.
- **Host während einer Pause:** Die Host-Rechte liegen beim ersten verbundenen Spieler. Ist der bisherige Host offline, kann ein anwesender Mitspieler die Partie daher weiter verwalten.
- Ein **neuer Name** kann während `playing` beitreten, solange einer der maximal 6 gespeicherten Spielerplätze frei ist und ein freier Startplatz gefunden wird. Offline oder ausgeschiedene Spieler belegen ihren Platz weiterhin; ein bereits verbundener Name erzeugt niemals eine zweite Basis. Der Neuling startet in der konfigurierten Startstufe mit **200 Holz / 200 Nahrung / 100 Gold / 100 Stein / 0 Eisen**, einer fertigen Basis, 3 Dorfbewohnern und dem üblichen nahen Ressourcenlayout. Bestehende Basen, Einheiten und Ressourcen werden bei der Platzsuche berücksichtigt. Nur kleine Bäume oder Büsche im unmittelbaren Startumkreis dürfen ohne Rohstoffgutschrift abgeräumt werden; dichte Wälder, Gold, Stein, Eisen und fremde Felder bleiben geschützt und blockieren den Platz.
- Tritt jemand in einen Solo-Test ein, wird dieser zur normalen Mehrspielerpartie. Bündniseinladungen bleiben wie bisher auf die Lobby beschränkt; im freundlichen Modus ist der Neuling automatisch mit allen verbunden. Es gibt weiterhin nur **einen automatischen Stand pro Server**, keine mehreren Speicherplätze, Cloud-Synchronisation oder Replays.

## Steuerung

| Eingabe | Aktion |
|---|---|
| Linksklick / Tippen | Eigene Einheit oder eigenes Gebäude auswählen |
| Drag | Mehrere Einheiten per Rechteck auswählen |
| Rechtsklick / 👉 | Bewegen, sammeln, angreifen, Bauhilfe, Reparatur, Sammelpunkt oder entdeckten Schatz heben |
| Drag bei Mauer/Weg/Hecke/Blumenbogen | Ganze Verbinder-Strecke mit Vorschau und Gesamtkosten platzieren |
| ➕ | Mehrere Einheiten nacheinander zur Auswahl hinzufügen |
| 🔔 | Alle eigenen Dorfbewohner zur Basis holen |
| ↔️ / ▦ | Linie oder Block wählen, dann freien Zielpunkt für Formation und Richtung antippen |
| 🛡️ / ⚔️ unten | Rüstung, Angriff und bei Schwertkämpfern/Lanzenträgern das einmalige Schild kaufen |
| 🚪 / 🗳️ unten | Tor-Richtlinie wechseln beziehungsweise Nebel- und Modus-Abstimmung starten oder beantworten |
| Q / E / R / T / Y / U / I / O / P / K / N | Aktionsbuttons auslösen; N = Weg |
| G | Großes Menü mit allen 26 Gebäudeoptionen, Kosten und zuletzt Verwendetem vorn |
| B | Kaserne platzieren |
| F | Katapult-Dauerbeschuss aktivieren |
| X | Aktuellen Auftrag und Dauerbeschuss stoppen |
| L | Screen Wake Lock an/aus |
| Strg+1…9 / 1…9 | Kontrollgruppe speichern / abrufen |
| Leertaste | Kamera zur eigenen Basis |
| WASD / Pfeile / Mausrad | Kamera und Zoom |
| Esc | Baumodus abbrechen / Auswahl aufheben |
| H / M | Hilfe / Ton |
| ↻ (Host) | Für alle neu in die Lobby starten |
| 🏁 (Host) | Aktuelle Partie für alle beenden |

**Touch:** Zwei Finger bewegen die Kamera und zoomen. Die Minimap springt bei Antippen zur Position. Lange drücken löst wie Rechtsklick einen Befehl aus. Das Layout gilt für iPhone und alle iPad-Größen; mit **🏗️ / G** öffnet ein großes Menü alle Gebäude statt sie in einer langen Leiste suchen zu müssen.

## Spielregeln und Entwicklung

1. Jeder startet in **Stufe 1** mit Basis, 3 Dorfbewohnern und 200 Holz / 200 Nahrung / 100 Gold / 100 Stein / 0 Eisen. Zusätzliche Ressourcen gibt es nur auf der Karte.
2. Dorfbewohner sammeln, roden Wald, bauen und reparieren. Sie liefern bei der **nächstgelegenen passenden Ablage** ab: Basis/Silo für alles, Sägewerk für Holz, Mine für Stein und Eisen sowie Windmühle für Nahrung.
3. **Stufe 1** bietet die Kaserne, Felder, Obstbäume, Häuser, Wege, Brunnen, Bienenstöcke, Gemüse- und Blumenbeete, Hecken und Blumenbögen. Lanzenträger verursachen Bonusschaden gegen Berittene.
4. **Stufe 2 – Gehöft** schaltet Stall, Bogenschützenhalle, Silo, Pfeil- und Aussichtsturm, Windmühle, Dorfplatz, Schmiede, Sägewerk, Mine, Schafweide, berittene Bogenschützen, Spielstil und Dorf-Upgrades frei. Die Bogenschützenhalle übernimmt Bogenschützen und berittene Bogenschützen.
5. **Stufe 3 – Werkstadt** schaltet Werkstatt, Katapulte, Ninjas, Zweihänder in der Kaserne, Ritter im Stall, Denkmal, Mauern, Tore, Kampfausbildung und Einzelaufrüstungen der Stufe II frei.
6. **Stufe 4 – Burg** schaltet Rammböcke, Motivation, Waffen und die automatische Verbesserung des gewählten Spielstils frei.
7. **Stufe 5 – Königreich** schaltet Einzelaufrüstungen der Stufe III und goldene Rüstungen frei.
8. Stufenaufstiege und globale Upgrades werden in der Basis gekauft. Alle Spieler erhalten eine Meldung wie „🎉 Hans ist jetzt in Stufe 2 (Gehöft) weiterentwickelt!“.
9. Stehende Einheiten und fertige Türme greifen Feinde in Reichweite automatisch an. Türme verschießen Pfeile; beim Auswählen erscheint ihr Reichweitenkreis. Katapulte feuern nach 🎯 **dauerhaft auf den Zielpunkt**, zeigen einen Zielkreis und feuern bis ⏹ oder ein neuer Befehl kommt.
10. Wer seine Basis verliert, scheidet aus. Der letzte Spieler **oder das letzte Bündnis** mit einer Basis gewinnt; bei einem Bündnis gewinnt auch ein bereits ausgeschiedener Partner gemeinsam. Der Host kann die Partie jederzeit beenden.
11. **Allein testen** startet mit genau einem Spieler in der Kartenmitte. Die Solo-Partie endet nicht sofort als Sieg; der Host kann sie wie jede andere Partie beenden oder neu starten.

### Einheitengebäude und Gruppenformation

| Gebäude | Ausgebildete Einheiten |
|---|---|
| Kaserne | Schwertkämpfer, Lanzenträger, Ninja; **Zweihänder ab Stufe 3** |
| Bogenschützenhalle ab Stufe 2 | Bogenschütze und berittener Bogenschütze |
| Stall | Reiter; **Ritter ab Stufe 3** |
| Werkstatt | Katapult und Rammbock |

Der normale Bogenschütze kostet jetzt **55 Nahrung + 45 Holz** und damit mehr als der Schwertkämpfer mit 50 Nahrung + 25 Gold. Bei normalen Gruppen-Bewegungs- und Angriffsbefehlen stehen Schwertkämpfer, Lanzenträger, Zweihänder, Reiter und Ritter vorn; Bogenschützen und berittene Bogenschützen halten sich dahinter beziehungsweise in größerem Abstand. Einzelbefehle und die ausdrücklich gewählten Linien-/Blockformationen bleiben unverändert.

### Startvorräte in der Lobby

Der Host wählt für jeden Spieler einzeln **Minus**, **Normal** oder **Plus**. Die Auswahl wird an alle übertragen, ist nur in der Lobby änderbar und bleibt nach einem Neustart in der Lobby erhalten. Neue Spieler starten standardmäßig auf **Normal**.

| Auswahl | Holz | Nahrung | Gold | Stein | Eisen |
|---|---:|---:|---:|---:|---:|
| Minus (75 %) | 150 | 150 | 75 | 75 | 0 |
| Normal (100 %) | 200 | 200 | 100 | 100 | 0 |
| Plus (125 %) | 250 | 250 | 125 | 125 | 0 |

### Zivilisation: Feld, Obstbaum, Windmühle und Haus

Diese vier Gebäude erweitern das Bauen bewusst ohne zusätzliche Untermenüs oder eine neue Rohstoffart:

| Gebäude | Stufe und Kosten | Wirkung |
|---|---|---|
| 🌾 **Feld** | Stufe 1 · 30 Holz · 6 s · 200 HP | Mit Dorfbewohnern rechtsklicken: Sie ernten wiederholt 80 Nahrung pro Wachstumszyklus und liefern automatisch ab. Nur der Besitzer kann ernten; das Feld ist begehbar und kann abgerissen werden. Die Getreidegrafik füllt die gesamte 2×2-Fläche. |
| 🍎 **Obstbaum** | Stufe 1 · 20 Holz + 20 Nahrung · 6 s · 160 HP · 1×1 | Nach der Fertigstellung rechtsklicken: Dorfbewohner ernten erneuerbare 60 Äpfel pro Zyklus als Nahrung und liefern sie an Basis, Silo oder Windmühle ab. Nur der Besitzer kann ernten. Direkt benachbarte 1×1-Bäume sind erlaubt; nur tatsächliche Footprint-Überlappungen blockieren. Ausbau **Reiche Apfelernte**: +25 % Ernte, ohne Windmühlen-Feldbonus. |
| 🌬️ **Windmühle** | Stufe 2 · 120 Holz + 40 Stein · 12 s · 500 HP | Felder im Umkreis von 420 ernten **50 % schneller** und Nahrung kann hier abgegeben werden. Der grüne Kreis erscheint bei Auswahl; mehrere Windmühlen stapeln den Bonus nicht. |
| 🏠 **Haus** | Stufe 1 · 40 Holz · 7 s · 400 HP | **+5 Einheitenlimit** pro fertigem Haus, zusammen maximal **+50**. Oben zeigt 👥 aktuelle Einheiten und Limit. |

### Funktionsgebäude, Reparatur und Wege

Alle Funktionsradien sind bewusst groß: **420**. Gleiche Boni stapeln nicht. Dadurch lohnt sich ein zentrales Gebäude, statt überall mehrere aufzustellen.

| Gebäude | Stufe und Kosten | Dauerhafte Funktion |
|---|---|---|
| 🛤️ **Weg** | Stufe 1 · 1 Stein pro Segment · 1 s · 100 HP | +75 % Tempo für eigene und verbündete Einheiten. Die Suche vergleicht Weg-Umweg und direkte Grasroute nach Zeit. Optik: Erde (Stufe 1), Schotter (Stufe 2), Pflaster (ab Stufe 3). |
| 💧 **Brunnen** | Stufe 1 · 40 Holz + 40 Stein · 8 s · 300 HP | +2 LP/s im Umkreis, erst 5 Sekunden nach dem letzten Schaden. |
| 🐝 **Bienenstock** | Stufe 1 · 40 Holz · 6 s · 150 HP | Automatisch +6 Nahrung pro Minute. |
| 👀 **Aussichtsturm** | Stufe 2 · 80 Holz + 40 Stein · 10 s · 400 HP | 520 Sicht, kein Angriff. |
| 🚩 **Dorfplatz** | Stufe 2 · 100 Holz + 60 Stein · 12 s · 500 HP | +25 % Sammel-, Bau- und Reparaturtempo im Umkreis. |
| 🔨 **Schmiede** | Stufe 2 · 120 Holz + 80 Stein · 12 s · 500 HP | Reparaturen im Umkreis +50 % Tempo und −20 % Kosten. |
| 🪵 **Sägewerk** | Stufe 2 · 100 Holz + 40 Stein · 10 s · 450 HP | Holz-Ablage und +50 % Holzernte im Umkreis. |
| ⛏️ **Mine** | Stufe 2 · 100 Holz + 80 Stein · 12 s · 600 HP | Stein-/Eisen-Ablage und +50 % Abbau im Umkreis. |
| 🐑 **Schafweide** | Stufe 2 · 80 Holz · 10 s · 350 HP | Automatisch +15 Nahrung pro Minute, ohne Tierjagd oder Mikro. |
| 🥕 **Gemüsebeet** | Stufe 1 · 20 Holz + 10 Nahrung · 5 s · 120 HP | Automatisch +4 Nahrung pro Minute; Ausbau **Kräuterbeet** steigert auf +6. |
| 🌸 **Blumenbeet** | Stufe 1 · 25 Holz + 10 Nahrung · 5 s · 120 HP | Eigene fertige Bienenstöcke im Umkreis von 420 liefern +10 % Nahrung; mehrere Beete stapeln nicht. Ausbau **Bunte Blumenpracht**: +20 %. |
| 🌿 **Hecke** | Stufe 1 · 5 Holz pro Segment · 2 s · 160 HP · 1×1 | Blockierender mittelalterlicher Verbinder; Ziehen baut eine zusammenhängende Reihe. |
| 🏵️ **Blumenbogen** | Stufe 1 · 15 Holz pro Segment · 4 s · 180 HP · 1×1 | Begehbarer Verbinder mit zwei Blumenranken und freiem Durchgang; Ziehen baut eine Reihe. |
| 🗿 **Denkmal** | Stufe 3 · 200 Holz + 200 Stein + 100 Gold · 20 s · 1000 HP | **Dauerhaft +10 Einheitenlimit**, solange es steht. Nur ein Denkmal pro Spieler. |

**Reparatur:** Eigene beschädigte Gebäude auswählen und „Reparieren“ drücken oder Dorfbewohner per Rechtsklick schicken. Die Kosten werden entsprechend der tatsächlich reparierten HP aus den Baukosten berechnet. Der Button schickt den nächstgelegenen Dorfbewohner; mit ausgewählten Dorfbewohnern können auch mehrere reparieren.

**Streckenbau:** Mauer, Weg, Hecke oder Blumenbogen auswählen, ziehen und loslassen. Danach bleibt der Baumodus aktiv, sodass direkt die nächste Strecke gezogen werden kann; **Esc** oder denselben Bau-Befehl erneut antippen beendet ihn. Mausrad, Mittelklick und Zwei-Finger-Zoom funktionieren auch während des Ziehens. Bis zu 200 Segmente pro Auftrag sind möglich. Kleine Bäume und Beerenbüsche werden erst nach erfolgreicher Prüfung der gesamten Strecke entfernt und ihre restlichen Rohstoffe gutgeschrieben. Dichte Wälder, Felsen, Gold und Gebäude blockieren weiterhin; bei einer ungültigen Strecke wird nichts gebaut, entfernt oder bezahlt.

**Wiederhol-Baumodus:** Felder, Brunnen, Bienenstöcke, Schafweiden, Gemüse-/Blumenbeete, Obstbäume, Hecken und Blumenbögen bleiben nach jedem gesendeten Bauauftrag ausgewählt. Der Hinweis 🔁 zeigt den aktiven Modus; **Esc** oder denselben Bau-Befehl erneut antippen beendet ihn. Kaserne, Haus, Stall, Werkstatt und andere große Gebäude werden weiterhin nach einem Auftrag abgeschlossen. Im Menü mit 26 Optionen stehen die letzten acht verwendeten Typen vorn; diese Merkliste liegt nur lokal im Browser.

**Verbindliches Bauraster:** Das 40er-Raster ist immer aktiv und auch außerhalb des Baumodus sichtbar; es gibt keinen Schalter und keinen Freiraum-Modus mehr. Häuser, Aussichtstürme, Felder und die meisten Gebäude nutzen 2×2-Kästchen, Startbasen und die Schafweide 3×3. Normale Türme, Wege, Mauern, Tore, Bienenstöcke, Beete und Obstbäume nutzen 1×1. Client und Server erzwingen dieselbe Ausrichtung und dieselben Footprints, auch wenn ein alter Client `grid=false` sendet. Bäume, Beeren, Gold, Stein, Eisen und dichte Wälder werden auf 40er-Zentren erzeugt; dichte Wälder dürfen dabei direkte Nachbarn bilden. Bestehende Speicherstände werden beim Laden kollisionsfrei auf freie Rasterplätze migriert, ohne Gebäude oder Ressourcen zu löschen. Die Vorschau zeigt volle Zellen, und Fertiggrafik, Auswahl, Kollision, Wegfindung sowie Ausbildungs-Spawns verwenden denselben Footprint. Direkte Nachbarschaft ist erlaubt, Überlappungen nicht. Der verknüpfte Apfel- oder Feldvorrat wird bei der Bauplatzprüfung nicht ein zweites Mal als Hindernis gezählt, weil sein Gebäude-Footprint bereits geprüft wird.

**Gebäudeböden:** Fertige Gebäude und Baustellen (außer Mauern, Toren, Wegen, Hecken und Blumenbögen) erhalten eine deckende, vollständig rahmenlose Bodenfläche exakt bis zum Footprint-Rand. Die Optik entspricht den Wegen: Erde in Stufe 1, Schotter in Stufe 2 und Pflaster ab Stufe 3. Es gibt weder rote Besitzerrahmen noch eine neutrale Außenkontur; auch Brunnen, Schafweide, Dorfplatz, Bienenstock, Beete und Pflasterwege verwenden natürliche Materialkanten.

**Hausdetails:** Häuser haben Dachziegel, Fachwerk und Blumenkästen als statische Vektorgrafik. Genau eine langsam rotierende Wetterfahne pro Haus sorgt für eine kleine, ressourcenschonende Animation; aufwendige Effekte und externe Grafikdateien bleiben vermieden.

**Brunnen und Mauern:** Der Brunnen hat einen hellen Steinring, klares blaues Wasser, ein warmes Dach mit Holzpfosten, einen kleinen Eimer, zwei Blumen und ein Besitzerfähnchen. Heilfunktion und Radius bleiben unverändert. Mauern werden als **14 Pixel kräftige Steinverbinder** gezeichnet; **18 Pixel breite Pfosten** erscheinen nur an freien Enden, Richtungswechseln und Verzweigungen. Angrenzende fertige Mauern und Tore werden automatisch verbunden. Die Optik ändert nicht den 1×1-Footprint: Kollision, Wegfindung, Auswahl und Bauraster bleiben unverändert. Geschlossene Tore zeigen geschlossene Flügel und eine rote Markierung, geöffnete Tore einen freien Durchgang mit seitlichen Flügeln und grüner Markierung.

**Sammel-Ton:** Das Sammeln und jeder sonstige Rohstoffzuwachs lösen keinen Münz-Ton mehr aus. Das ist auch bei vielen gleichzeitig sammelnden Dorfbewohnern ruhig. UI-Klicks sowie Ready- und Ereignis-Töne bleiben erhalten; **M** schaltet den gesamten Ton weiterhin stumm.

### Gebäude-Ausbauten

Jedes fertige eigene Gebäude kann genau einmal ausgebaut werden. Die Kosten und die Entwicklungsstufe zeigt der Button am Gebäude. Ein goldener Stern markiert den aktiven Ausbau; beim Abriss werden 25 % der Ausbau-Kosten erstattet.

| Gebäude | Ausbau und Wirkung |
|---|---|
| Basis | **Schnelle Lehre:** neue Dorfbewohner 10 % schneller |
| Kaserne, Bogenschützenhalle, Stall, Werkstatt | **Trainingsplatz / Schießstand / Pferdegeschirr / Präzisionswerkzeug:** neue Aufträge 10 % schneller |
| Mauer, Tor | **Verstärkte Mauer / Verstärktes Tor:** +20 % maximale HP |
| Silo | **Sortierregal:** +5 Traglast, gleiche Silos stapeln nicht |
| Turm | **Schärfere Pfeile:** +10 % Schaden |
| Feld | **Fruchtbare Erde:** +25 % Ernte, zusätzlich zur Windmühle |
| Obstbaum | **Reiche Apfelernte:** +25 % Apfelernte, ohne Windmühlen-Feldbonus |
| Windmühle | **Effiziente Flügel:** +65 % statt +50 % Feld-Bonus |
| Haus | **Zusätzliche Kammer:** +7 statt +5 Einheitenlimit |
| Weg | **Fester Fahrweg:** +125 % statt +75 % Tempo |
| Brunnen | **Klares Quellwasser:** 3 statt 2 LP/s |
| Bienenstock | **Blütenpracht:** +9 statt +6 Nahrung/min |
| Aussichtsturm | **Weitblick:** 650 statt 520 Sicht |
| Dorfplatz | **Festplatz:** +40 % statt +25 % Arbeitstempo |
| Schmiede | **Härterer Stahl:** +10 % Reparaturtempo, insgesamt +65 % |
| Sägewerk | **Scharfe Sägen:** +60 % statt +50 % Holzernte |
| Mine | **Tiefenschacht:** +60 % statt +50 % Stein-/Eisenernte |
| Denkmal | **Goldenes Denkmal:** +15 statt +10 Einheitenlimit |
| Schafweide | **Kleeweide:** +21 statt +15 Nahrung/min |
| Gemüsebeet | **Kräuterbeet:** +6 statt +4 Nahrung/min |
| Blumenbeet | **Bunte Blumenpracht:** +20 % statt +10 % Bienenstock-Ertrag im Umkreis |
| Hecke | **Dichte Hecke:** +25 % maximale HP |
| Blumenbogen | **Blütenpracht:** +25 % maximale HP |

### Spielstile: Qualität oder Quantität

Ab Entwicklungsstufe 2 wählst du in deiner fertigen Basis **einmal kostenlos** einen Spielstil. Drei große Buttons erklären jeweils Vorteil und Nachteil; danach erscheint nur noch eine kurze Statuszeile. In Entwicklungsstufe 4 verbessert sich die Wahl automatisch auf Spielstil-Stufe II; wer erst dann wählt, startet direkt mit Stufe II. Alle Wirkungen gelten für **Einheiten**, nicht für Gebäude.

| Spielstil | Stufe I | Stufe II ab Entwicklungsstufe 4 | Nachteil |
|---|---|---|---|
| 🛡️ **Defensive – Qualität** | +20 % maximale Lebensenergie | +35 % maximale Lebensenergie | −10 % Schaden |
| ⚔️ **Angriff – Qualität** | +20 % Schaden | +35 % Schaden | −10 % maximale Lebensenergie |
| 👥 **Masse – Quantität** | 25 % kürzere Ausbildungszeit, +15 Einheitenlimit | 45 % kürzere Ausbildungszeit, +30 Einheitenlimit | −10 % maximale Lebensenergie |

### Bündnisse

- In der Lobby fragst du einen freien Spieler an; **beide müssen zustimmen**. Ein Spieler kann nur ein Bündnis mit genau einem anderen Spieler haben. Zum Start wird mindestens ein Gegner oder ein anderes Bündnis benötigt.
- Verbündete teilen ihre Sicht und können sich weder direkt noch automatisch oder durch Flächenschaden angreifen. Ob sie ein Tor passieren, hängt von der Tor-Richtlinie des Besitzers ab.
- **Rohstoffe, Einheiten und Gebäude bleiben jeweils eigen.** Es gibt keine gemeinsame Steuerung oder Ressourcenkasse.
- Das letzte überlebende Bündnis gewinnt gemeinsam. Bündnisse bleiben nach einem Neustart in der Lobby erhalten und können dort von jedem Partner über **„Bündnis lösen“** beendet werden; der Spielstil wird für die neue Partie zurückgesetzt.

### Freundlicher Koop-Modus, Abstimmungen und Tore

- Der Host schaltet **„🤝 Freundlicher Modus“** in der Lobby ein oder aus; die Einstellung bleibt nach einem Neustart erhalten. Die Runde beginnt **mit Nebel** und ohne PvP. Alle Spieler teilen ihre Sicht und es gibt keine automatische Siegesrunde.
- Unten erscheinen Abstimmungen für **Nebel aufheben/zurückholen**, **Angriffsmodus** und **Rückkehr zum freundlichen Modus**. Jeder verbundene, noch lebende Spieler muss mit **Ja** stimmen. Ein Nein, ein Disconnect, ein Ausscheiden oder eine Änderung der Spielerzahl bricht die laufende Abstimmung ab; danach kann neu abgestimmt werden. Offline-Spieler blockieren eine neue Abstimmung nicht.
- Im freundlichen Modus verursachen Angriffe, automatische Zielsuche, Turmschaden und Katapult-Beschuss keinen Schaden. Beim einstimmigen Wechsel in den Angriffsmodus werden die bisherigen Friendly-Bündnisse gelöst, PvP und die normale Siegesrunde aktiviert und der **Nebel kehrt zurück**. Die Rückkehr in den freundlichen Modus startet wieder mit Nebel.
- **Tore sind pro Spieler einstellbar und standardmäßig geschlossen:** **Geschlossen** hält eigene, verbündete und gegnerische Einheiten auf. **Offen** lässt nur eigene und verbündete Einheiten durch; Gegner passieren niemals. Die Änderung gilt für Routing, Kollision und Tor-Grafik sofort und wird gespeichert. Der frühere Auto-Durchlass wird beim Laden alter Spielstände sicher auf **Geschlossen** migriert.

### Stufen- und Upgrade-Kosten

| Entwicklung | Kosten | Freischaltung/Wirkung |
|---|---|---|
| Stufe 2 – Gehöft | 250 Nahrung + 200 Holz + 120 Gold + 80 Stein | Stall, Bogenschützenhalle, Silo, Türme, Windmühle, Dorfplatz, Schmiede, Sägewerk, Mine, Schafweide, Spielstil, Dorf-Upgrades |
| Stufe 3 – Werkstadt | 350 Nahrung + 300 Holz + 180 Gold + 140 Stein + 60 Eisen | Werkstatt, Katapulte, Ninjas, Zweihänder, Ritter, Denkmal, Mauern, Tore, Kampfausbildung, Einzel-II |
| Stufe 4 – Burg | 500 Nahrung + 450 Holz + 300 Gold + 250 Stein + 140 Eisen | Rammböcke, Motivation, Waffen, verbesserter Spielstil |
| Stufe 5 – Königreich | 700 Nahrung + 600 Holz + 450 Gold + 350 Stein + 220 Eisen | Einzel-III und goldene Rüstungen |
| 🔧 Werkzeug | 250 Holz + 150 Stein + 100 Gold | +50 % Sammelrate, ab Stufe 2 |
| 👟 Schnelle Füße | 150 Nahrung + 80 Gold | +10 % Tempo, ab Stufe 2 |
| 🧺 Größere Körbe | 180 Holz + 60 Gold | +10 Traglast, ab Stufe 2 |
| ⚔️ Kampfausbildung | 200 Nahrung + 120 Gold + 40 Eisen | +4 Schaden für Dorfbewohner, ab Stufe 3 |
| 💪 Motivation | 250 Gold + 200 Stein + 150 Eisen | +25 % max. HP für alle Einheiten, ab Stufe 4 |
| ⚔️ Waffen | 150 Holz + 120 Gold + 80 Eisen | +25 % Schaden für alle Einheiten, ab Stufe 4 |

### Einzelaufrüstungen

Kampfeinheiten werden unten bei der Auswahl einzeln oder als Gruppe aufgewertet. Dorfbewohner erhalten ihre Kampfverbesserung stattdessen über die globale Kampfausbildung. Bei gemischten Gruppen zahlen nur Einheiten, deren nächste Stufe freigeschaltet und noch nicht maximal ist.

- **Rüstung:** +15 % max. HP pro Stufe; die Differenz wird auch auf die aktuellen HP addiert. Stufe III wird golden dargestellt.
- **Angriff:** +20 % Schaden pro Stufe. Katapulte erhalten Feuerbälle, Bogenschützen und berittene Bogenschützen bessere Spitzen, andere Einheiten passendere Klingen oder Lanzen.
- **Schild:** separate Einmal-Aufrüstung für Schwertkämpfer und Lanzenträger, 30 Gold pro Einheit ab Stufe 1. Sie reduziert eingehenden Schaden um 20 % und wirkt zusätzlich zur Rüstungsstufe bei direkten Treffern, Flächenschaden und Türmen.
- **Freischaltung:** Rüstung/Angriff Stufe I ab Entwicklungsstufe 1, Stufe II ab 3, Stufe III ab 5.

| Einheiten | Rüstung I / II / III | Angriff I / II / III |
|---|---|---|
| Schwertkämpfer, Bogenschütze, Lanzenträger | 20 / 40 / 80 Gold | 25 / 50 / 100 Gold |
| Reiter, berittener Bogenschütze | 30 / 60 / 120 Gold | 38 / 75 / 150 Gold |
| Zweihänder | 30 / 60 / 120 Gold | 38 / 75 / 150 Gold |
| Ritter | 40 / 80 / 160 Gold | 50 / 100 / 200 Gold |
| Katapult, Rammbock | 45 / 90 / 180 Gold | 56 / 113 / 225 Gold |

### Versteckte Schätze

- Eine Standardkarte enthält **8 Schätze**, jeder vierte ist ein einmaliger Deko-Schatz. Sie sind weder Rohstoffknoten noch Hindernisse und verändern die bisherigen Ressourcenanzahlen nicht.
- Eine Truhe wird erst sichtbar, wenn eine eigene oder verbündete Einheit auf **60** heranreicht. Das gilt auch bei ausgeschaltetem Nebel und im freundlichen Modus; jeder Spieler entdeckt sie für sich. Mit einer ausgewählten eigenen Einheit im Umkreis von **75** wird sie per Rechtsklick gehoben.
- Ein normaler Schatz gibt zufällig **120 Holz, 120 Nahrung, 80 Gold, 80 Stein oder 30 Eisen**. Nach **10 Minuten** erscheint ein neuer normaler Schatz an einem neuen geeigneten Ort.
- Ein Deko-Schatz erscheint nicht wieder. Er baut beim Finder einen kostenlosen **Blumenbogen** auf einem nahegelegenen freien Rasterplatz; ist kein Platz, gibt es stattdessen 40 Holz.
- Entdeckungsstände, aktive Schätze, die Respawn-Warteschlange und die Schatzchronik werden im automatischen Spielstand gespeichert. Alte Speicherstände ohne Schatzdaten bleiben ladbar.

## Balance-Übersicht

| Einheit/Gebäude | Kosten | Zeit | HP | Schaden | Reichweite | Tempo |
|---|---|---|---|---|---|---|
| Dorfbewohner | 50 Nahrung | 7 s | 50 | 2 | Nahkampf | 62 |
| Schwertkämpfer | 50 Nahrung + 25 Gold | 9 s | 90 | 9 | Nahkampf | 78 |
| Bogenschütze | 55 Nahrung + 45 Holz | 9 s | 60 | 6 | 150 | 72 |
| Lanzenträger | 50 Nahrung + 40 Holz | 10 s | 80 | 7 / 21 gegen Berittene | 25 | 70 |
| Zweihänder (ab Stufe 3) | 80 Nahrung + 20 Holz + 50 Gold | 14 s | 125 | 16 | 24 | 70 |
| Reiter | 60 Nahrung + 40 Gold | 11 s | 120 | 12 | Nahkampf | 105 |
| Berittener Bogenschütze (ab Stufe 2) | 70 Nahrung + 50 Holz + 60 Gold | 13 s | 90 | 7 | 165 | 110 |
| Ritter (ab Stufe 3) | 100 Nahrung + 90 Gold | 16 s | 170 | 18 | 24 | 100 |
| Katapult (ab Stufe 3) | 80 Holz + 60 Stein + 50 Gold + 30 Eisen | 16 s | 150 | 25 im Umkreis / 60 gegen Gebäude | 220 + 55 Umkreis | 40 |
| Rammbock (ab Stufe 4) | 100 Holz + 40 Stein + 40 Gold + 60 Eisen | 20 s | 220 | 12 / 100 gegen Gebäude | Nahkampf | 32 |
| Ninja (ab Stufe 3) | 60 Nahrung + 50 Gold | 11 s | 70 | 12 | Nahkampf | 96 |
| Kaserne (Stufe 1) | 175 Holz | 12 s | 700 | – | – | – |
| Bogenschützenhalle (ab Stufe 2) | 160 Holz + 40 Stein | 14 s | 750 | – | – | – |
| Mauer (ab Stufe 3) | 10 Stein | 3 s | 350 | – | – | – |
| Tor (ab Stufe 3) | 15 Stein + 10 Holz | 4 s | 500 | – | – | – |
| Stall (ab Stufe 2) | 150 Holz + 50 Stein | 14 s | 800 | – | – | – |
| Werkstatt (ab Stufe 3) | 200 Holz + 80 Stein + 50 Eisen | 16 s | 800 | – | – | – |
| Silo (ab Stufe 2) | 120 Holz + 40 Stein | 10 s | 500 | – | – | – |
| Turm (ab Stufe 2) | 100 Holz + 80 Stein | 12 s | 650 | 8 pro Pfeil | 190 | – |
| Feld (Stufe 1) | 30 Holz | 6 s | 200 | – | – | – |
| Obstbaum (Stufe 1) | 20 Holz + 20 Nahrung | 6 s | 160 | – | – | Erneuerbare Äpfel als Nahrung |
| Windmühle (ab Stufe 2) | 120 Holz + 40 Stein | 12 s | 500 | – | 420 Feld-Umkreis | – |
| Haus (Stufe 1) | 40 Holz | 7 s | 400 | – | – | – |
| Weg (Stufe 1) | 1 Stein pro Segment | 1 s | 100 | – | – | +75 % auf dem Weg |
| Brunnen (Stufe 1) | 40 Holz + 40 Stein | 8 s | 300 | – | 420 Heil-Umkreis | – |
| Bienenstock (Stufe 1) | 40 Holz | 6 s | 150 | – | – | – |
| Aussichtsturm (ab Stufe 2) | 80 Holz + 40 Stein | 10 s | 400 | – | 520 Sicht | – |
| Dorfplatz (ab Stufe 2) | 100 Holz + 60 Stein | 12 s | 500 | – | 420 Arbeits-Umkreis | – |
| Schmiede (ab Stufe 2) | 120 Holz + 80 Stein | 12 s | 500 | – | 420 Reparatur-Umkreis | – |
| Sägewerk (ab Stufe 2) | 100 Holz + 40 Stein | 10 s | 450 | – | 420 Holz-Umkreis | – |
| Mine (ab Stufe 2) | 100 Holz + 80 Stein | 12 s | 600 | – | 420 Stein/Eisen-Umkreis | – |
| Denkmal (ab Stufe 3) | 200 Holz + 200 Stein + 100 Gold | 20 s | 1000 | – | – | – |
| Schafweide (ab Stufe 2) | 80 Holz | 10 s | 350 | – | – | – |
| Gemüsebeet (Stufe 1) | 20 Holz + 10 Nahrung | 5 s | 120 | – | – | +4 Nahrung/min |
| Blumenbeet (Stufe 1) | 25 Holz + 10 Nahrung | 5 s | 120 | – | 420 Bienenstock-Umkreis | +10 % Bienenstock-Ertrag |
| Hecke (Stufe 1) | 5 Holz pro Segment | 2 s | 160 | – | – | blockierender Verbinder |
| Blumenbogen (Stufe 1) | 15 Holz pro Segment | 4 s | 180 | – | – | begehbarer Verbinder |

- Sammelrate: 6/s, Traglast 20 pro Trip (+10 mit „Größere Körbe“)
- Baum: 240 Holz · dichter Wald: 600 Holz · Beeren: 300 Nahrung · Gold: 300 · Stein: 300 · Eisen: 360 · Feld: erneuerbare 80 Nahrung pro Zyklus · Obstbaum: erneuerbare 60 Äpfel als Nahrung pro Zyklus
- Rund 1100–1300 Ressourcenvorkommen auf der 4200×4200-Karte, darunter etwa 630–690 dichte Waldfelder; abhängig von Spielerzahl und Zufall
- Grundlimit: 60 Einheiten pro Spieler (Masse: +15 bzw. +30, Häuser: zusammen maximal +50, Denkmal: dauerhaft +10), max. 5 Ausbildungsaufträge pro Gebäude
- Turm: 8 Schaden alle 1,3 s bei 190 Reichweite; nur fertig gebaute Türme feuern
- Alle Werte stehen zentral in `server/config.js`

## Reparatur

- **Reparatur-Button:** bei einem beschädigten eigenen Gebäude schickt er den nächstgelegenen Dorfbewohner.
- **Rechtsklick:** ausgewählte Dorfbewohner reparieren das angetippte eigene Gebäude.
- **Kosten:** proportional zu den reparierten HP und den Baukosten; die Basis hat eigene Reparaturkosten.
- **Schmiede:** im Umkreis von 420 sind Reparaturen 50 % schneller und kosten 20 % weniger.

## Abriss und Rückerstattung

Eigenes Gebäude antippen und unten den roten **🗑**-Button wählen:

- **Baustelle abbrechen:** volle Rückerstattung; die Bau-Warteschlange wird fortgesetzt
- **Fertiges Gebäude abreißen:** 25 % der Baukosten zurück
- **Basis:** kann nicht abgerissen werden

## Wake Lock auf iPhone/iPad

Das Spiel verwendet zuerst die standardisierte **Screen Wake Lock API** und fordert die Sperre beim Spielstart, nach Tab-Wechsel und auf Berührung erneut an. Ist die API nicht verfügbar oder wird sie abgelehnt, startet automatisch ein **lokaler Fallback**: ein winziges, stumm abspielbares Canvas-Video und ein praktisch unhörbarer Audio-Impuls. Dabei werden keine externen Dateien oder Bibliotheken benötigt.

**Status:** 🔆 = nativer Wake Lock aktiv · 📹 = Video-Fallback aktiv · 🔈 = Audio-Fallback aktiv · 🌙 = ausgeschaltet · 📵 = kein Schutz aktiv.

**Wichtig:** Der Fallback funktioniert auch über `http://<WLAN-IP>`, sofern der Browser Canvas-Streaming oder Audio abspielt. Eine Garantie gibt es nicht: iOS-Energiesparmodus, alte Browser oder Systemeinstellungen können das Abdunkeln weiterhin erzwingen. Für den nativen Wake Lock sind ein aktueller Browser und **HTTPS** beziehungsweise localhost erforderlich.

## Tests

```bash
npm test        # oder: node test/run.js
```

Getestet werden unter anderem Spielstile und Bündnisse, Ninja-Tarnung, Ressourcen und Ablage, Felder und Windmühlen, Haus- und Denkmal-Limits, Reparatur und Schmiede, passive Nahrung und Heilung, Brunnen- und Dorf-Canvas-Grafiken, alle Wegstile, das 40er-Raster, atomarer Streckenbau, Zoom und Wegfinding. Das Familien-Release ist zusätzlich mit Tests für die neue Einheitenverteilung, Zweihänder/Ritter und Snapshot-IDs, höhere Bogenschützenkosten, automatische Rollenformation, Einmal-Schilder und Schadenreduktion, einstimmige Nebel-/Modus-Abstimmungen inklusive Disconnect, beide Tor-Richtlinien mit sicherem Geschlossen-Standard, Schatzentdeckung/Heben/Respawn/Deko sowie Hecken- und Blumenbogen-Strecken und Begehbarkeit abgedeckt. Client-Checks prüfen Definitionsgleichheit, alle **27 Gebäude-Ausbauten**, alle **26 Bauoptionen** mit Zuletzt-verwendet-Sortierung, Repeat-Baumodus, Schild-/Modus-/Tor-/Schatz-Buttons und endliche Canvas-Koordinaten. Persistenztests decken neue Felder und Alt-Standardwerte, atomares Speichern, vollständigen Restore, Rejoin und Serverneustart ab; WebSocket-Tests prüfen Lobby, Befehle, Late Join und Störungen.

## Bewusste Vereinfachungen

- Nebel und Sicht verwenden ein 70er-Raster; Zuschauer sehen nach dem Ausscheiden die ganze Karte. Im freundlichen Modus startet die Runde mit Nebel; nur eine einstimmige Abstimmung hebt ihn auf.
- Gebäude und blockierender dichter Wald werden über ein 40er-Raster umlaufen. Wege erhalten dabei niedrigere Zeitkosten; die Suche vergleicht Umweg und Direktroute. Das bleibt bewusst ein vereinfachtes Raster statt feinem Pfadfinding für jede Einheit in Echtzeit.
- Formationen nutzen die Richtung Gruppenmittelpunkt → Zielpunkt; automatische Gruppen stellen Nahkampf vorn und Fernkampf hinten auf. Eine separate zwei-Klick-Richtungsauswahl gibt es nicht, explizite Linie/Block bleibt direkt wählbar.
- Wake Lock und Fallback hängen von Browser, Betriebssystem und Systemeinstellungen ab; der native Wake Lock benötigt einen sicheren Kontext.
- Eine automatisch gespeicherte Partie pro Server; Offline-Spieler und ihre gebauten Welten bleiben im Speichermodus ohne Zeitlimit erhalten.
- Grafik besteht aus leichtgewichtigen Canvas-Vektoren, nicht aus externen Sprites.

## Weitere Planung

Die umgesetzten Dorf-Funktionen und die nächsten optionalen Ideen stehen im [Backlog](BACKLOG.md). Nach dem Komfort- und Ausbau-Update stehen **Spielprobe und Balance** im Vordergrund. Markt/Handel bleiben ausgeschlossen; weitere Komfortfunktionen werden nur nach erneuter Bewertung ergänzt.
