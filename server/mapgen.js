'use strict';

const { clamp, rand, dist2 } = require('./util');
const { GRID_CELL_SIZE, snapGridCoordinate, snapSpawnPoint } = require('./grid');

const SPAWNS = {
  1: [[1400, 1400]],
  2: [[400, 400], [2400, 2400]],
  3: [[400, 400], [2400, 400], [1400, 2370]],
  4: [[400, 400], [2400, 400], [400, 2400], [2400, 2400]],
  5: [[400, 400], [2400, 400], [400, 2400], [2400, 2400], [1400, 430]],
  6: [[400, 400], [2400, 400], [400, 2400], [2400, 2400], [1400, 430], [1400, 2370]],
};

const BASE_LAYOUT = [
  { type: 'berry', x: 40, y: -140 },
  { type: 'berry', x: 40, y: 140 },
  { type: 'berry', x: 130, y: -100 },
  { type: 'berry', x: 130, y: 100 },
  { type: 'tree', x: -130, y: -70 },
  { type: 'tree', x: -150, y: 50 },
  { type: 'tree', x: -110, y: 150 },
  { type: 'tree', x: -170, y: -160 },
  { type: 'tree', x: -60, y: -190 },
  { type: 'tree', x: -190, y: 140 },
  { type: 'tree', x: 30, y: -210 },
  { type: 'tree', x: 50, y: 210 },
  { type: 'tree', x: -230, y: -40 },
  { type: 'tree', x: -240, y: 80 },
  { type: 'gold', x: -260, y: -130 },
  { type: 'gold', x: -280, y: 30 },
  { type: 'gold', x: -200, y: 190 },
  { type: 'stone', x: -100, y: 260 },
  { type: 'stone', x: 170, y: -230 },
  { type: 'stone', x: -300, y: 170 },
  { type: 'iron', x: 170, y: 190 },
  { type: 'iron', x: -330, y: -40 },
  { type: 'tree', x: 260, y: -60 },
  { type: 'tree', x: 290, y: 40 },
  { type: 'berry', x: 240, y: 120 },
  { type: 'gold', x: 330, y: -140 },
];

function getSpawnPoints(game, count) {
  const mapSize = game.mapSize;
  const center = mapSize / 2;
  if (count === 1) return [snapSpawnPoint(game, center, center)];
  if (game.config.randomSpawns === false) {
    const table = SPAWNS[count] || SPAWNS[6];
    const scale = mapSize / 2800;
    return table.slice(0, count).map(([x, y]) => snapSpawnPoint(game, x * scale, y * scale));
  }
  const offset = rand(game) * Math.PI * 2;
  const points = [];
  for (let i = 0; i < count; i++) {
    const angle = offset + (i / count) * Math.PI * 2 + (rand(game) - 0.5) * 0.16;
    const radius = mapSize * (0.34 + (rand(game) - 0.5) * 0.06);
    points.push(snapSpawnPoint(
      game,
      clamp(center + Math.cos(angle) * radius, mapSize * 0.12, mapSize * 0.88),
      clamp(center + Math.sin(angle) * radius, mapSize * 0.12, mapSize * 0.88)
    ));
  }
  return points;
}

function tryPlaceNode(game, type, x, y, gap) {
  const def = game.config.resourceTypes[type];
  const size = game.mapSize;
  x = snapGridCoordinate(x, 1);
  y = snapGridCoordinate(y, 1);
  if (x < 40 || y < 40 || x > size - 40 || y > size - 40) return false;
  for (const r of game.resources.values()) {
    const minD = type === 'forest' && r.type === 'forest' ? GRID_CELL_SIZE + gap : r.radius + def.radius + gap;
    if (dist2(r.x, r.y, x, y) < minD * minD) return false;
  }
  for (const b of game.buildings.values()) {
    const w = b.gridSize > 0 ? b.gridSize * 40 : b.w;
    const h = b.gridSize > 0 ? b.gridSize * 40 : b.h;
    const cx = clamp(x, b.x - w / 2, b.x + w / 2);
    const cy = clamp(y, b.y - h / 2, b.y + h / 2);
    const minD = def.radius + 26;
    if (dist2(cx, cy, x, y) < minD * minD) return false;
  }
  const id = game.nextId++;
  game.resources.set(id, {
    id,
    type,
    x,
    y,
    radius: def.radius,
    amount: def.amount,
    maxAmount: def.amount,
    yields: def.yields,
  });
  return id;
}

