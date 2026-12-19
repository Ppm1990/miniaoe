'use strict';

const assert = require('assert');
const Game = require('../server/game');
const CONFIG = require('../server/config');

function makeGame(playerCount, overrides = {}) {
  const game = Game.createGame({ ...CONFIG, minPlayers: 2, ...overrides });
  for (let i = 0; i < playerCount; i++) {
    const res = Game.joinGame(game, 'P' + (i + 1));
    assert(!res.error, res.error);
  }
  return game;
}

function run(game, seconds) {
  const dt = CONFIG.tickMs / 1000;
  const steps = Math.round(seconds / dt);
  for (let i = 0; i < steps; i++) Game.tick(game, dt);
}

function players(game) {
  return [...game.players.values()];
}

function unitsOf(game, ownerId) {
  return [...game.units.values()].filter((u) => u.owner === ownerId);
}

let failures = 0;
function test(name, fn) {
  try {
    fn();
    console.log('  ok - ' + name);
  } catch (e) {
    failures++;
    console.error('  FAIL - ' + name);
    console.error('    ' + e.message);
  }
}

test('Lobby: 3 Spieler beitreten und Host startet', () => {
  const game = makeGame(3);
  assert.strictEqual(game.phase, 'lobby');
  assert.strictEqual(game.players.size, 3);
  const err = Game.startGame(game);
  assert.strictEqual(err, null);
  assert.strictEqual(game.phase, 'playing');
  for (const p of players(game)) {
    assert(p.baseId, 'Basis fehlt');
    assert.strictEqual(p.wood, 200);
    assert.strictEqual(p.food, 200);
    assert.strictEqual(p.gold, 100);
    assert.strictEqual(unitsOf(game, p.id).length, 3);
  }
  assert(game.resources.size > 40, 'zu wenige Ressourcen: ' + game.resources.size);
});

test('Start mit zu wenigen Spielern wird abgelehnt', () => {
  const game = makeGame(2, { minPlayers: 3 });
  const err = Game.startGame(game);
  assert(err && err.includes('Mindestens'), 'erwartete Ablehnung, bekam: ' + err);
  assert.strictEqual(game.phase, 'lobby');
});

test('Lobby ist auf max. 6 Spieler begrenzt', () => {
  const game = makeGame(6);
  const res = Game.joinGame(game, 'Gast');
  assert(res.error && res.error.includes('voll'), 'erwartete Voll-Meldung');
});

test('Sammeln: Dorfbewohner bringt Holz zur Basis', () => {
  const game = makeGame(2);
  Game.startGame(game);
  const p1 = players(game)[0];
  const villager = unitsOf(game, p1.id)[0];
  const tree = [...game.resources.values()]
    .filter((r) => r.type === 'tree')
    .sort((a, b) => (a.x - villager.x) ** 2 + (a.y - villager.y) ** 2 - ((b.x - villager.x) ** 2 + (b.y - villager.y) ** 2))[0];
  const err = Game.handleCommand(game, p1.id, { t: 'gather', ids: [villager.id], resourceId: tree.id });
  assert.strictEqual(err, null);
  const woodBefore = p1.wood;
  run(game, 60);
  assert(p1.wood > woodBefore, `Holz wurde nicht gesammelt (${woodBefore} -> ${p1.wood})`);
});

test('Sammeln: Beeren liefern Nahrung', () => {
  const game = makeGame(2);
  Game.startGame(game);
  const p1 = players(game)[0];
  const villager = unitsOf(game, p1.id)[0];
  const berry = [...game.resources.values()]
    .filter((r) => r.type === 'berry')
    .sort((a, b) => (a.x - villager.x) ** 2 + (a.y - villager.y) ** 2 - ((b.x - villager.x) ** 2 + (b.y - villager.y) ** 2))[0];
  Game.handleCommand(game, p1.id, { t: 'gather', ids: [villager.id], resourceId: berry.id });
  const foodBefore = p1.food;
  run(game, 60);
  assert(p1.food > foodBefore, `Nahrung wurde nicht gesammelt (${foodBefore} -> ${p1.food})`);
});

