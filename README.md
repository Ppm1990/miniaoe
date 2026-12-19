# ⚔️ Mini-AoE

Ein Browser-Echtzeit-Strategiespiel für **2–6 Spieler** im gleichen WLAN – stark vereinfachtes „Age of Empires“ für die Familie (getestet mit Kindern ab 7). Ein Server, eine HTML-Datei, keine Installation auf den Clients: Browser auf, Adresse eintippen, spielen.

## Features

- **Multiplayer über lokales Netz (WLAN)**, 3–6 Spieler gleichzeitig (Start schon ab 2 zum Testen)
- **Komplett in Docker**: `docker compose up` genügt
- **Server: Node.js ohne externe npm-Pakete** – HTTP und WebSocket (RFC 6455) sind selbst implementiert
- **Client: eine einzige HTML-Datei** mit Canvas, kein Build-Step, keine externen Ressourcen (läuft offline)
- Lobby mit Host, der das Spiel startet; nach der Runde startet der Host eine neue Runde
- Ressourcen sammeln (Holz 🌲, Nahrung 🫐, Gold 🪙) und zur Basis bringen
- Einheiten: Dorfbewohner (sammelt & baut), Schwertkämpfer, Bogenschütze
- Gebäude: Basis (bildet Dorfbewohner aus), Kaserne (bildet Soldaten aus, von Dorfbewohnern gebaut)
- Echtzeit-Kämpfe: stehende Einheiten greifen Feinde in Reichweite **automatisch** an
- Sieger ist, wer als Letzter noch eine Basis hat; Besiegte können als Zuschauer weiterspielen
- Minimap, Auswahl per Drag-Rechteck, Sammelpunkte, Baustellen-Vorschau, Soundeffekte (abschaltbar)
- **Touch-Steuerung für iPad/Tablets**: Tippen = auswählen, Finger ziehen = Rechteck-Auswahl, **langes Drücken = Rechtsklick-Befehl**, Zwei-Finger-Kamera und Pinch-Zoom
- **Neustart & Wiederbeitritt**: Der Host kann mit **↻** oben jederzeit neu starten (mit Rückfrage, alle zurück in die Lobby); nach Verbindungsverlust/Reload einfach **denselben Namen** eingeben – **2 Minuten Gnadenfrist**, dann scheidet der Spieler aus
- **👉 Befehls-Modus**: Button oben ersetzt die rechte Maustaste komplett (ein Befehl pro Aktivierung) – dadurch funktionieren Sammeln/Angreifen auch auf Touch-Geräten ohne langes Drücken; graue Buttons zeigen fehlenden Ressourcen an
- **📋 Bau-Warteschlange**: Dorfbewohner merken sich mehrere Bauaufträge (z. B. 5 Mauern) und bauen sie nacheinander ab; Bewegungs-, Sammel- und Angriffsbefehle brechen die Warteschlange ab
- **🧱 Mauern, Tore + Stein**: neuer Rohstoff **Stein** (graue Felsen 🪨), **Mauersegmente** (10 Stein, 350 HP) blockieren alle Einheiten, **Tore** (15 Stein + 10 Holz, 500 HP) lassen nur eigene Einheiten durch – eigene Einheiten routieren bei Bewegungsbefehlen automatisch zum nächsten Tor, wenn eine Mauer im Weg steht
- **🐴 Stall & 🔨 Werkstatt**: **Reiter** im Stall (schnell, 120 HP, Nahkampf) und **Katapulte** in der Werkstatt (langsam, Reichweite 220, Bonuseschaden gegen Gebäude und Mauern)
- **🔧🛡️ Upgrades in der Basis**: Werkzeug (+50% Sammelrate) und Rüstung (+25% HP für alle eigenen Einheiten), einmalig erforschbar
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
| **Rechtsklick auf Baum/Beeren/Gold** | Dorfbewohner sammeln (Soldaten bewegen sich dorthin) |
| **Rechtsklick auf Gegner** | Angreifen (Einheit oder Gebäude) |
| **Rechtsklick auf eigene Baustelle** | Dorfbewohner helfen beim Bau |
| **Rechtsklick mit Gebäude ausgewählt** | Sammelpunkt für neue Einheiten setzen |
| **WASD / Pfeiltasten** | Kamera bewegen (Mittelklick-Drag geht auch) |
| **Mausrad** | Zoom |
| **Leertaste** | Kamera zur eigenen Basis |
| **Q / E / R / T / Y** | Buttons unten auslösen (Ausbilden, Bauen, Aufwerten) · **B** = Kaserne bauen |
| **Strg+1…9 / 1…9** | **Kontrollgruppen**: Strg+Zahl speichert die Auswahl, Zahl ruft die Gruppe ab (Touch: 💾 + Zahl in der Gruppen-Leiste) |
| **Esc** | Platzierung abbrechen / Auswahl aufheben |
| **H** | Hilfe einblenden |
| **M** | Ton an/aus |
| **Touch (iPad/Tablet)** | **Tippen** = auswählen · **Finger ziehen** = Rechteck-Auswahl · **Lange drücken (½ s)** = Befehl wie Rechtsklick (bewegen / sammeln / angreifen / Sammelpunkt / Bauhilfe) · **Zwei Finger ziehen** = Kamera · **Pinch** = Zoom · **Minimap antippen** = Kamera springt dorthin · Beim Bauen: Button antippen, dann auf die Karte tippen, „✕ Abbrechen“ bricht ab |
| **👉 Befehls-Modus** | Ersetzt die rechte Maustaste (wichtig auf Touch): **👉 oben antippen**, dann Ziel antippen – Boden = bewegen · Ressource = sammeln · Gegner = angreifen · eigenes Gebäude = Sammelpunkt. Führt genau einen Befehl aus und schaltet sich danach aus |
| **↻ (nur Host)** | Spiel **jederzeit** neu starten (mit Rückfrage) – alle Spieler gehen zurück in die Lobby |
| **Wiederbeitritt** | Nach Reload/Verbindungsverlust Seite neu laden und **denselben Namen** eingeben – Platz wird zurückgegeben (2 Min. Gnadenfrist) |

