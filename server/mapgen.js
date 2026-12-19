'use strict';

const { clamp, rand, dist2 } = require('./util');

const SPAWNS = {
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
  { type: 'tree', x: 260, y: -60 },
  { type: 'tree', x: 290, y: 40 },
  { type: 'berry', x: 240, y: 120 },
  { type: 'gold', x: 330, y: -140 },
];

function getSpawnPoints(count, mapSize) {
  const table = SPAWNS[count] || SPAWNS[6];
  const scale = mapSize / 2800;
  return table.slice(0, count).map(([x, y]) => ({ x: x * scale, y: y * scale }));
}

function tryPlaceNode(game, type, x, y, gap) {
  const def = game.config.resourceTypes[type];
  const size = game.mapSize;
  if (x < 40 || y < 40 || x > size - 40 || y > size - 40) return false;
  for (const r of game.resources.values()) {
    const minD = r.radius + def.radius + gap;
    if (dist2(r.x, r.y, x, y) < minD * minD) return false;
  }
  for (const b of game.buildings.values()) {
    const cx = clamp(x, b.x - b.w / 2, b.x + b.w / 2);
    const cy = clamp(y, b.y - b.h / 2, b.y + b.h / 2);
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
  return true;
}

function generateResources(game, spawns) {
  const c = game.mapSize / 2;
  for (const s of spawns) {
    const angle = Math.atan2(c - s.y, c - s.x);
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    for (const item of BASE_LAYOUT) {
      const x = s.x + item.x * cos - item.y * sin;
      const y = s.y + item.x * sin + item.y * cos;
      tryPlaceNode(game, item.type, x, y, 10);
    }
  }
  const ringCount = 26;
  for (let i = 0; i < ringCount; i++) {
    const angle = (i / ringCount) * Math.PI * 2 + rand(game) * 0.25;
    const radius = 240 + rand(game) * 200;
    const x = c + Math.cos(angle) * radius;
    const y = c + Math.sin(angle) * radius;
    const type = ['tree', 'tree', 'berry', 'gold', 'stone'][i % 5];
    tryPlaceNode(game, type, x, y, 16);
  }
  let placed = 0;
  let tries = 0;
  while (placed < 26 && tries < 500) {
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
    const type = ['tree', 'tree', 'tree', 'berry', 'gold', 'stone'][Math.floor(rand(game) * 6)];
    if (tryPlaceNode(game, type, x, y, 30)) placed++;
  }
}

module.exports = { getSpawnPoints, generateResources };