test('Bewegen: Einheit erreicht ihr Ziel', () => {
  const game = makeGame(2);
  Game.startGame(game);
  const p1 = players(game)[0];
  const v = unitsOf(game, p1.id)[0];
  const tx = Math.max(30, Math.min(game.mapSize - 30, v.x + 300));
  const ty = Math.max(30, Math.min(game.mapSize - 30, v.y + 200));
  const err = Game.handleCommand(game, p1.id, { t: 'move', ids: [v.id], x: tx, y: ty });
  assert.strictEqual(err, null);
  run(game, 15);
  const d = Math.hypot(v.x - tx, v.y - ty);
  assert(d < 30, 'Einheit nicht am Ziel, Distanz: ' + d.toFixed(1));
});

test('Ausbilden: Basis produziert Dorfbewohner und zieht Kosten ab', () => {
  const game = makeGame(2);
  Game.startGame(game);
  const p1 = players(game)[0];
  const base = game.buildings.get(p1.baseId);
  const before = unitsOf(game, p1.id).length;
  const err = Game.handleCommand(game, p1.id, { t: 'train', buildingId: base.id, unitType: 'villager' });
  assert.strictEqual(err, null);
  assert.strictEqual(p1.food, 150);
  run(game, 10);
  assert.strictEqual(unitsOf(game, p1.id).length, before + 1);
});

test('Ausbilden ohne Ressourcen wird abgelehnt', () => {
  const game = makeGame(2);
  Game.startGame(game);
  const p1 = players(game)[0];
  p1.food = 0;
  const base = game.buildings.get(p1.baseId);
  const err = Game.handleCommand(game, p1.id, { t: 'train', buildingId: base.id, unitType: 'villager' });
  assert(err && err.includes('Nicht genug'), 'erwartete Kosten-Fehler, bekam: ' + err);
});

test('Bauen: Kaserne entsteht und bildet Soldaten aus', () => {
  const game = makeGame(2);
  Game.startGame(game);
  const p1 = players(game)[0];
  const villager = unitsOf(game, p1.id)[0];
  const base = game.buildings.get(p1.baseId);
  let placed = false;
  for (let dx = 130; dx <= 500 && !placed; dx += 40) {
    for (const dy of [0, 130, -130, 220, -220]) {
      const err = Game.handleCommand(game, p1.id, {
        t: 'build',
        ids: [villager.id],
        buildingType: 'barracks',
        x: base.x + dx,
        y: base.y + dy,
      });
      if (!err) {
        placed = true;
        break;
      }
    }
  }
  assert(placed, 'kein gueltiger Bauplatz gefunden');
  assert.strictEqual(p1.wood, 25);
  run(game, 40);
  const barracks = [...game.buildings.values()].find((b) => b.owner === p1.id && b.type === 'barracks');
  assert(barracks, 'Kaserne fehlt');
  assert(barracks.complete, 'Kaserne nicht fertig gebaut');
  p1.food = 500;
  p1.gold = 500;
  p1.wood = 500;
  const err2 = Game.handleCommand(game, p1.id, { t: 'train', buildingId: barracks.id, unitType: 'swordsman' });
  assert.strictEqual(err2, null);
  run(game, 12);
  assert(unitsOf(game, p1.id).some((u) => u.type === 'swordsman'), 'Schwertkaempfer fehlt');
});

test('Fremde Befehle werden abgelehnt', () => {
  const game = makeGame(2);
  Game.startGame(game);
  const [p1, p2] = players(game);
  const foreignUnit = unitsOf(game, p2.id)[0];
  const err = Game.handleCommand(game, p1.id, { t: 'move', ids: [foreignUnit.id], x: 100, y: 100 });
  assert(err, 'fremde Einheit wurde akzeptiert');
});

test('Kampf: Basis wird zerstoert, Spieler scheidet aus, Sieger steht fest', () => {
  const game = makeGame(2);
  Game.startGame(game);
  const [p1, p2] = players(game);
  const base2 = game.buildings.get(p2.baseId);
  const sw = Game.createUnit(game, p1.id, 'swordsman', base2.x + 130, base2.y);
  const err = Game.handleCommand(game, p1.id, { t: 'attack', ids: [sw.id], targetId: base2.id });
  assert.strictEqual(err, null);
  const hpBefore = base2.hp;
  run(game, 6);
  assert(base2.hp < hpBefore, 'Basis nimmt keinen Schaden');
  base2.hp = 5;
  run(game, 4);
  assert(!game.buildings.has(base2.id), 'Basis nicht zerstoert');
  assert.strictEqual(p2.alive, false);
  assert.strictEqual(unitsOf(game, p2.id).length, 0);
  assert.strictEqual(game.phase, 'gameover');
  assert(game.winner && game.winner.id === p1.id, 'falscher Sieger');
});

