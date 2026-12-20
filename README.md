# ⚔️ Mini-AoE

Ein Browser-Echtzeit-Strategiespiel für **2–6 Spieler** im gleichen WLAN oder als **Solo-Test** – stark vereinfachtes „Age of Empires“ für die Familie. Ein Server, eine HTML-Datei, keine Installation auf den Clients und keine externen npm-Pakete.

## Features

- **Multiplayer über lokales Netz**, Lobby mit Host, Start ab 2 Spielern; separater Host-Button **„Allein testen“** für eine Solo-Partie
- **Startvorräte pro Spieler**: Der Host vergibt in der Lobby **Minus (75 %)**, **Normal (100 %)** oder **Plus (125 %)**
- **Docker**: `docker compose up --build` genügt; Portainer-Repository-Deployment über `main`
- **Node.js ohne externe Pakete**, WebSocket nach RFC 6455 selbst implementiert
- **Single-File-Client** mit Canvas, ohne Build-Step und ohne externe Ressourcen
- Fünf Rohstoffe: **Holz, Nahrung, Gold, Stein und Eisen**
- **Basis und Silo als Rohstofflager**: Dorfbewohner liefern automatisch beim nächstgelegenen fertigen Lager ab
- Dorfbewohner, Schwertkämpfer, Bogenschützen, Lanzenträger, Reiter, berittene Bogenschützen, Katapulte, Rammböcke und tarnbare Ninjas
- Basis, Kaserne, Stall, Werkstatt, Silo, Pfeiltürme, Mauern, bündig baubare Tore sowie Felder, Windmühlen und Häuser
- **Erkennbare Vektorgrafiken**: Pferde mit Reiter oder Bogenschütze, Lanzenträger mit langer Lanze, Katapult mit Wurfarm, Rammbock mit Metallspitze, Zinnen-Türme sowie Häuser mit Dächern, Fenstern und Details
- **Pfeiltürme ab Stufe 2**: fertige Türme schießen automatisch auf nahe Gegner; beim Auswählen zeigt ein grüner Kreis die Reichweite
- **4200×4200-Karten** mit zufälligen Multiplayer-Startplätzen, vielen Ressourcen, breiten Waldgürteln und kleinen Durchlässen; dichter Wald blockiert und wird durch Holzsammeln gerodet
- **Wegfindung um fertige Gebäude** für Bewegung, Angriffe, Sammel- und Bauaufträge; eigene und verbündete Tore sind passierbar, gegnerische Tore bleiben Hindernisse
- **Nebel des Krieges**: unerforschtes Gelände schwarz, erkundetes abgedunkelt; verborgene Gegner werden serverseitig nicht übertragen
- **Fünf Entwicklungsstufen** von der Kaserne bis zum Königreich mit globalen Benachrichtigungen und schrittweisen Freischaltungen
- **Drei verständliche Spielstile ab Stufe 2**: Defensive, Angriff oder Masse – als große Pop-ups mit klarem Vorteil und Nachteil, einmalig kostenlos wählbar und in Stufe 4 automatisch verbessert
- **Zivilisation zum Aufbauen**: Felder liefern dauerhaft Nahrung, Windmühlen verstärken nahe Felder um 50 % und Häuser erhöhen das Einheitenlimit
- **Ninjas ab Stufe 3**: freie Platzierung nach der Ausbildung, bei Bewegung sichtbar und im Stillstand für Gegner unsichtbar
- **Verschiebbares Befehlsfeld**: einklappbar, per Griff verschiebbar und bei einer Auswahl automatisch wieder geöffnet
- **Sichtbare Ernte**: ein kurzer Ring bestätigt das Sammeln; blockierender Wald wird bei der Wegfindung umlaufen
- **Bündnisse zu zweit**: gegenseitige Anfrage in der Lobby, gemeinsame Sicht, kein Friendly Fire, passierbare Tore und gemeinsamer Sieg; bleiben nach einem Neustart erhalten
- **Einzelaufrüstungen in drei Stufen** für ausgewählte Kampfeinheiten oder Gruppen: Rüstung und Angriff gegen Gold, mit goldener Rüstung in Stufe III sowie Feuerbällen und besseren Pfeilspitzen
- **Dorf-Entwicklungen** für Tempo, Traglast, Kampfausbildung, Motivation, Waffen und Werkzeug
- **Glockenruf** holt alle Dorfbewohner zur Basis; **Linien- und Blockformationen** richten sich nach der Zielrichtung
- **Dauerhafter Katapult-Flächenbeschuss** mit Umkreiswirkung, dauerhaft sichtbarem Zielkreis, ohne Eigenbeschuss und mit explizitem Stopp
- **Bauabbruch und Abriss**: Baustellen erstatten volle Kosten, fertige Gebäude 25 %
- **Host-Kontrolle**: Partie mit 🏁 beenden oder mit ↻ neu in die Lobby starten
- **Screen Wake Lock mit HTTP-Fallback** gegen automatisches Abschalten: native API oder lokales Canvas-Video/Audio, mit 🔆/📹/🔈-Status und erneuter Aktivierung nach Tab-Wechsel
- Touch-Steuerung für iPhone/iPad, mobiles Command-Raster, ➕-Mehrfachauswahl und Kontrollgruppen
- Wiederbeitritt mit gleichem Namen innerhalb von 2 Minuten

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

