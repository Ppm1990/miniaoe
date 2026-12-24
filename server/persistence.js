'use strict';

const fs = require('fs');
const path = require('path');
const { circleRectDist, rectsOverlap, dist2 } = require('./util');
const { GRID_CELL_SIZE, gridSizeForType, nearestGridPoint } = require('./grid');

const SAVE_VERSION = 1;
const PHASES = new Set(['lobby', 'playing', 'gameover']);

function entityMap(entities, label) {
  const result = new Map();
  for (const entity of entities) {
    if (!entity || !Number.isFinite(entity.id) || result.has(entity.id)) {
      throw new Error(`Ungültiger Spielstand: ${label}`);
    }
    result.set(entity.id, entity);
  }
  return result;
}

function buildingRect(b) {
  const w = b.gridSize > 0 ? b.gridSize * GRID_CELL_SIZE : b.w;
  const h = b.gridSize > 0 ? b.gridSize * GRID_CELL_SIZE : b.h;
  return { x: b.x - w / 2, y: b.y - h / 2, w, h };
}

function migrateBuildings(game, buildings, mapSize) {
  const placed = [];
  let changed = false;
  for (const b of buildings.values()) {
    const previous = { x: b.x, y: b.y, gridSize: b.gridSize || 0 };
    const gridSize = gridSizeForType(game, b.type);
    const half = gridSize * GRID_CELL_SIZE / 2;
    b.gridSize = gridSize;
    const point = nearestGridPoint(b.x, b.y, gridSize, mapSize, (x, y) => {
      const rect = { x: x - half, y: y - half, w: half * 2, h: half * 2 };
      return !placed.some((other) => rectsOverlap(rect, buildingRect(other)));
    });
    b.x = point.x;
    b.y = point.y;
    if (b.x !== previous.x || b.y !== previous.y || b.gridSize !== previous.gridSize) changed = true;
    placed.push(b);
  }
  return changed;
}

function migrateResources(game, resources, buildings, mapSize) {
  const placed = [];
  let changed = false;
  for (const r of resources.values()) {
    const previous = { x: r.x, y: r.y };
    const linked = buildings.get(r.id);
    const linkedDef = linked && game.config.buildingTypes[linked.type];
    if (linkedDef && linkedDef.foodField) {
      r.x = linked.x;
      r.y = linked.y;
      if (r.x !== previous.x || r.y !== previous.y) changed = true;
      continue;
    }
    const def = game.config.resourceTypes[r.type];
    const radius = Number(r.radius) || def.radius;
    const point = nearestGridPoint(r.x, r.y, 1, mapSize, (x, y) => {
      if (x < 40 || y < 40 || x > mapSize - 40 || y > mapSize - 40) return false;
      for (const b of buildings.values()) {
        if (circleRectDist(x, y, buildingRect(b)) < radius + 4) return false;
      }
      for (const other of placed) {
        const otherRadius = Number(other.radius) || game.config.resourceTypes[other.type].radius;
        const minDistance = r.type === 'forest' && other.type === 'forest' ? GRID_CELL_SIZE : radius + otherRadius;
        if (dist2(x, y, other.x, other.y) < minDistance * minDistance) return false;
      }
      return true;
    });
    r.x = point.x;
    r.y = point.y;
    if (r.x !== previous.x || r.y !== previous.y) changed = true;
    placed.push(r);
  }
  return changed;
}

function serializeGame(game) {
  return {
    version: SAVE_VERSION,
    savedAt: Date.now(),
    phase: game.phase,
    mapSize: game.mapSize,
    tick: game.tick,
    nextId: game.nextId,
    nextPlayerId: game.nextPlayerId,
    roadVersion: game.roadVersion,
    solo: game.solo,
    friendly: game.friendly,
    attackMode: game.attackMode,
    fogLifted: game.fogLifted,
    modeVote: game.modeVote || null,
    winner: game.winner,
    endReason: game.endReason,
    rngState: game.rngState,
    fxId: game.fxId,
    eventId: game.eventId,
    players: [...game.players.values()].map((p) => ({
      ...p,
      explored: p.explored ? Array.from(p.explored) : null,
      fogCache: null,
    })),
    units: [...game.units.values()],
    buildings: [...game.buildings.values()],
    resources: [...game.resources.values()],
    treasures: [...(game.treasures || new Map()).values()],
    treasureRespawns: game.treasureRespawns || [],
    treasureHistory: game.treasureHistory || [],
    fx: game.fx,
    events: game.events,
  };
}

function saveGame(game, file) {
  if (!file) return;
  const target = path.resolve(file);
  const temporary = `${target}.${process.pid}.tmp`;
  fs.mkdirSync(path.dirname(target), { recursive: true });
  try {
    fs.writeFileSync(temporary, JSON.stringify(serializeGame(game)), 'utf8');
    fs.renameSync(temporary, target);
  } finally {
    if (fs.existsSync(temporary)) fs.unlinkSync(temporary);
  }
}

