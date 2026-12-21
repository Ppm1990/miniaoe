'use strict';

const { clamp } = require('./util');

const GRID_CELL_SIZE = 40;

function gridSizeForType(game, type) {
  return (game.config.buildingGridSizes && game.config.buildingGridSizes[type]) || 1;
}

function gridCoordinateOffset(gridSize) {
  return gridSize % 2 === 0 ? GRID_CELL_SIZE / 2 : 0;
}

function snapGridCoordinate(value, gridSize) {
  const offset = gridCoordinateOffset(gridSize);
  return Math.round((value - offset) / GRID_CELL_SIZE) * GRID_CELL_SIZE + offset;
}

function gridCoordinateValid(value, gridSize) {
  return Number.isFinite(value) && snapGridCoordinate(value, gridSize) === value;
}

function snapCoordinateInRange(value, min, max, gridSize) {
  let result = snapGridCoordinate(clamp(value, min, max), gridSize);
  if (result < min) result += GRID_CELL_SIZE;
  if (result > max) result -= GRID_CELL_SIZE;
  return result;
}

function nearestGridPoint(x, y, gridSize, mapSize, isValid = () => true) {
  const half = gridSize * GRID_CELL_SIZE / 2;
  const min = 10 + half;
  const max = mapSize - 10 - half;
  const origin = {
    x: snapCoordinateInRange(x, min, max, gridSize),
    y: snapCoordinateInRange(y, min, max, gridSize),
  };
  const maxRing = Math.ceil(mapSize / GRID_CELL_SIZE);
  for (let ring = 0; ring <= maxRing; ring++) {
    for (let dx = -ring; dx <= ring; dx++) {
      for (let dy = -ring; dy <= ring; dy++) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== ring) continue;
        const px = origin.x + dx * GRID_CELL_SIZE;
        const py = origin.y + dy * GRID_CELL_SIZE;
        if (px < min || py < min || px > max || py > max) continue;
        if (isValid(px, py)) return { x: px, y: py };
      }
    }
  }
  return origin;
}

function snapSpawnPoint(game, x, y) {
  const gridSize = gridSizeForType(game, 'base');
  return nearestGridPoint(x, y, gridSize, game.mapSize);
}

module.exports = {
  GRID_CELL_SIZE,
  gridSizeForType,
  gridCoordinateOffset,
  snapGridCoordinate,
  gridCoordinateValid,
  nearestGridPoint,
  snapSpawnPoint,
};