Die Compose-Datei baut das Image lokal. Nach einer neuen Version **Pull and redeploy** ausführen und die Spiel-Tabs auf allen Geräten vollständig schließen und neu öffnen.

### Web-Editor

Auf dem Docker-Host, dessen Daemon Portainer verwendet:

```bash
git clone https://github.com/Ppm1990/miniaoe.git
cd miniaoe
docker build -t mini-aoe:latest .
```

Danach den Inhalt von `portainer.yml` in Portainers Web-Editor einfügen und den Stack deployen. Bei „pull access denied“ fehlt das lokale Image auf genau diesem Host.

## Steuerung

| Eingabe | Aktion |
|---|---|
| Linksklick / Tippen | Eigene Einheit oder eigenes Gebäude auswählen |
| Drag | Mehrere Einheiten per Rechteck auswählen |
| Rechtsklick / 👉 | Bewegen, sammeln, angreifen, Bauhilfe oder Sammelpunkt |
| ➕ | Mehrere Einheiten nacheinander zur Auswahl hinzufügen |
| 🔔 | Alle eigenen Dorfbewohner zur Basis holen |
| ↔️ / ▦ | Linie oder Block wählen, dann freien Zielpunkt für Formation und Richtung antippen |
| 🛡️ / ⚔️ unten | Ausgewählte Kampfeinheiten einzeln oder gruppenweise gegen Gold aufrüsten |
| Q / E / R / T / Y / U / I / O / P / K | Aktionsbuttons auslösen |
| G | Großes Menü mit allen zehn Gebäudeoptionen und Kosten |
| B | Kaserne platzieren |
| F | Katapult-Dauerbeschuss aktivieren |
| X | Aktuellen Auftrag und Dauerbeschuss stoppen |
| L | Screen Wake Lock an/aus |
| Strg+1…9 / 1…9 | Kontrollgruppe speichern / abrufen |
| Leertaste | Kamera zur eigenen Basis |
| WASD / Pfeile / Mausrad | Kamera und Zoom |
| Esc | Modus abbrechen / Auswahl aufheben |
| H / M | Hilfe / Ton |
| ↻ (Host) | Für alle neu in die Lobby starten |
| 🏁 (Host) | Aktuelle Partie für alle beenden |

**Touch:** Zwei Finger bewegen die Kamera und zoomen. Die Minimap springt bei Antippen zur Position. Lange drücken löst wie Rechtsklick einen Befehl aus. Das Layout gilt für iPhone und alle iPad-Größen; mit **🏗️ / G** öffnet ein großes Menü alle Gebäude statt sie in einer langen Leiste suchen zu müssen.

## Spielregeln und Entwicklung

