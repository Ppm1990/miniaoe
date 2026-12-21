'use strict';

const assert = require('assert');
const http = require('http');
const { createApp } = require('../server/server');

function get(port, path) {
  return new Promise((resolve, reject) => {
    http
      .get({ host: '127.0.0.1', port, path }, (res) => {
        let data = '';
        res.on('data', (c) => (data += c));
        res.on('end', () => resolve({ status: res.statusCode, body: data }));
      })
      .on('error', reject);
  });
}

class TestClient {
  constructor(port) {
    this.messages = [];
    this.ws = new WebSocket(`ws://127.0.0.1:${port}/ws`);
    this.ws.onmessage = (ev) => {
      try {
        this.messages.push(JSON.parse(ev.data));
      } catch (e) {}
    };
    this.open = new Promise((resolve, reject) => {
      this.ws.onopen = resolve;
      this.ws.onerror = () => reject(new Error('WebSocket Verbindungsfehler'));
    });
    this.closed = new Promise((resolve) => {
      this.ws.onclose = resolve;
    });
  }
  send(obj) {
    this.ws.send(typeof obj === 'string' ? obj : JSON.stringify(obj));
  }
  waitFor(pred, timeoutMs = 6000) {
    return new Promise((resolve, reject) => {
      const start = Date.now();
      const check = () => {
        const m = this.messages.find(pred);
        if (m) return resolve(m);
        if (Date.now() - start > timeoutMs) {
          return reject(new Error('Timeout. Letzte Nachrichten: ' + JSON.stringify(this.messages.slice(-3))));
        }
        setTimeout(check, 20);
      };
      check();
    });
  }
  close() {
    try {
      this.ws.close();
    } catch (e) {}
  }
}