function loadGame(game, file) {
  if (!file || !fs.existsSync(file)) return false;
  const data = JSON.parse(fs.readFileSync(file, 'utf8'));
  if (data.version !== SAVE_VERSION || !PHASES.has(data.phase)) {
    throw new Error('Nicht unterstützte Spielstandsversion oder Phase');
  }
  for (const key of ['players', 'units', 'buildings', 'resources']) {
    if (!Array.isArray(data[key])) throw new Error(`Ungültiger Spielstand: ${key}`);
  }
  for (const key of ['treasures', 'treasureRespawns', 'treasureHistory']) {
    if (data[key] != null && !Array.isArray(data[key])) throw new Error(`Ungültiger Spielstand: ${key}`);
  }

  const players = entityMap(data.players, 'players');
  for (const p of players.values()) {
    p.connected = false;
    p.disconnectedAt = null;
    p.fogCache = null;
    p.explored = Array.isArray(p.explored) ? Uint8Array.from(p.explored) : null;
    p.upgrades = {
      tools: false,
      speed: false,
      carry: false,
      training: false,
      armor: false,
      weapons: false,
      ...(p.upgrades || {}),
    };
    p.stage = p.stage || 1;
    p.modifier = game.config.resourceModifiers && game.config.resourceModifiers[p.modifier] ? p.modifier : 'normal';
    p.specialization = p.specialization || null;
    p.allianceId = p.allianceId || null;
    p.allianceInviteFrom = p.allianceInviteFrom || null;
    p.allianceRequestTo = p.allianceRequestTo || null;
    p.gatePolicy = ['auto', 'open', 'closed'].includes(p.gatePolicy) ? p.gatePolicy : 'auto';
    p.baseId = p.baseId || null;
  }

  const units = entityMap(data.units, 'units');
  for (const u of units.values()) {
    u.order = u.order && typeof u.order === 'object' ? u.order : { type: 'idle' };
    u.buildQueue = Array.isArray(u.buildQueue) ? u.buildQueue : [];
    u.carry = u.carry || null;
    u.armorLevel = u.armorLevel || 0;
    u.damageLevel = u.damageLevel || 0;
    u.shieldLevel = u.shieldLevel || 0;
  }
  const buildings = entityMap(data.buildings, 'buildings');
  for (const b of buildings.values()) {
    b.queue = Array.isArray(b.queue) ? b.queue : [];
    b.rally = b.rally || null;
    b.gridSize = b.gridSize || 0;
  }

  const resources = entityMap(data.resources, 'resources');
  const treasures = entityMap(data.treasures || [], 'treasures');
  for (const treasure of treasures.values()) {
    treasure.kind = treasure.kind === 'decoration' ? 'decoration' : 'resource';
    treasure.foundBy = Array.isArray(treasure.foundBy) ? treasure.foundBy.filter((id) => players.has(id)) : [];
  }

  Object.assign(game, {
    phase: data.phase,
    mapSize: Number(data.mapSize) || game.mapSize,
    tick: Number(data.tick) || 0,
    nextId: Number(data.nextId) || game.nextId,
    nextPlayerId: Number(data.nextPlayerId) || game.nextPlayerId,
    roadVersion: Number(data.roadVersion) || 0,
    solo: !!data.solo,
    friendly: !!data.friendly,
    attackMode: typeof data.attackMode === 'boolean' ? data.attackMode : !data.friendly,
    fogLifted: data.fogLifted === true,
    modeVote: data.modeVote && typeof data.modeVote === 'object' ? data.modeVote : null,
    winner: data.winner || null,
    endReason: data.endReason || null,
    rngState: Number.isFinite(data.rngState) ? data.rngState : game.rngState,
    fxId: Number(data.fxId) || 1,
    eventId: Number(data.eventId) || 1,
    players,
    units,
    buildings,
    resources,
    treasures,
    treasureRespawns: Array.isArray(data.treasureRespawns) ? data.treasureRespawns.filter((item) => item && Number.isFinite(item.dueTick)) : [],
    treasureHistory: Array.isArray(data.treasureHistory) ? data.treasureHistory : [],
    fx: Array.isArray(data.fx) ? data.fx : [],
    events: Array.isArray(data.events) ? data.events : [],
  });
  const buildingsChanged = migrateBuildings(game, buildings, game.mapSize);
  const resourcesChanged = migrateResources(game, resources, buildings, game.mapSize);
  if (buildingsChanged || resourcesChanged) game.roadVersion = (game.roadVersion || 0) + 1;
  return true;
}

module.exports = { saveGame, loadGame };