1. Jeder startet in **Stufe 1** mit Basis, 3 Dorfbewohnern und 200 Holz / 200 Nahrung / 100 Gold / 100 Stein / 0 Eisen. Zusätzliche Ressourcen gibt es nur auf der Karte.
2. Dorfbewohner sammeln, roden Wald und bauen. Sie liefern bei der **nächstgelegenen fertigen Basis oder dem nächstgelegenen Silo** ab.
3. **Stufe 1** bietet die Kaserne mit Schwertkämpfern, Bogenschützen und Lanzenträgern sowie Felder und Häuser. Lanzenträger verursachen Bonusschaden gegen Berittene.
4. **Stufe 2 – Gehöft** schaltet Stall, Silo, Pfeilturm, Windmühle, berittene Bogenschützen, den kostenlosen Spielstil, Werkzeug, Schnelle Füße und Größere Körbe frei.
5. **Stufe 3 – Werkstadt** schaltet Werkstatt, Katapulte, Ninjas, Mauern, Tore, Kampfausbildung und Einzelaufrüstungen der Stufe II frei.
6. **Stufe 4 – Burg** schaltet Rammböcke, Motivation, Waffen und die automatische Verbesserung des gewählten Spielstils frei.
7. **Stufe 5 – Königreich** schaltet Einzelaufrüstungen der Stufe III und goldene Rüstungen frei.
8. Stufenaufstiege und globale Upgrades werden in der Basis gekauft. Alle Spieler erhalten eine Meldung wie „🎉 Hans ist jetzt in Stufe 2 (Gehöft) weiterentwickelt!“.
9. Stehende Einheiten und fertige Türme greifen Feinde in Reichweite automatisch an. Türme verschießen Pfeile; beim Auswählen erscheint ihr Reichweitenkreis. Katapulte feuern nach 🎯 **dauerhaft auf den Zielpunkt**, zeigen einen Zielkreis und feuern bis ⏹ oder ein neuer Befehl kommt.
10. Wer seine Basis verliert, scheidet aus. Der letzte Spieler **oder das letzte Bündnis** mit einer Basis gewinnt; bei einem Bündnis gewinnt auch ein bereits ausgeschiedener Partner gemeinsam. Der Host kann die Partie jederzeit beenden.
11. **Allein testen** startet mit genau einem Spieler in der Kartenmitte. Die Solo-Partie endet nicht sofort als Sieg; der Host kann sie wie jede andere Partie beenden oder neu starten.

### Startvorräte in der Lobby

Der Host wählt für jeden Spieler einzeln **Minus**, **Normal** oder **Plus**. Die Auswahl wird an alle übertragen, ist nur in der Lobby änderbar und bleibt nach einem Neustart in der Lobby erhalten. Neue Spieler starten standardmäßig auf **Normal**.

| Auswahl | Holz | Nahrung | Gold | Stein | Eisen |
|---|---:|---:|---:|---:|---:|
| Minus (75 %) | 150 | 150 | 75 | 75 | 0 |
| Normal (100 %) | 200 | 200 | 100 | 100 | 0 |
| Plus (125 %) | 250 | 250 | 125 | 125 | 0 |

### Zivilisation: Feld, Windmühle und Haus

Diese drei Gebäude erweitern das Bauen bewusst ohne zusätzliche Untermenüs oder eine neue Rohstoffart:

| Gebäude | Stufe und Kosten | Wirkung |
|---|---|---|
| 🌾 **Feld** | Stufe 1 · 30 Holz · 6 s · 200 HP | Mit Dorfbewohnern rechtsklicken: Sie ernten wiederholt 80 Nahrung pro Wachstumszyklus und liefern automatisch ab. Nur der Besitzer kann ernten; das Feld ist begehbar und kann abgerissen werden. |
| 🌬️ **Windmühle** | Stufe 2 · 120 Holz + 40 Stein · 12 s · 500 HP | Felder im Umkreis von 220 ernten **50 % schneller**. Der grüne Kreis erscheint bei Auswahl; mehrere Windmühlen stapeln den Bonus nicht. |
| 🏠 **Haus** | Stufe 1 · 40 Holz · 7 s · 400 HP | **+5 Einheitenlimit** pro fertigem Haus, zusammen maximal **+50**. Oben zeigt 👥 aktuelle Einheiten und Limit. |

### Spielstile: Qualität oder Quantität

Ab Entwicklungsstufe 2 wählst du in deiner fertigen Basis **einmal kostenlos** einen Spielstil. Drei große Buttons erklären jeweils Vorteil und Nachteil; danach erscheint nur noch eine kurze Statuszeile. In Entwicklungsstufe 4 verbessert sich die Wahl automatisch auf Spielstil-Stufe II; wer erst dann wählt, startet direkt mit Stufe II. Alle Wirkungen gelten für **Einheiten**, nicht für Gebäude.