## Spielregeln

1. Jeder startet mit einer **Basis**, **3 Dorfbewohnern** und 200 Holz / 200 Nahrung / 100 Gold / 100 Stein.
2. **Dorfbewohner** sammeln Ressourcen und bringen sie zur Basis (rechtsklicken auf eine Ressource). Sie bauen auch die Kaserne.
3. Die **Basis** bildet Dorfbewohner aus, die **Kaserne** Schwertkämpfer und Bogenschütze (jeweils über die Buttons unten, wenn das Gebäude ausgewählt ist).
4. **Kämpfe** laufen in Echtzeit: Stehende Einheiten greifen feindliche Einheiten und Gebäude in Reichweite automatisch an. Per Rechtsklick kann man Ziele auch explizit angreifen.
5. **Wer seine Basis verliert, scheidet aus** (alle seine Einheiten und Gebäude verschwinden). Wer zuletzt noch eine Basis hat, **gewinnt**.
6. Ausgeschiedene Spieler schauen als Zuschauer zu; der Host kann danach eine neue Runde starten.

## Balance-Übersicht

| Einheit/Gebäude | Kosten | Zeit | HP | Schaden | Reichweite | Tempo |
|---|---|---|---|---|---|---|
| Dorfbewohner | 50 Nahrung | 7 s | 50 | 2 | Nahkampf | 62 |
| Schwertkämpfer | 50 Nahrung + 25 Gold | 9 s | 90 | 9 | Nahkampf | 78 |
| Bogenschütze | 40 Nahrung + 35 Holz | 9 s | 60 | 6 | 150 (Fernkampf) | 72 |
| Reiter (Stall) | 60 Nahrung + 40 Gold | 11 s | 120 | 12 | Nahkampf | 105 |
| Katapult (Werkstatt) | 80 Holz + 60 Stein + 50 Gold | 16 s | 150 | 10 (+50 gegen Gebäude) | 220 (Fernkampf) | 40 |
| Kaserne (Bau) | 175 Holz | 12 s (1 Dorfbewohner) | 700 | – | – | – |
| Mauer (Segment) | 10 Stein | 3 s (1 Dorfbewohner) | 350 | – | – | – |
| Tor | 15 Stein + 10 Holz | 4 s (1 Dorfbewohner) | 500 | – | – | – |
| Stall | 150 Holz + 50 Stein | 14 s | 800 | – | – | – |
| Werkstatt | 200 Holz + 80 Stein | 16 s | 800 | – | – | – |
| Basis | – | – | 1500 | – | – | – |