async function main() {
  if (typeof WebSocket === 'undefined') {
    console.log('  übersprungen - globaler WebSocket-Client fehlt (Node >= 22 nötig)');
    return;
  }
  const app = createApp({ minPlayers: 2, tickMs: 50, heartbeatMs: 60000 });
  await new Promise((resolve) => app.server.listen(0, '127.0.0.1', resolve));
  const port = app.server.address().port;
  const clients = [];
  try {
    const home = await get(port, '/');
    assert.strictEqual(home.status, 200);
    assert(home.body.includes('<canvas'), 'index.html wird nicht ausgeliefert');
    assert(home.body.includes('Mini-AoE'));
    const health = await get(port, '/health');
    assert.strictEqual(health.status, 200);
    assert.strictEqual(health.body, 'ok');
    const notFound = await get(port, '/gibtsnicht');
    assert.strictEqual(notFound.status, 404);
    console.log('  ok - HTTP: / liefert Client, /health ok, 404 sonst');

    const c1 = new TestClient(port);
    const c2 = new TestClient(port);
    const c3 = new TestClient(port);
    clients.push(c1, c2, c3);
    await Promise.all([c1.open, c2.open, c3.open]);
    c1.send({ t: 'join', name: 'Anna' });
    c2.send({ t: 'join', name: 'Ben' });
    c3.send({ t: 'join', name: 'Clara' });
    const welcome = await c1.waitFor((m) => m.t === 'welcome');
    assert(welcome.id, 'keine Spieler-ID');
    const lobby = await c3.waitFor((m) => m.t === 'lobby' && m.players.length === 3);
    assert.strictEqual(lobby.hostId, welcome.id);
    assert.strictEqual(lobby.canStart, true);
    assert.strictEqual(lobby.minPlayers, 2);
    console.log('  ok - WebSocket-Handshake, Join, Lobby-Broadcast mit Host');

    const benId = lobby.players.find((p) => p.name === 'Ben').id;
    const claraId = lobby.players.find((p) => p.name === 'Clara').id;
    c2.send({ t: 'modifier', playerId: welcome.id, modifier: 'plus' });
    await new Promise((r) => setTimeout(r, 250));
    const afterForeignModifier = c1.messages.filter((m) => m.t === 'lobby').pop();
    assert.strictEqual(afterForeignModifier.players.find((p) => p.id === welcome.id).modifier, 'normal', 'Nicht-Host konnte Startvorräte ändern');
    c1.send({ t: 'modifier', playerId: benId, modifier: 'minus' });
    c1.send({ t: 'modifier', playerId: claraId, modifier: 'plus' });
    const modifiedLobby = await c1.waitFor(
      (m) => m.t === 'lobby' && m.players.length === 3 && m.players.find((p) => p.id === benId).modifier === 'minus' && m.players.find((p) => p.id === claraId).modifier === 'plus'
    );
    assert.strictEqual(modifiedLobby.resourceModifiers.minus.factor, 0.75);
    assert.strictEqual(modifiedLobby.resourceModifiers.plus.factor, 1.25);
    c1.send({ t: 'modifier', playerId: benId, modifier: 'cheat' });
    const modifierError = await c1.waitFor((m) => m.t === 'error' && m.msg.includes('Unbekannter'));
    assert(modifierError, 'ungültiger Modifikator wurde nicht abgelehnt');
    console.log('  ok - nur der Host vergibt Minus, Normal und Plus pro Spieler');

    c2.send({ t: 'friendly', friendly: true });
    await new Promise((r) => setTimeout(r, 250));
    const afterForeignFriendly = c1.messages.filter((m) => m.t === 'lobby').pop();
    assert.strictEqual(afterForeignFriendly.friendly, false, 'Nicht-Host konnte den freundlichen Modus aktivieren');
    c1.send({ t: 'friendly', friendly: true });
    const friendlyLobby = await c1.waitFor((m) => m.t === 'lobby' && m.friendly === true);
    assert(friendlyLobby, 'Freundlicher Modus wurde nicht im Lobby-Broadcast verbreitet');
    const friendlyMessageCount = c1.messages.length;
    c1.send({ t: 'friendly', friendly: false });
    const normalLobby = await c1.waitFor((m) => m.t === 'lobby' && m.friendly === false && c1.messages.indexOf(m) >= friendlyMessageCount);
    assert(normalLobby, 'Freundlicher Modus konnte nicht wieder deaktiviert werden');
    console.log('  ok - nur der Host schaltet den freundlichen Modus in der Lobby um');

    c2.send({ t: 'start' });
    await new Promise((r) => setTimeout(r, 250));
    assert(!c2.messages.some((m) => m.t === 'state'), 'Nicht-Host konnte das Spiel starten');
    console.log('  ok - nur der Host darf starten');

    c1.send({ t: 'alliance', action: 'invite', targetId: benId });
    const inviteLobby = await c2.waitFor((m) => m.t === 'lobby' && m.players.find((p) => p.id === benId).allianceInviteFrom === welcome.id);
    assert(inviteLobby, 'Bündnisanfrage wurde nicht verbreitet');
    c2.send({ t: 'alliance', action: 'accept' });
    const alliedLobby = await c1.waitFor(
      (m) => m.t === 'lobby' && m.players.find((p) => p.id === welcome.id).allianceId === benId && m.players.find((p) => p.id === benId).allianceId === welcome.id
    );
    assert(alliedLobby, 'gegenseitige Bündnisannahme fehlt im Lobby-Broadcast');
    console.log('  ok - Bündnisanfrage und gegenseitige Annahme über WebSocket');

    c1.send({ t: 'start' });
    const benWelcome = await c2.waitFor((m) => m.t === 'welcome');
    const state = await c2.waitFor((m) => m.t === 'state' && m.phase === 'playing');
    assert.strictEqual(state.players.length, 3);
    const benState = state.players.find((p) => p.id === benId);
    const claraState = state.players.find((p) => p.id === claraId);
    assert.strictEqual(benState.wood, 150);
    assert.strictEqual(benState.gold, 75);
    assert.strictEqual(benState.modifier, 'minus');
    assert.strictEqual(claraState.wood, 250);
    assert.strictEqual(claraState.gold, 125);
    assert.strictEqual(claraState.modifier, 'plus');
    assert.strictEqual(state.units.length, 6);
    assert(state.units.every((u) => u[1] === benWelcome.id || u[1] === welcome.id), 'fremde Einheiten im Nebel-Snapshot');
    assert(state.units.some((u) => u[1] === welcome.id), 'geteilte Sicht des Bündnisses fehlt');
    assert(!state.units.some((u) => u[1] === claraId), 'Gegner ist trotz Nebel sichtbar');
    assert.strictEqual(state.players.find((p) => p.id === welcome.id).allianceId, benId);
    assert.strictEqual(state.players.find((p) => p.id === benId).allianceName, 'Anna');
    assert(state.resources.length > 0, 'keine sichtbaren Ressourcen');
    assert(state.fog && state.fog.data.length > 0, 'Nebel fehlt im WebSocket-Snapshot');
    assert(state.players[0].upgrades && state.players[0].upgrades.tools === false, 'Upgrades fehlen im Snapshot');
    assert.strictEqual(state.players[0].stage, 1, 'Startstufe fehlt im Snapshot');
    assert.strictEqual(state.players[0].upgrades.weapons, false);
    console.log('  ok - Spielstart mit individuellen Nebel-Snapshots und geteilter Bündnis-Sicht');

    const ownState = await c1.waitFor((m) => m.t === 'state' && m.phase === 'playing');
    const myUnits = ownState.units.filter((u) => u[1] === welcome.id);
    assert(myUnits.length === 3);
    c1.send({ t: 'cmd', c: { t: 'move', ids: [myUnits[0][0]], x: 600, y: 600 } });
    await c1.waitFor((m) => m.t === 'state' && m.tick > ownState.tick + 2);
    console.log('  ok - Spielbefehl (move) wird verarbeitet und weitergetickt');

    const c4 = new TestClient(port);
    clients.push(c4);
    await c4.open;
    c4.send({ t: 'join', name: 'Dora' });
    const doraWelcome = await c4.waitFor((m) => m.t === 'welcome');
    const doraState = await c4.waitFor((m) => m.t === 'state' && m.phase === 'playing');
    const dora = doraState.players.find((p) => p.id === doraWelcome.id);
    assert(dora && dora.name === 'Dora' && dora.alive && dora.connected, 'Late-Join-Spieler fehlt im Snapshot');
    assert.deepStrictEqual([dora.wood, dora.food, dora.gold, dora.stone, dora.iron], [200, 200, 100, 100, 0]);
    assert.strictEqual(doraState.units.filter((u) => u[1] === dora.id).length, 3, 'Dorfbewohner für Late Join fehlen');
    assert(doraState.buildings.some((b) => b[1] === dora.id && b[2] === 0), 'Basis für Late Join fehlt');
    assert(doraState.resources.length > 0, 'Ressourcen für Late Join fehlen');
    const broadcastState = await c1.waitFor((m) => m.t === 'state' && m.players.some((p) => p.id === dora.id && p.name === 'Dora'));
    assert.strictEqual(broadcastState.players.length, 4, 'Bestandsspieler erhalten keinen Late-Join-Broadcast');
    console.log('  ok - Late Join mit Basis, Dorfbewohnern, Startvorräten und Broadcast');

    const claraWelcome = await c3.waitFor((m) => m.t === 'welcome');
    c3.close();
    const evState = await c1.waitFor(
      (m) => m.t === 'state' && Array.isArray(m.events) && m.events.some((e) => String(e[2]).includes('Clara') && String(e[2]).includes('offline'))
    );
    assert(evState, 'kein Offline-Event empfangen');
    const claraOffline = evState.players.find((p) => p.name === 'Clara');
    assert(claraOffline && claraOffline.alive === true && claraOffline.connected === false, 'Clara sollte in der Gnadenfrist noch leben');
    console.log('  ok - Disconnect: Gnadenfrist statt sofortigem Ausscheiden');

    const c5 = new TestClient(port);
    clients.push(c5);
    await c5.open;
    c5.send({ t: 'join', name: 'Clara' });
    const rejoinWelcome = await c5.waitFor((m) => m.t === 'welcome');
    assert.strictEqual(rejoinWelcome.id, claraWelcome.id, 'Rejoin sollte denselben Platz uebernehmen');
    const rejoinState = await c5.waitFor((m) => m.t === 'state' && m.phase === 'playing');
    const claraBack = rejoinState.players.find((p) => p.name === 'Clara');
    assert(claraBack && claraBack.connected === true, 'Clara sollte nach Rejoin wieder verbunden sein');
    console.log('  ok - Wiederbeitritt mit gleichem Namen uebernimmt den Platz');

    c2.send('das ist kein json');
    c2.send({ t: 'cmd', c: { t: 'move', ids: 'kaputt', x: 1, y: 1 } });
    c2.send({ t: 'unbekannt' });
    await new Promise((r) => setTimeout(r, 400));
    assert.strictEqual(c2.ws.readyState, 1, 'Verbindung nach ungültigen Nachrichten geschlossen');
    console.log('  ok - robuste Nachrichtenauswertung (kein Crash)');

    const bigState = c1.messages.filter((m) => m.t === 'state').pop();
    assert(bigState && bigState.units.length >= 3, 'Spielzustand bricht zusammen');
    console.log('  ok - Spiel läuft nach Störungen weiter');

    const Game = require('../server/game');
    for (let i = 0; i < 2600; i++) {
      Game.createUnit(app.game, welcome.id, 'villager', 100 + (i % 50) * 40, 100 + Math.floor(i / 50) * 40);
    }
    const hugeState = await c1.waitFor((m) => m.t === 'state' && m.units.length >= 2600, 30000);
    const hugeJson = JSON.stringify(hugeState);
    assert(hugeJson.length > 65536, 'Snapshot nicht groß genug: ' + hugeJson.length);
    console.log('  ok - große Server-Nachricht (>64KB, 64-bit Frame-Länge): ' + hugeJson.length + ' Bytes');

    c2.send({ t: 'cmd', c: { t: 'move', ids: new Array(20000).fill(999999), x: 500, y: 500 } });
    await new Promise((r) => setTimeout(r, 600));
    assert.strictEqual(c2.ws.readyState, 1, 'Verbindung nach großer Client-Nachricht geschlossen');
    console.log('  ok - große Client-Nachricht (>64KB, maskiert) wird verarbeitet');

    c2.send({ t: 'end' });
    await new Promise((r) => setTimeout(r, 250));
    assert(!c2.messages.some((m) => m.t === 'state' && m.phase === 'gameover'), 'Nicht-Host konnte das Spiel beenden');
    c1.send({ t: 'end' });
    const ended = await c2.waitFor((m) => m.t === 'state' && m.phase === 'gameover');
    assert(ended.endReason && ended.endReason.includes('Anna'), 'Host-Beenden ohne Begründung');
    console.log('  ok - nur der Host darf beenden; Ende geht mit Begründung an alle');

    const restartMessageCount = c2.messages.length;
    c1.send({ t: 'restart' });
    const lobbyAgain = await c2.waitFor((m) => m.t === 'lobby' && m.phase === 'lobby' && c2.messages.indexOf(m) >= restartMessageCount);
    assert(lobbyAgain, 'kein Lobby-Broadcast nach Neustart mitten im Spiel');
    assert.strictEqual(lobbyAgain.players.find((p) => p.name === 'Anna').allianceId, benId, 'Bündnis blieb nach Neustart nicht erhalten');
    assert.strictEqual(lobbyAgain.players.find((p) => p.name === 'Ben').allianceId, welcome.id);
    console.log('  ok - Host kann mitten im Spiel neu starten; Bündnis bleibt in der Lobby erhalten');
    const leaveMessageCount = c1.messages.length;
    c2.send({ t: 'alliance', action: 'leave' });
    const leftLobby = await c1.waitFor(
      (m) => m.t === 'lobby' && c1.messages.indexOf(m) >= leaveMessageCount && m.players.every((p) => !p.allianceId)
    );
    assert(leftLobby, 'Bündnis wurde nicht beidseitig gelöst');
    console.log('  ok - Bündnis kann in der Lobby beidseitig gelöst werden');
  } finally {
    for (const c of clients) c.close();
    app.close();
  }

  const hostApp = createApp({ minPlayers: 2, tickMs: 50, heartbeatMs: 60000, persistentWorld: true });
  await new Promise((resolve) => hostApp.server.listen(0, '127.0.0.1', resolve));
  const hostPort = hostApp.server.address().port;
  const originalHost = new TestClient(hostPort);
  const nextHost = new TestClient(hostPort);
  try {
    await Promise.all([originalHost.open, nextHost.open]);
    originalHost.send({ t: 'join', name: 'Anna' });
    nextHost.send({ t: 'join', name: 'Ben' });
    const hostLobby = await nextHost.waitFor((m) => m.t === 'lobby' && m.players.length === 2);
    const annaId = hostLobby.players.find((p) => p.name === 'Anna').id;
    originalHost.send({ t: 'start' });
    await nextHost.waitFor((m) => m.t === 'state' && m.phase === 'playing');
    originalHost.close();
    await nextHost.waitFor((m) => m.t === 'state' && m.players.some((p) => p.id === annaId && !p.connected));
    nextHost.send({ t: 'end' });
    const migratedEnd = await nextHost.waitFor((m) => m.t === 'state' && m.phase === 'gameover');
    assert(migratedEnd.endReason.includes('Ben'), 'Verbundener Spieler übernahm die Host-Rechte nicht');
    console.log('  ok - Host-Rechte wechseln bei offline bleibendem Ursprungshost zum verbundenen Spieler');
  } finally {
    originalHost.close();
    nextHost.close();
    hostApp.close();
  }

  const soloApp = createApp({ minPlayers: 2, tickMs: 50, heartbeatMs: 60000 });
  await new Promise((resolve) => soloApp.server.listen(0, '127.0.0.1', resolve));
  const soloClient = new TestClient(soloApp.server.address().port);
  try {
    await soloClient.open;
    soloClient.send({ t: 'join', name: 'Solo' });
    const soloLobby = await soloClient.waitFor((m) => m.t === 'lobby' && m.players.length === 1);
    assert.strictEqual(soloLobby.canStart, false);
    assert.strictEqual(soloLobby.canSolo, true);
    soloClient.send({ t: 'start', solo: true });
    const soloState = await soloClient.waitFor((m) => m.t === 'state' && m.phase === 'playing');
    assert.strictEqual(soloState.players.length, 1);
    assert.strictEqual(soloState.solo, true);
    const later = await soloClient.waitFor((m) => m.t === 'state' && m.tick > soloState.tick + 3);
    assert.strictEqual(later.phase, 'playing', 'Solo-Partie endete nach wenigen Ticks');
    console.log('  ok - Host startet einen Solo-Test, der nicht sofort gewinnt');
  } finally {
    soloClient.close();
    soloApp.close();
  }
}

main()
  .then(() => {
    console.log('WebSocket-/Server-Test bestanden');
    process.exit(0);
  })
  .catch((e) => {
    console.error('WebSocket-/Server-Test FEHLER:', e.message);
    process.exit(1);
  });