| Spielstil | Stufe I | Stufe II ab Entwicklungsstufe 4 | Nachteil |
|---|---|---|---|
| 🛡️ **Defensive – Qualität** | +20 % maximale Lebensenergie | +35 % maximale Lebensenergie | −10 % Schaden |
| ⚔️ **Angriff – Qualität** | +20 % Schaden | +35 % Schaden | −10 % maximale Lebensenergie |
| 👥 **Masse – Quantität** | 25 % kürzere Ausbildungszeit, +15 Einheitenlimit | 45 % kürzere Ausbildungszeit, +30 Einheitenlimit | −10 % maximale Lebensenergie |

### Bündnisse

- In der Lobby fragst du einen freien Spieler an; **beide müssen zustimmen**. Ein Spieler kann nur ein Bündnis mit genau einem anderen Spieler haben. Zum Start wird mindestens ein Gegner oder ein anderes Bündnis benötigt.
- Verbündete teilen ihre Sicht, können sich weder direkt noch automatisch oder durch Flächenschaden angreifen und können die Tore des Partners passieren.
- **Rohstoffe, Einheiten und Gebäude bleiben jeweils eigen.** Es gibt keine gemeinsame Steuerung oder Ressourcenkasse.
- Das letzte überlebende Bündnis gewinnt gemeinsam. Bündnisse bleiben nach einem Neustart in der Lobby erhalten und können dort von jedem Partner über **„Bündnis lösen“** beendet werden; der Spielstil wird für die neue Partie zurückgesetzt.

### Stufen- und Upgrade-Kosten

| Entwicklung | Kosten | Freischaltung/Wirkung |
|---|---|---|
| Stufe 2 – Gehöft | 250 Nahrung + 200 Holz + 120 Gold + 80 Stein | Stall, Silo, Turm, Windmühle, Spielstil, Werkzeug, Schnelle Füße, Größere Körbe |
| Stufe 3 – Werkstadt | 350 Nahrung + 300 Holz + 180 Gold + 140 Stein + 60 Eisen | Werkstatt, Katapulte, Ninjas, Mauern, Tore, Kampfausbildung, Einzel-II |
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
- **Freischaltung:** Stufe I ab Entwicklungsstufe 1, Stufe II ab 3, Stufe III ab 5.

| Einheiten | Rüstung I / II / III | Angriff I / II / III |
|---|---|---|
| Schwertkämpfer, Bogenschütze, Lanzenträger | 20 / 40 / 80 Gold | 25 / 50 / 100 Gold |
| Reiter, berittener Bogenschütze | 30 / 60 / 120 Gold | 38 / 75 / 150 Gold |
| Katapult, Rammbock | 45 / 90 / 180 Gold | 56 / 113 / 225 Gold |

## Balance-Übersicht

| Einheit/Gebäude | Kosten | Zeit | HP | Schaden | Reichweite | Tempo |
|---|---|---|---|---|---|---|
| Dorfbewohner | 50 Nahrung | 7 s | 50 | 2 | Nahkampf | 62 |
| Schwertkämpfer | 50 Nahrung + 25 Gold | 9 s | 90 | 9 | Nahkampf | 78 |
| Bogenschütze | 40 Nahrung + 35 Holz | 9 s | 60 | 6 | 150 | 72 |
| Lanzenträger | 50 Nahrung + 40 Holz | 10 s | 80 | 7 / 21 gegen Berittene | 25 | 70 |
| Reiter | 60 Nahrung + 40 Gold | 11 s | 120 | 12 | Nahkampf | 105 |
| Berittener Bogenschütze (ab Stufe 2) | 70 Nahrung + 50 Holz + 60 Gold | 13 s | 90 | 7 | 165 | 110 |
| Katapult (ab Stufe 3) | 80 Holz + 60 Stein + 50 Gold + 30 Eisen | 16 s | 150 | 25 im Umkreis / 60 gegen Gebäude | 220 + 55 Umkreis | 40 |
| Rammbock (ab Stufe 4) | 100 Holz + 40 Stein + 40 Gold + 60 Eisen | 20 s | 220 | 12 / 100 gegen Gebäude | Nahkampf | 32 |
| Ninja (ab Stufe 3) | 60 Nahrung + 50 Gold | 11 s | 70 | 12 | Nahkampf | 96 |
| Kaserne (Stufe 1) | 175 Holz | 12 s | 700 | – | – | – |
| Mauer (ab Stufe 3) | 10 Stein | 3 s | 350 | – | – | – |
| Tor (ab Stufe 3) | 15 Stein + 10 Holz | 4 s | 500 | – | – | – |
| Stall (ab Stufe 2) | 150 Holz + 50 Stein | 14 s | 800 | – | – | – |
| Werkstatt (ab Stufe 3) | 200 Holz + 80 Stein + 50 Eisen | 16 s | 800 | – | – | – |
| Silo (ab Stufe 2) | 120 Holz + 40 Stein | 10 s | 500 | – | – | – |
| Turm (ab Stufe 2) | 100 Holz + 80 Stein | 12 s | 650 | 8 pro Pfeil | 190 | – |
| Feld (Stufe 1) | 30 Holz | 6 s | 200 | – | – | – |
| Windmühle (ab Stufe 2) | 120 Holz + 40 Stein | 12 s | 500 | – | 220 Feld-Umkreis | – |
| Haus (Stufe 1) | 40 Holz | 7 s | 400 | – | – | – |

