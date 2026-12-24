'use strict';

const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const Game = require('../server/game');
const CONFIG = require('../server/config');
const Persistence = require('../server/persistence');
const { gridCoordinateValid } = require('../server/grid');
const { circleRectDist, rectsOverlap } = require('../server/util');
const { createApp } = require('../server/server');

function testConfig(overrides = {}) {
  return { ...CONFIG, minPlayers: 2, mapSize: 2800, randomSpawns: false, startingStage: 3, ...overrides };
}

function makeGame(playerCount = 2) {
  const game = Game.createGame(testConfig());
  for (let i = 0; i < playerCount; i++) {
    const result = Game.joinGame(game, 'P' + (i + 1));
    assert(!result.error, result.error);
  }
  return game;
}

function buildingRect(b) {
  const size = b.gridSize * 40;
  return { x: b.x - size / 2, y: b.y - size / 2, w: size, h: size };
}

async function withTempDir(fn) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'miniaoe-persistence-'));
  try {
    return await fn(dir);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

async function listen(app) {
  await new Promise((resolve) => app.server.listen(0, '127.0.0.1', resolve));
}

async function closeApp(app) {
  await new Promise((resolve) => {
    app.server.once('close', resolve);
    app.close();
  });
}

async function test(name, fn) {
  await fn();
  console.log('  ok - ' + name);
}

async function main() {
  await test('Persistenz: fehlender Stand, Lobby-Rejoin und atomare Datei', async () => {
    await withTempDir(async (dir) => {
      const file = path.join(dir, 'save.json');
      const empty = makeGame(0);
      assert.strictEqual(Persistence.loadGame(empty, file), false);
      const lobby = makeGame(1);
      const playerId = [...lobby.players.keys()][0];
      Persistence.saveGame(lobby, file);
      assert.deepStrictEqual(fs.readdirSync(dir), ['save.json']);
      assert.strictEqual(JSON.parse(fs.readFileSync(file, 'utf8')).version, 1);
      const restored = Game.createGame(testConfig());
      assert.strictEqual(Persistence.loadGame(restored, file), true);
      assert.strictEqual(restored.phase, 'lobby');
      assert.strictEqual(restored.players.get(playerId).connected, false);
      const rejoin = Game.joinGame(restored, 'P1');
      assert(!rejoin.error, rejoin.error);
      assert.strictEqual(rejoin.rejoin, true);
      assert.strictEqual(rejoin.player.id, playerId);
      assert.strictEqual(restored.players.size, 1);
      fs.writeFileSync(file, '{kaputt', 'utf8');
      assert.throws(() => Persistence.loadGame(restored, file));
      assert.strictEqual(restored.phase, 'lobby');
      assert.strictEqual(restored.players.size, 1);
    });
  });

  await test('Persistenz: komplette Partie inklusive Nebel, auftraegen und Upgrades', async () => {
    await withTempDir(async (dir) => {
      const file = path.join(dir, 'state.json');
      const game = makeGame(2);
      Game.startGame(game);
      for (let i = 0; i < 20; i++) Game.tick(game, 0.1);
      const p1 = [...game.players.values()][0];
      const p2 = [...game.players.values()][1];
      p1.wood = 777;
      p1.upgrades.tools = true;
      const unit = [...game.units.values()].find((u) => u.owner === p1.id);
      const moveError = Game.handleCommand(game, p1.id, { t: 'move', ids: [unit.id], x: 600, y: 600 });
      assert.strictEqual(moveError, null);
      unit.carry = { type: 'wood', amount: 7 };
      unit.armorLevel = 2;
      const base = game.buildings.get(p1.baseId);
      base.queue.push({ type: 'villager', timeLeft: 5, total: 7 });
      base.rally = { x: base.x + 90, y: base.y + 80 };
      Game.buildSnapshot(game, p1.id);
      assert(p1.explored instanceof Uint8Array && p1.explored.length > 0);
      Game.playerDisconnected(game, p1.id);
      p1.disconnectedAt = Date.now() - 999999;
      const expected = {
        tick: game.tick,
        nextId: game.nextId,
        nextPlayerId: game.nextPlayerId,
        rngState: game.rngState,
        roadVersion: game.roadVersion,
        fxId: game.fxId,
        eventId: game.eventId,
        units: game.units.size,
        buildings: game.buildings.size,
        resources: game.resources.size,
      };
      Persistence.saveGame(game, file);
      const raw = JSON.parse(fs.readFileSync(file, 'utf8'));
      assert(Array.isArray(raw.players.find((p) => p.id === p1.id).explored));
      assert.deepStrictEqual(fs.readdirSync(dir), ['state.json']);

      const restored = Game.createGame(testConfig());
      assert.strictEqual(Persistence.loadGame(restored, file), true);
      assert.strictEqual(restored.phase, 'playing');
      assert.strictEqual(restored.mapSize, game.mapSize);
      assert.strictEqual(restored.tick, expected.tick);
      assert.strictEqual(restored.nextId, expected.nextId);
      assert.strictEqual(restored.nextPlayerId, expected.nextPlayerId);
      assert.strictEqual(restored.rngState, expected.rngState);
      assert.strictEqual(restored.roadVersion, expected.roadVersion);
      assert.strictEqual(restored.fxId, expected.fxId);
      assert.strictEqual(restored.eventId, expected.eventId);
      assert.strictEqual(restored.units.size, expected.units);
      assert.strictEqual(restored.buildings.size, expected.buildings);
      assert.strictEqual(restored.resources.size, expected.resources);
      const restoredP1 = restored.players.get(p1.id);
      const restoredP2 = restored.players.get(p2.id);
      assert.strictEqual(restoredP1.wood, 777);
      assert.strictEqual(restoredP1.upgrades.tools, true);
      assert.strictEqual(restoredP1.connected, false);
      assert.strictEqual(restoredP1.disconnectedAt, null);
      assert.strictEqual(restoredP1.fogCache, null);
      assert(restoredP1.explored instanceof Uint8Array);
      assert.deepStrictEqual(Array.from(restoredP1.explored), Array.from(p1.explored));
      assert.strictEqual(restoredP2.connected, false);
      assert.strictEqual(restoredP2.disconnectedAt, null);
      const restoredUnit = restored.units.get(unit.id);
      assert.strictEqual(restoredUnit.order.type, 'move');
      assert.deepStrictEqual(restoredUnit.carry, { type: 'wood', amount: 7 });
      assert.strictEqual(restoredUnit.armorLevel, 2);
      const restoredBase = restored.buildings.get(base.id);
      assert.strictEqual(restoredBase.queue.length, 1);
      assert.strictEqual(restoredBase.queue[0].timeLeft, 5);
      assert.deepStrictEqual(restoredBase.rally, base.rally);
      const snapshot = Game.buildSnapshot(restored, restoredP1.id);
      assert(snapshot.fog && snapshot.fog.data.length > 0, 'Nebel konnte nach Restore nicht neu berechnet werden');
      for (let i = 0; i < 10; i++) Game.tick(restored, 0.1);
      assert.strictEqual(restoredP1.alive, true, 'Restore darf keine alte Disconnect-Gnadenfrist ausloesen');
      assert.strictEqual(restoredP2.alive, true);
      const rejoin = Game.joinGame(restored, 'P1');
      assert(!rejoin.error, rejoin.error);
      assert.strictEqual(rejoin.player.id, p1.id);
      assert.strictEqual(rejoin.player.connected, true);
    });
  });

  await test('Persistenz: Schilde, Modi, Tore und Schätze mit Alt-Standardwerten', async () => {
    await withTempDir(async (dir) => {
      const file = path.join(dir, 'family.json');
      const game = makeGame(2);
      Game.startGame(game);
      const p1 = [...game.players.values()][0];
      const p2 = [...game.players.values()][1];
      const unit = [...game.units.values()].find((u) => u.owner === p1.id);
      unit.shieldLevel = 1;
      p1.gatePolicy = 'closed';
      p2.gatePolicy = 'open';
      game.friendly = true;
      game.attackMode = false;
      game.fogLifted = true;
      game.modeVote = { action: 'fogRestore', initiator: p1.id, votes: { [p1.id]: true } };
      const treasure = { id: game.nextId++, kind: 'decoration', x: 1000, y: 1000, foundBy: [p1.id] };
      game.treasures.set(treasure.id, treasure);
      game.treasureRespawns.push({ dueTick: game.tick + 50, kind: 'resource' });
      game.treasureHistory.push({ id: 999, kind: 'resource', x: 900, y: 900, by: p1.id, tick: 4 });
      Persistence.saveGame(game, file);
      const restored = Game.createGame(testConfig());
      assert.strictEqual(Persistence.loadGame(restored, file), true);
      assert.strictEqual(restored.units.get(unit.id).shieldLevel, 1);
      assert.strictEqual(restored.players.get(p1.id).gatePolicy, 'closed');
      assert.strictEqual(restored.players.get(p2.id).gatePolicy, 'open');
      assert.strictEqual(restored.attackMode, false);
      assert.strictEqual(restored.fogLifted, true);
      assert.strictEqual(restored.modeVote.action, 'fogRestore');
      assert.deepStrictEqual(restored.treasures.get(treasure.id).foundBy, [p1.id]);
      assert.strictEqual(restored.treasureRespawns[0].dueTick, game.tick + 50);
      assert.strictEqual(restored.treasureHistory.length, 1);

      const raw = JSON.parse(fs.readFileSync(file, 'utf8'));
      delete raw.attackMode;
      delete raw.fogLifted;
      delete raw.modeVote;
      delete raw.treasures;
      delete raw.treasureRespawns;
      delete raw.treasureHistory;
      delete raw.players.find((p) => p.id === p1.id).gatePolicy;
      raw.players.find((p) => p.id === p2.id).gatePolicy = 'auto';
      delete raw.units.find((u) => u.id === unit.id).shieldLevel;
      fs.writeFileSync(file, JSON.stringify(raw), 'utf8');
      const legacy = Game.createGame(testConfig());
      assert.strictEqual(Persistence.loadGame(legacy, file), true);
      assert.strictEqual(legacy.units.get(unit.id).shieldLevel, 0);
      assert.strictEqual(legacy.players.get(p1.id).gatePolicy, 'closed');
      assert.strictEqual(legacy.players.get(p2.id).gatePolicy, 'closed', 'Alter Auto-Durchlass wurde nicht sicher geschlossen');
      assert.strictEqual(legacy.attackMode, false);
      assert.strictEqual(legacy.fogLifted, false);
      assert.strictEqual(legacy.modeVote, null);
      assert.strictEqual(legacy.treasures.size, 0);
      assert.deepStrictEqual(legacy.treasureRespawns, []);
      assert.deepStrictEqual(legacy.treasureHistory, []);
    });
  });

  await test('Persistenz: migriert alte Freiraum-Welten kollisionsfrei aufs Raster', async () => {
    await withTempDir(async (dir) => {
      const file = path.join(dir, 'legacy.json');
      const game = makeGame(2);
      Game.startGame(game);
      const p1 = [...game.players.values()][0];
      const first = Game.createBuilding(game, p1.id, 'house', 1000.25, 1000.25, true, 0);
      const second = Game.createBuilding(game, p1.id, 'house', 1000.25, 1000.25, true, 0);
      const tower = Game.createBuilding(game, p1.id, 'tower', 1000.25, 1000.25, true, 2);
      const appletree = Game.createBuilding(game, p1.id, 'appletree', 1000.25, 1000.25, true, 0);
      const treeDef = CONFIG.resourceTypes.tree;
      const tree = { id: game.nextId++, type: 'tree', x: 1000.4, y: 1000.4, radius: treeDef.radius, amount: 240, maxAmount: 240, yields: 'wood' };
      game.resources.set(tree.id, tree);
      const counts = { buildings: game.buildings.size, resources: game.resources.size };
      Persistence.saveGame(game, file);

      const restored = Game.createGame(testConfig());
      assert.strictEqual(Persistence.loadGame(restored, file), true);
      assert.strictEqual(restored.buildings.size, counts.buildings);
      assert.strictEqual(restored.resources.size, counts.resources);
      const buildings = [...restored.buildings.values()];
      assert.strictEqual(restored.buildings.get(tower.id).gridSize, 1, 'Alter 2×2-Turm wurde nicht auf 1×1 migriert');
      const restoredTree = restored.buildings.get(appletree.id);
      const restoredApples = restored.resources.get(appletree.id);
      assert.strictEqual(restoredTree.gridSize, 1);
      assert(restoredApples && restoredApples.type === 'apples', 'Apfelvorrat ging beim Laden verloren');
      assert.strictEqual(restoredApples.x, restoredTree.x);
      assert.strictEqual(restoredApples.y, restoredTree.y);
      for (const b of buildings) {
        assert(b.gridSize > 0, 'Gebäude blieb ohne Raster-Footprint: ' + b.type);
        assert(gridCoordinateValid(b.x, b.gridSize), 'Gebäude-X ist nicht rastergerecht: ' + b.type);
        assert(gridCoordinateValid(b.y, b.gridSize), 'Gebäude-Y ist nicht rastergerecht: ' + b.type);
      }
      for (let i = 0; i < buildings.length; i++) {
        for (let j = i + 1; j < buildings.length; j++) {
          assert(!rectsOverlap(buildingRect(buildings[i]), buildingRect(buildings[j])), 'Gebäude überlappen nach der Migration');
        }
      }
      for (const r of restored.resources.values()) {
        const linked = restored.buildings.get(r.id);
        const linkedDef = linked && CONFIG.buildingTypes[linked.type];
        if (linkedDef && linkedDef.foodField) {
          assert.strictEqual(r.x, linked.x);
          assert.strictEqual(r.y, linked.y);
          continue;
        }
        assert(gridCoordinateValid(r.x, 1), 'Ressource-X ist nicht rastergerecht: ' + r.type);
        assert(gridCoordinateValid(r.y, 1), 'Ressource-Y ist nicht rastergerecht: ' + r.type);
        for (const b of buildings) {
          assert(circleRectDist(r.x, r.y, buildingRect(b)) >= r.radius + 4 - 0.001, 'Ressource liegt im Gebäude: ' + r.type);
        }
      }
      assert.notDeepStrictEqual(
        [restored.buildings.get(first.id).x, restored.buildings.get(first.id).y],
        [restored.buildings.get(second.id).x, restored.buildings.get(second.id).y],
        'Überlappende Altgebäude wurden nicht getrennt'
      );

      const secondFile = path.join(dir, 'migrated.json');
      Persistence.saveGame(restored, secondFile);
      const positions = JSON.stringify({
        buildings: [...restored.buildings.values()].map((b) => [b.id, b.x, b.y, b.gridSize]),
        resources: [...restored.resources.values()].map((r) => [r.id, r.x, r.y]),
        roadVersion: restored.roadVersion,
      });
      const again = Game.createGame(testConfig());
      assert.strictEqual(Persistence.loadGame(again, secondFile), true);
      assert.strictEqual(JSON.stringify({
        buildings: [...again.buildings.values()].map((b) => [b.id, b.x, b.y, b.gridSize]),
        resources: [...again.resources.values()].map((r) => [r.id, r.x, r.y]),
        roadVersion: again.roadVersion,
      }), positions, 'Zweites Laden verändert die migrierte Welt erneut');
    });
  });

  await test('Server: automatisches Laden, periodisches Speichern und Speichern beim Schliessen', async () => {
    await withTempDir(async (dir) => {
      const file = path.join(dir, 'server-save.json');
      const options = {
        saveFile: file,
        minPlayers: 2,
        tickMs: 50,
        heartbeatMs: 60000,
        saveIntervalMs: 1000,
        mapSize: 2800,
        randomSpawns: false,
      };
      const app = createApp(options);
      await listen(app);
      const anna = Game.joinGame(app.game, 'Anna').player;
      Game.joinGame(app.game, 'Ben');
      assert.strictEqual(Game.startGame(app.game), null);
      anna.wood = 654;
      app.save();
      await closeApp(app);

      const restored = createApp(options);
      assert.strictEqual(restored.game.phase, 'playing');
      assert.strictEqual(restored.game.players.get(anna.id).wood, 654);
      assert.strictEqual(restored.game.players.get(anna.id).connected, false);
      await listen(restored);
      const rejoin = Game.joinGame(restored.game, 'Anna');
      assert(!rejoin.error, rejoin.error);
      assert.strictEqual(rejoin.player.id, anna.id);
      rejoin.player.wood = 321;
      await new Promise((resolve) => setTimeout(resolve, 1200));
      const periodic = JSON.parse(fs.readFileSync(file, 'utf8'));
      assert.strictEqual(periodic.players.find((p) => p.id === anna.id).wood, 321);
      rejoin.player.wood = 888;
      await closeApp(restored);

      const finalApp = createApp(options);
      assert.strictEqual(finalApp.game.players.get(anna.id).wood, 888);
      assert.strictEqual(finalApp.game.players.get(anna.id).connected, false);
      await listen(finalApp);
      await closeApp(finalApp);
    });
  });

  await test('Server: persistenter Rejoin nach langer Offline-Zeit und Neustart', async () => {
    await withTempDir(async (dir) => {
      const file = path.join(dir, 'family-world.json');
      const options = {
        saveFile: file,
        minPlayers: 2,
        tickMs: 50,
        heartbeatMs: 60000,
        saveIntervalMs: 60000,
        mapSize: 2800,
        randomSpawns: false,
      };
      const app = createApp(options);
      assert.strictEqual(app.game.config.persistentWorld, true, 'Save-Datei aktiviert den persistenten Weltmodus nicht');
      await listen(app);
      const anna = Game.joinGame(app.game, 'Anna').player;
      Game.joinGame(app.game, 'Ben');
      assert.strictEqual(Game.startGame(app.game), null);
      const house = Game.createBuilding(app.game, anna.id, 'house', 1200, 1200, true, 2);
      anna.wood = 654;
      Game.playerDisconnected(app.game, anna.id);
      anna.disconnectedAt = Date.now() - 999999;
      Game.tick(app.game, 0.1);
      assert.strictEqual(anna.alive, true);
      assert.strictEqual(app.game.buildings.has(house.id), true);
      app.save();
      await closeApp(app);

      const restored = createApp(options);
      const restoredAnna = restored.game.players.get(anna.id);
      assert.strictEqual(restored.game.config.persistentWorld, true);
      assert.strictEqual(restored.game.phase, 'playing');
      assert.strictEqual(restoredAnna.connected, false);
      assert.strictEqual(restoredAnna.wood, 654);
      restoredAnna.disconnectedAt = Date.now() - 999999;
      Game.tick(restored.game, 0.1);
      assert.strictEqual(restoredAnna.alive, true, 'Restore und lange Offline-Zeit haben den Spieler ausgeschlossen');
      assert.strictEqual(restored.game.buildings.has(house.id), true, 'Restore und lange Offline-Zeit haben das Gebäude gelöscht');
      await listen(restored);
      const rejoin = Game.joinGame(restored.game, 'Anna');
      assert(!rejoin.error, rejoin.error);
      assert.strictEqual(rejoin.rejoin, true);
      assert.strictEqual(rejoin.player.id, anna.id);
      assert.strictEqual(rejoin.player.wood, 654);
      assert.strictEqual(restored.game.buildings.has(house.id), true);
      await closeApp(restored);
    });
  });
}

main()
  .then(() => console.log('Persistenztests bestanden'))
  .catch((e) => {
    console.error('Persistenztest FEHLER:', e.stack || e.message);
    process.exit(1);
  });
