# ⚔️ Mini-AoE

Ein Browser-Echtzeit-Strategiespiel für **2–6 Spieler** im gleichen WLAN – stark vereinfachtes „Age of Empires“ für die Familie (getestet mit Kindern ab 7). Ein Server, eine HTML-Datei, keine Installation auf den Clients: Browser auf, Adresse eintippen, spielen.

## Features

- **Multiplayer über lokales Netz (WLAN)**, 3–6 Spieler gleichzeitig (Start schon ab 2 zum Testen)
- **Komplett in Docker**: `docker compose up` genügt
- **Server: Node.js ohne externe npm-Pakete** – HTTP und WebSocket (RFC 6455) sind selbst implementiert
- **Client: eine einzige HTML-Datei** mit Canvas, kein Build-Step, keine externen Ressourcen (läuft offline)
- Lobby mit Host, der das Spiel startet; nach der Runde startet der Host eine neue Runde
- Ressourcen sammeln (Holz 🌲, Nahrung 🫐, Gold 🪙, Stein 🪨, Eisen ⚙️) und zur Basis bringen
- Einheiten: Dorfbewohner, Schwertkämpfer, Bogenschütze, Reiter und Katapulte
- Gebäude: Basis, Kaserne, Stall, Werkstatt, Mauern und Tore
- Echtzeit-Kämpfe: stehende Einheiten greifen Feinde in Reichweite **automatisch** an
- Sieger ist, wer als Letzter noch eine Basis hat; Besiegte können als Zuschauer weiterspielen
- Minimap, Auswahl per Drag-Rechteck, Sammelpunkte, Baustellen-Vorschau, Soundeffekte (abschaltbar)
- **Touch-Steuerung für iPhone & iPad**: Tippen = auswählen, **➕ = Mehrfachauswahl durch antippen**, Finger ziehen = Rechteck-Auswahl, **langes Drücken = Rechtsklick-Befehl**, Zwei-Finger-Kamera und Pinch-Zoom; alle Aktionsbuttons stehen auf schmalen Displays in einem eigenen Raster
- **Neustart & Wiederbeitritt**: Der Host kann mit **↻** oben jederzeit neu starten (mit Rückfrage, alle zurück in die Lobby); nach Verbindungsverlust/Reload einfach **denselben Namen** eingeben – **2 Minuten Gnadenfrist**, dann scheidet der Spieler aus
- **👉 Befehls-Modus**: Button oben ersetzt die rechte Maustaste komplett (ein Befehl pro Aktivierung) – dadurch funktionieren Sammeln/Angreifen auch auf Touch-Geräten ohne langes Drücken; graue Buttons zeigen fehlenden Ressourcen an
- **📋 Bau-Warteschlange**: Dorfbewohner merken sich mehrere Bauaufträge (z. B. 5 Mauern) und bauen sie nacheinander ab; Bewegungs-, Sammel- und Angriffsbefehle brechen die Warteschlange ab
- **🧱 Mauern, Tore + Stein**: neuer Rohstoff **Stein** (graue Felsen 🪨), **Mauersegmente** (10 Stein, 350 HP) blockieren alle Einheiten, **Tore** (15 Stein + 10 Holz, 500 HP) lassen nur eigene Einheiten durch – eigene Einheiten routieren bei Bewegungsbefehlen automatisch zum nächsten Tor, wenn eine Mauer im Weg steht
- **🐴 Stall & 🔨 Werkstatt**: **Reiter** im Stall (schnell, 120 HP, Nahkampf) und **Katapulte** in der Werkstatt (Reichweite 220, Bonusschaden gegen Gebäude)
- **🎯 Katapult-Flächenbeschuss**: Katapult auswählen, 🎯 oder F drücken und einen beliebigen sichtbaren Punkt oder eine Gegnergruppe antippen; ein Schuss mit 55 Umkreis, ohne Eigenbeschuss
- **⚙️ Eisen & 🌲 dichter Wald**: Eisen wird für Werkstatt, Katapulte und Rüstung benötigt; dichter Wald blockiert alle Einheiten und wird durch Holzsammeln gerodet
- **🌫️ Nebel des Krieges**: Unerforschte Gebiete sind schwarz, erkundete abgedunkelt; Gegner und Ressourcen werden serverseitig nur im aktuellen Sichtbereich übertragen
- **🔧🛡️ Teure Upgrades in der Basis**: Werkzeug (+50% Sammelrate) und Rüstung (+25% HP für alle eigenen Einheiten), einmalig erforschbar
- **💾 Kontrollgruppen**: Strg+1…9 speichert die Auswahl, 1…9 ruft sie ab; auf Touch eine Gruppen-Leiste (💾 + Zahl = speichern, Zahl = abrufen). Button-Hotkeys liegen auf Q/E/R/T/Y