- Sammelrate: 6/s, Traglast 20 pro Trip (+10 mit „Größere Körbe“)
- Baum: 240 Holz · dichter Wald: 600 Holz · Beeren: 300 Nahrung · Gold: 300 · Stein: 300 · Eisen: 360 · Feld: erneuerbare 80 Nahrung pro Zyklus
- Rund 1100–1300 Ressourcenvorkommen auf der 4200×4200-Karte, darunter etwa 630–690 dichte Waldfelder; abhängig von Spielerzahl und Zufall
- Grundlimit: 60 Einheiten pro Spieler (Masse: +15 bzw. +30, Häuser: zusammen maximal +50), max. 5 Ausbildungsaufträge pro Gebäude
- Turm: 8 Schaden alle 1,3 s bei 190 Reichweite; nur fertig gebaute Türme feuern
- Alle Werte stehen zentral in `server/config.js`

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

Getestet werden unter anderem alle drei Spielstile mit Pop-up und Stufenverbesserung, Bündnisanfragen, Friendly-Fire-Schutz, gemeinsame Sicht und Team-Siege, Ninja-Platzierung und Tarnung, erneuerbare Felder mit Besitzer-Schutz und Abriss, Windmühlen-Bonus ohne Stapelung, Haus-Limits bis +50, Turmbau und automatische Turm-Pfeilangriffe, Startmodifikatoren und Host-Rechte, Ressourcen und Silo-Abgabe, Traglast und Dorf-Upgrades, fünf Entwicklungsstufen, Einzelupgrades in drei Stufen und gemischte Gruppen, Feuerbälle, Glockenruf, Linien-/Blockformationen, dauerhafte Beschussziele, 4200er-Karten mit zufälligen Startplätzen, Waldblockade/Rodung, Gebäude-Umgehung und Tore, Bau-Warteschlangen und Abriss, Solo-Start ohne Sofortsieg, Nebel-Snapshots, Host-Beenden, Disconnect/Rejoin, große WebSocket-Frames sowie Client-Syntax, Definitionsabgleich, Upgrade- und Formationsbuttons, Feld-Rechtsklick, alle zehn Gebäude im Baumenü und den HTTP-Wake-Lock-Fallback.

## Bewusste Vereinfachungen

- Nebel und Sicht verwenden ein 70er-Raster; Zuschauer sehen nach dem Ausscheiden die ganze Karte.
- Gebäude und blockierender dichter Wald werden über ein 40er-Raster umlaufen; eine lokale Ausweichbewegung hilft zusätzlich an Bäumen. Das ist bewusst kein feines Pfadfinding für jede Einheit in Echtzeit. Eigene und verbündete Tore sind passierbar.
- Formationen nutzen die Richtung Gruppenmittelpunkt → Zielpunkt; eine separate zwei-Klick-Richtungsauswahl gibt es nicht.
- Wake Lock und Fallback hängen von Browser, Betriebssystem und Systemeinstellungen ab; der native Wake Lock benötigt einen sicheren Kontext.
- Eine Partie pro Server; Verbindungsverlust hat 2 Minuten Gnadenfrist.
- Grafik besteht aus leichtgewichtigen Canvas-Vektoren, nicht aus externen Sprites.

## Weitere Planung

Die priorisierten, kinderfreundlichen Erweiterungen und bewusst ausgenommenen Themen stehen im [Backlog](BACKLOG.md). **Gebäude reparieren** ist der nächste geplante Schritt. Markt/Handel und Änderungen am Solo-/Mehrspieler-Komfort sind nicht geplant.
