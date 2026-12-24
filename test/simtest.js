'use strict';

const assert = require('assert');
const Game = require('../server/game');
const CONFIG = require('../server/config');

function makeGame(playerCount, overrides = {}) {
  const game = Game.createGame({ ...CONFIG, minPlayers: 2, mapSize: 2800, randomSpawns: false, startingStage: 3, ...overrides });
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
  const game = makeGame(3, { startingStage: 1 });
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
    const base = game.buildings.get(p.baseId);
    assert.strictEqual(base.gridSize, 3, 'Startbasis nutzt nicht den 3×3-Footprint');
    assert.strictEqual(base.x % 40, 0, 'Startbasis ist nicht am Raster ausgerichtet');
    assert.strictEqual(base.y % 40, 0, 'Startbasis ist nicht am Raster ausgerichtet');
    assert.strictEqual(unitsOf(game, p.id).length, 3);
  }
  assert(game.resources.size > 40, 'zu wenige Ressourcen: ' + game.resources.size);
});

test('Startmodifikatoren: Minus, Normal und Plus pro Spieler', () => {
  const game = makeGame(3, { startingStage: 1 });
  const [minus, normal, plus] = players(game);
  for (const p of players(game)) assert.strictEqual(p.modifier, 'normal');
  assert(Game.setResourceModifier(game, minus.id, 'cheat').includes('Unbekannter'));
  assert.strictEqual(Game.setResourceModifier(game, minus.id, 'minus'), null);
  assert.strictEqual(Game.setResourceModifier(game, plus.id, 'plus'), null);
  assert.strictEqual(Game.startGame(game), null);
  assert.deepStrictEqual([minus.wood, minus.food, minus.gold, minus.stone, minus.iron], [150, 150, 75, 75, 0]);
  assert.deepStrictEqual([normal.wood, normal.food, normal.gold, normal.stone, normal.iron], [200, 200, 100, 100, 0]);
  assert.deepStrictEqual([plus.wood, plus.food, plus.gold, plus.stone, plus.iron], [250, 250, 125, 125, 0]);
  const snapshot = Game.buildSnapshot(game, minus.id);
  assert.strictEqual(snapshot.players.find((p) => p.id === minus.id).modifierName, '−25 %');
  assert.strictEqual(snapshot.players.find((p) => p.id === plus.id).modifierName, '+25 %');
  assert(Game.setResourceModifier(game, minus.id, 'plus').includes('Lobby'));
  assert.strictEqual(minus.wood, 150);
  Game.resetToLobby(game);
  assert.strictEqual(minus.modifier, 'minus');
  assert.strictEqual(plus.modifier, 'plus');
});

test('Spielstil Defensive: mehr Lebensenergie, weniger Schaden und Verbesserung in Stufe 4', () => {
  const game = makeGame(2, { startingStage: 1, fogEnabled: false });
  Game.startGame(game);
  const [p1, p2] = players(game);
  fillResources(p1);
  let err = Game.handleCommand(game, p1.id, { t: 'specialize', key: 'defense' });
  assert(err && err.includes('Stufe 2'), 'Defensive war vor Stufe 2 verfügbar');
  p1.stage = 2;
  assert(Game.handleCommand(game, p1.id, { t: 'specialize', key: 'unbekannt' }).includes('Unbekannter'));
  assert.strictEqual(Game.handleCommand(game, p1.id, { t: 'specialize', key: 'defense' }), null);
  assert(Game.handleCommand(game, p1.id, { t: 'specialize', key: 'attack' }).includes('bereits'));
  game.units.clear();
  const attacker = Game.createUnit(game, p1.id, 'swordsman', 1000, 1000);
  const target = Game.createUnit(game, p2.id, 'swordsman', 1015, 1000);
  target.order = { type: 'idle', hold: true };
  assert.strictEqual(attacker.maxHp, 108);
  assert.strictEqual(attacker.hp, 108);
  assert.strictEqual(Game.handleCommand(game, p1.id, { t: 'attack', ids: [attacker.id], targetId: target.id }), null);
  Game.tick(game, 0.1);
  assert(Math.abs(target.hp - 81.9) < 0.0001, 'Defensiv-Nachteil fehlt: ' + target.hp);
  p1.stage = 3;
  fillResources(p1);
  assert.strictEqual(Game.handleCommand(game, p1.id, { t: 'advance', stage: 4 }), null);
  assert.strictEqual(attacker.maxHp, 122, 'Defensive wurde in Stufe 4 nicht verbessert');
  const snapshotPlayer = Game.buildSnapshot(game, p1.id).players.find((p) => p.id === p1.id);
  assert.strictEqual(snapshotPlayer.specialization, 'defense');
  assert.strictEqual(snapshotPlayer.specializationLevel, 2);
  assert.strictEqual(snapshotPlayer.specializationName, 'Defensive');
  Game.resetToLobby(game);
  assert.strictEqual(p1.specialization, null, 'Spielstil blieb nach Neustart erhalten');
});

test('Spielstil Angriff: mehr Schaden bei weniger Lebensenergie', () => {
  const game = makeGame(2, { startingStage: 2, fogEnabled: false });
  Game.startGame(game);
  game.resources.clear();
  const [p1, p2] = players(game);
  fillResources(p1);
  assert.strictEqual(Game.handleCommand(game, p1.id, { t: 'specialize', key: 'attack' }), null);
  game.units.clear();
  const attacker = Game.createUnit(game, p1.id, 'swordsman', 1000, 1000);
  const target = Game.createUnit(game, p2.id, 'swordsman', 1015, 1000);
  target.order = { type: 'idle', hold: true };
  assert.strictEqual(attacker.maxHp, 81);
  assert.strictEqual(Game.handleCommand(game, p1.id, { t: 'attack', ids: [attacker.id], targetId: target.id }), null);
  Game.tick(game, 0.1);
  assert(Math.abs(target.hp - 79.2) < 0.0001, 'Angriffs-Bonus fehlt: ' + target.hp);
  p1.stage = 3;
  fillResources(p1);
  assert.strictEqual(Game.handleCommand(game, p1.id, { t: 'advance', stage: 4 }), null);
  attacker.cooldown = 0;
  target.hp = 90;
  Game.tick(game, 0.1);
  assert(Math.abs(target.hp - 77.85) < 0.0001, 'Angriff wurde in Stufe 4 nicht verbessert: ' + target.hp);
  assert.strictEqual(attacker.maxHp, 81);
});

test('Spielstil Masse: kürzere Ausbildungszeit und höheres Einheitenlimit', () => {
  const game = makeGame(2, { startingStage: 2, fogEnabled: false, maxUnitsPerPlayer: 1 });
  Game.startGame(game);
  const p1 = players(game)[0];
  fillResources(p1);
  assert.strictEqual(Game.handleCommand(game, p1.id, { t: 'specialize', key: 'quantity' }), null);
  const base = game.buildings.get(p1.baseId);
  const barracks = Game.createBuilding(game, p1.id, 'barracks', base.x + 160, base.y, true);
  game.units.clear();
  const existing = Game.createUnit(game, p1.id, 'villager', 1000, 1000);
  existing.order = { type: 'idle', hold: true };
  assert.strictEqual(Game.handleCommand(game, p1.id, { t: 'train', buildingId: barracks.id, unitType: 'swordsman' }), null);
  assert.strictEqual(barracks.queue[0].total, 6.75);
  run(game, 7);
  assert.strictEqual(unitsOf(game, p1.id).length, 2, 'Masse erhöhte das Einheitenlimit nicht');
  p1.stage = 3;
  fillResources(p1);
  assert.strictEqual(Game.handleCommand(game, p1.id, { t: 'advance', stage: 4 }), null);
  assert.strictEqual(Game.handleCommand(game, p1.id, { t: 'train', buildingId: barracks.id, unitType: 'swordsman' }), null);
  assert(Math.abs(barracks.queue[0].total - 4.95) < 0.0001, 'Masse wurde in Stufe 4 nicht verbessert');
  const snapshotPlayer = Game.buildSnapshot(game, p1.id).players.find((p) => p.id === p1.id);
  assert(snapshotPlayer.specializationText.includes('+30'), 'Erhöhtes Limit fehlt in der Statusanzeige');
});

test('Bündnis: Anfrage, Ablehnung, Annahme und Persistenz nach Neustart', () => {
  const game = makeGame(3, { fogEnabled: false });
  const [p1, p2, p3] = players(game);
  assert.strictEqual(Game.handleAllianceCommand(game, p1.id, { action: 'invite', targetId: p2.id }), null);
  assert.strictEqual(p1.allianceRequestTo, p2.id);
  assert.strictEqual(p2.allianceInviteFrom, p1.id);
  assert(Game.handleAllianceCommand(game, p3.id, { action: 'accept' }).includes('nicht mehr gültig'));
  assert(Game.handleAllianceCommand(game, p1.id, { action: 'invite', targetId: p3.id }).includes('offene'));
  assert.strictEqual(Game.handleAllianceCommand(game, p2.id, { action: 'decline' }), null);
  assert.strictEqual(p1.allianceRequestTo, null);
  assert.strictEqual(p2.allianceInviteFrom, null);
  assert.strictEqual(Game.handleAllianceCommand(game, p1.id, { action: 'invite', targetId: p2.id }), null);
  assert.strictEqual(Game.handleAllianceCommand(game, p2.id, { action: 'accept' }), null);
  assert.strictEqual(p1.allianceId, p2.id);
  assert.strictEqual(p2.allianceId, p1.id);
  assert(Game.handleAllianceCommand(game, p3.id, { action: 'invite', targetId: p1.id }).includes('nur zu zweit'));
  assert.strictEqual(Game.startGame(game), null);
  const snapshotPlayer = Game.buildSnapshot(game, p1.id).players.find((p) => p.id === p1.id);
  assert.strictEqual(snapshotPlayer.allianceId, p2.id);
  assert.strictEqual(snapshotPlayer.allianceName, p2.name);
  Game.resetToLobby(game);
  assert.strictEqual(p1.allianceId, p2.id, 'Bündnis blieb nach Neustart nicht erhalten');
  assert.strictEqual(p2.allianceId, p1.id);
  assert.strictEqual(Game.handleAllianceCommand(game, p1.id, { action: 'leave' }), null);
  assert.strictEqual(p1.allianceId, null);
  assert.strictEqual(p2.allianceId, null, 'Bündnis wurde nicht beidseitig gelöst');
});

test('Bündnis: Alle Spieler verbündet ergibt keine gegnerische Partie', () => {
  const game = makeGame(2);
  const [p1, p2] = players(game);
  Game.handleAllianceCommand(game, p1.id, { action: 'invite', targetId: p2.id });
  Game.handleAllianceCommand(game, p2.id, { action: 'accept' });
  const err = Game.startGame(game);
  assert(err && err.includes('gegnerischen'), 'Partie ohne Gegner wurde nicht abgelehnt');
  assert.strictEqual(game.phase, 'lobby');
});

test('Bündnis: kein Friendly Fire, automatische Zielsuche und gemeinsame Sicht', () => {
  const game = makeGame(3, { fogEnabled: false });
  const [p1, p2, p3] = players(game);
  Game.handleAllianceCommand(game, p1.id, { action: 'invite', targetId: p2.id });
  Game.handleAllianceCommand(game, p2.id, { action: 'accept' });
  Game.startGame(game);
  game.units.clear();
  game.resources.clear();
  const attacker = Game.createUnit(game, p1.id, 'swordsman', 985, 1000);
  const ally = Game.createUnit(game, p2.id, 'swordsman', 1000, 1000);
  const enemy = Game.createUnit(game, p3.id, 'swordsman', 1015, 1000);
  ally.order = { type: 'idle', hold: true };
  enemy.order = { type: 'idle', hold: true };
  assert(Game.handleCommand(game, p1.id, { t: 'attack', ids: [attacker.id], targetId: ally.id }).includes('verbündetes'));
  assert.strictEqual(Game.handleCommand(game, p1.id, { t: 'attack', ids: [attacker.id], targetId: enemy.id }), null);
  Game.tick(game, 0.1);
  assert.strictEqual(ally.hp, 90);
  assert.strictEqual(enemy.hp, 81);
  attacker.order = { type: 'idle' };
  attacker.retargetIn = 0;
  attacker.cooldown = 0;
  Game.tick(game, 0.1);
  Game.tick(game, 0.1);
  assert.strictEqual(attacker.order.targetId, enemy.id, 'Automatische Zielsuche wählte den Verbündeten');
  assert.strictEqual(ally.hp, 90, 'Verbündeter wurde automatisch angegriffen');
  attacker.order = { type: 'idle', hold: true };
  ally.hp = 90;
  enemy.hp = 90;
  const catapult = Game.createUnit(game, p1.id, 'catapult', 900, 1000);
  assert.strictEqual(Game.handleCommand(game, p1.id, { t: 'bombard', ids: [catapult.id], x: 1000, y: 1000 }), null);
  Game.tick(game, 0.1);
  assert.strictEqual(ally.hp, 90, 'Flächenschaden traf den Verbündeten');
  assert(enemy.hp < 90, 'Flächenschaden traf den Gegner nicht');
  attacker.x = 2500;
  catapult.x = 2500;
  game.config.fogEnabled = true;
  const shared = Game.buildSnapshot(game, p1.id);
  assert(shared.units.some((u) => u[1] === p2.id), 'Verbündete Einheit ist nicht sichtbar');
  assert(shared.units.some((u) => u[1] === p3.id), 'Gemeinsame Sicht des Verbündeten fehlt');
});

test('Bündnis: Letztes Team gewinnt gemeinsam auch mit bereits ausgeschiedenem Partner', () => {
  const game = makeGame(3, { fogEnabled: false });
  const [p1, p2, p3] = players(game);
  Game.handleAllianceCommand(game, p1.id, { action: 'invite', targetId: p2.id });
  Game.handleAllianceCommand(game, p2.id, { action: 'accept' });
  Game.startGame(game);
  const base2 = game.buildings.get(p2.baseId);
  const base3 = game.buildings.get(p3.baseId);
  base2.hp = 0;
  Game.tick(game, 0.1);
  assert.strictEqual(p2.alive, false);
  assert.strictEqual(game.phase, 'playing', 'Partie endete trotz verbleibendem Gegner');
  base3.hp = 0;
  Game.tick(game, 0.1);
  assert.strictEqual(game.phase, 'gameover');
  assert(game.winner && game.winner.alliance, 'Gemeinsamer Bündnissieg fehlt');
  assert.deepStrictEqual(game.winner.ids, [p1.id, p2.id]);
  assert.strictEqual(game.winner.name, `${p1.name} & ${p2.name}`);
});

test('Ninja: Stufenfreischaltung, freie Platzierung und Ausbildung am Zielpunkt', () => {
  const game = makeGame(2, { startingStage: 2, fogEnabled: false });
  Game.startGame(game);
  const [p1, p2] = players(game);
  fillResources(p1);
  game.buildings.clear();
  game.resources.clear();
  game.units.clear();
  const barracks = Game.createBuilding(game, p1.id, 'barracks', 1400, 1400, true);
  let err = Game.handleCommand(game, p1.id, { t: 'train', buildingId: barracks.id, unitType: 'ninja', x: 1000, y: 1000 });
  assert(err && err.includes('Stufe 3'), 'Ninja war vor Stufe 3 verfügbar');
  p1.stage = 3;
  err = Game.handleCommand(game, p1.id, { t: 'train', buildingId: barracks.id, unitType: 'ninja' });
  assert(err && err.includes('freien Punkt'), 'Ninja wurde ohne Zielpunkt ausgebildet');
  err = Game.handleCommand(game, p1.id, { t: 'train', buildingId: barracks.id, unitType: 'ninja', x: 1400, y: 1400 });
  assert(err && err.includes('Gebäude'), 'Ninja wurde auf einem Gebäude platziert');
  const foodBefore = p1.food;
  const goldBefore = p1.gold;
  assert.strictEqual(Game.handleCommand(game, p1.id, { t: 'train', buildingId: barracks.id, unitType: 'ninja', x: 1000, y: 1000 }), null);
  assert.strictEqual(p1.food, foodBefore - 60);
  assert.strictEqual(p1.gold, goldBefore - 50);
  assert.strictEqual(barracks.queue[0].x, 1000);
  assert.strictEqual(barracks.queue[0].y, 1000);
  run(game, 11.2);
  const ninja = unitsOf(game, p1.id).find((u) => u.type === 'ninja');
  assert(ninja, 'Ninja wurde nicht ausgebildet');
  assert.strictEqual(ninja.x, 1000);
  assert.strictEqual(ninja.y, 1000);
  assert.strictEqual(ninja.hidden, true);
  const own = Game.buildSnapshot(game, p1.id);
  const ownNinja = own.units.find((u) => u[0] === ninja.id);
  assert.strictEqual(ownNinja[2], 8);
  assert.strictEqual(ownNinja[12], 1);
  assert(!Game.buildSnapshot(game, p2.id).units.some((u) => u[0] === ninja.id), 'Getarnter Ninja ist im feindlichen Snapshot');
});