test('Automatischer Angriff: idle Soldat greift nahen Feind an', () => {
  const game = makeGame(2);
  Game.startGame(game);
  const [p1, p2] = players(game);
  const v2 = unitsOf(game, p2.id)[0];
  const sw = Game.createUnit(game, p1.id, 'swordsman', v2.x + 50, v2.y);
  const hpBefore = v2.hp;
  run(game, 8);
  assert(v2.hp < hpBefore || !game.units.has(v2.id), 'kein automatischer Angriff erfolgt');
  assert(sw.order.type === 'attack' || sw.order.type === 'idle' || sw.order.type === 'move');
});

test('Disconnect: Gnadenfrist statt sofortigem Ausscheiden', () => {
  const game = makeGame(3);
  Game.startGame(game);
  const p2 = players(game)[1];
  Game.playerDisconnected(game, p2.id);
  assert.strictEqual(p2.alive, true);
  assert.strictEqual(p2.connected, false);
  assert.strictEqual(unitsOf(game, p2.id).length, 3);
  assert.strictEqual(game.phase, 'playing');
  assert(game.events.some((e) => String(e[2]).includes('offline')));
});

test('Wiederbeitritt mit gleichem Namen uebernimmt den Platz', () => {
  const game = makeGame(2);
  Game.startGame(game);
  const p2 = players(game)[1];
  Game.playerDisconnected(game, p2.id);
  const res = Game.joinGame(game, 'P2');
  assert(!res.error, res.error);
  assert.strictEqual(res.player.id, p2.id);
  assert.strictEqual(res.player.connected, true);
  assert.strictEqual(game.players.size, 2);
});

test('Join waehrend des Spiels mit fremdem Namen wird abgelehnt', () => {
  const game = makeGame(2);
  Game.startGame(game);
  const res = Game.joinGame(game, 'Fremder');
  assert(res.error && res.error.includes('läuft'), 'erwartete Ablehnung, bekam: ' + JSON.stringify(res));
});

test('Nach Ablauf der Gnadenfrist scheidet der Spieler aus', () => {
  const game = makeGame(3);
  Game.startGame(game);
  const p2 = players(game)[1];
  Game.playerDisconnected(game, p2.id);
  p2.disconnectedAt = Date.now() - 999999;
  run(game, 1);
  assert.strictEqual(p2.alive, false);
  assert.strictEqual(unitsOf(game, p2.id).length, 0);
  assert.strictEqual(game.phase, 'playing');
});

test('Neustart mitten im Spiel setzt auf Lobby zurueck', () => {
  const game = makeGame(2);
  Game.startGame(game);
  run(game, 2);
  Game.resetToLobby(game);
  assert.strictEqual(game.phase, 'lobby');
  assert.strictEqual(game.units.size, 0);
  const err = Game.startGame(game);
  assert.strictEqual(err, null);
  assert.strictEqual(game.phase, 'playing');
});

test('Neustart: resetToLobby raeumt auf', () => {
  const game = makeGame(2);
  Game.startGame(game);
  run(game, 5);
  Game.resetToLobby(game);
  assert.strictEqual(game.phase, 'lobby');
  assert.strictEqual(game.units.size, 0);
  assert.strictEqual(game.buildings.size, 0);
  assert.strictEqual(game.resources.size, 0);
  for (const p of players(game)) assert.strictEqual(p.alive, true);
  const err = Game.startGame(game);
  assert.strictEqual(err, null);
  assert.strictEqual(game.phase, 'playing');
});

test('Snapshot: kompakt, JSON-serialisierbar, vollstaendig', () => {
  const game = makeGame(3);
  Game.startGame(game);
  run(game, 2);
  const snap = Game.buildSnapshot(game);
  const json = JSON.stringify(snap);
  const back = JSON.parse(json);
  assert.strictEqual(back.phase, 'playing');
  assert.strictEqual(back.players.length, 3);
  assert.strictEqual(back.units.length, 9);
  assert(Array.isArray(back.units[0]));
  assert.strictEqual(back.units[0].length, 9);
  assert.strictEqual(back.buildings.length, 3);
  assert(back.resources.length > 40);
  assert.strictEqual(back.tick, snap.tick);
  assert(json.length < 200000, 'Snapshot zu gross: ' + json.length);
});

if (failures > 0) {
  console.error(failures + ' Simulationstest(s) fehlgeschlagen');
  process.exit(1);
}
console.log('Alle Simulationstests bestanden');