## Schnellstart

### Mit Docker (empfohlen)

```bash
docker compose up --build
```

Danach im Browser öffnen:

- Auf dem Server-Rechner: **http://localhost:3000**
- Auf allen anderen Geräten im gleichen WLAN: **http://&lt;IP-des-Servers&gt;:3000**

Die IP des Servers findet man z. B. mit `hostname -I` (Linux) oder `ipconfig` (Windows). Die Windows-Firewall muss Port 3000 ggf. freigeben (beim ersten Start nachfragen → „Zulassen“).

### Ohne Docker

Voraussetzung: Node.js ≥ 18.

```bash
node server/server.js        # oder: npm start
# Port ändern: PORT=8080 node server/server.js
```

## Portainer

**Variante A – Web-Editor (Stack-YAML einfügen):**

1. Auf dem Docker-Host – also der Maschine, deren Docker-Daemon Portainer verwaltet – das Image einmal bauen:
   ```bash
   git clone https://github.com/Ppm1990/miniaoe.git
   cd miniaoe
   git checkout vibe/miniaoe-b3efa4   # bis der PR gemergt ist; danach reicht main
   docker build -t mini-aoe:latest .
   docker images | grep mini-aoe      # Kontrolle: mini-aoe:latest muss auftauchen
   ```
2. In Portainer: **Stacks → Add stack → Web editor**, Namen vergeben (z. B. `miniaoe`), den Inhalt von [`portainer.yml`](portainer.yml) einfügen → **Deploy the stack**. Die Datei setzt `pull_policy: never`, damit Portainer das lokale Image verwendet und nicht versucht, aus einer Registry zu ziehen.
3. Das Spiel läuft danach auf Port **3000** des Hosts (im WLAN über `http://<Host-IP>:3000` erreichbar).

**Fehler „pull access denied for mini-aoe“:** Das Image existiert nicht auf dem Docker-Host. Schritt 1 auf genau der Maschine nachholen, deren Docker Portainer verwaltet (bei Remote-/Edge-Agents auf dem Agent-Host), dann den Stack erneut deployen.

**Variante B – Repository (Portainer klont und baut selbst):**

In Portainer: **Stacks → Add stack → Repository** → Git-URL `https://github.com/Ppm1990/miniaoe.git`, Branch `main` (nach dem Merge des PR) bzw. `vibe/miniaoe-b3efa4`, Compose-Pfad `docker-compose.yml` → **Deploy**. Diese Variante nutzt das `build: .` aus der normalen `docker-compose.yml`; eine vorherige Image-Erstellung entfällt.

## Steuerung

| Eingabe | Aktion |
|---|---|
| **Linksklick** | Einheit oder eigenes Gebäude auswählen |
| **Linksklick + Drag** | Mehrere eigene Einheiten per Rechteck auswählen (Shift = hinzufügen) |
| **Rechtsklick auf Boden** | Ausgewählte Einheiten bewegen |
| **Rechtsklick auf eine Ressource** | Dorfbewohner sammeln (Soldaten bewegen sich dorthin) |
| **Rechtsklick auf Gegner** | Angreifen (Einheit oder Gebäude) |
| **Rechtsklick auf eigene Baustelle** | Dorfbewohner helfen beim Bau |
| **Rechtsklick mit Gebäude ausgewählt** | Sammelpunkt für neue Einheiten setzen |
| **WASD / Pfeiltasten** | Kamera bewegen (Mittelklick-Drag geht auch) |
| **Mausrad** | Zoom |
| **Leertaste** | Kamera zur eigenen Basis |
| **Q / E / R / T / Y** | Buttons unten auslösen (Ausbilden, Bauen, Aufwerten) · **B** = Kaserne bauen · **F** = Katapult-Flächenbeschuss |
| **Strg+1…9 / 1…9** | **Kontrollgruppen**: Strg+Zahl speichert die Auswahl, Zahl ruft die Gruppe ab (Touch: 💾 + Zahl in der Gruppen-Leiste) |
| **Esc** | Platzierung abbrechen / Auswahl aufheben |
| **H** | Hilfe einblenden |
| **M** | Ton an/aus |
| **Touch (iPhone/iPad)** | **Tippen** = auswählen · **➕** = mehrere Einheiten nacheinander auswählen · **Finger ziehen** = Rechteck-Auswahl · **Lange drücken (½ s)** = Befehl wie Rechtsklick · **Zwei Finger** = Kamera/Pinch · **Minimap antippen** = Kamera springt dorthin · Aktionsbuttons unten im Raster · Beim Bauen: Button antippen, dann Kartenpunkt |
| **👉 Befehls-Modus** | Ersetzt die rechte Maustaste (wichtig auf Touch): **👉 oben antippen**, dann Ziel antippen – Boden = bewegen · Ressource = sammeln · Gegner = angreifen · eigenes Gebäude = Sammelpunkt. Führt genau einen Befehl aus und schaltet sich danach aus |
| **➕ Auswahl-Modus** | Aktivieren und eigene Einheiten nacheinander antippen; erneut ➕ beendet den Modus |
| **🎯 / F** | Mit Katapult ausgewählt: Flächenbeschuss aktivieren, dann sichtbaren Zielpunkt oder Gegner antippen; genau ein Schuss mit Umkreiswirkung |
| **↻ (nur Host)** | Spiel **jederzeit** neu starten (mit Rückfrage) – alle Spieler gehen zurück in die Lobby |
| **Wiederbeitritt** | Nach Reload/Verbindungsverlust Seite neu laden und **denselben Namen** eingeben – Platz wird zurückgegeben (2 Min. Gnadenfrist) |