test('Ninja: Bewegung enthüllt ihn, Stillstand tarnt ihn und blockiert Angriffe', () => {
  const game = makeGame(2, { startingStage: 3, fogEnabled: false });
  Game.startGame(game);
  const [p1, p2] = players(game);
  game.buildings.clear();
  game.resources.clear();
  game.units.clear();
  const ninja = Game.createUnit(game, p1.id, 'ninja', 1000, 1000);
  const hunter = Game.createUnit(game, p2.id, 'swordsman', 1100, 1000);
  hunter.retargetIn = 0;
  Game.tick(game, 0.1);
  assert.strictEqual(ninja.hidden, true);
  assert.strictEqual(hunter.order.type, 'idle', 'Jäger hat den getarnten Ninja automatisch erfasst');
  assert.strictEqual(Game.handleCommand(game, p1.id, { t: 'move', ids: [ninja.id], x: 1100, y: 1000 }), null);
  Game.tick(game, 0.1);
  assert.strictEqual(ninja.hidden, false, 'Bewegter Ninja bleibt getarnt');
  assert(Game.buildSnapshot(game, p2.id).units.some((u) => u[0] === ninja.id), 'Bewegter Ninja bleibt unsichtbar');
  hunter.retargetIn = 0;
  Game.tick(game, 0.1);
  assert.strictEqual(hunter.order.targetId, ninja.id, 'Sichtbarer Ninja wurde nicht erfasst');
  Game.handleCommand(game, p1.id, { t: 'stop', ids: [ninja.id] });
  Game.tick(game, 0.1);
  assert.strictEqual(ninja.hidden, true, 'Stehender Ninja wurde nicht wieder getarnt');
  Game.tick(game, 0.1);
  assert.strictEqual(hunter.order.type, 'idle', 'Angriff auf getarnten Ninja läuft weiter');
  const err = Game.handleCommand(game, p2.id, { t: 'attack', ids: [hunter.id], targetId: ninja.id });
  assert(err && err.includes('getarnt'), 'Getarnter Ninja konnte manuell angegriffen werden');
  const catapult = Game.createUnit(game, p2.id, 'catapult', 1100, 1100);
  const hpBeforeBombard = ninja.hp;
  assert.strictEqual(Game.handleCommand(game, p2.id, { t: 'bombard', ids: [catapult.id], x: ninja.x, y: ninja.y }), null);
  Game.tick(game, 0.1);
  assert.strictEqual(ninja.hp, hpBeforeBombard, 'Flächenschaden traf den getarnten Ninja');
});