**Upgrades in der Basis** (einmalig pro Spieler): 🔧 Werkzeug = 100 Holz + 50 Stein (+50% Sammelrate) · 🛡️ Rüstung = 80 Gold + 60 Stein (+25% HP für alle eigenen Einheiten, auch künftige)

- Sammelrate: 5/s, Traglast 10 pro Trip; Baum = 120 Holz, Beerenstrauch = 150 Nahrung, Goldmine = 150 Gold, Felsen = 150 Stein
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

Getestet werden u. a.: Ressourcen sammeln, Ausbilden mit Kostenabzug, Kasernenbau, automatische Angriffe, Basis-Zerstörung → Ausscheiden → Sieger, Disconnect-Handling, WebSocket-Handshake und Frames (inkl. >64-KB-Nachrichten in beide Richtungen), robuste Behandlung ungültiger Nachrichten und die Syntax des Client-Codes.

## Konfiguration

| Einstellung | Wo | Standard |
|---|---|---|
| Port | Umgebungsvariable `PORT` | `3000` |
| Min. Spieler zum Starten | `MIN_PLAYERS` | `2` (Ziel: 3–6) |
| Max. Spieler | `server/config.js` (`maxPlayers`) | `6` |
| Kartengröße | `server/config.js` (`mapSize`) | `2800` |
| Alle Balance-Werte | `server/config.js` | siehe Tabelle oben |
| Gnadenfrist für Wiederbeitritt | `server/config.js` (`rejoinGraceMs`) | `120000` (2 Minuten) |

## Bewusste Vereinfachungen

- **Kein Nebel des Krieges** – alle sehen die ganze Karte (für Kinder übersichtlicher)
- **Kein Pfadfinding** – Bäume blockieren nicht, Gebäude werden umschoben; Mauern blockieren alle Einheiten, Tore nur Gegner – eigene Einheiten routieren bei Bewegungsbefehlen automatisch über das nächste Tor (einfache Wegpunkt-Logik)
- **Eine Partie pro Server** – ein Familien-Spiel gleichzeitig
- **Verbindungsverlust**: 2 Minuten Gnadenfrist zum Wiederbeitritt mit gleichem Namen (Einheiten und Basis bleiben stehen), danach scheidet der Spieler aus
- **Basis zerstörtern = raus** – es gibt keinen Basis-Neubau
- Start schon ab **2 Spielern** möglich (zum Testen zu zweit); ausgewogen sind vor allem 3, 4 und 6 Spieler
- Touch-Steuerung ist vorhanden (Tippen, langes Drücken, Zwei-Finger-Gesten) – auf sehr kleinen Displays bleibt Maus/Tastatur komfortabler

## Ideen für Erweiterungen

Nebel des Krieges, Bauernhöfe & weitere Ressourcen, Aufwertungen in der Kaserne, Mauern, Bots zum Auffüllen, mehrere gleichzeitige Partien (Räume), Reconnect mit Sitzplatz, Touch-Steuerung für Tablets, eigene Karten im Editor.
