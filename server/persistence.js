'use strict';

const fs = require('fs');
const path = require('path');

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
    p.baseId = p.baseId || null;
  }

  const units = entityMap(data.units, 'units');
  for (const u of units.values()) {
    u.order = u.order && typeof u.order === 'object' ? u.order : { type: 'idle' };
    u.buildQueue = Array.isArray(u.buildQueue) ? u.buildQueue : [];
    u.carry = u.carry || null;
  }
  const buildings = entityMap(data.buildings, 'buildings');
  for (const b of buildings.values()) {
    b.queue = Array.isArray(b.queue) ? b.queue : [];
    b.rally = b.rally || null;
    b.gridSize = b.gridSize || 0;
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
    winner: data.winner || null,
    endReason: data.endReason || null,
    rngState: Number.isFinite(data.rngState) ? data.rngState : game.rngState,
    fxId: Number(data.fxId) || 1,
    eventId: Number(data.eventId) || 1,
    players,
    units,
    buildings,
    resources: entityMap(data.resources, 'resources'),
    fx: Array.isArray(data.fx) ? data.fx : [],
    events: Array.isArray(data.events) ? data.events : [],
  });
  return true;
}

module.exports = { saveGame, loadGame };