test('Abbau: kurzer visueller Ring bestätigt Sammeln und vollständige Rodung', () => {
  const game = makeGame(2, { fogEnabled: false });
  Game.startGame(game);
  const p1 = players(game)[0];
  game.buildings.clear();
  game.resources.clear();
  game.units.clear();
  const berry = { id: game.nextId++, type: 'berry', x: 1000, y: 1000, radius: 14, amount: 0.15, maxAmount: 300, yields: 'food' };
  game.resources.set(berry.id, berry);
  const villager = Game.createUnit(game, p1.id, 'villager', 1030, 1000);
  villager.order = { type: 'gather', resourceId: berry.id, phase: 'gather', yieldsType: 'food' };
  Game.tick(game, 0.1);
  assert(game.fx.some((f) => f[1] === 6 && f[2] === berry.x && f[3] === berry.y), 'Abbau-Ring fehlt');
  assert(!game.resources.has(berry.id), 'Beerenstrauch wurde nicht vollständig abgebaut');
  assert(game.fx.filter((f) => f[1] === 6).length >= 1, 'Rodungsbestätigung fehlt');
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
  for (let dx = 140; dx <= 500 && !placed; dx += 40) {
    for (const dy of [20, 60, -20, 100, -100]) {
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

test('Turm: Dorfbewohner bauen ihn in Stufe 2 mit den hinterlegten Kosten', () => {
  const game = makeGame(2, { startingStage: 2, fogEnabled: false });
  Game.startGame(game);
  const p1 = players(game)[0];
  game.buildings.clear();
  game.resources.clear();
  game.units.clear();
  const villager = Game.createUnit(game, p1.id, 'villager', 500, 620);
  p1.wood = 100;
  p1.stone = 80;
  const err = Game.handleCommand(game, p1.id, { t: 'build', ids: [villager.id], buildingType: 'tower', x: 520, y: 520 });
  assert.strictEqual(err, null);
  assert.strictEqual(p1.wood, 0);
  assert.strictEqual(p1.stone, 0);
  const tower = [...game.buildings.values()].find((b) => b.type === 'tower');
  assert(tower && !tower.complete, 'Turm-Baustelle fehlt');
  assert.strictEqual(tower.gridSize, 1, 'Turm-Baustelle ist nicht 1×1');
  run(game, 15);
  assert(tower.complete, 'Turm wurde nicht fertig gebaut');
  assert.strictEqual(tower.hp, 650);
  const snapshot = Game.buildSnapshot(game, p1.id);
  assert.strictEqual(snapshot.buildings.find((b) => b[0] === tower.id)[2], 7);
});

test('Turm: schießt automatisch Pfeile, respektiert Reichweite und Schusspause', () => {
  const game = makeGame(2, { startingStage: 2, fogEnabled: false });
  Game.startGame(game);
  const [p1, p2] = players(game);
  game.buildings.clear();
  game.resources.clear();
  game.units.clear();
  const tower = Game.createBuilding(game, p1.id, 'tower', 500, 500, true);
  const near = Game.createUnit(game, p2.id, 'swordsman', 650, 500);
  const far = Game.createUnit(game, p2.id, 'swordsman', 800, 500);
  const friend = Game.createUnit(game, p1.id, 'swordsman', 550, 500);
  near.order = { type: 'idle', hold: true };
  far.order = { type: 'idle', hold: true };
  friend.order = { type: 'idle', hold: true };
  Game.tick(game, 0.1);
  assert.strictEqual(near.hp, 82, 'Turm hat nicht mit 8 Schaden getroffen');
  assert.strictEqual(far.hp, 90, 'Turm hat ein Ziel außerhalb der Reichweite getroffen');
  assert.strictEqual(friend.hp, 90, 'Turm hat eine eigene Einheit getroffen');
  assert(game.fx.some((f) => f[1] === 0 && f[2] === tower.x && f[3] === tower.y && f[4] === near.x && f[5] === near.y), 'Pfeil-Effekt fehlt');
  run(game, 0.5);
  assert.strictEqual(near.hp, 82, 'Turm hat die Schusspause nicht eingehalten');
  run(game, 1);
  assert.strictEqual(near.hp, 74, 'Turm hat nach der Schusspause nicht erneut gefeuert');
  near.x = 800;
  run(game, 2);
  assert.strictEqual(near.hp, 74, 'Turm feuert weiter auf ein außer Reichweite befindliches Ziel');
  Game.createBuilding(game, p1.id, 'tower', 500, 700, false);
  const siteTarget = Game.createUnit(game, p2.id, 'swordsman', 500, 800);
  siteTarget.order = { type: 'idle', hold: true };
  run(game, 2);
  assert.strictEqual(siteTarget.hp, 90, 'Unfertiger Turm hat geschossen');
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

test('Late Join: verbundener Name erzeugt keine zweite Basis', () => {
  const game = makeGame(2);
  Game.startGame(game);
  const p1 = players(game)[0];
  const unitCount = game.units.size;
  const buildingCount = game.buildings.size;
  const duplicate = Game.joinGame(game, 'p1');
  assert(duplicate.error && duplicate.error.includes('noch verbunden'), 'verbundener Doppelname wurde nicht abgelehnt');
  assert.strictEqual(game.players.size, 2);
  assert.strictEqual(game.units.size, unitCount);
  assert.strictEqual(game.buildings.size, buildingCount);
  Game.playerDisconnected(game, p1.id);
  const rejoin = Game.joinGame(game, 'P1');
  assert(!rejoin.error, rejoin.error);
  assert.strictEqual(rejoin.rejoin, true);
  assert.strictEqual(rejoin.player.id, p1.id);
  assert.strictEqual(game.players.size, 2);
});

test('Late Join: neuer Spieler bekommt Basis, Startvorraete und nahe Ressourcen', () => {
  const game = makeGame(2);
  Game.startGame(game);
  const resourceCount = game.resources.size;
  const res = Game.joinGame(game, 'Fremder');
  assert(!res.error, res.error);
  assert.strictEqual(res.lateJoin, true);
  const p = res.player;
  assert.strictEqual(game.players.size, 3);
  assert.strictEqual(p.alive, true);
  assert.strictEqual(p.connected, true);
  assert.strictEqual(p.modifier, 'normal');
  assert.strictEqual(p.stage, 3);
  assert.deepStrictEqual([p.wood, p.food, p.gold, p.stone, p.iron], [200, 200, 100, 100, 0]);
  const base = game.buildings.get(p.baseId);
  assert(base && base.type === 'base' && base.complete && base.owner === p.id, 'eigene fertige Basis fehlt');
  assert.strictEqual(base.gridSize, 3);
  assert.strictEqual(base.x % 40, 0);
  assert.strictEqual(base.y % 40, 0);
  assert.strictEqual(unitsOf(game, p.id).length, game.config.startingVillagers);
  for (const other of players(game)) {
    if (other.id === p.id) continue;
    const otherBase = game.buildings.get(other.baseId);
    assert(Math.hypot(base.x - otherBase.x, base.y - otherBase.y) >= 500, 'Startplatz liegt zu nah an einer bestehenden Basis');
  }
  const addedResources = game.resources.size - resourceCount;
  assert(addedResources > 0 && addedResources <= 25, 'Basis-Ressourcen wurden nicht oder mehrfach global erzeugt: ' + addedResources);
  assert([...game.resources.values()].some((r) => Math.hypot(r.x - base.x, r.y - base.y) < 400), 'keine Ressourcen nahe der neuen Basis');
  run(game, 1);
  assert.strictEqual(game.phase, 'playing');
});

test('Late Join: dichte Zufallskarte raeumt nur kleine Baeume und Buesche', () => {
  const game = makeGame(2, { mapSize: 4200, randomSpawns: true });
  game.rngState = 9;
  Game.startGame(game);
  const before = new Map(game.resources);
  const res = Game.joinGame(game, 'Clara');
  assert(!res.error, res.error);
  const removed = [...before].filter(([id]) => !game.resources.has(id));
  assert(removed.length > 0, 'Regression-Seed 9 hat keine kleinen Bäume oder Büsche im Startumkreis abgeraeumt');
  for (const [id, resource] of before) {
    const clearable = !!game.config.resourceTypes[resource.type].clearOnLineBuild;
    if (clearable) continue;
    assert.strictEqual(game.resources.get(id), resource, 'geschuetzte Ressource wurde beim Late Join entfernt: ' + resource.type);
  }
  for (const [, resource] of removed) {
    assert(game.config.resourceTypes[resource.type].clearOnLineBuild, 'unerlaubte Ressource abgeraeumt: ' + resource.type);
  }
  assert.deepStrictEqual([res.player.wood, res.player.food, res.player.gold, res.player.stone, res.player.iron], [200, 200, 100, 100, 0]);
});

test('Late Join: Solo wird zur Mehrspielerpartie', () => {
  const game = makeGame(1);
  Game.startGame(game, { solo: true });
  assert.strictEqual(game.solo, true);
  const res = Game.joinGame(game, 'Nachrücker');
  assert(!res.error, res.error);
  assert.strictEqual(game.solo, false);
  assert.strictEqual(game.players.size, 2);
  run(game, 1);
  assert.strictEqual(game.phase, 'playing');
});

test('Late Join: volle Runde wird weiterhin abgelehnt', () => {
  const game = makeGame(6);
  Game.startGame(game);
  const res = Game.joinGame(game, 'Siebter');
  assert(res.error && res.error.includes('voll'), 'erwartete Ablehnung, bekam: ' + JSON.stringify(res));
  assert.strictEqual(game.players.size, 6);
});

test('Late Join: ohne freien Startplatz wird kein Spieler angelegt', () => {
  const game = makeGame(2, { mapSize: 500 });
  Game.startGame(game);
  const playerCount = game.players.size;
  const unitCount = game.units.size;
  const buildingCount = game.buildings.size;
  const res = Game.joinGame(game, 'KeinPlatz');
  assert(res.error && res.error.includes('Kein freier Startplatz'), 'erwarteter Platzfehler fehlt: ' + JSON.stringify(res));
  assert.strictEqual(game.players.size, playerCount);
  assert.strictEqual(game.units.size, unitCount);
  assert.strictEqual(game.buildings.size, buildingCount);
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

test('Persistenter Spielstand: lange Offline-Zeit loescht weder Platz noch Welt', () => {
  const game = makeGame(3, { persistentWorld: true });
  Game.startGame(game);
  const p2 = players(game)[1];
  const house = Game.createBuilding(game, p2.id, 'house', 1200, 1200, true, 2);
  p2.wood = 777;
  Game.playerDisconnected(game, p2.id);
  p2.disconnectedAt = Date.now() - 999999;
  run(game, 1);
  assert.strictEqual(p2.alive, true, 'Persistenter Spieler wurde nach Offline-Zeit ausgeschieden');
  assert.strictEqual(unitsOf(game, p2.id).length, 3, 'Einheiten gingen während der Offline-Zeit verloren');
  assert.strictEqual(game.buildings.get(house.id).owner, p2.id, 'Gebäude gingen während der Offline-Zeit verloren');
  assert.strictEqual(game.phase, 'playing', 'Offline-Zeit beendete die persistente Welt');
  assert(game.events.some((e) => String(e[2]).includes('jederzeit')), 'Persistenter Offline-Hinweis fehlt');
  const rejoin = Game.joinGame(game, 'p2');
  assert(!rejoin.error, rejoin.error);
  assert.strictEqual(rejoin.rejoin, true);
  assert.strictEqual(rejoin.player.id, p2.id);
  assert.strictEqual(rejoin.player.wood, 777);
  assert.strictEqual(rejoin.player.connected, true);
  assert.strictEqual(game.players.size, 3, 'Rejoin erzeugte einen zusätzlichen Spieler');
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
  const treasureId = game.nextId++;
  game.treasures.set(treasureId, { id: treasureId, kind: 'resource', x: 1000, y: 1000, foundBy: [] });
  game.treasureRespawns.push({ dueTick: 100, kind: 'resource' });
  game.treasureHistory.push({ id: 999, kind: 'resource' });
  game.fogLifted = true;
  game.modeVote = { action: 'attack', initiator: 1, votes: {} };
  Game.resetToLobby(game);
  assert.strictEqual(game.phase, 'lobby');
  assert.strictEqual(game.units.size, 0);
  assert.strictEqual(game.buildings.size, 0);
  assert.strictEqual(game.resources.size, 0);
  assert.strictEqual(game.treasures.size, 0);
  assert.deepStrictEqual(game.treasureRespawns, []);
  assert.deepStrictEqual(game.treasureHistory, []);
  assert.strictEqual(game.fogLifted, false);
  assert.strictEqual(game.modeVote, null);
  assert.strictEqual(game.attackMode, true);
  for (const p of players(game)) assert.strictEqual(p.alive, true);
  const err = Game.startGame(game);
  assert.strictEqual(err, null);
  assert.strictEqual(game.phase, 'playing');
});

function buildWallAt(game, p, villager, base) {
  for (let dx = 200; dx <= 500; dx += 40) {
    for (const dy of [0, 40, -40]) {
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

test('Tor: eigene Einheiten passieren nur bei ausdrücklich geöffnetem Tor', () => {
  const game = makeGame(2);
  Game.startGame(game);
  game.resources.clear();
  const p1 = players(game)[0];
  const gate = Game.createBuilding(game, p1.id, 'gate', 1400, 1400, true);
  for (const u of unitsOf(game, p1.id)) game.units.delete(u.id);
  const own = Game.createUnit(game, p1.id, 'swordsman', 1400, 1300);
  assert.strictEqual(p1.gatePolicy, 'closed');
  assert.strictEqual(Game.gatePassable(game, own.owner, gate.owner), false, 'Standard-Tor lässt eigene Einheiten durch');
  assert.strictEqual(Game.handleCommand(game, p1.id, { t: 'gatePolicy', policy: 'open' }), null);
  assert.strictEqual(Game.gatePassable(game, own.owner, gate.owner), true);
  Game.handleCommand(game, p1.id, { t: 'move', ids: [own.id], x: 1400, y: 1500 });
  run(game, 8);
  assert(own.y > 1420, 'eigene Einheit kam nicht durchs geöffnete Tor: y=' + own.y.toFixed(1));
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

test('Tor-Routing: eigene Einheit umgeht Mauer über das nahe geöffnete Tor', () => {
  const game = makeGame(2);
  Game.startGame(game);
  game.resources.clear();
  const p1 = players(game)[0];
  Game.createBuilding(game, p1.id, 'wall', 1360, 1400, true);
  Game.createBuilding(game, p1.id, 'wall', 1400, 1400, true);
  Game.createBuilding(game, p1.id, 'wall', 1440, 1400, true);
  Game.createBuilding(game, p1.id, 'gate', 1480, 1400, true);
  assert.strictEqual(Game.handleCommand(game, p1.id, { t: 'gatePolicy', policy: 'open' }), null);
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
  const overlap = Game.handleCommand(game, p1.id, { t: 'build', ids: [villager.id], buildingType: 'gate', x: 1400, y: 1400 });
  assert(overlap && overlap.includes('Gebäude'), 'überlappendes Tor wurde nicht abgelehnt');
  const err = Game.handleCommand(game, p1.id, { t: 'build', ids: [villager.id], buildingType: 'gate', x: 1440, y: 1400 });
  assert.strictEqual(err, null);
  const gate = [...game.buildings.values()].find((b) => b.type === 'gate');
  assert(gate, 'Tor-Baustelle fehlt');
  assert.strictEqual(wall.x + wall.w / 2, gate.x - gate.w / 2, 'Mauer und Tor berühren sich nicht bündig');
  assert.strictEqual(p1.stone, 85);
  assert.strictEqual(p1.wood, 190);
});

test('Einheitengebäude: Stall, Bogenschützenhalle und Werkstatt trainieren ihre neuen Rollen', () => {
  const game = makeGame(2);
  Game.startGame(game);
  const p1 = players(game)[0];
  p1.stage = 3;
  fillResources(p1);
  const villager = unitsOf(game, p1.id)[0];
  const base = game.buildings.get(p1.baseId);
  const place = (type) => {
    for (const dy of [20, 100, -20, -100, 180, -180]) {
      for (let d = 220; d <= 700; d += 40) {
        const err = Game.handleCommand(game, p1.id, { t: 'build', ids: [villager.id], buildingType: type, x: base.x + d, y: base.y + dy });
        if (!err) return true;
      }
    }
    return false;
  };
  assert(place('stable'), 'Stall nicht platzierbar');
  assert(place('archeryRange'), 'Bogenschützenhalle nicht platzierbar');
  assert(place('workshop'), 'Werkstatt nicht platzierbar');
  run(game, 60);
  const stable = [...game.buildings.values()].find((b) => b.owner === p1.id && b.type === 'stable');
  const range = [...game.buildings.values()].find((b) => b.owner === p1.id && b.type === 'archeryRange');
  const workshop = [...game.buildings.values()].find((b) => b.owner === p1.id && b.type === 'workshop');
  assert(stable && stable.complete && range && range.complete && workshop && workshop.complete, 'Einheitengebäude nicht fertig');
  assert.strictEqual(Game.handleCommand(game, p1.id, { t: 'train', buildingId: stable.id, unitType: 'cavalry' }), null);
  assert.strictEqual(Game.handleCommand(game, p1.id, { t: 'train', buildingId: stable.id, unitType: 'knight' }), null);
  assert.strictEqual(Game.handleCommand(game, p1.id, { t: 'train', buildingId: range.id, unitType: 'archer' }), null);
  assert.strictEqual(Game.handleCommand(game, p1.id, { t: 'train', buildingId: range.id, unitType: 'horseArcher' }), null);
  assert.strictEqual(Game.handleCommand(game, p1.id, { t: 'train', buildingId: workshop.id, unitType: 'catapult' }), null);
  assert(Game.handleCommand(game, p1.id, { t: 'train', buildingId: stable.id, unitType: 'horseArcher' }).includes('nicht ausbilden'));
  run(game, 40);
  for (const type of ['cavalry', 'knight', 'archer', 'horseArcher', 'catapult']) {
    assert(unitsOf(game, p1.id).some((u) => u.type === type), type + ' fehlt');
  }
});

test('Kaserne und Stall: Zweihänder und Ritter erst in Stufe 3', () => {
  const game = makeGame(2, { startingStage: 2, fogEnabled: false });
  Game.startGame(game);
  const p1 = players(game)[0];
  fillResources(p1);
  const barracks = Game.createBuilding(game, p1.id, 'barracks', 1000, 1000, true);
  const stable = Game.createBuilding(game, p1.id, 'stable', 1200, 1000, true);
  assert(Game.handleCommand(game, p1.id, { t: 'train', buildingId: barracks.id, unitType: 'twohanded' }).includes('Stufe 3'));
  assert(Game.handleCommand(game, p1.id, { t: 'train', buildingId: stable.id, unitType: 'knight' }).includes('Stufe 3'));
  p1.stage = 3;
  assert.strictEqual(Game.handleCommand(game, p1.id, { t: 'train', buildingId: barracks.id, unitType: 'twohanded' }), null);
  assert.strictEqual(Game.handleCommand(game, p1.id, { t: 'train', buildingId: stable.id, unitType: 'knight' }), null);
  assert(Game.handleCommand(game, p1.id, { t: 'train', buildingId: barracks.id, unitType: 'archer' }).includes('nicht ausbilden'));
  const twohanded = Game.createUnit(game, p1.id, 'twohanded', 1400, 1000);
  const knight = Game.createUnit(game, p1.id, 'knight', 1450, 1000);
  const snapshot = Game.buildSnapshot(game, p1.id);
  assert.strictEqual(snapshot.units.find((u) => u[0] === twohanded.id)[2], 9);
  assert.strictEqual(snapshot.units.find((u) => u[0] === knight.id)[2], 10);
  assert.strictEqual(snapshot.buildings.find((b) => b[0] === barracks.id)[2], 1);
  const range = Game.createBuilding(game, p1.id, 'archeryRange', 1600, 1000, true);
  assert.strictEqual(Game.buildSnapshot(game, p1.id).buildings.find((b) => b[0] === range.id)[2], 24);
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

test('Upgrades: Werkzeug und Motivation in der Basis', () => {
  const game = makeGame(2);
  Game.startGame(game);
  const p1 = players(game)[0];
  p1.stage = 4;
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

test('Einzelupgrades: drei Stufen, Goldkosten, HP und Schaden', () => {
  const game = makeGame(2, { startingStage: 1, fogEnabled: false });
  Game.startGame(game);
  const [p1, p2] = players(game);
  game.units.clear();
  game.resources.clear();
  game.buildings.clear();
  p1.gold = 1000;
  const unit = Game.createUnit(game, p1.id, 'swordsman', 1400, 1300);
  assert.strictEqual(Game.handleCommand(game, p1.id, { t: 'unitUpgrade', ids: [unit.id], track: 'armor' }), null);
  assert.strictEqual(unit.armorLevel, 1);
  assert.strictEqual(unit.maxHp, 104);
  assert.strictEqual(unit.hp, 104);
  assert.strictEqual(p1.gold, 980);
  const locked = Game.handleCommand(game, p1.id, { t: 'unitUpgrade', ids: [unit.id], track: 'armor' });
  assert(locked && locked.includes('Entwicklungsstufe 3'));
  assert.strictEqual(p1.gold, 980);
  p1.stage = 5;
  assert.strictEqual(Game.handleCommand(game, p1.id, { t: 'unitUpgrade', ids: [unit.id], track: 'armor' }), null);
  assert.strictEqual(Game.handleCommand(game, p1.id, { t: 'unitUpgrade', ids: [unit.id], track: 'armor' }), null);
  assert.strictEqual(unit.armorLevel, 3);
  assert.strictEqual(unit.maxHp, 131);
  assert.strictEqual(p1.gold, 860);
  assert(Game.handleCommand(game, p1.id, { t: 'unitUpgrade', ids: [unit.id], track: 'armor' }).includes('maximale'));
  assert.strictEqual(Game.handleCommand(game, p1.id, { t: 'unitUpgrade', ids: [unit.id], track: 'damage' }), null);
  assert.strictEqual(p1.gold, 835);
  const target = Game.createUnit(game, p2.id, 'swordsman', 1400, 1330);
  target.retargetIn = 999;
  assert.strictEqual(Game.handleCommand(game, p1.id, { t: 'attack', ids: [unit.id], targetId: target.id }), null);
  run(game, 0.1);
  assert(Math.abs(target.hp - 79.2) < 0.001, 'Einzelangriffsstufe erhöht den Schaden nicht: ' + target.hp);
  const snapshotUnit = Game.buildSnapshot(game, p1.id).units.find((u) => u[0] === unit.id);
  assert.strictEqual(snapshotUnit.length, 14);
  assert.strictEqual(snapshotUnit[9], 131);
  assert.strictEqual(snapshotUnit[10], 3);
  assert.strictEqual(snapshotUnit[11], 1);
  assert.strictEqual(snapshotUnit[13], 0);
});

test('Katapult: Feuerbälle erhöhen Schaden und haben einen eigenen Effekt', () => {
  const game = makeGame(2, { startingStage: 3, fogEnabled: false });
  Game.startGame(game);
  const [p1, p2] = players(game);
  game.units.clear();
  game.resources.clear();
  game.buildings.clear();
  p1.gold = 1000;
  const catapult = Game.createUnit(game, p1.id, 'catapult', 1400, 1250);
  const wall = Game.createBuilding(game, p2.id, 'wall', 1400, 1400, true);
  assert.strictEqual(Game.handleCommand(game, p1.id, { t: 'unitUpgrade', ids: [catapult.id], track: 'damage' }), null);
  assert.strictEqual(p1.gold, 944);
  assert.strictEqual(Game.handleCommand(game, p1.id, { t: 'attack', ids: [catapult.id], targetId: wall.id }), null);
  run(game, 0.1);
  assert(wall.hp <= 278, 'Feuerball verursacht nicht den erhöhten Schaden: ' + wall.hp);
  assert(game.fx.some((f) => f[1] === 5), 'Feuerball-Effekt fehlt');
});

test('Einzelupgrades: Gemischte Gruppen zahlen nur für berechtigte Einheiten', () => {
  const game = makeGame(2, { startingStage: 1 });
  Game.startGame(game);
  const p1 = players(game)[0];
  game.units.clear();
  p1.gold = 1000;
  const sword = Game.createUnit(game, p1.id, 'swordsman', 1400, 1400);
  const archer = Game.createUnit(game, p1.id, 'archer', 1450, 1400);
  sword.armorLevel = 1;
  sword.maxHp = 104;
  sword.hp = 104;
  assert.strictEqual(Game.handleCommand(game, p1.id, { t: 'unitUpgrade', ids: [sword.id, archer.id], track: 'armor' }), null);
  assert.strictEqual(sword.armorLevel, 1, 'gesperrte Einheit wurde trotz fehlender Stufe aufgewertet');
  assert.strictEqual(archer.armorLevel, 1);
  assert.strictEqual(archer.maxHp, 69);
  assert.strictEqual(p1.gold, 980);
  p1.stage = 3;
  assert.strictEqual(Game.handleCommand(game, p1.id, { t: 'unitUpgrade', ids: [sword.id, archer.id], track: 'armor' }), null);
  assert.strictEqual(sword.armorLevel, 2);
  assert.strictEqual(archer.armorLevel, 2);
  assert.strictEqual(p1.gold, 900);
});

test('Dorf-Upgrades: Tempo, Traglast, Kampfausbildung und Motivation', () => {
  const game = makeGame(2, { startingStage: 4, fogEnabled: false });
  Game.startGame(game);
  const [p1, p2] = players(game);
  game.units.clear();
  game.resources.clear();
  game.buildings.clear();
  p1.baseId = Game.createBuilding(game, p1.id, 'base', 400, 400, true).id;
  fillResources(p1);
  const villager = Game.createUnit(game, p1.id, 'villager', 1400, 1400);
  assert.strictEqual(Game.handleCommand(game, p1.id, { t: 'upgrade', key: 'speed' }), null);
  assert(Math.abs(villager.speed - 68.2) < 0.001);
  const fresh = Game.createUnit(game, p1.id, 'villager', 1500, 1500);
  assert(Math.abs(fresh.speed - 68.2) < 0.001);
  game.units.delete(fresh.id);
  assert.strictEqual(Game.handleCommand(game, p1.id, { t: 'upgrade', key: 'carry' }), null);
  const node = { id: game.nextId++, type: 'tree', x: 1400, y: 1400, radius: 16, amount: 100, maxAmount: 100, yields: 'wood' };
  game.resources.set(node.id, node);
  villager.order = { type: 'gather', resourceId: node.id, phase: 'gather', yieldsType: 'wood' };
  villager.carry = { type: 'wood', amount: 29 };
  run(game, 0.2);
  assert.strictEqual(villager.carry.amount, 30);
  assert.strictEqual(villager.order.phase, 'back');
  assert.strictEqual(Game.handleCommand(game, p1.id, { t: 'upgrade', key: 'training' }), null);
  const target = Game.createUnit(game, p2.id, 'swordsman', 1400, 1420);
  target.retargetIn = 999;
  assert.strictEqual(Game.handleCommand(game, p1.id, { t: 'attack', ids: [villager.id], targetId: target.id }), null);
  run(game, 0.1);
  assert.strictEqual(target.hp, 84, 'Kampfausbildung gibt nicht +4 Schaden: ' + target.hp);
  const soldier = Game.createUnit(game, p1.id, 'swordsman', 1500, 1500);
  soldier.armorLevel = 2;
  soldier.maxHp = 117;
  soldier.hp = 117;
  assert.strictEqual(Game.handleCommand(game, p1.id, { t: 'upgrade', key: 'armor' }), null);
  assert.strictEqual(soldier.maxHp, 146);
  assert.strictEqual(soldier.hp, 146);
});

test('Glocke: Alle Dorfbewohner werden zur Basis geholt', () => {
  const game = makeGame(2);
  Game.startGame(game);
  game.resources.clear();
  const p1 = players(game)[0];
  const base = game.buildings.get(p1.baseId);
  const villagers = unitsOf(game, p1.id).filter((u) => u.type === 'villager');
  villagers.forEach((u, i) => {
    u.x = 1000 + i * 30;
    u.y = 1000;
    u.buildQueue = [999];
    u.order = { type: 'gather', resourceId: 999, phase: 'to', yieldsType: 'wood' };
  });
  assert.strictEqual(Game.handleCommand(game, p1.id, { t: 'villagerRally' }), null);
  for (const u of villagers) {
    assert.strictEqual(u.buildQueue.length, 0);
    assert.strictEqual(u.order.type, 'move');
  }
  assert(game.events.some((e) => String(e[2]).includes('🔔')));
  run(game, 25);
  for (const u of villagers) assert(Math.hypot(u.x - base.x, u.y - base.y) < 150, 'Dorfbewohner kam nicht zur Basis');
});

test('Formationen: Linie und Block werden zur Zielrichtung ausgerichtet', () => {
  const game = makeGame(2, { fogEnabled: false });
  Game.startGame(game);
  const p1 = players(game)[0];
  game.units.clear();
  game.resources.clear();
  game.buildings.clear();
  const line = [0, 1, 2].map((i) => Game.createUnit(game, p1.id, 'swordsman', 1200 + i * 20, 1200));
  assert.strictEqual(Game.handleCommand(game, p1.id, { t: 'move', ids: line.map((u) => u.id), x: 1600, y: 1200, formation: 'line' }), null);
  assert.deepStrictEqual(line.map((u) => [u.order.x, u.order.y]), [[1600, 1176], [1600, 1200], [1600, 1224]]);
  const block = [0, 1, 2, 3].map(() => Game.createUnit(game, p1.id, 'swordsman', 1200, 1200));
  assert.strictEqual(Game.handleCommand(game, p1.id, { t: 'move', ids: block.map((u) => u.id), x: 1600, y: 1200, formation: 'block' }), null);
  assert.deepStrictEqual(block.map((u) => [u.order.x, u.order.y]), [[1588, 1188], [1588, 1212], [1612, 1188], [1612, 1212]]);
});

test('Stufen 1 bis 5: Gebäude, Einheiten und globale Meldungen', () => {
  const game = makeGame(2, { startingStage: 1 });
  Game.startGame(game);
  const p1 = players(game)[0];
  fillResources(p1);
  const villager = unitsOf(game, p1.id)[0];
  for (const [buildingType, stage] of [['stable', 2], ['silo', 2], ['tower', 2], ['workshop', 3], ['wall', 3], ['gate', 3]]) {
    const err = Game.handleCommand(game, p1.id, { t: 'build', ids: [villager.id], buildingType, x: 0, y: 0 });
    assert(err && err.includes('Stufe ' + stage), buildingType + ' war in Stufe 1 nicht gesperrt');
  }
  let err = Game.handleCommand(game, p1.id, { t: 'upgrade', key: 'tools' });
  assert(err && err.includes('Stufe 2'), 'Werkzeug war in Stufe 1 nicht gesperrt');
  err = Game.handleCommand(game, p1.id, { t: 'upgrade', key: 'training' });
  assert(err && err.includes('Stufe 3'), 'Kampfausbildung war in Stufe 1 nicht gesperrt');
  err = Game.handleCommand(game, p1.id, { t: 'upgrade', key: 'armor' });
  assert(err && err.includes('Stufe 4'), 'Motivation war in Stufe 1 nicht gesperrt');
  const workshop = Game.createBuilding(game, p1.id, 'workshop', 1400, 1400, true);
  err = Game.handleCommand(game, p1.id, { t: 'train', buildingId: workshop.id, unitType: 'catapult' });
  assert(err && err.includes('Stufe 3'), 'Katapult war in Stufe 1 nicht gesperrt');
  err = Game.handleCommand(game, p1.id, { t: 'train', buildingId: workshop.id, unitType: 'ram' });
  assert(err && err.includes('Stufe 4'), 'Rammbock war in Stufe 1 nicht gesperrt');
  assert(Game.handleCommand(game, p1.id, { t: 'advance', stage: 3 }), 'Stufe 3 konnte ohne Stufe 2 erreicht werden');
  for (let stage = 2; stage <= 5; stage++) {
    assert.strictEqual(Game.handleCommand(game, p1.id, { t: 'advance', stage }), null);
    assert.strictEqual(p1.stage, stage);
    assert(game.events.some((e) => String(e[2]).includes(p1.name) && String(e[2]).includes('Stufe ' + stage) && e[3] === 0), 'globale Meldung für Stufe ' + stage + ' fehlt');
    if (stage === 2) {
      err = Game.handleCommand(game, p1.id, { t: 'train', buildingId: workshop.id, unitType: 'catapult' });
      assert(err && err.includes('Stufe 3'), 'Katapult war in Stufe 2 nicht gesperrt');
    }
    if (stage === 3) assert.strictEqual(Game.handleCommand(game, p1.id, { t: 'train', buildingId: workshop.id, unitType: 'catapult' }), null);
    if (stage === 4) assert.strictEqual(Game.handleCommand(game, p1.id, { t: 'train', buildingId: workshop.id, unitType: 'ram' }), null);
  }
  assert(Game.handleCommand(game, p1.id, { t: 'advance', stage: 6 }), 'Stufe 6 sollte nicht verfügbar sein');
  run(game, 45);
  assert(unitsOf(game, p1.id).some((u) => u.type === 'catapult'), 'Katapult wurde nach Freischaltung nicht ausgebildet');
  assert(unitsOf(game, p1.id).some((u) => u.type === 'ram'), 'Rammbock wurde nach Freischaltung nicht ausgebildet');
});

test('Waffen und Rammbock: mehr Schaden beziehungsweise Belagerungsbonus', () => {
  const game = makeGame(2);
  Game.startGame(game);
  game.resources.clear();
  const [p1, p2] = players(game);
  p1.stage = 4;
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
  for (const dy of [0, 40, -40, 80, -80]) {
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
  let activeOrder = villager.order;
  while (activeOrder.then) activeOrder = activeOrder.then;
  assert.strictEqual(activeOrder.siteId, sites[1], 'Bau-Warteschlange wurde beim Abbruch nicht fortgesetzt');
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
  assert.deepStrictEqual(Game.buildSnapshot(game, p1.id).bombards, [[cat.id, 1400, 1400, 55]]);
  run(game, 3);
  assert.strictEqual(target.hp, 40, 'zweiter Schuss ohne neuen Befehl fehlt: ' + target.hp);
  assert.strictEqual(cat.order.type, 'bombard');
  assert.strictEqual(Game.handleCommand(game, p1.id, { t: 'stop', ids: [cat.id] }), null);
  assert.strictEqual(cat.order.type, 'idle');
  assert.strictEqual(cat.order.hold, true);
  assert.strictEqual(Game.buildSnapshot(game, p1.id).bombards.length, 0);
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

test('Dichter Wald: Einheiten laufen herum; Rodung macht den Weg frei', () => {
  const game = makeGame(2);
  Game.startGame(game);
  const p1 = players(game)[0];
  for (const u of [...game.units.values()]) game.units.delete(u.id);
  game.resources.clear();
  const forest = { id: game.nextId++, type: 'forest', x: 1400, y: 1400, radius: 26, amount: 10, maxAmount: 10, yields: 'wood' };
  game.resources.set(forest.id, forest);
  const walker = Game.createUnit(game, p1.id, 'swordsman', 1400, 1300);
  Game.handleCommand(game, p1.id, { t: 'move', ids: [walker.id], x: 1400, y: 1500 });
  let minDist = Infinity;
  for (let i = 0; i < 60; i++) {
    Game.tick(game, 0.1);
    minDist = Math.min(minDist, Math.hypot(walker.x - forest.x, walker.y - forest.y));
  }
  assert(walker.y > 1420, 'Einheit umläuft den Wald nicht bis zum Ziel: y=' + walker.y.toFixed(1));
  assert(minDist >= 34.5, 'Einheit überschneidet den Wald statt ihn zu umlaufen: ' + minDist.toFixed(1));
  assert(game.resources.has(forest.id), 'Wald wurde beim Umlaufen zerstört');
  const gatherer = Game.createUnit(game, p1.id, 'villager', 1340, 1400);
  const err = Game.handleCommand(game, p1.id, { t: 'gather', ids: [gatherer.id], resourceId: forest.id });
  assert.strictEqual(err, null);
  run(game, 12);
  assert(!game.resources.has(forest.id), 'Wald wurde nicht gerodet');
  Game.handleCommand(game, p1.id, { t: 'move', ids: [walker.id], x: 1400, y: 1300 });
  run(game, 8);
  assert(walker.y < 1380, 'Gerodeter Wald ist nicht passierbar: y=' + walker.y.toFixed(1));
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
    for (const resource of game.resources.values()) {
      if (resource.type === 'field') continue;
      assert.strictEqual(resource.x % 40, 0, 'Ressource ist nicht am 40er-Raster: ' + resource.type);
      assert.strictEqual(resource.y % 40, 0, 'Ressource ist nicht am 40er-Raster: ' + resource.type);
    }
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

test('Produktionskarte: 4200er Karte, neue Startplätze und dichte Ressourcen', () => {
  const create = (seed, count) => {
    const game = makeGame(count, { mapSize: 4200, randomSpawns: true, startingStage: 1 });
    game.rngState = seed;
    Game.startGame(game);
    return game;
  };
  const first = create(111, 2);
  const second = create(222, 2);
  const bases = (game) => [...game.buildings.values()].filter((b) => b.type === 'base');
  assert.strictEqual(first.mapSize, 4200);
  assert.notDeepStrictEqual(bases(first).map((b) => [b.x, b.y]), bases(second).map((b) => [b.x, b.y]), 'Startplätze wiederholen sich');
  for (const game of [first, second]) {
    const [a, b] = bases(game);
    assert(Math.hypot(a.x - b.x, a.y - b.y) > game.mapSize * 0.4, 'Startplätze liegen zu nah beieinander');
    assert(game.resources.size > 1000, 'Produktionskarte ist zu leer: ' + game.resources.size);
    assert([...game.resources.values()].filter((r) => r.type === 'forest').length > 550, 'Auf der Produktionskarte fehlt Wald');
    assert(JSON.stringify(Game.buildSnapshot(game)).length < 200000, 'Snapshot ist zu groß');
    for (const p of players(game)) assert.deepStrictEqual([p.wood, p.food, p.gold, p.stone, p.iron], [200, 200, 100, 100, 0]);
  }
  const six = create(333, 6);
  const spawnPoints = bases(six);
  assert.strictEqual(spawnPoints.length, 6);
  for (let i = 0; i < spawnPoints.length; i++) {
    for (let j = i + 1; j < spawnPoints.length; j++) {
      assert(Math.hypot(spawnPoints[i].x - spawnPoints[j].x, spawnPoints[i].y - spawnPoints[j].y) > six.mapSize * 0.2, 'Sechs Startplätze sind nicht genug verteilt');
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
  assert.strictEqual(back.units[0].length, 14);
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

test('Feld: dauerhafte Nahrung, Besitzer-Schutz und Abriss', () => {
  const game = makeGame(2, { startingStage: 1, fogEnabled: false });
  Game.startGame(game);
  const [p1, p2] = players(game);
  game.units.clear();
  game.buildings.clear();
  game.resources.clear();
  p1.food = 0;
  p1.wood = 0;
  const base1 = Game.createBuilding(game, p1.id, 'base', 900, 1000, true);
  const base2 = Game.createBuilding(game, p2.id, 'base', 2400, 2400, true);
  p1.baseId = base1.id;
  p2.baseId = base2.id;
  const field = Game.createBuilding(game, p1.id, 'field', 1100, 1000, true);
  const node = game.resources.get(field.id);
  assert(node && node.type === 'field' && node.owner === p1.id, 'Feld-Ressource fehlt oder gehört nicht dem Besitzer');
  assert.strictEqual(node.amount, 80);
  const enemy = Game.createUnit(game, p2.id, 'villager', 2400, 2400);
  assert(Game.handleCommand(game, p2.id, { t: 'gather', ids: [enemy.id], resourceId: field.id }).includes('anderen Spieler'));
  const villager = Game.createUnit(game, p1.id, 'villager', 1140, 1000);
  assert.strictEqual(Game.handleCommand(game, p1.id, { t: 'gather', ids: [villager.id], resourceId: field.id }), null);
  run(game, 45);
  assert(p1.food > 0, 'Feld lieferte keine Nahrung am Lager ab');
  assert(game.resources.has(field.id), 'Erneuerbares Feld wurde nach der Ernte gelöscht');
  assert(node.amount > 0 && node.amount <= node.maxAmount, 'Feld-Wachstumszyklus ist ungültig: ' + node.amount);
  assert.strictEqual(Game.handleCommand(game, p1.id, { t: 'demolish', buildingId: field.id }), null);
  assert(!game.resources.has(field.id), 'Abriss hat die verknüpfte Feld-Ressource nicht entfernt');
  assert(p1.wood > 0, 'Feld-Abriss hat keine Rückerstattung gegeben');
});

test('Obstbaum: erneuerbare Äpfel, Ernte, Ablieferung, Ausbau und Abriss', () => {
  const { game, p1, p2 } = comfortGame();
  p1.stage = 1;
  const builder = Game.createUnit(game, p1.id, 'villager', 900, 1000);
  const woodBefore = p1.wood;
  const foodBefore = p1.food;
  assert.strictEqual(Game.handleCommand(game, p1.id, { t: 'build', ids: [builder.id], buildingType: 'appletree', x: 1000, y: 1000 }), null);
  assert.strictEqual(p1.wood, woodBefore - 20);
  assert.strictEqual(p1.food, foodBefore - 20);
  const tree = [...game.buildings.values()].find((b) => b.type === 'appletree');
  assert(tree && !tree.complete && tree.gridSize === 1, 'Obstbaum-Baustelle oder 1×1-Footprint fehlt');
  assert(!game.resources.has(tree.id), 'Unfertiger Obstbaum trägt bereits Äpfel');
  run(game, 10);
  assert(tree.complete, 'Obstbaum wurde nicht fertig gebaut');
  const node = game.resources.get(tree.id);
  assert(node && node.type === 'apples' && node.owner === p1.id && node.amount === 60, 'Apfelvorrat fehlt oder ist falsch');
  const snapshot = Game.buildSnapshot(game, p1.id);
  assert.strictEqual(snapshot.buildings.find((b) => b[0] === tree.id)[2], 23);
  assert.strictEqual(snapshot.resources.find((r) => r[0] === tree.id)[1], 7);
  const enemy = Game.createUnit(game, p2.id, 'villager', 2400, 2400);
  assert(Game.handleCommand(game, p2.id, { t: 'gather', ids: [enemy.id], resourceId: tree.id }).includes('anderen Spieler'));
  const villager = Game.createUnit(game, p1.id, 'villager', 1040, 1000);
  p1.food = 0;
  assert.strictEqual(Game.handleCommand(game, p1.id, { t: 'gather', ids: [villager.id], resourceId: tree.id }), null);
  run(game, 45);
  assert(p1.food > 0, 'Äpfel wurden nicht als Nahrung abgeliefert');
  assert(game.resources.has(tree.id) && node.amount > 0 && node.amount <= node.maxAmount, 'Apfelvorrat erneuert sich nicht');
  assert.strictEqual(Game.handleCommand(game, p1.id, { t: 'demolish', buildingId: tree.id }), null);
  assert(!game.resources.has(tree.id), 'Abriss hat den Apfelvorrat nicht entfernt');

  const harvest = (upgraded, withWindmill = false) => {
    const unitTypes = { ...CONFIG.unitTypes, villager: { ...CONFIG.unitTypes.villager, carryCapacity: 1000 } };
    const { game: harvestGame, p1: owner } = comfortGame({ unitTypes });
    const appleTree = Game.createBuilding(harvestGame, owner.id, 'appletree', 1000, 1000, true, 1);
    if (withWindmill) Game.createBuilding(harvestGame, owner.id, 'windmill', 1100, 1000, true, 2);
    if (upgraded) {
      fillResources(owner);
      assert.strictEqual(Game.handleCommand(harvestGame, owner.id, { t: 'upgradeBuilding', buildingId: appleTree.id }), null);
    }
    const worker = Game.createUnit(harvestGame, owner.id, 'villager', 1040, 1000);
    worker.order = { type: 'gather', resourceId: appleTree.id, phase: 'gather', yieldsType: 'food' };
    run(harvestGame, 5);
    return 60 - harvestGame.resources.get(appleTree.id).amount;
  };
  assert(Math.abs(harvest(false) - 30) < 0.001, 'Normale Apfelernte ist falsch');
  assert(Math.abs(harvest(true) - 37.5) < 0.001, 'Obstbaum-Ausbau steigert die Apfelernte nicht um 25 %');
  assert(Math.abs(harvest(false, true) - 30) < 0.001, 'Windmühle verstärkt fälschlich die Apfelernte');
});

test('Obstbaum: direkte 1×1-Nachbarschaft trotz verknüpften Apfelvorrats', () => {
  const { game, p1 } = comfortGame();
  p1.stage = 1;
  const first = Game.createBuilding(game, p1.id, 'appletree', 1000, 1000, true, 1);
  const builder = Game.createUnit(game, p1.id, 'villager', 900, 1000);
  assert(game.resources.get(first.id).type === 'apples', 'Test benötigt den verknüpften Apfelvorrat');
  assert.strictEqual(Game.handleCommand(game, p1.id, { t: 'build', ids: [builder.id], buildingType: 'appletree', x: 1040, y: 1000, grid: true }), null, 'Erster direkter Nachbar wurde abgelehnt');
  assert.strictEqual(Game.handleCommand(game, p1.id, { t: 'build', ids: [builder.id], buildingType: 'appletree', x: 1080, y: 1000, grid: true }), null, 'Zweiter direkter Nachbar wurde abgelehnt');
  const overlapError = Game.handleCommand(game, p1.id, { t: 'build', ids: [builder.id], buildingType: 'appletree', x: 1040, y: 1000, grid: true });
  assert(overlapError && overlapError.includes('Gebäude'), 'Obstbaum-Überlappung wurde nicht am Gebäude-Footprint abgelehnt');
  const trees = [...game.buildings.values()].filter((b) => b.type === 'appletree');
  assert.strictEqual(trees.length, 3);
  assert(trees.every((b) => b.gridSize === 1), 'Obstbaum-Nachbarschaft verändert den 1×1-Footprint');
});

test('Windmühle: +50 % Feldernte im Umkreis ohne Stapelung', () => {
  const harvest = (windmills) => {
    const unitTypes = { ...CONFIG.unitTypes, villager: { ...CONFIG.unitTypes.villager, carryCapacity: 1000 } };
    const game = makeGame(2, { startingStage: 2, fogEnabled: false, unitTypes });
    Game.startGame(game);
    const [p1, p2] = players(game);
    game.units.clear();
    game.buildings.clear();
    game.resources.clear();
    const base1 = Game.createBuilding(game, p1.id, 'base', 700, 1000, true);
    const base2 = Game.createBuilding(game, p2.id, 'base', 2400, 2400, true);
    p1.baseId = base1.id;
    p2.baseId = base2.id;
    const field = Game.createBuilding(game, p1.id, 'field', 1100, 1000, true);
    for (let i = 0; i < windmills; i++) Game.createBuilding(game, p1.id, 'windmill', 1150 + i * 70, 1000, true);
    const villager = Game.createUnit(game, p1.id, 'villager', 1140, 1000);
    villager.order = { type: 'gather', resourceId: field.id, phase: 'gather', yieldsType: 'food' };
    run(game, 5);
    return game.resources.get(field.id).amount;
  };
  const normal = harvest(0);
  const boosted = harvest(1);
  const stacked = harvest(2);
  assert(Math.abs(normal - 50) < 0.001, 'Normale Feldernte falsch: ' + normal);
  assert(Math.abs(boosted - 35) < 0.001, 'Windmühlen-Bonus fehlt oder ist falsch: ' + boosted);
  assert(Math.abs(stacked - boosted) < 0.001, 'Mehrere Windmühlen stapeln unerwartet: ' + stacked);
});

test('Haus: +5 Einheitenlimit, maximal +50 und Limit beim Abriss', () => {
  const game = makeGame(2, { startingStage: 1, fogEnabled: false, maxUnitsPerPlayer: 1 });
  Game.startGame(game);
  const [p1, p2] = players(game);
  game.units.clear();
  game.buildings.clear();
  game.resources.clear();
  const base1 = Game.createBuilding(game, p1.id, 'base', 700, 700, true);
  const base2 = Game.createBuilding(game, p2.id, 'base', 2400, 2400, true);
  p1.baseId = base1.id;
  p2.baseId = base2.id;
  const barracks = Game.createBuilding(game, p1.id, 'barracks', 1000, 1000, true);
  Game.createUnit(game, p1.id, 'swordsman', 1200, 1200);
  fillResources(p1);
  assert.strictEqual(Game.handleCommand(game, p1.id, { t: 'train', buildingId: barracks.id, unitType: 'swordsman' }), null);
  run(game, 20);
  assert.strictEqual(unitsOf(game, p1.id).length, 1, 'Einheitenlimit blockierte die Produktion nicht');
  const houses = [Game.createBuilding(game, p1.id, 'house', 1100, 1000, true)];
  let snapshotPlayer = Game.buildSnapshot(game, p1.id).players.find((p) => p.id === p1.id);
  assert.strictEqual(snapshotPlayer.unitCap, 6);
  assert.strictEqual(snapshotPlayer.unitCount, 1);
  run(game, 20);
  assert.strictEqual(unitsOf(game, p1.id).length, 2, 'Haus-Limit ermöglichte die Ausbildung nicht');
  for (let i = 0; i < 10; i++) houses.push(Game.createBuilding(game, p1.id, 'house', 1400 + i * 70, 1400, true));
  snapshotPlayer = Game.buildSnapshot(game, p1.id).players.find((p) => p.id === p1.id);
  assert.strictEqual(snapshotPlayer.unitCap, 51, 'Haus-Bonus ist nicht auf +50 begrenzt: ' + snapshotPlayer.unitCap);
  assert.strictEqual(snapshotPlayer.unitCount, 2);
  for (const house of houses.slice(0, 2)) assert.strictEqual(Game.handleCommand(game, p1.id, { t: 'demolish', buildingId: house.id }), null);
  snapshotPlayer = Game.buildSnapshot(game, p1.id).players.find((p) => p.id === p1.id);
  assert.strictEqual(snapshotPlayer.unitCap, 46, 'Abriss hat das Haus-Limit nicht aktualisiert');
});

test('Dorfbau: Mauer- und Wegstrecken werden atomar gebaut', () => {
  const game = makeGame(2, { startingStage: 3, fogEnabled: false });
  Game.startGame(game);
  const [p1, p2] = players(game);
  game.units.clear();
  game.buildings.clear();
  game.resources.clear();
  const base1 = Game.createBuilding(game, p1.id, 'base', 500, 500, true);
  const base2 = Game.createBuilding(game, p2.id, 'base', 2400, 2400, true);
  p1.baseId = base1.id;
  p2.baseId = base2.id;
  fillResources(p1);
  const builders = [Game.createUnit(game, p1.id, 'villager', 900, 900), Game.createUnit(game, p1.id, 'villager', 940, 900)];
  const ids = builders.map((u) => u.id);
  const stoneBefore = p1.stone;
  const points = [{ x: 1000, y: 1000 }, { x: 1040, y: 1000 }, { x: 1080, y: 1000 }];
  assert.strictEqual(Game.handleCommand(game, p1.id, { t: 'buildMany', ids, buildingType: 'road', points }), null);
  assert.strictEqual(p1.stone, stoneBefore - 3);
  const roads = [...game.buildings.values()].filter((b) => b.type === 'road');
  assert.strictEqual(roads.length, 3);
  run(game, 6.5);
  assert(roads.every((b) => b.complete), 'Wegstrecke wurde nicht vollständig gebaut');
  assert(game.roadVersion > 0, 'Wegversion wurde nicht aktualisiert');
  const beforeInvalid = game.buildings.size;
  const resourcesBefore = p1.stone;
  const err = Game.handleCommand(game, p1.id, { t: 'buildMany', ids, buildingType: 'road', points: [{ x: 1200, y: 1200 }, points[0]] });
  assert(err, 'Überlappende Strecke wurde akzeptiert');
  assert.strictEqual(game.buildings.size, beforeInvalid, 'Ungültige Strecke wurde teilweise gebaut');
  assert.strictEqual(p1.stone, resourcesBefore, 'Ungültige Strecke hat Ressourcen abgezogen');
  const woodBefore = p1.wood;
  assert.strictEqual(Game.handleCommand(game, p1.id, { t: 'buildMany', ids, buildingType: 'wall', points: [{ x: 1600, y: 1600 }, { x: 1640, y: 1600 }, { x: 1680, y: 1600 }] }), null);
  assert.strictEqual([...game.buildings.values()].filter((b) => b.type === 'wall').length, 3);
  assert.strictEqual(p1.stone, resourcesBefore - 30);
  assert.strictEqual(p1.wood, woodBefore);
});

test('Reparatur: Dorfbewohner reparieren gegen Kosten und Schmiede beschleunigt', () => {
  const setup = (withSmithy) => {
    const game = makeGame(2, { startingStage: 3, fogEnabled: false });
    Game.startGame(game);
    const [p1, p2] = players(game);
    game.units.clear();
    game.buildings.clear();
    game.resources.clear();
    const base1 = Game.createBuilding(game, p1.id, 'base', 500, 500, true);
    const base2 = Game.createBuilding(game, p2.id, 'base', 2400, 2400, true);
    p1.baseId = base1.id;
    p2.baseId = base2.id;
    fillResources(p1);
    const house = Game.createBuilding(game, p1.id, 'house', 1000, 1000, true);
    house.hp = 100;
    if (withSmithy) Game.createBuilding(game, p1.id, 'smithy', 1200, 1000, true);
    const villager = Game.createUnit(game, p1.id, 'villager', 1120, 1000);
    assert.strictEqual(Game.handleCommand(game, p1.id, { t: 'repair', buildingId: house.id, ids: [villager.id] }), null);
    return { game, p1, p2, house, villager };
  };
  const normal = setup(false);
  const boosted = setup(true);
  run(normal.game, 2);
  run(boosted.game, 2);
  assert(normal.house.hp > 100, 'Reparatur heilte keine HP');
  assert(boosted.house.hp > normal.house.hp, 'Schmiede beschleunigte die Reparatur nicht');
  assert(normal.p1.wood < 2000 && boosted.p1.wood < 2000, 'Reparatur kostete keine Ressourcen');
  const normalCostPerHp = (2000 - normal.p1.wood) / (normal.house.hp - 100);
  const boostedCostPerHp = (2000 - boosted.p1.wood) / (boosted.house.hp - 100);
  assert(boostedCostPerHp < normalCostPerHp, 'Schmiede senkte die Reparaturkosten pro HP nicht');
  assert(Game.handleCommand(normal.game, normal.p2.id, { t: 'repair', buildingId: normal.house.id, ids: [] }).includes('nicht gefunden'));
  run(normal.game, 18);
  assert.strictEqual(normal.house.hp, normal.house.maxHp, 'Reparatur wurde nicht fertiggestellt');
  const blocked = setup(false);
  Game.createBuilding(blocked.game, blocked.p1.id, 'wall', 1060, 1000, true);
  assert.strictEqual(Game.handleCommand(blocked.game, blocked.p1.id, { t: 'repair', buildingId: blocked.house.id, ids: [blocked.villager.id] }), null);
  assert(blocked.villager.order.then, 'Reparatur plante keine Umgehung um die Mauer');
});

test('Dorfgebäude: Brunnen, Bienenstock, Schafweide und dauerhaftes Denkmal', () => {
  const game = makeGame(2, { startingStage: 3, fogEnabled: false });
  Game.startGame(game);
  const [p1, p2] = players(game);
  game.units.clear();
  game.buildings.clear();
  game.resources.clear();
  const base1 = Game.createBuilding(game, p1.id, 'base', 500, 500, true);
  const base2 = Game.createBuilding(game, p2.id, 'base', 2400, 2400, true);
  p1.baseId = base1.id;
  p2.baseId = base2.id;
  p1.food = 0;
  Game.createBuilding(game, p1.id, 'apiary', 800, 800, true);
  Game.createBuilding(game, p1.id, 'pasture', 900, 800, true);
  Game.createBuilding(game, p1.id, 'well', 1000, 1000, true);
  const patient = Game.createUnit(game, p1.id, 'swordsman', 1100, 1000);
  patient.hp = 50;
  const enemy = Game.createUnit(game, p2.id, 'swordsman', 1300, 1000);
  enemy.hp = 50;
  run(game, 5);
  assert(Math.abs(p1.food - 1.75) < 0.001, 'Passive Nahrung von Bienenstock und Schafweide falsch: ' + p1.food);
  assert(patient.hp > 50, 'Brunnen heilte nicht');
  assert.strictEqual(enemy.hp, 50, 'Brunnen heilte einen Gegner');
  const hpBeforeRecentDamage = patient.hp;
  patient.lastDamagedTick = game.tick;
  run(game, 1);
  assert.strictEqual(patient.hp, hpBeforeRecentDamage, 'Brunnen heilte trotz frischem Schaden');
  const capBefore = Game.buildSnapshot(game, p1.id).players.find((p) => p.id === p1.id).unitCap;
  const monument = Game.createBuilding(game, p1.id, 'monument', 1400, 1400, true);
  const capWithMonument = Game.buildSnapshot(game, p1.id).players.find((p) => p.id === p1.id).unitCap;
  assert.strictEqual(capWithMonument, capBefore + 10, 'Denkmal gibt keinen dauerhaften Bonus');
  const villager = Game.createUnit(game, p1.id, 'villager', 1450, 1400);
  fillResources(p1);
  assert(Game.handleCommand(game, p1.id, { t: 'build', ids: [villager.id], buildingType: 'monument', x: 1600, y: 1600 }).includes('nur ein'));
  assert.strictEqual(Game.handleCommand(game, p1.id, { t: 'demolish', buildingId: monument.id }), null);
  assert.strictEqual(Game.buildSnapshot(game, p1.id).players.find((p) => p.id === p1.id).unitCap, capBefore, 'Denkmal-Bonus blieb nach Abriss bestehen');
});

test('Sägewerk und Mine: großer Sammelradius ohne Stapelung', () => {
  const harvest = (buildingType, resourceType, distance, count = 1, withPlaza = false) => {
    const unitTypes = { ...CONFIG.unitTypes, villager: { ...CONFIG.unitTypes.villager, carryCapacity: 1000 } };
    const game = makeGame(2, { startingStage: 3, fogEnabled: false, unitTypes });
    Game.startGame(game);
    const [p1, p2] = players(game);
    game.units.clear();
    game.buildings.clear();
    game.resources.clear();
    const base1 = Game.createBuilding(game, p1.id, 'base', 500, 500, true);
    const base2 = Game.createBuilding(game, p2.id, 'base', 2400, 2400, true);
    p1.baseId = base1.id;
    p2.baseId = base2.id;
    const nodeId = game.nextId++;
    const def = CONFIG.resourceTypes[resourceType];
    game.resources.set(nodeId, { id: nodeId, type: resourceType, x: 1000, y: 1000, radius: def.radius, amount: 1000, maxAmount: 1000, yields: def.yields });
    for (let i = 0; i < count; i++) Game.createBuilding(game, p1.id, buildingType, 1000 + distance + i * 50, 1000, true);
    if (withPlaza) Game.createBuilding(game, p1.id, 'plaza', 1000, 1400, true);
    const villager = Game.createUnit(game, p1.id, 'villager', 1040, 1000);
    villager.order = { type: 'gather', resourceId: nodeId, phase: 'gather', yieldsType: def.yields };
    run(game, 5);
    return 1000 - game.resources.get(nodeId).amount;
  };
  assert(Math.abs(harvest('sawmill', 'tree', 400) - 45) < 0.001, 'Sägewerk-Bonus im großen Radius fehlt');
  assert(Math.abs(harvest('sawmill', 'tree', 500) - 30) < 0.001, 'Sägewerk wirkt außerhalb seines Radius');
  assert(Math.abs(harvest('sawmill', 'tree', 400, 2) - 45) < 0.001, 'Sägewerke stapeln');
  assert(Math.abs(harvest('mine', 'stone', 400) - 45) < 0.001, 'Mine verstärkt Stein nicht');
  assert(Math.abs(harvest('mine', 'iron', 400) - 45) < 0.001, 'Mine verstärkt Eisen nicht');
  assert(Math.abs(harvest('mine', 'tree', 400) - 30) < 0.001, 'Mine verstärkt fälschlich Holz');
  assert(Math.abs(harvest('sawmill', 'tree', 400, 1, true) - 56.25) < 0.001, 'Dorfplatz verstärkt die Arbeit nicht');
});

test('Sägewerk, Mine und Windmühle: Ablage akzeptiert nur passende Rohstoffe', () => {
  const game = makeGame(2, { startingStage: 3, fogEnabled: false });
  Game.startGame(game);
  const [p1, p2] = players(game);
  game.units.clear();
  game.buildings.clear();
  game.resources.clear();
  const base1 = Game.createBuilding(game, p1.id, 'base', 500, 500, true);
  const base2 = Game.createBuilding(game, p2.id, 'base', 2400, 2400, true);
  p1.baseId = base1.id;
  p2.baseId = base2.id;
  const sawmill = Game.createBuilding(game, p1.id, 'sawmill', 1000, 1200, true);
  const mine = Game.createBuilding(game, p1.id, 'mine', 1200, 1200, true);
  const windmill = Game.createBuilding(game, p1.id, 'windmill', 1200, 1000, true);
  const villager = Game.createUnit(game, p1.id, 'villager', 1100, 1000);
  villager.carry = { type: 'wood', amount: 20 };
  villager.order = { type: 'gather', phase: 'back', resourceId: 9999, yieldsType: 'wood' };
  Game.tick(game, 0.1);
  assert.strictEqual(villager.order.dropOffId, sawmill.id, 'Sägewerk nahm Holz nicht an');
  villager.carry = { type: 'stone', amount: 20 };
  villager.order = { type: 'gather', phase: 'back', resourceId: 9999, yieldsType: 'stone' };
  Game.tick(game, 0.1);
  assert.strictEqual(villager.order.dropOffId, mine.id, 'Mine nahm Stein nicht an');
  villager.carry = { type: 'iron', amount: 20 };
  villager.order = { type: 'gather', phase: 'back', resourceId: 9999, yieldsType: 'iron' };
  Game.tick(game, 0.1);
  assert.strictEqual(villager.order.dropOffId, mine.id, 'Mine nahm Eisen nicht an');
  villager.x = 1200;
  villager.y = 1044;
  p1.food = 0;
  villager.carry = { type: 'food', amount: 20 };
  villager.order = { type: 'gather', phase: 'back', resourceId: 9999, yieldsType: 'food' };
  Game.tick(game, 0.1);
  assert.strictEqual(villager.order.dropOffId, windmill.id, 'Windmühle nahm Nahrung nicht an');
  assert.strictEqual(p1.food, 20, 'Nahrung wurde nicht tatsächlich in der Windmühle abgeliefert');
  game.buildings.delete(windmill.id);
  villager.carry = { type: 'food', amount: 20 };
  villager.order = { type: 'gather', phase: 'back', resourceId: 9999, yieldsType: 'food' };
  Game.tick(game, 0.1);
  assert.strictEqual(villager.order.dropOffId, base1.id, 'Sägewerk oder Mine nahm fälschlich Nahrung an');
  villager.carry = { type: 'wood', amount: 20 };
  game.buildings.delete(sawmill.id);
  villager.order = { type: 'gather', phase: 'back', resourceId: 9999, yieldsType: 'wood' };
  Game.tick(game, 0.1);
  assert.strictEqual(villager.order.dropOffId, base1.id, 'Mine nahm fälschlich Holz an');
});

test('Wege: höheres Tempo und automatisch schnellere Umwege', () => {
  const setup = () => {
    const game = makeGame(2, { startingStage: 3, fogEnabled: false });
    Game.startGame(game);
    const [p1, p2] = players(game);
    game.units.clear();
    game.buildings.clear();
    game.resources.clear();
    const base1 = Game.createBuilding(game, p1.id, 'base', 500, 500, true);
    const base2 = Game.createBuilding(game, p2.id, 'base', 2400, 2400, true);
    p1.baseId = base1.id;
    p2.baseId = base2.id;
    const unit = Game.createUnit(game, p1.id, 'villager', 1000, 1000);
    return { game, p1, unit };
  };
  const grass = setup();
  const road = setup();
  for (let x = 1000; x <= 1400; x += 40) {
    Game.createBuilding(road.game, road.p1.id, 'road', x, 1080, true);
  }
  for (const y of [1000, 1040]) {
    Game.createBuilding(road.game, road.p1.id, 'road', 1000, y, true);
    Game.createBuilding(road.game, road.p1.id, 'road', 1400, y, true);
  }
  assert.strictEqual(Game.handleCommand(grass.game, grass.p1.id, { t: 'move', ids: [grass.unit.id], x: 1400, y: 1000 }), null);
  assert.strictEqual(Game.handleCommand(road.game, road.p1.id, { t: 'move', ids: [road.unit.id], x: 1400, y: 1000 }), null);
  assert(!grass.unit.order.then, 'Grasweg wurde unnötig umgeleitet');
  assert(road.unit.order.then, 'Schnellerer Weg-Umweg wurde nicht gewählt');
  let grassArrival = -1;
  let roadArrival = -1;
  for (let step = 1; step <= 120 && (grassArrival < 0 || roadArrival < 0); step++) {
    Game.tick(grass.game, 0.1);
    Game.tick(road.game, 0.1);
    if (grassArrival < 0 && grass.unit.order.type === 'idle') grassArrival = step;
    if (roadArrival < 0 && road.unit.order.type === 'idle') roadArrival = step;
  }
  assert(grassArrival > 0 && roadArrival > 0, 'Eine Route erreichte ihr Ziel nicht');
  assert(roadArrival < grassArrival, `Weg-Route war nicht schneller: ${roadArrival} gegen ${grassArrival}`);
  const direct = setup();
  Game.handleCommand(direct.game, direct.p1.id, { t: 'move', ids: [direct.unit.id], x: 1200, y: 1000 });
  const before = direct.unit.x;
  Game.createBuilding(direct.game, direct.p1.id, 'road', 1000, 1000, true);
  Game.createBuilding(direct.game, direct.p1.id, 'road', 1040, 1000, true);
  Game.createBuilding(direct.game, direct.p1.id, 'road', 1080, 1000, true);
  Game.createBuilding(direct.game, direct.p1.id, 'road', 1120, 1000, true);
  Game.createBuilding(direct.game, direct.p1.id, 'road', 1160, 1000, true);
  Game.createBuilding(direct.game, direct.p1.id, 'road', 1200, 1000, true);
  run(direct.game, 1);
  assert(direct.unit.x - before > 62, 'Weg beschleunigte die Bewegung nicht');
});

test('Dorfbau: lange Strecken bleiben vollständig eingeplant', () => {
  const game = makeGame(2, { startingStage: 3, fogEnabled: false });
  Game.startGame(game);
  const [p1, p2] = players(game);
  game.units.clear();
  game.buildings.clear();
  game.resources.clear();
  const base1 = Game.createBuilding(game, p1.id, 'base', 500, 500, true);
  const base2 = Game.createBuilding(game, p2.id, 'base', 2400, 2400, true);
  p1.baseId = base1.id;
  p2.baseId = base2.id;
  fillResources(p1);
  const villager = Game.createUnit(game, p1.id, 'villager', 900, 2000);
  const points = Array.from({ length: 25 }, (_, i) => ({ x: 1000 + i * 40, y: 2000 }));
  assert.strictEqual(Game.handleCommand(game, p1.id, { t: 'buildMany', ids: [villager.id], buildingType: 'road', points }), null);
  assert.strictEqual([...game.buildings.values()].filter((b) => b.type === 'road').length, 25);
  const assigned = (villager.order.type === 'build' ? 1 : 0) + villager.buildQueue.length;
  assert.strictEqual(assigned, 25, 'Lange Strecke wurde durch die Bauwarteschlange abgeschnitten');
});

test('Aussichtsturm: große Sicht ohne Angriffsfunktion', () => {
  const game = makeGame(2, { startingStage: 2, fogEnabled: true, randomSpawns: false });
  Game.startGame(game);
  const [p1, p2] = players(game);
  game.units.clear();
  game.buildings.clear();
  game.resources.clear();
  const base1 = Game.createBuilding(game, p1.id, 'base', 500, 500, true);
  const base2 = Game.createBuilding(game, p2.id, 'base', 2400, 2400, true);
  p1.baseId = base1.id;
  p2.baseId = base2.id;
  const enemy = Game.createUnit(game, p2.id, 'swordsman', 1200, 500);
  enemy.order = { type: 'idle', hold: true };
  assert(!Game.buildSnapshot(game, p1.id).units.some((u) => u[0] === enemy.id), 'Gegner war ohne Aussichtsturm sichtbar');
  const tower = Game.createBuilding(game, p1.id, 'watchtower', 800, 500, true);
  assert.strictEqual(game.config.buildingTypes.watchtower.attackRange, undefined);
  assert(Game.buildSnapshot(game, p1.id).units.some((u) => u[0] === enemy.id), 'Aussichtsturm deckte den Gegner nicht auf');
  assert.strictEqual(tower.complete, true);
});

function comfortGame(overrides = {}) {
  const game = makeGame(2, { startingStage: 5, fogEnabled: false, ...overrides });
  Game.startGame(game);
  const [p1, p2] = players(game);
  game.units.clear();
  game.buildings.clear();
  game.resources.clear();
  const base1 = Game.createBuilding(game, p1.id, 'base', 500, 500, true);
  const base2 = Game.createBuilding(game, p2.id, 'base', 2400, 2400, true);
  p1.baseId = base1.id;
  p2.baseId = base2.id;
  fillResources(p1);
  return { game, p1, p2, base1, base2 };
}

function putComfortResource(game, type, x, y, amount) {
  const def = CONFIG.resourceTypes[type];
  const id = game.nextId++;
  game.resources.set(id, { id, type, x, y, radius: def.radius, amount, maxAmount: amount, yields: def.yields });
  return id;
}

test('Freundlicher Modus: Nebel und Angriffsmodus nur mit einstimmiger Abstimmung', () => {
  const game = makeGame(3, { fogEnabled: true, treasureCount: 0 });
  const [p1, p2, p3] = players(game);
  Game.handleAllianceCommand(game, p1.id, { action: 'invite', targetId: p2.id });
  Game.handleAllianceCommand(game, p2.id, { action: 'accept' });
  assert.strictEqual(Game.setFriendlyMode(game, true), null);
  assert.strictEqual(Game.startGame(game), null);
  assert.strictEqual(game.friendly, true);
  assert.strictEqual(game.attackMode, false);
  assert(!game.events.some((e) => String(e[2]).includes('gemeinsamer Sieg')), 'Freundlicher Modus kündigte einen automatischen Sieg an');
  game.units.clear();
  game.resources.clear();
  const attacker = Game.createUnit(game, p1.id, 'swordsman', 1000, 1000);
  const ally = Game.createUnit(game, p2.id, 'swordsman', 1015, 1000);
  const third = Game.createUnit(game, p3.id, 'swordsman', 1030, 1000);
  for (const unit of [attacker, ally, third]) unit.order = { type: 'idle', hold: true };
  assert(Game.handleCommand(game, p1.id, { t: 'attack', ids: [attacker.id], targetId: third.id }).includes('keine Angriffe'));
  const catapult = Game.createUnit(game, p1.id, 'catapult', 950, 1000);
  assert(Game.handleCommand(game, p1.id, { t: 'bombard', ids: [catapult.id], x: 1030, y: 1000 }).includes('keinen Beschuss'));
  run(game, 1);
  assert.strictEqual(third.hp, third.maxHp, 'Im freundlichen Modus wurde eine Einheit beschädigt');
  assert.strictEqual(game.phase, 'playing', 'Freundliche Runde endete automatisch');
  const farNode = putComfortResource(game, 'berry', 2600, 2600, 100);
  const villager = Game.createUnit(game, p1.id, 'villager', 1000, 1000);
  assert(Game.handleCommand(game, p1.id, { t: 'gather', ids: [villager.id], resourceId: farNode }).includes('Sichtbereich'));
  let snapshot = Game.buildSnapshot(game, p1.id);
  assert.strictEqual(snapshot.friendly, true);
  assert(snapshot.fog, 'Freundlicher Modus startet ohne Nebel');
  assert(!snapshot.resources.some((r) => r[0] === farNode), 'Weit entfernte Ressource ist trotz Nebel sichtbar');
  assert.strictEqual(Game.handleCommand(game, p1.id, { t: 'modeVote', action: 'fogLift' }), null);
  assert.strictEqual(Game.handleCommand(game, p2.id, { t: 'modeVote', action: 'fogLift' }), null);
  assert.strictEqual(game.fogLifted, false, 'Nebel wurde ohne dritte Stimme aufgehoben');
  assert.strictEqual(Game.handleCommand(game, p3.id, { t: 'modeVote', action: 'fogLift' }), null);
  assert.strictEqual(game.fogLifted, true);
  snapshot = Game.buildSnapshot(game, p1.id);
  assert.strictEqual(snapshot.fog, null);
  assert.strictEqual(Game.handleCommand(game, p1.id, { t: 'gather', ids: [villager.id], resourceId: farNode }), null);
  for (const p of [p1, p2]) assert.strictEqual(Game.handleCommand(game, p.id, { t: 'modeVote', action: 'attack' }), null);
  assert.strictEqual(game.attackMode, false, 'Angriffsmodus ohne einstimmige Zustimmung aktiviert');
  assert.strictEqual(Game.handleCommand(game, p3.id, { t: 'modeVote', action: 'attack' }), null);
  assert.strictEqual(game.attackMode, true);
  assert.strictEqual(game.fogLifted, false, 'Nebel kehrt im Angriffsmodus nicht zurück');
  snapshot = Game.buildSnapshot(game, p1.id);
  assert.strictEqual(snapshot.friendly, false);
  assert.strictEqual(snapshot.attackMode, true);
  assert(snapshot.fog, 'Angriffsmodus hat keinen Nebel');
  assert.strictEqual(Game.handleCommand(game, p1.id, { t: 'attack', ids: [attacker.id], targetId: third.id }), null);
  for (const p of [p1, p2, p3]) assert.strictEqual(Game.handleCommand(game, p.id, { t: 'modeVote', action: 'friendly' }), null);
  assert.strictEqual(game.attackMode, false);
  assert.strictEqual(game.fogLifted, false);
  Game.resetToLobby(game);
  assert.strictEqual(game.friendly, true, 'Freundlicher Modus blieb nach Neustart nicht erhalten');
  assert.strictEqual(Game.setFriendlyMode(game, false), null);
  assert.strictEqual(game.friendly, false);
});

test('Streckenbau: kleine Hindernisse werden erst nach erfolgreicher Prüfung abgeräumt', () => {
  const { game, p1 } = comfortGame();
  const builder = Game.createUnit(game, p1.id, 'villager', 900, 1000);
  const berry = putComfortResource(game, 'berry', 1040, 1000, 120);
  const tree = putComfortResource(game, 'tree', 1080, 1000, 200);
  const foodBefore = p1.food;
  const woodBefore = p1.wood;
  const stoneBefore = p1.stone;
  const points = [{ x: 1000, y: 1000 }, { x: 1040, y: 1000 }, { x: 1080, y: 1000 }];
  assert.strictEqual(Game.handleCommand(game, p1.id, { t: 'buildMany', ids: [builder.id], buildingType: 'road', points }), null);
  assert(!game.resources.has(berry) && !game.resources.has(tree), 'Kleine Hindernisse wurden nicht entfernt');
  assert.strictEqual(p1.food, foodBefore + 120, 'Beeren wurden nicht gutgeschrieben');
  assert.strictEqual(p1.wood, woodBefore + 200, 'Holz wurde nicht gutgeschrieben');
  assert.strictEqual(p1.stone, stoneBefore - 3);
  assert.strictEqual([...game.buildings.values()].filter((b) => b.type === 'road').length, 3);
  const blockedBerry = putComfortResource(game, 'berry', 1200, 1200, 80);
  Game.createBuilding(game, p1.id, 'wall', 1240, 1200, true);
  const foodBeforeInvalid = p1.food;
  const error = Game.handleCommand(game, p1.id, { t: 'buildMany', ids: [builder.id], buildingType: 'road', points: [{ x: 1200, y: 1200 }, { x: 1240, y: 1200 }] });
  assert(error, 'Gebäudekollision wurde akzeptiert');
  assert(game.resources.has(blockedBerry), 'Hindernis wurde trotz ungültiger Gesamtstrecke entfernt');
  assert.strictEqual(p1.food, foodBeforeInvalid, 'Ungültige Strecke hat Rohstoffe gutgeschrieben');
  const forest = putComfortResource(game, 'forest', 1280, 1280, 600);
  assert(Game.handleCommand(game, p1.id, { t: 'buildMany', ids: [builder.id], buildingType: 'road', points: [{ x: 1280, y: 1280 }] }).includes('Ressourcen'));
  assert(game.resources.has(forest), 'Dichter Wald wurde fälschlich abgeräumt');
});

test('Gebäude-Ausbauten: jedes Gebäude kaufen, Snapshot und Rückerstattung', () => {
  const { game, p1, p2 } = comfortGame();
  assert.deepStrictEqual(Object.keys(CONFIG.buildingUpgrades).sort(), Object.keys(CONFIG.buildingTypes).sort());
  let index = 0;
  let first = null;
  for (const type of Object.keys(CONFIG.buildingTypes)) {
    const b = Game.createBuilding(game, p1.id, type, 800 + (index % 5) * 160, 800 + Math.floor(index / 5) * 160, true);
    if (!first) first = b;
    fillResources(p1);
    const err = Game.handleCommand(game, p1.id, { t: 'upgradeBuilding', buildingId: b.id });
    assert.strictEqual(err, null, type + ': ' + err);
    assert.strictEqual(b.upgraded, true, type + ' wurde nicht ausgebaut');
    assert(Game.handleCommand(game, p1.id, { t: 'upgradeBuilding', buildingId: b.id }).includes('bereits'));
    const snapshotBuilding = Game.buildSnapshot(game, p1.id).buildings.find((item) => item[0] === b.id);
    assert.strictEqual(snapshotBuilding[10], 1, type + ' fehlt im Snapshot');
    index++;
  }
  assert(Game.handleCommand(game, p2.id, { t: 'upgradeBuilding', buildingId: first.id }).includes('nicht gefunden'));
  p1.stage = 1;
  const locked = Game.createBuilding(game, p1.id, 'house', 1600, 1600, true);
  assert(Game.handleCommand(game, p1.id, { t: 'upgradeBuilding', buildingId: locked.id }).includes('Stufe 2'));
  p1.stage = 5;
  const incomplete = Game.createBuilding(game, p1.id, 'house', 1700, 1600, false);
  assert(Game.handleCommand(game, p1.id, { t: 'upgradeBuilding', buildingId: incomplete.id }).includes('noch nicht fertig'));
  const refundGame = comfortGame();
  const apiary = Game.createBuilding(refundGame.game, refundGame.p1.id, 'apiary', 1000, 1000, true);
  refundGame.p1.wood = 100;
  refundGame.p1.food = 100;
  assert.strictEqual(Game.handleCommand(refundGame.game, refundGame.p1.id, { t: 'upgradeBuilding', buildingId: apiary.id }), null);
  assert.strictEqual(refundGame.p1.wood, 40);
  assert.strictEqual(refundGame.p1.food, 50);
  refundGame.p1.wood = 0;
  refundGame.p1.food = 0;
  assert.strictEqual(Game.handleCommand(refundGame.game, refundGame.p1.id, { t: 'demolish', buildingId: apiary.id }), null);
  assert.strictEqual(refundGame.p1.wood, 25, 'Ausbau-Kosten wurden nicht anteilig erstattet');
  assert.strictEqual(refundGame.p1.food, 12);
});

test('Gebäude-Ausbauten: Training, HP und Einheitenlimit wirken', () => {
  const { game, p1 } = comfortGame();
  const training = [
    ['base', 'villager'],
    ['barracks', 'swordsman'],
    ['stable', 'cavalry'],
    ['workshop', 'catapult'],
  ];
  training.forEach(([buildingType, unitType], index) => {
    const b = Game.createBuilding(game, p1.id, buildingType, 800 + index * 200, 800, true);
    assert.strictEqual(Game.handleCommand(game, p1.id, { t: 'upgradeBuilding', buildingId: b.id }), null);
    assert.strictEqual(Game.handleCommand(game, p1.id, { t: 'train', buildingId: b.id, unitType }), null);
    assert(Math.abs(b.queue[0].total - CONFIG.unitTypes[unitType].trainTime * 0.9) < 0.0001, buildingType + ' trainiert nicht schneller');
  });
  for (const type of ['wall', 'gate']) {
    const b = Game.createBuilding(game, p1.id, type, 1000, 1200, true);
    const oldMax = b.maxHp;
    b.hp = 100;
    assert.strictEqual(Game.handleCommand(game, p1.id, { t: 'upgradeBuilding', buildingId: b.id }), null);
    assert.strictEqual(b.maxHp, Math.round(oldMax * 1.2), type + ' erhielt keine zusätzlichen HP');
    assert.strictEqual(b.hp, 100 + (b.maxHp - oldMax), type + ' heilte nicht um den HP-Zuwachs');
  }
  const capBefore = Game.buildSnapshot(game, p1.id).players.find((p) => p.id === p1.id).unitCap;
  const house = Game.createBuilding(game, p1.id, 'house', 1200, 1200, true);
  assert.strictEqual(Game.handleCommand(game, p1.id, { t: 'upgradeBuilding', buildingId: house.id }), null);
  const monument = Game.createBuilding(game, p1.id, 'monument', 1400, 1200, true);
  assert.strictEqual(Game.handleCommand(game, p1.id, { t: 'upgradeBuilding', buildingId: monument.id }), null);
  const capAfter = Game.buildSnapshot(game, p1.id).players.find((p) => p.id === p1.id).unitCap;
  assert.strictEqual(capAfter, capBefore + 22, 'Haus-/Denkmal-Ausbauten verändern das Limit falsch');
});

test('Gebäude-Ausbauten: Ernte, Traglast, passive Nahrung und Heilung wirken', () => {
  const measure = (nodeType, configure) => {
    const unitTypes = { ...CONFIG.unitTypes, villager: { ...CONFIG.unitTypes.villager, carryCapacity: 1000 } };
    const { game, p1 } = comfortGame({ unitTypes });
    let node;
    let field = null;
    if (nodeType === 'field') {
      field = Game.createBuilding(game, p1.id, 'field', 1000, 1000, true);
      node = game.resources.get(field.id);
      node.amount = 1000;
      node.maxAmount = 1000;
    } else {
      putComfortResource(game, nodeType, 1000, 1000, 1000);
      node = [...game.resources.values()].find((r) => r.x === 1000 && r.y === 1000);
    }
    const villager = Game.createUnit(game, p1.id, 'villager', 1040, 1000);
    villager.order = { type: 'gather', resourceId: node.id, phase: 'gather', yieldsType: node.yields };
    configure(game, p1, node, field);
    run(game, 5);
    return 1000 - node.amount;
  };
  const upgrade = (game, p1, b) => assert.strictEqual(Game.handleCommand(game, p1.id, { t: 'upgradeBuilding', buildingId: b.id }), null);
  const fieldYield = measure('field', (game, p1, node, field) => {
    upgrade(game, p1, field);
    const windmill = Game.createBuilding(game, p1.id, 'windmill', 1200, 1000, true);
    upgrade(game, p1, windmill);
  });
  assert(Math.abs(fieldYield - 57) < 0.001, 'Feld und Windmühle stapeln ihre Ausbauten falsch: ' + fieldYield);
  const woodYield = measure('tree', (game, p1) => upgrade(game, p1, Game.createBuilding(game, p1.id, 'sawmill', 1200, 1000, true)));
  assert(Math.abs(woodYield - 48) < 0.001, 'Sägewerk-Ausbau wirkt nicht: ' + woodYield);
  const stoneYield = measure('stone', (game, p1) => upgrade(game, p1, Game.createBuilding(game, p1.id, 'mine', 1200, 1000, true)));
  assert(Math.abs(stoneYield - 48) < 0.001, 'Stein-Ausbau wirkt nicht: ' + stoneYield);
  const ironYield = measure('iron', (game, p1) => upgrade(game, p1, Game.createBuilding(game, p1.id, 'mine', 1200, 1000, true)));
  assert(Math.abs(ironYield - 48) < 0.001, 'Eisen-Ausbau wirkt nicht: ' + ironYield);
  const plazaYield = measure('tree', (game, p1) => upgrade(game, p1, Game.createBuilding(game, p1.id, 'plaza', 1000, 1400, true)));
  assert(Math.abs(plazaYield - 42) < 0.001, 'Dorfplatz-Ausbau wirkt nicht: ' + plazaYield);
  const carryMeasure = (upgraded) => {
    const { game, p1 } = comfortGame();
    putComfortResource(game, 'tree', 1000, 1000, 1000);
    const silo = Game.createBuilding(game, p1.id, 'silo', 1200, 1000, true);
    if (upgraded) upgrade(game, p1, silo);
    const villager = Game.createUnit(game, p1.id, 'villager', 1040, 1000);
    villager.carry = { type: 'wood', amount: 19.9 };
    const node = [...game.resources.values()].find((r) => r.x === 1000 && r.y === 1000);
    villager.order = { type: 'gather', resourceId: node.id, phase: 'gather', yieldsType: 'wood' };
    Game.tick(game, 0.1);
    return villager.carry.amount;
  };
  assert(Math.abs(carryMeasure(false) - 20) < 0.0001);
  assert(Math.abs(carryMeasure(true) - 20.5) < 0.0001, 'Silo-Ausbau erhöht die Traglast nicht');
  const { game, p1 } = comfortGame();
  const apiary = Game.createBuilding(game, p1.id, 'apiary', 800, 800, true);
  const pasture = Game.createBuilding(game, p1.id, 'pasture', 900, 800, true);
  const well = Game.createBuilding(game, p1.id, 'well', 1000, 1000, true);
  const patient = Game.createUnit(game, p1.id, 'swordsman', 1100, 1000);
  patient.hp = 50;
  upgrade(game, p1, apiary);
  upgrade(game, p1, pasture);
  upgrade(game, p1, well);
  Game.createBuilding(game, p1.id, 'well', 1050, 1000, true);
  p1.food = 0;
  run(game, 1);
  assert(Math.abs(p1.food - 0.5) < 0.0001, 'Passive Ausbauten liefern falsch: ' + p1.food);
  assert(Math.abs(patient.hp - 53) < 0.0001, 'Brunnen-Ausbau heilt falsch: ' + patient.hp);
});

test('Gebäude-Ausbauten: Sicht, Turmschaden, Reparatur und Weg-Tempo wirken', () => {
  const sight = comfortGame({ fogEnabled: true });
  const enemy = Game.createUnit(sight.game, sight.p2.id, 'swordsman', 1300, 500);
  enemy.order = { type: 'idle', hold: true };
  const watchtower = Game.createBuilding(sight.game, sight.p1.id, 'watchtower', 700, 500, true);
  assert(!Game.buildSnapshot(sight.game, sight.p1.id).units.some((u) => u[0] === enemy.id), 'Gegner war vor dem Ausbau sichtbar');
  assert.strictEqual(Game.handleCommand(sight.game, sight.p1.id, { t: 'upgradeBuilding', buildingId: watchtower.id }), null);
  assert(Game.buildSnapshot(sight.game, sight.p1.id).units.some((u) => u[0] === enemy.id), 'Aussichtsturm-Ausbau aktualisiert die Sicht nicht');
  const combat = comfortGame();
  const tower = Game.createBuilding(combat.game, combat.p1.id, 'tower', 1000, 1000, true);
  const target = Game.createUnit(combat.game, combat.p2.id, 'swordsman', 1100, 1000);
  target.order = { type: 'idle', hold: true };
  assert.strictEqual(Game.handleCommand(combat.game, combat.p1.id, { t: 'upgradeBuilding', buildingId: tower.id }), null);
  Game.tick(combat.game, 0.1);
  assert(Math.abs(target.hp - (target.maxHp - 8.8)) < 0.0001, 'Turm-Ausbau erhöht den Schaden nicht um 10 %');
  const repairMeasure = (upgraded) => {
    const { game, p1 } = comfortGame();
    const house = Game.createBuilding(game, p1.id, 'house', 1000, 1000, true);
    house.hp = 100;
    const smithy = Game.createBuilding(game, p1.id, 'smithy', 1200, 1000, true);
    if (upgraded) assert.strictEqual(Game.handleCommand(game, p1.id, { t: 'upgradeBuilding', buildingId: smithy.id }), null);
    const villager = Game.createUnit(game, p1.id, 'villager', 1080, 1000);
    assert.strictEqual(Game.handleCommand(game, p1.id, { t: 'repair', buildingId: house.id, ids: [villager.id] }), null);
    run(game, 3);
    return house.hp;
  };
  const normalRepair = repairMeasure(false);
  const steelRepair = repairMeasure(true);
  assert(steelRepair > normalRepair + 3, 'Härterer Stahl beschleunigt die Reparatur nicht');
  const roadMeasure = (upgraded) => {
    const { game, p1 } = comfortGame();
    for (let x = 1000; x <= 2000; x += 40) {
      const road = Game.createBuilding(game, p1.id, 'road', x, 1000, true);
      if (upgraded) assert.strictEqual(Game.handleCommand(game, p1.id, { t: 'upgradeBuilding', buildingId: road.id }), null);
    }
    const villager = Game.createUnit(game, p1.id, 'villager', 1000, 1000);
    assert.strictEqual(Game.handleCommand(game, p1.id, { t: 'move', ids: [villager.id], x: 2000, y: 1000 }), null);
    for (let step = 1; step <= 200; step++) {
      Game.tick(game, 0.1);
      if (villager.order.type === 'idle') return step;
    }
    return -1;
  };
  const normalRoad = roadMeasure(false);
  const fastRoad = roadMeasure(true);
  assert(normalRoad > 0 && fastRoad > 0, 'Eine Weg-Route erreichte ihr Ziel nicht');
  assert(fastRoad < normalRoad - 5, 'Weg-Ausbau verkürzt die Reisezeit nicht: ' + fastRoad + ' gegen ' + normalRoad);
});

test('Bauraster: 40er-Ausrichtung, volle Footprints, Bienenstock und direkte Nachbarschaft', () => {
  const { game, p1 } = comfortGame();
  const builder = Game.createUnit(game, p1.id, 'villager', 900, 1000);
  const ids = [builder.id];
  const first = Game.handleCommand(game, p1.id, { t: 'build', ids, buildingType: 'house', x: 1020, y: 1020, grid: true });
  assert.strictEqual(first, null, first);
  const second = Game.handleCommand(game, p1.id, { t: 'build', ids, buildingType: 'house', x: 1100, y: 1020, grid: true });
  assert.strictEqual(second, null, second);
  const houses = [...game.buildings.values()].filter((b) => b.type === 'house');
  assert.strictEqual(houses.length, 2);
  assert(houses.every((b) => b.gridSize === 2), 'Rastergröße wurde nicht am Gebäude gespeichert');
  assert(Game.handleCommand(game, p1.id, { t: 'build', ids, buildingType: 'house', x: 1060, y: 1020, grid: true }).includes('Gebäude'), 'Überlappung im Raster wurde akzeptiert');
  assert(Game.handleCommand(game, p1.id, { t: 'build', ids, buildingType: 'house', x: 1000, y: 1400, grid: true }).includes('Bauraster'), 'Fehlausrichtung wurde akzeptiert');
  assert.strictEqual(Game.handleCommand(game, p1.id, { t: 'build', ids, buildingType: 'pasture', x: 1000, y: 1400, grid: true }), null);
  assert.strictEqual(Game.handleCommand(game, p1.id, { t: 'build', ids, buildingType: 'house', x: 1100, y: 1420, grid: true }), null, '3×3 und 2×2 konnten nicht bündig Nachbarschaft bilden');
  assert.strictEqual(Game.handleCommand(game, p1.id, { t: 'build', ids, buildingType: 'house', x: 1500, y: 1500 }), null, 'Rasterbau ohne grid-Flag wurde abgelehnt');
  const withoutFlag = [...game.buildings.values()].find((b) => b.type === 'house' && b.x === 1500);
  assert.strictEqual(withoutFlag.gridSize, 2, 'Bau ohne grid-Flag umging die Rasterpflicht');
  assert(Game.handleCommand(game, p1.id, { t: 'build', ids, buildingType: 'house', x: 1510, y: 1500 }).includes('Bauraster'), 'Fehlausrichtung ohne grid-Flag wurde akzeptiert');
  const snapshot = Game.buildSnapshot(game, p1.id);
  assert.strictEqual(snapshot.buildings.find((b) => b[0] === houses[0].id)[11], 2);
  assert.strictEqual(snapshot.buildings.find((b) => b[0] === withoutFlag.id)[11], 2);
  const roadError = Game.handleCommand(game, p1.id, { t: 'buildMany', ids, buildingType: 'road', points: [{ x: 2000, y: 2000 }, { x: 2010, y: 2000 }], grid: true });
  assert(roadError && roadError.includes('Bauraster'), 'Nicht ausgerichtete Strecke wurde im Raster akzeptiert');
  assert.strictEqual(Game.handleCommand(game, p1.id, { t: 'buildMany', ids, buildingType: 'road', points: [{ x: 2000, y: 2000 }, { x: 2040, y: 2000 }], grid: true }), null);
  assert([...game.buildings.values()].filter((b) => b.type === 'road').every((b) => b.gridSize === 1));
  assert(Game.handleCommand(game, p1.id, { t: 'build', ids, buildingType: 'apiary', x: 2020, y: 2000, grid: true }).includes('Bauraster'), 'Bienenstock wurde außerhalb des 1×1-Rasters akzeptiert');
  assert.strictEqual(Game.handleCommand(game, p1.id, { t: 'build', ids, buildingType: 'apiary', x: 2200, y: 2000, grid: true }), null);
  assert.strictEqual(Game.handleCommand(game, p1.id, { t: 'build', ids, buildingType: 'apiary', x: 2240, y: 2000, grid: true }), null, 'Bienenstöcke können nicht bündig nebeneinander stehen');
  const apiaries = [...game.buildings.values()].filter((b) => b.type === 'apiary');
  assert.strictEqual(apiaries.length, 2);
  assert(apiaries.every((b) => b.gridSize === 1), 'Bienenstock-Footprint ist nicht 1×1');
  for (const [type, x, y, gridSize] of [['tower', 1000, 2600, 1], ['watchtower', 1140, 2620, 2], ['field', 1260, 2620, 2]]) {
    const err = Game.handleCommand(game, p1.id, { t: 'build', ids, buildingType: type, x, y, grid: true });
    assert.strictEqual(err, null, type + ': ' + err);
    const building = [...game.buildings.values()].find((b) => b.type === type && b.x === x && b.y === y);
    assert(building && building.gridSize === gridSize, type + ' hat nicht den vorgesehenen Footprint');
  }
  const collisionHouse = Game.createBuilding(game, p1.id, 'house', 2500, 2500, true, 2);
  const inside = Game.createUnit(game, p1.id, 'villager', 2500, 2500);
  Game.tick(game, 0.1);
  assert(Math.abs(inside.x - collisionHouse.x) >= 40 + inside.radius - 0.001, 'Einheit bleibt im verkleinerten statt im vollen 2×2-Footprint stehen');
});

test('Beete: Baubefehle ab Stufe 1 mit exakten Kosten', () => {
  const { game, p1 } = comfortGame();
  p1.stage = 1;
  fillResources(p1);
  const builder = Game.createUnit(game, p1.id, 'villager', 900, 1000);
  const woodBefore = p1.wood;
  const foodBefore = p1.food;
  assert.strictEqual(Game.handleCommand(game, p1.id, { t: 'build', ids: [builder.id], buildingType: 'vegetablebed', x: 1000, y: 1000 }), null);
  assert.strictEqual(Game.handleCommand(game, p1.id, { t: 'build', ids: [builder.id], buildingType: 'flowerbed', x: 1200, y: 1000 }), null);
  assert.strictEqual(p1.wood, woodBefore - 45);
  assert.strictEqual(p1.food, foodBefore - 20);
  const beds = [...game.buildings.values()].filter((b) => b.type === 'vegetablebed' || b.type === 'flowerbed');
  assert.strictEqual(beds.length, 2);
  assert(beds.every((b) => !b.complete && b.gridSize === 1));
});

test('Gemüsebeet: passiver Ertrag, Ausbau und Snapshot-Typ', () => {
  const { game, p1 } = comfortGame();
  const bed = Game.createBuilding(game, p1.id, 'vegetablebed', 1000, 1000, true, 1);
  p1.food = 0;
  run(game, 60);
  assert(Math.abs(p1.food - 4) < 0.0001, 'Gemüsebeet liefert nicht 4 Nahrung/min: ' + p1.food);
  fillResources(p1);
  assert.strictEqual(Game.handleCommand(game, p1.id, { t: 'upgradeBuilding', buildingId: bed.id }), null);
  p1.food = 0;
  run(game, 60);
  assert(Math.abs(p1.food - 6) < 0.0001, 'Kräuterbeet liefert nicht 6 Nahrung/min: ' + p1.food);
  const snapshotBuilding = Game.buildSnapshot(game, p1.id).buildings.find((b) => b[0] === bed.id);
  assert.strictEqual(snapshotBuilding[2], 21);
  assert.strictEqual(snapshotBuilding[11], 1);
});

test('Blumenbeet: großer Radius, eigene Bienenstöcke, Nicht-Stapelung und Ausbau', () => {
  const measure = (options = {}) => {
    const { game, p1, p2 } = comfortGame();
    const apiary = Game.createBuilding(game, p1.id, 'apiary', 1000, 1000, true);
    if (options.apiaryUpgraded) assert.strictEqual(Game.handleCommand(game, p1.id, { t: 'upgradeBuilding', buildingId: apiary.id }), null);
    const count = options.count || 0;
    for (let i = 0; i < count; i++) {
      const owner = options.otherOwner ? p2.id : p1.id;
      const bed = Game.createBuilding(game, owner, 'flowerbed', 1000 + (options.distance || 0) + i * 40, 1000, options.complete !== false, 1);
      if (options.upgraded && i === 0) assert.strictEqual(Game.handleCommand(game, p1.id, { t: 'upgradeBuilding', buildingId: bed.id }), null);
    }
    p1.food = 0;
    run(game, 60);
    return p1.food;
  };
  assert(Math.abs(measure() - 6) < 0.0001, 'Bienenstock-Basisertrag falsch');
  assert(Math.abs(measure({ count: 1, distance: 400 }) - 6.6) < 0.0001, 'Blumenbeet wirkt nicht im großen Radius');
  assert(Math.abs(measure({ count: 2, distance: 300 }) - 6.6) < 0.0001, 'Blumenbeete stapeln unerwartet');
  assert(Math.abs(measure({ count: 1, distance: 500 }) - 6) < 0.0001, 'Blumenbeet wirkt außerhalb seines Radius');
  assert(Math.abs(measure({ count: 1, distance: 400, otherOwner: true }) - 6) < 0.0001, 'Fremdes Blumenbeet verstärkt den Bienenstock');
  assert(Math.abs(measure({ count: 1, distance: 400, complete: false }) - 6) < 0.0001, 'Unfertiges Blumenbeet verstärkt den Bienenstock');
  assert(Math.abs(measure({ count: 1, distance: 400, upgraded: true }) - 7.2) < 0.0001, 'Blumenbeet-Ausbau wirkt nicht');
  assert(Math.abs(measure({ count: 1, distance: 400, apiaryUpgraded: true }) - 9.9) < 0.0001, 'Blumenbeet und Bienenstock-Ausbau kombinieren falsch');
  const { game, p1 } = comfortGame();
  const bed = Game.createBuilding(game, p1.id, 'flowerbed', 1000, 1000, true, 1);
  assert.strictEqual(Game.buildSnapshot(game, p1.id).buildings.find((b) => b[0] === bed.id)[2], 22);
});

test('Bogenschützen: höhere Kosten und ausschließlich Bogenschützenhalle', () => {
  const game = makeGame(2, { fogEnabled: false, treasureCount: 0 });
  Game.startGame(game);
  const p1 = players(game)[0];
  fillResources(p1);
  assert.deepStrictEqual(CONFIG.unitTypes.archer.cost, { food: 55, wood: 45 });
  const archerTotal = Object.values(CONFIG.unitTypes.archer.cost).reduce((a, b) => a + b, 0);
  const swordTotal = Object.values(CONFIG.unitTypes.swordsman.cost).reduce((a, b) => a + b, 0);
  assert(archerTotal > swordTotal, 'Bogenschütze ist nicht teurer als Schwertkämpfer');
  const range = Game.createBuilding(game, p1.id, 'archeryRange', 1000, 1000, true);
  const barracks = Game.createBuilding(game, p1.id, 'barracks', 1200, 1000, true);
  assert.strictEqual(Game.handleCommand(game, p1.id, { t: 'train', buildingId: range.id, unitType: 'archer' }), null);
  assert(Game.handleCommand(game, p1.id, { t: 'train', buildingId: barracks.id, unitType: 'archer' }).includes('nicht ausbilden'));
});

test('Automatische Formation: Nahkämpfer vorn, Bogenschützen hinten, Explizitformate bleiben', () => {
  const game = makeGame(2, { fogEnabled: false, treasureCount: 0 });
  Game.startGame(game);
  const [p1, p2] = players(game);
  game.units.clear();
  game.resources.clear();
  const sword = Game.createUnit(game, p1.id, 'swordsman', 970, 1000);
  const spear = Game.createUnit(game, p1.id, 'spearman', 1000, 1000);
  const archer = Game.createUnit(game, p1.id, 'archer', 1030, 1000);
  assert.strictEqual(Game.handleCommand(game, p1.id, { t: 'move', ids: [sword.id, spear.id, archer.id], x: 1000, y: 500 }), null);
  assert(sword.order.y < archer.order.y && spear.order.y < archer.order.y, 'Nahkämpfer stehen nicht vor dem Bogenschützen');
  const target = Game.createUnit(game, p2.id, 'swordsman', 1000, 500);
  assert.strictEqual(Game.handleCommand(game, p1.id, { t: 'attack', ids: [sword.id, spear.id, archer.id], targetId: target.id }), null);
  const swordDistance = Math.hypot(sword.order.formationOffsetX, sword.order.formationOffsetY);
  const archerDistance = Math.hypot(archer.order.formationOffsetX, archer.order.formationOffsetY);
  assert(archerDistance > swordDistance, 'Angriffsformation hält Bogenschützen nicht weiter hinten');
  assert.strictEqual(Game.handleCommand(game, p1.id, { t: 'move', ids: [sword.id, spear.id, archer.id], x: 1000, y: 500, formation: 'line', dirX: 1, dirY: 0 }), null);
  assert.strictEqual(sword.order.x, 1000);
  assert.strictEqual(spear.order.x, 1000);
  assert.strictEqual(archer.order.x, 1000);
  assert.strictEqual(new Set([sword.order.y, spear.order.y, archer.order.y]).size, 3);
});

test('Schilder: einmalig, nur für Nahkämpfer, sichtbar und mit 20 % Schadenreduktion', () => {
  const game = makeGame(2, { fogEnabled: false, treasureCount: 0 });
  Game.startGame(game);
  const [p1, p2] = players(game);
  game.units.clear();
  p1.gold = 100;
  const sword = Game.createUnit(game, p1.id, 'swordsman', 1000, 1000);
  const spear = Game.createUnit(game, p1.id, 'spearman', 1040, 1000);
  const archer = Game.createUnit(game, p1.id, 'archer', 1080, 1000);
  assert.strictEqual(Game.handleCommand(game, p1.id, { t: 'unitUpgrade', ids: [sword.id, spear.id, archer.id], track: 'shield' }), null);
  assert.strictEqual(sword.shieldLevel, 1);
  assert.strictEqual(spear.shieldLevel, 1);
  assert.strictEqual(archer.shieldLevel, 0);
  assert.strictEqual(p1.gold, 40);
  assert(Game.handleCommand(game, p1.id, { t: 'unitUpgrade', ids: [sword.id], track: 'shield' }).includes('maximale'));
  assert.strictEqual(p1.gold, 40);
  assert.strictEqual(Game.buildSnapshot(game, p1.id).units.find((u) => u[0] === sword.id)[13], 1);
  Game.damageTarget(game, sword, 10);
  assert.strictEqual(sword.hp, sword.maxHp - 8);
  const enemy = Game.createUnit(game, p2.id, 'swordsman', 1200, 1000);
  Game.damageTarget(game, enemy, 10);
  assert.strictEqual(enemy.hp, enemy.maxHp - 10);
});

test('Tore: standardmäßig geschlossen, nur Öffnen erlaubt Freunden den Durchlass', () => {
  const game = makeGame(3, { fogEnabled: false, treasureCount: 0 });
  const [p1, p2, p3] = players(game);
  Game.handleAllianceCommand(game, p1.id, { action: 'invite', targetId: p2.id });
  Game.handleAllianceCommand(game, p2.id, { action: 'accept' });
  Game.startGame(game);
  assert.strictEqual(p1.gatePolicy, 'closed');
  assert.strictEqual(Game.gatePassable(game, p2.id, p1.id), false);
  assert.strictEqual(Game.gatePassable(game, p1.id, p1.id), false);
  assert(Game.handleCommand(game, p1.id, { t: 'gatePolicy', policy: 'auto' }).includes('Unbekannte'));
  assert.strictEqual(Game.handleCommand(game, p1.id, { t: 'gatePolicy', policy: 'open' }), null);
  assert.strictEqual(Game.gatePassable(game, p2.id, p1.id), true);
  assert.strictEqual(Game.gatePassable(game, p1.id, p1.id), true);
  assert.strictEqual(Game.gatePassable(game, p3.id, p1.id), false);
  assert.strictEqual(Game.handleCommand(game, p1.id, { t: 'gatePolicy', policy: 'closed' }), null);
  assert.strictEqual(Game.gatePassable(game, p1.id, p1.id), false);
  game.resources.clear();
  game.units.clear();
  const gate = Game.createBuilding(game, p1.id, 'gate', 1000, 1000, true, 1);
  const allied = Game.createUnit(game, p2.id, 'swordsman', gate.x, gate.y);
  Game.tick(game, 0.1);
  assert(Math.hypot(allied.x - gate.x, allied.y - gate.y) >= 20 + allied.radius - 0.001, 'Geschlossenes Tor lässt verbündete Einheit stehen');
  assert.strictEqual(Game.handleCommand(game, p1.id, { t: 'gatePolicy', policy: 'open' }), null);
  const openUnit = Game.createUnit(game, p2.id, 'swordsman', gate.x, gate.y);
  Game.tick(game, 0.1);
  assert(Math.hypot(openUnit.x - gate.x, openUnit.y - gate.y) < 0.01, 'Offenes Tor blockiert verbündete Einheit');
  const friendly = makeGame(2, { fogEnabled: false, treasureCount: 0 });
  Game.setFriendlyMode(friendly, true);
  Game.startGame(friendly);
  const [friend1, friend2] = players(friendly);
  assert.strictEqual(Game.gatePassable(friendly, friend2.id, friend1.id), false);
  assert.strictEqual(Game.handleCommand(friendly, friend1.id, { t: 'gatePolicy', policy: 'open' }), null);
  assert.strictEqual(Game.gatePassable(friendly, friend2.id, friend1.id), true);
  assert.strictEqual(Game.handleCommand(friendly, friend1.id, { t: 'gatePolicy', policy: 'closed' }), null);
  assert.strictEqual(Game.gatePassable(friendly, friend2.id, friend1.id), false);
});

test('Modus-Abstimmungen: Nein und Disconnect brechen ab, Offline-Spieler blockieren nicht', () => {
  const game = makeGame(3, { fogEnabled: true, treasureCount: 0 });
  const [p1, p2, p3] = players(game);
  Game.setFriendlyMode(game, true);
  Game.startGame(game);
  assert.strictEqual(Game.handleCommand(game, p1.id, { t: 'modeVote', action: 'fogLift' }), null);
  assert.strictEqual(Game.handleCommand(game, p2.id, { t: 'modeVote', action: 'fogLift', approve: false }), null);
  assert.strictEqual(game.modeVote, null);
  assert.strictEqual(game.fogLifted, false);
  Game.playerDisconnected(game, p3.id);
  assert(Game.handleCommand(game, p3.id, { t: 'modeVote', action: 'attack' }).includes('verbundene'));
  assert.strictEqual(Game.handleCommand(game, p1.id, { t: 'modeVote', action: 'attack' }), null);
  const vote = Game.buildSnapshot(game, p1.id).modeVote;
  assert.deepStrictEqual(vote.required.sort(), [p1.id, p2.id].sort());
  assert.strictEqual(Game.handleCommand(game, p2.id, { t: 'modeVote', action: 'attack' }), null);
  assert.strictEqual(game.attackMode, true, 'Offline-Spieler blockiert die Abstimmung');
  const cancelled = makeGame(3, { fogEnabled: true, treasureCount: 0 });
  const [a, b] = players(cancelled);
  Game.setFriendlyMode(cancelled, true);
  Game.startGame(cancelled);
  Game.handleCommand(cancelled, a.id, { t: 'modeVote', action: 'fogLift' });
  Game.playerDisconnected(cancelled, b.id);
  assert.strictEqual(cancelled.modeVote, null);
  assert.strictEqual(cancelled.fogLifted, false);
});

test('Schätze: nähebasiert sichtbar, hebbar, normaler Respawn und einmalige Deko', () => {
  const game = makeGame(2, { fogEnabled: false, treasureCount: 0, treasureRespawnSeconds: 600 });
  Game.startGame(game);
  const [p1, p2] = players(game);
  game.units.clear();
  game.resources.clear();
  const unit = Game.createUnit(game, p1.id, 'swordsman', 1200, 1000);
  Game.createUnit(game, p2.id, 'swordsman', 2400, 2400);
  const treasure = { id: game.nextId++, kind: 'resource', x: 1000, y: 1000, foundBy: [] };
  game.treasures.set(treasure.id, treasure);
  assert.strictEqual(Game.buildSnapshot(game, p1.id).treasures.length, 0, 'Schatz ist ohne Annäherung sichtbar');
  unit.x = 1030;
  Game.tick(game, 0.1);
  assert.deepStrictEqual(treasure.foundBy, [p1.id]);
  assert.strictEqual(Game.buildSnapshot(game, p1.id).treasures.length, 1);
  assert.strictEqual(Game.buildSnapshot(game, p2.id).treasures.length, 0, 'Schatz wurde ohne eigene Annäherung für alle sichtbar');
  assert(Game.handleCommand(game, p1.id, { t: 'collectTreasure', treasureId: treasure.id, ids: [unit.id] }) === null);
  assert(!game.treasures.has(treasure.id));
  assert.strictEqual(game.treasureRespawns.length, 1);
  assert.strictEqual(game.treasureHistory.length, 1);
  game.treasureRespawns[0].dueTick = game.tick;
  Game.tick(game, 0.1);
  assert.strictEqual(game.treasureRespawns.length, 0);
  assert.strictEqual(game.treasures.size, 1, 'Normaler Schatz erscheint nicht neu');
  const decoration = { id: game.nextId++, kind: 'decoration', x: 1200, y: 1200, foundBy: [p1.id] };
  game.treasures.set(decoration.id, decoration);
  unit.x = 1200;
  unit.y = 1200;
  assert.strictEqual(Game.handleCommand(game, p1.id, { t: 'collectTreasure', treasureId: decoration.id, ids: [unit.id] }), null);
  assert([...game.buildings.values()].some((b) => b.owner === p1.id && b.type === 'flowerArch'), 'Deko-Schatz baut keinen Blumenbogen');
  assert.strictEqual(game.treasureRespawns.length, 0, 'Deko-Schatz respawnt unerwartet');
  assert.strictEqual(game.treasureHistory.filter((item) => item.kind === 'decoration').length, 1);
  assert(![...game.treasures.values()].some((item) => item.kind === 'decoration'));
});

test('Hecke blockiert, Blumenbogen ist begehbar und beide haben neue Snapshot-IDs', () => {
  const game = makeGame(2, { fogEnabled: false, treasureCount: 0 });
  Game.startGame(game);
  const p1 = players(game)[0];
  game.units.clear();
  game.resources.clear();
  const hedge = Game.createBuilding(game, p1.id, 'hedge', 1000, 1000, true, 1);
  const arch = Game.createBuilding(game, p1.id, 'flowerArch', 1100, 1000, true, 1);
  const blocked = Game.createUnit(game, p1.id, 'villager', hedge.x, hedge.y);
  const walkable = Game.createUnit(game, p1.id, 'villager', arch.x, arch.y);
  Game.tick(game, 0.1);
  assert(Math.hypot(blocked.x - hedge.x, blocked.y - hedge.y) >= 20 + blocked.radius - 0.001, 'Hecke blockiert nicht');
  assert(Math.hypot(walkable.x - arch.x, walkable.y - arch.y) < 0.01, 'Blumenbogen blockiert');
  const snapshot = Game.buildSnapshot(game, p1.id);
  assert.strictEqual(snapshot.buildings.find((b) => b[0] === hedge.id)[2], 25);
  assert.strictEqual(snapshot.buildings.find((b) => b[0] === arch.id)[2], 26);
});

test('Hecken und Blumenbögen: atomare Verbinder-Strecken mit Kosten und Baufortschritt', () => {
  const { game, p1 } = comfortGame({ treasureCount: 0 });
  const builder = Game.createUnit(game, p1.id, 'villager', 900, 1000);
  const woodBefore = p1.wood;
  const hedgePoints = [{ x: 1000, y: 1000 }, { x: 1040, y: 1000 }, { x: 1080, y: 1000 }];
  assert.strictEqual(Game.handleCommand(game, p1.id, { t: 'buildMany', ids: [builder.id], buildingType: 'hedge', points: hedgePoints }), null);
  assert.strictEqual(p1.wood, woodBefore - 15);
  assert.strictEqual([...game.buildings.values()].filter((b) => b.type === 'hedge').length, 3);
  run(game, 20);
  assert([...game.buildings.values()].filter((b) => b.type === 'hedge').every((b) => b.complete), 'Hecken-Strecke wurde nicht fertig gebaut');
  const archPoints = [{ x: 1000, y: 1200 }, { x: 1040, y: 1200 }, { x: 1080, y: 1200 }];
  assert.strictEqual(Game.handleCommand(game, p1.id, { t: 'buildMany', ids: [builder.id], buildingType: 'flowerArch', points: archPoints }), null);
  assert.strictEqual(p1.wood, woodBefore - 60);
  run(game, 25);
  assert([...game.buildings.values()].filter((b) => b.type === 'flowerArch').every((b) => b.complete), 'Blumenbogen-Strecke wurde nicht fertig gebaut');
  assert(Game.handleCommand(game, p1.id, { t: 'buildMany', ids: [builder.id], buildingType: 'house', points: [{ x: 1400, y: 1400 }] }).includes('Nur Mauern'));
});

test('Angriffsabstimmung löst Friendly-Bündnisse ohne Sofortsieg auf', () => {
  const game = makeGame(2, { fogEnabled: true, treasureCount: 0 });
  const [p1, p2] = players(game);
  Game.handleAllianceCommand(game, p1.id, { action: 'invite', targetId: p2.id });
  Game.handleAllianceCommand(game, p2.id, { action: 'accept' });
  Game.setFriendlyMode(game, true);
  Game.startGame(game);
  assert.strictEqual(p1.allianceId, p2.id);
  assert.strictEqual(Game.handleCommand(game, p1.id, { t: 'modeVote', action: 'attack' }), null);
  assert.strictEqual(Game.handleCommand(game, p2.id, { t: 'modeVote', action: 'attack' }), null);
  assert.strictEqual(p1.allianceId, null);
  assert.strictEqual(p2.allianceId, null);
  Game.tick(game, 0.1);
  assert.strictEqual(game.phase, 'playing', 'Alter Friendly-Gemeinschaftssieg beendet die Angriffsrunde sofort');
  assert.strictEqual(Game.buildSnapshot(game, p1.id).friendly, false);
});

if (failures > 0) {
  console.error(failures + ' Simulationstest(s) fehlgeschlagen');
  process.exit(1);
}
console.log('Alle Simulationstests bestanden');