function ensureResourceMinimum(game, type, minCount, spawns) {
  let count = [...game.resources.values()].filter((r) => r.type === type).length;
  const areaScale = (game.mapSize / 2800) ** 2;
  const maxTries = Math.round(2000 * areaScale);
  let tries = 0;
  while (count < minCount && tries < maxTries) {
    tries++;
    const x = 80 + rand(game) * (game.mapSize - 160);
    const y = 80 + rand(game) * (game.mapSize - 160);
    if (spawns.some((s) => Math.hypot(x - s.x, y - s.y) < 450)) continue;
    if (tryPlaceNode(game, type, x, y, 10)) count++;
  }
}

function generateBaseResources(game, spawn) {
  const c = game.mapSize / 2;
  const angle = Math.atan2(c - spawn.y, c - spawn.x);
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  for (const item of BASE_LAYOUT) {
    const x = spawn.x + item.x * cos - item.y * sin;
    const y = spawn.y + item.x * sin + item.y * cos;
    tryPlaceNode(game, item.type, x, y, 6);
  }
}

function generateResources(game, spawns) {
  const c = game.mapSize / 2;
  const areaScale = (game.mapSize / 2800) ** 2;
  const randomTarget = Math.round(140 * areaScale);
  const randomTries = Math.round(2400 * areaScale);
  for (const spawn of spawns) generateBaseResources(game, spawn);
  const ringCount = Math.round(96 * areaScale);
  for (let i = 0; i < ringCount; i++) {
    const angle = (i / ringCount) * Math.PI * 2 + rand(game) * 0.25;
    const radius = 240 + rand(game) * 200;
    const x = c + Math.cos(angle) * radius;
    const y = c + Math.sin(angle) * radius;
    const type = ['tree', 'tree', 'berry', 'gold', 'stone', 'iron'][i % 6];
    tryPlaceNode(game, type, x, y, 8);
  }
  let placed = 0;
  let tries = 0;
  while (placed < randomTarget && tries < randomTries) {
    tries++;
    const x = 80 + rand(game) * (game.mapSize - 160);
    const y = 80 + rand(game) * (game.mapSize - 160);
    if (Math.hypot(x - c, y - c) < 520) continue;
    let nearSpawn = false;
    for (const s of spawns) {
      if (Math.hypot(x - s.x, y - s.y) < 500) {
        nearSpawn = true;
        break;
      }
    }
    if (nearSpawn) continue;
    const type = ['tree', 'tree', 'tree', 'berry', 'gold', 'stone', 'iron'][Math.floor(rand(game) * 7)];
    if (tryPlaceNode(game, type, x, y, 12)) placed++;
  }
  ensureResourceMinimum(game, 'gold', Math.round(30 * areaScale), spawns);
  generateForests(game, spawns);
}

function generateForestBelts(game, spawns) {
  const size = game.mapSize;
  const belts = [
    { x1: 0.28, y1: 0.12, x2: 0.28, y2: 0.88, gaps: [0.36, 0.7] },
    { x1: 0.72, y1: 0.12, x2: 0.72, y2: 0.88, gaps: [0.3, 0.64] },
    { x1: 0.12, y1: 0.5, x2: 0.88, y2: 0.5, gaps: [0.34, 0.67] },
  ];
  let placed = 0;
  const gaps = [];
  for (const belt of belts) {
    const x1 = belt.x1 * size;
    const y1 = belt.y1 * size;
    const x2 = belt.x2 * size;
    const y2 = belt.y2 * size;
    const length = Math.hypot(x2 - x1, y2 - y1);
    const steps = Math.ceil(length / 54);
    for (const gap of belt.gaps) gaps.push({ x: x1 + (x2 - x1) * gap, y: y1 + (y2 - y1) * gap, radius: 110 });
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      if (belt.gaps.some((gap) => Math.abs(t - gap) * length < 100)) continue;
      const x = x1 + (x2 - x1) * t;
      const y = y1 + (y2 - y1) * t;
      if (spawns.some((s) => Math.hypot(x - s.x, y - s.y) < 650)) continue;
      if (tryPlaceNode(game, 'forest', x, y, 0)) placed++;
    }
  }
  return { count: placed, gaps };
}