## Spielregeln

1. Jeder startet mit einer **Basis**, **3 Dorfbewohnern** und 200 Holz / 200 Nahrung / 100 Gold / 100 Stein / 0 Eisen.
2. **Dorfbewohner** sammeln Ressourcen, roden dichten Wald und bauen Gebäude.
3. Die **Basis** bildet Dorfbewohner aus, die **Kaserne** Schwertkämpfer und Bogenschütze, der **Stall** Reiter und die **Werkstatt** Katapulte.
4. **Kämpfe** laufen in Echtzeit: Stehende Einheiten greifen sichtbare Feinde in Reichweite automatisch an. Katapulte können zusätzlich per 🎯 auf einen Zielpunkt feuern.
5. **Nebel des Krieges:** Zu Beginn ist nur die eigene Startumgebung sichtbar. Erkundetes Gelände bleibt abgedunkelt bekannt; Gegner sind nur im aktuellen Sichtbereich sichtbar.
6. **Dichter Wald** blockiert alle Einheiten. Dorfbewohner entfernen ihn durch Holzsammeln; danach ist der Weg frei.
7. **Wer seine Basis verliert, scheidet aus.** Wer zuletzt noch eine Basis hat, **gewinnt**.
8. Ausgeschiedene Spieler schauen als Zuschauer mit freier Sicht zu; der Host kann danach eine neue Runde starten.

## Balance-Übersicht

| Einheit/Gebäude | Kosten | Zeit | HP | Schaden | Reichweite | Tempo |
|---|---|---|---|---|---|---|
| Dorfbewohner | 50 Nahrung | 7 s | 50 | 2 | Nahkampf | 62 |
| Schwertkämpfer | 50 Nahrung + 25 Gold | 9 s | 90 | 9 | Nahkampf | 78 |
| Bogenschütze | 40 Nahrung + 35 Holz | 9 s | 60 | 6 | 150 (Fernkampf) | 72 |
| Reiter (Stall) | 60 Nahrung + 40 Gold | 11 s | 120 | 12 | Nahkampf | 105 |
| Katapult (Werkstatt) | 80 Holz + 60 Stein + 50 Gold + 30 Eisen | 16 s | 150 | 25 im Umkreis / 60 gegen Gebäude | 220 + 55 Umkreis | 40 |
| Kaserne (Bau) | 175 Holz | 12 s (1 Dorfbewohner) | 700 | – | – | – |
| Mauer (Segment) | 10 Stein | 3 s (1 Dorfbewohner) | 350 | – | – | – |
| Tor | 15 Stein + 10 Holz | 4 s (1 Dorfbewohner) | 500 | – | – | – |
| Stall | 150 Holz + 50 Stein | 14 s | 800 | – | – | – |
| Werkstatt | 200 Holz + 80 Stein + 50 Eisen | 16 s | 800 | – | – | – |
| Basis | – | – | 1500 | – | – | – |

**Upgrades in der Basis** (einmalig pro Spieler): 🔧 Werkzeug = 250 Holz + 150 Stein + 100 Gold (+50% Sammelrate) · 🛡️ Rüstung = 250 Gold + 200 Stein + 150 Eisen (+25% HP für alle eigenen Einheiten, auch künftige)

