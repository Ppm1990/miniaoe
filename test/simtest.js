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

function fillResources(p) {
  p.wood = 2000;
  p.food = 2000;
  p.gold = 2000;
  p.stone = 2000;
  p.iron = 2000;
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
    assert.strictEqual(p.stone, 100);
    assert.strictEqual(p.iron, 0);
    assert.strictEqual(p.stage, 1);
    assert.strictEqual(p.upgrades.weapons, false);
    assert.strictEqual(unitsOf(game, p.id).length, 3);
  }
  assert(game.resources.size > 40, 'zu wenige Ressourcen: ' + game.resources.size);
});

test('Ressourcen: ergiebige Karte und große Traglast bei unverändertem Start', () => {
  const game = makeGame(2);
  assert.strictEqual(game.config.unitTypes.villager.gatherRate, 6);
  assert.strictEqual(game.config.unitTypes.villager.carryCapacity, 20);
  assert.strictEqual(game.config.resourceTypes.tree.amount, 240);
  assert.strictEqual(game.config.resourceTypes.forest.amount, 600);
  assert.strictEqual(game.config.resourceTypes.gold.amount, 300);
  assert.strictEqual(game.config.resourceTypes.iron.amount, 360);
  Game.startGame(game);
  const p1 = players(game)[0];
  assert.strictEqual(p1.wood, 200);
  assert.strictEqual(p1.food, 200);
  assert.strictEqual(p1.gold, 100);
  assert.strictEqual(p1.stone, 100);
  assert.strictEqual(p1.iron, 0);
});

test('Start mit zu wenigen Spielern wird abgelehnt', () => {
  const game = makeGame(2, { minPlayers: 3 });
  const err = Game.startGame(game);
  assert(err && err.includes('Mindestens'), 'erwartete Ablehnung, bekam: ' + err);
  assert.strictEqual(game.phase, 'lobby');
});

test('Solo: Allein testen startet in der Mitte ohne Sofortsieg', () => {
  const game = makeGame(1);
  const normalErr = Game.startGame(game);
  assert(normalErr && normalErr.includes('Mindestens'), 'normaler Mehrspieler-Start sollte weiter abgelehnt werden');
  assert.strictEqual(Game.startGame(game, { solo: true }), null);
  assert.strictEqual(game.solo, true);
  const p = players(game)[0];
  const base = game.buildings.get(p.baseId);
  assert.strictEqual(base.x, 1400);
  assert.strictEqual(base.y, 1400);
  run(game, 2);
  assert.strictEqual(game.phase, 'playing', 'Solo-Partie endete sofort');
  assert.strictEqual(game.winner, null);
  assert.strictEqual(unitsOf(game, p.id).length, 3);
  assert.strictEqual(Game.buildSnapshot(game, p.id).solo, true);
  Game.resetToLobby(game);
  assert.strictEqual(game.solo, false);
});