function generateForests(game, spawns) {
  const belts = generateForestBelts(game, spawns);
  let forestCount = belts.count;
  const gaps = belts.gaps;
  const target = Math.round((game.mapSize * game.mapSize) / 26000);
  const areaScale = (game.mapSize / 2800) ** 2;
  const maxClusters = Math.round(36 * areaScale);
  const maxTries = Math.round(3600 * areaScale);
  let clusters = 0;
  let tries = 0;
  while (forestCount < target && clusters < maxClusters && tries < maxTries) {
    tries++;
    const x = 150 + rand(game) * (game.mapSize - 300);
    const y = 150 + rand(game) * (game.mapSize - 300);
    if (spawns.some((s) => Math.hypot(x - s.x, y - s.y) < 650)) continue;
    const angle = rand(game) * Math.PI * 2;
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    const ids = [];
    for (let gx = -1; gx <= 1; gx++) {
      for (let gy = -1; gy <= 1; gy++) {
        const ox = gx * 54;
        const oy = gy * 54;
        const px = x + ox * cos - oy * sin;
        const py = y + ox * sin + oy * cos;
        if (gaps.some((gap) => dist2(px, py, gap.x, gap.y) < gap.radius * gap.radius)) continue;
        const id = tryPlaceNode(game, 'forest', px, py, 0);
        if (id) ids.push(id);
      }
    }
    if (ids.length >= 6) {
      clusters++;
      forestCount += ids.length;
    } else {
      for (const id of ids) game.resources.delete(id);
    }
  }
  if (forestCount === 0) {
    for (let y = 300; y < game.mapSize - 300 && forestCount === 0; y += 300) {
      for (let x = 300; x < game.mapSize - 300 && forestCount === 0; x += 300) {
        if (spawns.some((s) => Math.hypot(x - s.x, y - s.y) < 650)) continue;
        if (gaps.some((gap) => dist2(x, y, gap.x, gap.y) < gap.radius * gap.radius)) continue;
        if (tryPlaceNode(game, 'forest', x, y, 0)) forestCount = 1;
      }
    }
  }
}

function treasurePositionValid(game, x, y, spawns) {
  if (x < 60 || y < 60 || x > game.mapSize - 60 || y > game.mapSize - 60) return false;
  if (spawns.some((s) => dist2(x, y, s.x, s.y) < 360 * 360)) return false;
  for (const r of game.resources.values()) {
    if (dist2(x, y, r.x, r.y) < (r.radius + 34) ** 2) return false;
  }
  for (const b of game.buildings.values()) {
    const rect = {
      x: b.x - (b.gridSize || 1) * GRID_CELL_SIZE / 2,
      y: b.y - (b.gridSize || 1) * GRID_CELL_SIZE / 2,
      w: (b.gridSize || 1) * GRID_CELL_SIZE,
      h: (b.gridSize || 1) * GRID_CELL_SIZE,
    };
    const cx = clamp(x, rect.x, rect.x + rect.w);
    const cy = clamp(y, rect.y, rect.y + rect.h);
    if (dist2(x, y, cx, cy) < 34 * 34) return false;
  }
  for (const t of game.treasures.values()) {
    if (dist2(x, y, t.x, t.y) < 90 * 90) return false;
  }
  return true;
}

function placeTreasure(game, kind, spawns) {
  for (let tries = 0; tries < 800; tries++) {
    const x = 70 + rand(game) * (game.mapSize - 140);
    const y = 70 + rand(game) * (game.mapSize - 140);
    if (!treasurePositionValid(game, x, y, spawns)) continue;
    const treasure = { id: game.nextId++, kind, x, y, foundBy: [] };
    game.treasures.set(treasure.id, treasure);
    return treasure;
  }
  return null;
}

function treasureSpawns(game, spawns) {
  if (spawns) return spawns;
  return [...game.players.values()].map((p) => p.baseId && game.buildings.get(p.baseId)).filter(Boolean);
}

function generateTreasures(game, spawns) {
  if (!game.treasures) game.treasures = new Map();
  const count = Math.max(0, Number(game.config.treasureCount != null ? game.config.treasureCount : 8) || 0);
  for (let i = 0; i < count; i++) placeTreasure(game, i % 4 === 3 ? 'decoration' : 'resource', treasureSpawns(game, spawns));
}

function respawnTreasure(game, kind = 'resource') {
  if (!game.treasures) game.treasures = new Map();
  return placeTreasure(game, kind, treasureSpawns(game));
}

module.exports = { getSpawnPoints, generateResources, generateBaseResources, generateTreasures, respawnTreasure };