- Sammelrate: 5/s, Traglast 10 pro Trip; Baum = 120 Holz, dichter Wald = 300 Holz, Beerenstrauch = 150 Nahrung, Goldmine = 150 Gold, Felsen = 150 Stein, Eisenvorkommen = 180 Eisen
- Max. 60 Einheiten pro Spieler, max. 5 Aufträge pro Gebäude-Warteschlange
- Alle Werte lassen sich zentral in `server/config.js` anpassen

## Projektstruktur

```
├── docker-compose.yml      # ein Service, Port 3000
├── portainer.yml           # Stack-Definition für Portainer (Web-Editor)
├── Dockerfile              # node:22-alpine, keine npm-Install nötig
├── package.json            # nur Metadaten + Start-/Test-Skripte (zero dependencies)
├── server/
│   ├── server.js           # HTTP-Server, WebSocket-Upgrade, Lobby, Spielschleife
│   ├── websocket.js        # WebSocket-Protokoll (RFC 6455) von Hand implementiert
│   ├── game.js             # Spielsimulation: Einheiten, Kampf, Ressourcen, Gebäude, Sieg
│   ├── mapgen.js           # Kartengenerator (spiegelsymmetrische Startbereiche + umkämpfte Mitte)
│   ├── config.js           # alle Balance-Werte und Einstellungen
│   └── util.js             # Mathematik-/Zufalls-Helfer
├── public/
│   └── index.html          # der komplette Client (HTML + CSS + JS in einer Datei)
└── test/
    ├── simtest.js          # Simulationstests (Sammeln, Bauen, Kampf, Sieg, …)
    ├── wstest.js           # End-to-End: HTTP + echter WebSocket-Client gegen den Server
    ├── clientcheck.js      # Syntax-Check des Client-JavaScripts
    └── run.js              # führt alle Suiten aus
```

## Tests

```bash
npm test        # oder: node test/run.js
```

Getestet werden u. a.: alle Ressourcen inklusive Eisen, das Roden von Wald und die Waldblockade, Bau-Warteschlangen, Ausbilden mit Kostenabzug, automatische Angriffe, Katapult-Flächenbeschuss, teure Upgrades, serverseitige Sichtbarkeit und erkundetes Gelände, Basis-Zerstörung → Ausscheiden → Sieger, Disconnect-Handling, individuelle WebSocket-Snapshots, große Frames und die Client-Syntax inklusive mobilem Raster.

## Konfiguration

| Einstellung | Wo | Standard |
|---|---|---|
| Port | Umgebungsvariable `PORT` | `3000` |
| Min. Spieler zum Starten | `MIN_PLAYERS` | `2` (Ziel: 3–6) |
| Max. Spieler | `server/config.js` (`maxPlayers`) | `6` |
| Kartengröße | `server/config.js` (`mapSize`) | `2800` |
| Alle Balance-Werte | `server/config.js` | siehe Tabelle oben |
| Gnadenfrist für Wiederbeitritt | `server/config.js` (`rejoinGraceMs`) | `120000` (2 Minuten) |
| Nebel des Krieges | `server/config.js` (`fogEnabled`, `fogCellSize`) | an, 70er-Raster |

## Bewusste Vereinfachungen

- **Vereinfachter Nebel** – 70er-Sichtraster; erkundetes Gelände bleibt bekannt, aber Gegner, Gebäude und Ressourcen werden nur im aktuellen Sichtbereich angezeigt. Zuschauer sehen nach dem Ausscheiden die ganze Karte.
- **Kein vollständiges Pfadfinding** – normale Bäume sind passierbar, dichter Wald und Mauern blockieren; Einheiten können an Hindernissen warten. Eigene Einheiten routieren bei Bewegungsbefehlen einfach über das nächste eigene Tor.
- **Eine Partie pro Server** – ein Familien-Spiel gleichzeitig
- **Verbindungsverlust**: 2 Minuten Gnadenfrist zum Wiederbeitritt mit gleichem Namen (Einheiten und Basis bleiben stehen), danach scheidet der Spieler aus
- **Basis zerstört = raus** – es gibt keinen Basis-Neubau
- Start schon ab **2 Spielern** möglich (zum Testen zu zweit); ausgewogen sind vor allem 3, 4 und 6 Spieler
- Touch-Steuerung mit Raster und ➕-Mehrfachauswahl ist für iPhone/iPad optimiert; auf sehr kleinen Displays bleibt weniger Kartenfläche übrig

## Ideen für Erweiterungen

Reparatur an Gebäuden, Bauernhöfe und ein Populationslimit, Teams, Bots zum Auffüllen, mehrere gleichzeitige Partien (Räume), Speicherstände/Replays und ein eigener Karteneditor.