test('Solo-Option mit mehreren Spielern wird abgelehnt', () => {
  const game = makeGame(2);
  const err = Game.startGame(game, { solo: true });
  assert(err && err.includes('genau einem'), 'unerwartete Meldung: ' + err);
  assert.strictEqual(game.phase, 'lobby');
  assert.strictEqual(Game.startGame(game), null, 'normaler Mehrspieler-Start wurde blockiert');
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

function buildWallAt(game, p, villager, base) {
  for (let dx = 200; dx <= 500; dx += 40) {
    for (const dy of [0, 60, -60]) {
      const err = Game.handleCommand(game, p.id, { t: 'build', ids: [villager.id], buildingType: 'wall', x: base.x + dx, y: base.y + dy });
      if (!err) return { x: base.x + dx, y: base.y + dy };
    }
  }
  return null;
}

test('Stein sammeln: Dorfbewohner bringt Stein zur Basis', () => {
  const game = makeGame(2);
  Game.startGame(game);
  const p1 = players(game)[0];
  assert.strictEqual(p1.stone, 100);
  const villager = unitsOf(game, p1.id)[0];
  const stone = [...game.resources.values()]
    .filter((r) => r.type === 'stone')
    .sort((a, b) => (a.x - villager.x) ** 2 + (a.y - villager.y) ** 2 - ((b.x - villager.x) ** 2 + (b.y - villager.y) ** 2))[0];
  assert(stone, 'kein Stein-Felsen auf der Karte');
  const err = Game.handleCommand(game, p1.id, { t: 'gather', ids: [villager.id], resourceId: stone.id });
  assert.strictEqual(err, null);
  const before = p1.stone;
  run(game, 60);
  assert(p1.stone > before, `Stein wurde nicht gesammelt (${before} -> ${p1.stone})`);
});

test('Mauer: kostet Stein und wird fertig gebaut', () => {
  const game = makeGame(2);
  Game.startGame(game);
  const p1 = players(game)[0];
  const villager = unitsOf(game, p1.id)[0];
  const base = game.buildings.get(p1.baseId);
  const pos = buildWallAt(game, p1, villager, base);
  assert(pos, 'kein Mauernplatz gefunden');
  assert.strictEqual(p1.stone, 90);
  run(game, 15);
  const wall = [...game.buildings.values()].find((b) => b.owner === p1.id && b.type === 'wall');
  assert(wall && wall.complete, 'Mauer nicht fertig gebaut');
});

test('Mauer: Gegner umlaufen sie statt stehen zu bleiben', () => {
  const game = makeGame(2);
  Game.startGame(game);
  const [p1, p2] = players(game);
  const villager = unitsOf(game, p1.id)[0];
  const base = game.buildings.get(p1.baseId);
  const pos = buildWallAt(game, p1, villager, base);
  assert(pos, 'kein Mauernplatz gefunden');
  run(game, 15);
  const wall = [...game.buildings.values()].find((b) => b.owner === p1.id && b.type === 'wall');
  assert(wall && wall.complete, 'Mauer nicht fertig gebaut');
  for (const u of unitsOf(game, p1.id)) game.units.delete(u.id);
  const enemy = Game.createUnit(game, p2.id, 'swordsman', wall.x - 90, wall.y);
  Game.handleCommand(game, p2.id, { t: 'move', ids: [enemy.id], x: wall.x + 90, y: wall.y });
  run(game, 10);
  assert(enemy.x > wall.x + 15, 'Gegner ist nicht um die Mauer herumgelaufen: x=' + enemy.x.toFixed(1));
});

function placeWalls(game, p, villager, base, count, type = 'wall') {
  let placed = 0;
  for (let i = 0; i < 16 && placed < count; i++) {
    const x = base.x + 200 + (i % 8) * 50;
    const y = base.y + (Math.floor(i / 8) === 0 ? -40 : 40);
    const err = Game.handleCommand(game, p.id, { t: 'build', ids: [villager.id], buildingType: type, x, y });
    if (!err) placed++;
  }
  return placed;
}

test('Bau-Warteschlange: Dorfbewohner bauen mehrere Mauern nacheinander ab', () => {
  const game = makeGame(2);
  Game.startGame(game);
  const p1 = players(game)[0];
  const villager = unitsOf(game, p1.id)[0];
  const base = game.buildings.get(p1.baseId);
  const placed = placeWalls(game, p1, villager, base, 3);
  assert(placed >= 2, 'zu wenige Mauern platziert: ' + placed);
  assert.strictEqual(p1.stone, 100 - placed * 10);
  assert.strictEqual(villager.buildQueue.length + 1, placed, 'Warteschlange unvollständig');
  run(game, 90);
  const walls = [...game.buildings.values()].filter((b) => b.owner === p1.id && b.type === 'wall' && b.complete);
  assert.strictEqual(walls.length, placed, `nur ${walls.length}/${placed} Mauern fertig gebaut`);
  assert.strictEqual(villager.buildQueue.length, 0);
});

test('Bewegungsbefehl bricht die Bau-Warteschlange ab', () => {
  const game = makeGame(2);
  Game.startGame(game);
  const p1 = players(game)[0];
  const villager = unitsOf(game, p1.id)[0];
  const base = game.buildings.get(p1.baseId);
  const placed = placeWalls(game, p1, villager, base, 2);
  assert(placed >= 1);
  Game.handleCommand(game, p1.id, { t: 'move', ids: [villager.id], x: base.x, y: base.y + 150 });
  assert.strictEqual(villager.buildQueue.length, 0);
  assert.strictEqual(villager.order.type, 'move');
});

test('Tor: eigene Einheiten passieren direkt', () => {
  const game = makeGame(2);
  Game.startGame(game);
  game.resources.clear();
  const p1 = players(game)[0];
  Game.createBuilding(game, p1.id, 'gate', 1400, 1400, true);
  for (const u of unitsOf(game, p1.id)) game.units.delete(u.id);
  const own = Game.createUnit(game, p1.id, 'swordsman', 1400, 1300);
  Game.handleCommand(game, p1.id, { t: 'move', ids: [own.id], x: 1400, y: 1500 });
  run(game, 8);
  assert(own.y > 1420, 'eigene Einheit kam nicht durchs Tor: y=' + own.y.toFixed(1));
});

test('Tor: Gegner umlaufen das geschlossene Tor', () => {
  const game = makeGame(2);
  Game.startGame(game);
  game.resources.clear();
  const [p1, p2] = players(game);
  Game.createBuilding(game, p1.id, 'gate', 1400, 1400, true);
  for (const u of unitsOf(game, p1.id)) game.units.delete(u.id);
  const enemy = Game.createUnit(game, p2.id, 'swordsman', 1500, 1400);
  Game.handleCommand(game, p2.id, { t: 'move', ids: [enemy.id], x: 1300, y: 1400 });
  run(game, 10);
  assert(enemy.x < 1380, 'Gegner ist nicht um das Tor herumgelaufen: x=' + enemy.x.toFixed(1));
});

test('Tor-Routing: eigene Einheit umgeht Mauer über das nahe Tor', () => {
  const game = makeGame(2);
  Game.startGame(game);
  game.resources.clear();
  const p1 = players(game)[0];
  Game.createBuilding(game, p1.id, 'wall', 1360, 1400, true);
  Game.createBuilding(game, p1.id, 'wall', 1400, 1400, true);
  Game.createBuilding(game, p1.id, 'wall', 1440, 1400, true);
  Game.createBuilding(game, p1.id, 'gate', 1480, 1400, true);
  for (const u of unitsOf(game, p1.id)) game.units.delete(u.id);
  const own = Game.createUnit(game, p1.id, 'swordsman', 1400, 1300);
  Game.handleCommand(game, p1.id, { t: 'move', ids: [own.id], x: 1400, y: 1500 });
  run(game, 25);
  assert(own.y > 1420, 'Einheit hat die Mauerlinie nicht überwunden: y=' + own.y.toFixed(1));
});

test('Mauer: eigene Einheit umgeht die Linie auch ohne Tor', () => {
  const game = makeGame(2);
  Game.startGame(game);
  game.resources.clear();
  const p1 = players(game)[0];
  Game.createBuilding(game, p1.id, 'wall', 1360, 1400, true);
  Game.createBuilding(game, p1.id, 'wall', 1400, 1400, true);
  Game.createBuilding(game, p1.id, 'wall', 1440, 1400, true);
  for (const u of unitsOf(game, p1.id)) game.units.delete(u.id);
  const own = Game.createUnit(game, p1.id, 'swordsman', 1400, 1300);
  Game.handleCommand(game, p1.id, { t: 'move', ids: [own.id], x: 1400, y: 1500 });
  run(game, 15);
  assert(own.y > 1420, 'Einheit ist nicht um die Mauerlinie herumgelaufen: y=' + own.y.toFixed(1));
});

test('Tor: bündige Platzierung an einer Mauer ist erlaubt', () => {
  const game = makeGame(2);
  Game.startGame(game);
  game.resources.clear();
  const p1 = players(game)[0];
  const villager = unitsOf(game, p1.id)[0];
  const wall = Game.createBuilding(game, p1.id, 'wall', 1400, 1400, true);
  const overlap = Game.handleCommand(game, p1.id, { t: 'build', ids: [villager.id], buildingType: 'gate', x: 1430, y: 1400 });
  assert(overlap && overlap.includes('Gebäude'), 'überlappendes Tor wurde nicht abgelehnt');
  const err = Game.handleCommand(game, p1.id, { t: 'build', ids: [villager.id], buildingType: 'gate', x: 1440, y: 1400 });
  assert.strictEqual(err, null);
  const gate = [...game.buildings.values()].find((b) => b.type === 'gate');
  assert(gate, 'Tor-Baustelle fehlt');
  assert.strictEqual(wall.x + wall.w / 2, gate.x - gate.w / 2, 'Mauer und Tor berühren sich nicht bündig');
  assert.strictEqual(p1.stone, 85);
  assert.strictEqual(p1.wood, 190);
});

test('Stall und Werkstatt: bauen, Reiter, berittene Bogenschützen und Katapulte ausbilden', () => {
  const game = makeGame(2);
  Game.startGame(game);
  const p1 = players(game)[0];
  p1.stage = 2;
  p1.wood = 1000;
  p1.stone = 1000;
  p1.food = 1000;
  p1.gold = 1000;
  p1.iron = 1000;
  const villager = unitsOf(game, p1.id)[0];
  const base = game.buildings.get(p1.baseId);
  const place = (type) => {
    for (const dy of [150, 230, -150, -230]) {
      for (let d = 200; d <= 600; d += 60) {
        const err = Game.handleCommand(game, p1.id, { t: 'build', ids: [villager.id], buildingType: type, x: base.x + d, y: base.y + dy });
        if (!err) return true;
      }
    }
    return false;
  };
  assert(place('stable'), 'Stall nicht platzierbar');
  assert(place('workshop'), 'Werkstatt nicht platzierbar');
  run(game, 60);
  const stable = [...game.buildings.values()].find((b) => b.owner === p1.id && b.type === 'stable');
  const workshop = [...game.buildings.values()].find((b) => b.owner === p1.id && b.type === 'workshop');
  assert(stable && stable.complete, 'Stall nicht fertig');
  assert(workshop && workshop.complete, 'Werkstatt nicht fertig');
  assert.strictEqual(Game.handleCommand(game, p1.id, { t: 'train', buildingId: stable.id, unitType: 'cavalry' }), null);
  assert.strictEqual(Game.handleCommand(game, p1.id, { t: 'train', buildingId: stable.id, unitType: 'horseArcher' }), null);
  assert.strictEqual(Game.handleCommand(game, p1.id, { t: 'train', buildingId: workshop.id, unitType: 'catapult' }), null);
  run(game, 40);
  assert(unitsOf(game, p1.id).some((u) => u.type === 'cavalry'), 'Reiter fehlt');
  assert(unitsOf(game, p1.id).some((u) => u.type === 'horseArcher'), 'Berittener Bogenschütze fehlt');
  assert(unitsOf(game, p1.id).some((u) => u.type === 'catapult'), 'Katapult fehlt');
});

test('Kaserne: Lanzenträger ausbilden', () => {
  const game = makeGame(2);
  Game.startGame(game);
  const p1 = players(game)[0];
  fillResources(p1);
  const barracks = Game.createBuilding(game, p1.id, 'barracks', 1400, 1400, true);
  assert.strictEqual(Game.handleCommand(game, p1.id, { t: 'train', buildingId: barracks.id, unitType: 'spearman' }), null);
  run(game, 11);
  assert(unitsOf(game, p1.id).some((u) => u.type === 'spearman'), 'Lanzenträger fehlt');
});

test('Lanzenträger: Bonusschaden gegen beide berittenen Einheiten', () => {
  const game = makeGame(2);
  Game.startGame(game);
  game.resources.clear();
  const [p1, p2] = players(game);
  for (const u of [...game.units.values()]) game.units.delete(u.id);
  const cavalry = Game.createUnit(game, p2.id, 'cavalry', 1400, 1400);
  const horseArcher = Game.createUnit(game, p2.id, 'horseArcher', 1500, 1400);
  const swordsman = Game.createUnit(game, p2.id, 'swordsman', 1600, 1400);
  for (const target of [cavalry, horseArcher, swordsman]) target.retargetIn = 999;
  const spears = [
    Game.createUnit(game, p1.id, 'spearman', 1400, 1370),
    Game.createUnit(game, p1.id, 'spearman', 1500, 1370),
    Game.createUnit(game, p1.id, 'spearman', 1600, 1370),
  ];
  for (let i = 0; i < spears.length; i++) {
    const target = [cavalry, horseArcher, swordsman][i];
    assert.strictEqual(Game.handleCommand(game, p1.id, { t: 'attack', ids: [spears[i].id], targetId: target.id }), null);
  }
  run(game, 0.2);
  assert.strictEqual(cavalry.hp, 99, 'Reiter erhielt nicht 21 Schaden: ' + cavalry.hp);
  assert.strictEqual(horseArcher.hp, 69, 'Berittener Bogenschütze erhielt nicht 21 Schaden: ' + horseArcher.hp);
  assert.strictEqual(swordsman.hp, 83, 'Schwertkämpfer erhielt unerwarteten Reiterbonus: ' + swordsman.hp);
});

test('Katapult: Bonus schaden gegen Gebäude, Schwertkämpfer ohne Bonus', () => {
  const game = makeGame(2);
  Game.startGame(game);
  game.resources.clear();
  const [p1, p2] = players(game);
  const wall = Game.createBuilding(game, p1.id, 'wall', 1400, 1400, true);
  const cat = Game.createUnit(game, p2.id, 'catapult', 1400, 1250);
  Game.handleCommand(game, p2.id, { t: 'attack', ids: [cat.id], targetId: wall.id });
  run(game, 4);
  assert(wall.hp <= 350 - 60, 'Katapult schaden zu niedrig: ' + wall.hp);
  const wall2 = Game.createBuilding(game, p1.id, 'wall', 1500, 1400, true);
  const sw = Game.createUnit(game, p2.id, 'swordsman', 1500, 1250);
  Game.handleCommand(game, p2.id, { t: 'attack', ids: [sw.id], targetId: wall2.id });
  run(game, 4);
  assert(wall2.hp > 350 - 60, 'Schwertkämpfer sollte keinen Belagerungsbonus haben: ' + wall2.hp);
});

test('Upgrades: Werkzeug und Rüstung in der Basis', () => {
  const game = makeGame(2);
  Game.startGame(game);
  const p1 = players(game)[0];
  p1.stage = 3;
  const villager = unitsOf(game, p1.id)[0];
  assert.strictEqual(villager.maxHp, 50);
  p1.wood = 250;
  p1.stone = 150;
  p1.gold = 100;
  let err = Game.handleCommand(game, p1.id, { t: 'upgrade', key: 'tools' });
  assert.strictEqual(err, null);
  assert.strictEqual(p1.upgrades.tools, true);
  assert.strictEqual(p1.wood, 0);
  assert.strictEqual(p1.stone, 0);
  assert.strictEqual(p1.gold, 0);
  err = Game.handleCommand(game, p1.id, { t: 'upgrade', key: 'tools' });
  assert(err && err.includes('bereits'), 'doppelte Aufwertung nicht abgelehnt');
  err = Game.handleCommand(game, p1.id, { t: 'upgrade', key: 'armor' });
  assert(err && err.includes('Nicht genug'), 'Rüstung ohne Ressourcen nicht ablehnbar: ' + err);
  p1.gold = 250;
  p1.stone = 200;
  p1.iron = 150;
  err = Game.handleCommand(game, p1.id, { t: 'upgrade', key: 'armor' });
  assert.strictEqual(err, null);
  assert.strictEqual(p1.gold, 0);
  assert.strictEqual(p1.stone, 0);
  assert.strictEqual(p1.iron, 0);
  assert.strictEqual(villager.maxHp, 63);
  assert.strictEqual(villager.hp, 63);
  const fresh = Game.createUnit(game, p1.id, 'villager', 500, 500);
  assert.strictEqual(fresh.maxHp, 63, 'neue Einheiten sollten Rüstung erhalten');
});

test('Stufen: schalten Inhalte frei und melden die Entwicklung an alle', () => {
  const game = makeGame(2);
  Game.startGame(game);
  const p1 = players(game)[0];
  fillResources(p1);
  const villager = unitsOf(game, p1.id)[0];
  let err = Game.handleCommand(game, p1.id, { t: 'build', ids: [villager.id], buildingType: 'workshop', x: 0, y: 0 });
  assert(err && err.includes('Stufe 2'), 'Werkstatt war in Stufe 1 nicht gesperrt');
  err = Game.handleCommand(game, p1.id, { t: 'upgrade', key: 'tools' });
  assert(err && err.includes('Stufe 2'), 'Werkzeug war in Stufe 1 nicht gesperrt');
  const workshop = Game.createBuilding(game, p1.id, 'workshop', 1400, 1400, true);
  err = Game.handleCommand(game, p1.id, { t: 'train', buildingId: workshop.id, unitType: 'catapult' });
  assert(err && err.includes('Stufe 2'), 'Katapult war in Stufe 1 nicht gesperrt');
  err = Game.handleCommand(game, p1.id, { t: 'advance', stage: 3 });
  assert(err, 'Stufe 3 konnte ohne Stufe 2 erreicht werden');
  err = Game.handleCommand(game, p1.id, { t: 'advance', stage: 2 });
  assert.strictEqual(err, null);
  assert.strictEqual(p1.stage, 2);
  assert(game.events.some((e) => String(e[2]).includes(p1.name) && String(e[2]).includes('Stufe 2') && e[3] === 0), 'globale Stufen-2-Nachricht fehlt');
  assert.strictEqual(Game.handleCommand(game, p1.id, { t: 'train', buildingId: workshop.id, unitType: 'catapult' }), null);
  err = Game.handleCommand(game, p1.id, { t: 'train', buildingId: workshop.id, unitType: 'ram' });
  assert(err && err.includes('Stufe 3'), 'Rammbock war in Stufe 2 nicht gesperrt');
  err = Game.handleCommand(game, p1.id, { t: 'advance', stage: 3 });
  assert.strictEqual(err, null);
  assert.strictEqual(p1.stage, 3);
  assert(game.events.some((e) => String(e[2]).includes(p1.name) && String(e[2]).includes('Stufe 3') && e[3] === 0), 'globale Stufen-3-Nachricht fehlt');
  assert.strictEqual(Game.handleCommand(game, p1.id, { t: 'train', buildingId: workshop.id, unitType: 'ram' }), null);
  run(game, 45);
  assert(unitsOf(game, p1.id).some((u) => u.type === 'catapult'), 'Katapult wurde nach Freischaltung nicht ausgebildet');
  assert(unitsOf(game, p1.id).some((u) => u.type === 'ram'), 'Rammbock wurde nach Freischaltung nicht ausgebildet');
});

test('Waffen und Rammbock: mehr Schaden beziehungsweise Belagerungsbonus', () => {
  const game = makeGame(2);
  Game.startGame(game);
  game.resources.clear();
  const [p1, p2] = players(game);
  p1.stage = 3;
  fillResources(p1);
  assert.strictEqual(Game.handleCommand(game, p1.id, { t: 'upgrade', key: 'weapons' }), null);
  const target = Game.createUnit(game, p2.id, 'swordsman', 1400, 1400);
  target.retargetIn = 999;
  const sw = Game.createUnit(game, p1.id, 'swordsman', 1400, 1370);
  assert.strictEqual(Game.handleCommand(game, p1.id, { t: 'attack', ids: [sw.id], targetId: target.id }), null);
  run(game, 0.2);
  assert(target.hp < 81, 'Waffenupgrade erhöht den Schaden nicht: ' + target.hp);
  const wall = Game.createBuilding(game, p2.id, 'wall', 1500, 1400, true);
  const ram = Game.createUnit(game, p1.id, 'ram', 1500, 1360);
  assert.strictEqual(Game.handleCommand(game, p1.id, { t: 'attack', ids: [ram.id], targetId: wall.id }), null);
  run(game, 0.2);
  assert(wall.hp <= 250, 'Rammbock verursacht nicht genug Gebäudeschaden: ' + wall.hp);
});

test('Silo: Dorfbewohner liefert beim nächsten Lager statt zur fernen Basis ab', () => {
  const game = makeGame(2);
  Game.startGame(game);
  const p1 = players(game)[0];
  for (const u of [...game.units.values()]) game.units.delete(u.id);
  game.resources.clear();
  const silo = Game.createBuilding(game, p1.id, 'silo', 1400, 1400, true);
  const node = { id: game.nextId++, type: 'tree', x: 1500, y: 1400, radius: 16, amount: 20, maxAmount: 20, yields: 'wood' };
  game.resources.set(node.id, node);
  const villager = Game.createUnit(game, p1.id, 'villager', 1450, 1400);
  assert.strictEqual(Game.handleCommand(game, p1.id, { t: 'gather', ids: [villager.id], resourceId: node.id }), null);
  run(game, 4);
  assert.strictEqual(villager.order.phase, 'back');
  assert.strictEqual(villager.order.dropOffId, silo.id, 'nicht das nahe Silo als Ziel gewählt');
  const before = p1.wood;
  run(game, 3);
  assert.strictEqual(p1.wood, before + 20, 'Rohstoffe wurden nicht im Silo abgegeben');
});

test('Silo: Abgabe umgeht eine dazwischenliegende Mauer', () => {
  const game = makeGame(2);
  Game.startGame(game);
  const p1 = players(game)[0];
  for (const u of [...game.units.values()]) game.units.delete(u.id);
  game.resources.clear();
  Game.createBuilding(game, p1.id, 'silo', 1400, 1400, true);
  Game.createBuilding(game, p1.id, 'wall', 1450, 1400, true);
  const node = { id: game.nextId++, type: 'tree', x: 1600, y: 1400, radius: 16, amount: 240, maxAmount: 240, yields: 'wood' };
  game.resources.set(node.id, node);
  const villager = Game.createUnit(game, p1.id, 'villager', 1500, 1400);
  villager.carry = { type: 'food', amount: 20 };
  const before = p1.food;
  assert.strictEqual(Game.handleCommand(game, p1.id, { t: 'gather', ids: [villager.id], resourceId: node.id }), null);
  run(game, 15);
  assert.strictEqual(p1.food, before + 20, 'Dorfbewohner erreicht das Silo trotz Umweg nicht');
});

test('Abriss: Bauabbruch erstattet voll, fertige Gebäude zu 25 Prozent', () => {
  const game = makeGame(2);
  Game.startGame(game);
  const p1 = players(game)[0];
  const villager = unitsOf(game, p1.id)[0];
  const sites = [];
  for (const dy of [0, 60, -60, 120, -120]) {
    for (let dx = 200; dx <= 500 && sites.length < 2; dx += 40) {
      const before = new Set(game.buildings.keys());
      const err = Game.handleCommand(game, p1.id, { t: 'build', ids: [villager.id], buildingType: 'wall', x: 400 + dx, y: 400 + dy });
      if (!err) sites.push([...game.buildings.values()].find((b) => !before.has(b.id)).id);
    }
  }
  assert.strictEqual(sites.length, 2, 'zwei Testbaustellen nicht platzierbar');
  assert.strictEqual(p1.stone, 80);
  assert.strictEqual(Game.handleCommand(game, p1.id, { t: 'demolish', buildingId: sites[0] }), null);
  assert.strictEqual(p1.stone, 90);
  assert.strictEqual(villager.order.siteId, sites[1], 'Bau-Warteschlange wurde beim Abbruch nicht fortgesetzt');
  assert.strictEqual(Game.handleCommand(game, p1.id, { t: 'demolish', buildingId: sites[1] }), null);
  assert.strictEqual(p1.stone, 100);
  const wall = Game.createBuilding(game, p1.id, 'wall', 1400, 1400, true);
  assert.strictEqual(Game.handleCommand(game, p1.id, { t: 'demolish', buildingId: wall.id }), null);
  assert.strictEqual(p1.stone, 102);
  const base = game.buildings.get(p1.baseId);
  const err = Game.handleCommand(game, p1.id, { t: 'demolish', buildingId: base.id });
  assert(err && err.includes('Basis'), 'Basis konnte abgerissen werden');
  assert(game.buildings.has(base.id));
});

test('Katapult: Dauerbeschuss feuert wiederholt und Stop beendet ihn', () => {
  const game = makeGame(2);
  Game.startGame(game);
  game.resources.clear();
  const [p1, p2] = players(game);
  for (const u of [...game.units.values()]) game.units.delete(u.id);
  const cat = Game.createUnit(game, p1.id, 'catapult', 1400, 1250);
  const target = Game.createUnit(game, p2.id, 'swordsman', 1400, 1400);
  target.retargetIn = 999;
  assert.strictEqual(Game.handleCommand(game, p1.id, { t: 'bombard', ids: [cat.id], x: 1400, y: 1400 }), null);
  run(game, 0.2);
  assert.strictEqual(target.hp, 65);
  assert.strictEqual(cat.order.type, 'bombard');
  run(game, 3);
  assert.strictEqual(target.hp, 40, 'zweiter Schuss ohne neuen Befehl fehlt: ' + target.hp);
  assert.strictEqual(cat.order.type, 'bombard');
  assert.strictEqual(Game.handleCommand(game, p1.id, { t: 'stop', ids: [cat.id] }), null);
  assert.strictEqual(cat.order.type, 'idle');
  assert.strictEqual(cat.order.hold, true);
  run(game, 4);
  assert.strictEqual(target.hp, 40, 'Beschuss lief nach Stop weiter');
});

test('Host kann das Spiel mit Begründung für alle beenden', () => {
  const game = makeGame(2);
  Game.startGame(game);
  const p1 = players(game)[0];
  assert.strictEqual(Game.endGame(game, p1.id), null);
  assert.strictEqual(game.phase, 'gameover');
  assert.strictEqual(game.winner, null);
  assert(game.endReason.includes(p1.name));
  assert.strictEqual(Game.buildSnapshot(game, p1.id).endReason, game.endReason);
  assert(Game.endGame(game, p1.id), 'doppeltes Beenden nicht abgelehnt');
});

test('Eisen sammeln: Dorfbewohner bringt Eisen zur Basis', () => {
  const game = makeGame(2);
  Game.startGame(game);
  const p1 = players(game)[0];
  const iron = [...game.resources.values()].find((r) => r.type === 'iron');
  assert(iron, 'kein Eisenvorkommen auf der Karte');
  const gatherer = Game.createUnit(game, p1.id, 'villager', iron.x + iron.radius + 20, iron.y);
  const err = Game.handleCommand(game, p1.id, { t: 'gather', ids: [gatherer.id], resourceId: iron.id });
  assert.strictEqual(err, null);
  run(game, 60);
  assert(p1.iron > 0, 'Eisen wurde nicht gesammelt');
});

test('Dichter Wald blockiert und wird durch Holzsammeln passierbar', () => {
  const game = makeGame(2);
  Game.startGame(game);
  const p1 = players(game)[0];
  for (const u of [...game.units.values()]) game.units.delete(u.id);
  game.resources.clear();
  const forest = { id: game.nextId++, type: 'forest', x: 1400, y: 1400, radius: 26, amount: 10, maxAmount: 10, yields: 'wood' };
  game.resources.set(forest.id, forest);
  const walker = Game.createUnit(game, p1.id, 'swordsman', 1400, 1300);
  Game.handleCommand(game, p1.id, { t: 'move', ids: [walker.id], x: 1400, y: 1500 });
  run(game, 6);
  assert(walker.y < 1370, 'Einheit ist durch dichten Wald gelaufen: y=' + walker.y.toFixed(1));
  const gatherer = Game.createUnit(game, p1.id, 'villager', 1340, 1400);
  const err = Game.handleCommand(game, p1.id, { t: 'gather', ids: [gatherer.id], resourceId: forest.id });
  assert.strictEqual(err, null);
  run(game, 12);
  assert(!game.resources.has(forest.id), 'Wald wurde nicht gerodet');
  Game.handleCommand(game, p1.id, { t: 'move', ids: [walker.id], x: 1400, y: 1500 });
  run(game, 8);
  assert(walker.y > 1420, 'Gerodeter Wald ist nicht passierbar: y=' + walker.y.toFixed(1));
});

test('Katapult: Flächenbeschuss auf frei gewähltes Zielgebiet', () => {
  const game = makeGame(2);
  Game.startGame(game);
  game.resources.clear();
  const [p1, p2] = players(game);
  for (const u of [...game.units.values()]) game.units.delete(u.id);
  const cat = Game.createUnit(game, p1.id, 'catapult', 1400, 1120);
  const target1 = Game.createUnit(game, p2.id, 'swordsman', 1400, 1400);
  const target2 = Game.createUnit(game, p2.id, 'archer', 1430, 1400);
  target1.retargetIn = 999;
  target2.retargetIn = 999;
  const bystander = Game.createUnit(game, p1.id, 'swordsman', 1460, 1400);
  bystander.retargetIn = 999;
  const err = Game.handleCommand(game, p1.id, { t: 'bombard', ids: [cat.id], x: 1400, y: 1400 });
  assert.strictEqual(err, null);
  run(game, 1);
  assert.strictEqual(target1.hp, 90, 'Katapult feuert noch außerhalb der Reichweite');
  assert.strictEqual(cat.order.type, 'bombard');
  run(game, 6);
  assert(target1.hp < 90 || !game.units.has(target1.id), 'erstes Ziel nicht getroffen');
  assert(target2.hp < 60 || !game.units.has(target2.id), 'Zieleinheit im Umkreis nicht getroffen');
  assert.strictEqual(bystander.hp, 90, 'eigene Einheit wurde durch Flächenbeschuss verletzt');
});

test('Karten: 1 bis 6 Spieler haben sichtbare Basis, Eisen und sehr viel Wald', () => {
  for (let n = 1; n <= 6; n++) {
    const game = makeGame(n);
    Game.startGame(game, { solo: n === 1 });
    assert([...game.resources.values()].some((r) => r.type === 'forest'), 'Wald fehlt bei ' + n + ' Spielern');
    assert(game.resources.size > 500, 'Karte ist nicht dicht genug: ' + game.resources.size);
    assert([...game.resources.values()].filter((r) => r.type === 'forest').length > 240, 'zu wenig dichter Wald');
    assert([...game.resources.values()].filter((r) => r.type === 'gold').length > 25, 'zu wenig Gold');
    for (const gap of [0.34, 0.67]) {
      const gx = (0.12 + 0.76 * gap) * game.mapSize;
      const gy = 0.5 * game.mapSize;
      const blockedGap = [...game.resources.values()].some((r) => r.type === 'forest' && Math.hypot(r.x - gx, r.y - gy) < 90);
      assert.strictEqual(blockedGap, false, 'Waldgürtel-Durchlass wurde wieder dicht');
    }
    for (const p of players(game)) {
      const snap = Game.buildSnapshot(game, p.id);
      assert(snap.buildings.some((b) => b[0] === p.baseId), 'eigene Basis unsichtbar bei ' + n + ' Spielern');
      assert.strictEqual(snap.units.filter((u) => u[1] === p.id).length, 3);
      assert(snap.resources.some((r) => r[1] === 4), 'kein Eisen im Start-Sichtbereich bei ' + n + ' Spielern');
    }
  }
});

function fogState(snap, x, y) {
  const fog = snap.fog;
  const col = Math.max(0, Math.min(fog.cols - 1, Math.floor(x / fog.cell)));
  const row = Math.max(0, Math.min(fog.rows - 1, Math.floor(y / fog.cell)));
  return fog.data[row * fog.cols + col];
}

test('Nebel: ferne Gegner unsichtbar, erkundetes Gelände bleibt bekannt', () => {
  const game = makeGame(2);
  Game.startGame(game);
  const [p1, p2] = players(game);
  const base2 = game.buildings.get(p2.baseId);
  const initial = Game.buildSnapshot(game, p1.id);
  assert(initial.fog && initial.fog.data.length > 0, 'Nebel fehlt im Spielersnapshot');
  assert(initial.units.length === 3 && initial.units.every((u) => u[1] === p1.id), 'ferne Gegner sind sichtbar');
  assert(initial.buildings.length === 1 && initial.buildings[0][1] === p1.id, 'ferne Gebäude sind sichtbar');
  assert.strictEqual(fogState(initial, base2.x, base2.y), 0, 'feindliche Basis sollte unerforscht sein');
  const scout = Game.createUnit(game, p1.id, 'swordsman', base2.x + 100, base2.y);
  const near = Game.buildSnapshot(game, p1.id);
  assert(near.buildings.some((b) => b[0] === base2.id), 'nahe feindliche Basis nicht sichtbar');
  assert.strictEqual(fogState(near, base2.x, base2.y), 2);
  game.units.delete(scout.id);
  game.tick++;
  const after = Game.buildSnapshot(game, p1.id);
  assert(!after.buildings.some((b) => b[0] === base2.id), 'verlassenes Sichtgebiet zeigt weiterhin Gegner');
  assert.strictEqual(fogState(after, base2.x, base2.y), 1, 'erkundetes Gelände nicht erhalten');
  const err = Game.handleCommand(game, p1.id, { t: 'attack', ids: unitsOf(game, p1.id).map((u) => u.id), targetId: base2.id });
  assert(err && err.includes('Sichtbereich'), 'verstecktes Ziel konnte angegriffen werden: ' + err);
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
  assert.strictEqual(typeof back.players[0].stone, 'number');
  assert.strictEqual(typeof back.players[0].iron, 'number');
  assert(back.resources.some((r) => r[1] === 3), 'keine Stein-Ressourcen im Snapshot');
  assert(back.resources.some((r) => r[1] === 4), 'keine Eisen-Ressourcen im Snapshot');
  assert(back.resources.some((r) => r[1] === 5), 'kein dichter Wald im Snapshot');
  assert(back.resources.length > 40);
  assert.strictEqual(back.tick, snap.tick);
  assert(json.length < 200000, 'Snapshot zu gross: ' + json.length);
});

if (failures > 0) {
  console.error(failures + ' Simulationstest(s) fehlgeschlagen');
  process.exit(1);
}
console.log('Alle Simulationstests bestanden');
