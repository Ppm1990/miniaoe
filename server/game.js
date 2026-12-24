'use strict';

const { clamp, rand, dist2, circleRectDist, rectsOverlap } = require('./util');
const { getSpawnPoints, generateResources, generateBaseResources, generateTreasures, respawnTreasure } = require('./mapgen');
const { GRID_CELL_SIZE, gridSizeForType, snapGridCoordinate, gridCoordinateValid, snapSpawnPoint } = require('./grid');

const UNIT_INDEX = { villager: 0, swordsman: 1, archer: 2, cavalry: 3, catapult: 4, ram: 5, horseArcher: 6, spearman: 7, ninja: 8, twohanded: 9, knight: 10 };
const BUILDING_INDEX = { base: 0, barracks: 1, wall: 2, stable: 3, workshop: 4, gate: 5, silo: 6, tower: 7, field: 8, windmill: 9, house: 10, road: 11, well: 12, apiary: 13, watchtower: 14, plaza: 15, smithy: 16, sawmill: 17, mine: 18, monument: 19, pasture: 20, vegetablebed: 21, flowerbed: 22, appletree: 23, archeryRange: 24, hedge: 25, flowerArch: 26 };
const RESOURCE_INDEX = { tree: 0, berry: 1, gold: 2, stone: 3, iron: 4, forest: 5, field: 6, apples: 7 };
const CARRY_INDEX = { wood: 0, food: 1, gold: 2, stone: 3, iron: 4 };

function createGame(config) {
  return {
    config,
    phase: 'lobby',
    players: new Map(),
    units: new Map(),
    buildings: new Map(),
    resources: new Map(),
    treasures: new Map(),
    treasureRespawns: [],
    treasureHistory: [],
    nextId: 1,
    nextPlayerId: 1,
    tick: 0,
    roadVersion: 0,
    mapSize: config.mapSize,
    winner: null,
    endReason: null,
    solo: false,
    friendly: false,
    attackMode: true,
    fogLifted: false,
    modeVote: null,
    fx: [],
    events: [],
    fxId: 1,
    eventId: 1,
    rngState: (Date.now() ^ 0x9e3779b9) >>> 0,
  };
}

function fogDimensions(game) {
  const cell = game.config.fogCellSize || 70;
  return { cell, cols: Math.ceil(game.mapSize / cell), rows: Math.ceil(game.mapSize / cell) };
}

function computeFog(game, p) {
  const dims = fogDimensions(game);
  if (p.fogCache && p.fogCache.tick === game.tick && p.fogCache.cols === dims.cols && p.fogCache.rows === dims.rows) {
    return p.fogCache;
  }
  const size = dims.cols * dims.rows;
  const explored = p.explored && p.explored.length === size ? p.explored : new Uint8Array(size);
  const data = new Uint8Array(size);
  for (let i = 0; i < size; i++) {
    if (explored[i]) data[i] = 1;
  }
  const sources = [];
  for (const u of game.units.values()) {
    if (!isFriendly(game, p.id, u.owner) || u.hp <= 0) continue;
    const def = game.config.unitTypes[u.type];
    sources.push({ x: u.x, y: u.y, range: def.sightRange || 190 });
  }
  for (const b of game.buildings.values()) {
    if (!isFriendly(game, p.id, b.owner) || b.hp <= 0) continue;
    const def = game.config.buildingTypes[b.type];
    sources.push({ x: b.x, y: b.y, range: buildingEffectValue(game, b, 'sightRange', def.sightRange || 200) });
  }
  for (const s of sources) {
    const minX = Math.max(0, Math.floor((s.x - s.range) / dims.cell));
    const maxX = Math.min(dims.cols - 1, Math.floor((s.x + s.range) / dims.cell));
    const minY = Math.max(0, Math.floor((s.y - s.range) / dims.cell));
    const maxY = Math.min(dims.rows - 1, Math.floor((s.y + s.range) / dims.cell));
    for (let y = minY; y <= maxY; y++) {
      for (let x = minX; x <= maxX; x++) {
        const rect = { x: x * dims.cell, y: y * dims.cell, w: dims.cell, h: dims.cell };
        if (circleRectDist(s.x, s.y, rect) <= s.range) {
          const idx = y * dims.cols + x;
          data[idx] = 2;
          explored[idx] = 1;
        }
      }
    }
  }
  p.explored = explored;
  p.fogCache = { tick: game.tick, ...dims, data };
  return p.fogCache;
}

function fogAt(fog, x, y) {
  if (!fog) return 2;
  const col = clamp(Math.floor(x / fog.cell), 0, fog.cols - 1);
  const row = clamp(Math.floor(y / fog.cell), 0, fog.rows - 1);
  return fog.data[row * fog.cols + col];
}

function isFriendlyMode(game) {
  return !!game.friendly && game.attackMode !== true;
}

function isFogLifted(game) {
  return isFriendlyMode(game) && game.fogLifted === true;
}

function canSeePoint(game, p, x, y) {
  if (isFogLifted(game) || game.config.fogEnabled === false) return true;
  return fogAt(computeFog(game, p), x, y) === 2;
}

function canSeeEntity(game, player, entity) {
  return !isHiddenFrom(game, player.id, entity) && canSeePoint(game, player, entity.x, entity.y);
}

function modifierFor(game, player) {
  const modifiers = game.config.resourceModifiers || {};
  return modifiers[player.modifier] || modifiers.normal || { name: 'Normal', factor: 1 };
}

function buildingUpgrade(game, type) {
  return (game.config.buildingUpgrades || {})[type] || null;
}

function buildingEffectValue(game, building, key, fallback) {
  const upgrade = buildingUpgrade(game, building.type);
  return building.upgraded && upgrade && upgrade.effect && upgrade.effect[key] != null ? upgrade.effect[key] : fallback;
}

function specializationFor(game, player) {
  const def = player && player.specialization && game.config.specializations && game.config.specializations[player.specialization];
  if (!def) return null;
  const level = player.stage >= def.masterStage ? def.levels.length : 1;
  return { def, level, effects: def.levels[level - 1] };
}

function alliancePartner(game, player) {
  if (!player || !player.allianceId) return null;
  const partner = game.players.get(player.allianceId);
  return partner && partner.allianceId === player.id ? partner : null;
}

function isFriendly(game, ownerA, ownerB) {
  if (ownerA === ownerB || isFriendlyMode(game)) return true;
  const player = game.players.get(ownerA);
  const partner = alliancePartner(game, player);
  return !!partner && partner.id === ownerB;
}

function gatePassable(game, unitOwner, gateOwner) {
  if (!isFriendly(game, unitOwner, gateOwner)) return false;
  const owner = game.players.get(gateOwner);
  const policy = owner && owner.gatePolicy ? owner.gatePolicy : 'auto';
  if (policy === 'closed') return false;
  if (policy === 'open' || unitOwner === gateOwner) return true;
  return isFriendlyMode(game);
}

function isHiddenFrom(game, viewerId, entity) {
  return !!entity && entity.type === 'ninja' && entity.hidden && !isFriendly(game, viewerId, entity.owner);
}

function allianceKey(game, player) {
  const partner = alliancePartner(game, player);
  return partner ? `alliance:${Math.min(player.id, partner.id)}:${Math.max(player.id, partner.id)}` : `player:${player.id}`;
}

function freshUpgrades() {
  return { tools: false, speed: false, carry: false, training: false, armor: false, weapons: false };
}

function maxUnitHp(game, ownerId, type, armorLevel) {
  const def = game.config.unitTypes[type];
  const owner = game.players.get(ownerId);
  const motivation = owner && owner.upgrades && owner.upgrades.armor ? 1.25 : 1;
  const individualPercent = 100 + game.config.unitUpgrades.armor.hpPerLevel * 100 * (armorLevel || 0);
  const specialization = specializationFor(game, owner);
  const styleHp = specialization ? specialization.effects.hpMultiplier : 1;
  return Math.round((def.hp * motivation * individualPercent * styleHp) / 100);
}

function unitSpeed(game, ownerId, type) {
  const def = game.config.unitTypes[type];
  const owner = game.players.get(ownerId);
  return def.speed * (owner && owner.upgrades && owner.upgrades.speed ? 1.1 : 1);
}

function unitTrainTime(game, player, def) {
  const specialization = specializationFor(game, player);
  return def.trainTime * (specialization ? specialization.effects.trainTimeMultiplier : 1);
}

function maxUnitsForPlayer(game, player) {
  const specialization = specializationFor(game, player);
  let houseBonus = 0;
  let monumentBonus = 0;
  for (const b of game.buildings.values()) {
    if (b.owner !== player.id || !b.complete) continue;
    if (b.type === 'house') houseBonus += buildingEffectValue(game, b, 'unitCapBonus', game.config.buildingTypes.house.unitCapBonus || 0);
    if (b.type === 'monument' && monumentBonus === 0) {
      monumentBonus = buildingEffectValue(game, b, 'unitCapBonus', game.config.monumentUnitCapBonus || game.config.buildingTypes.monument.unitCapBonus || 10);
    }
  }
  houseBonus = Math.min(houseBonus, game.config.maxHouseUnitCapBonus || 50);
  return game.config.maxUnitsPerPlayer + (specialization ? specialization.effects.unitCapBonus : 0) + houseBonus + monumentBonus;
}

function refreshUnitHp(game, u, healDifference) {
  const oldMax = u.maxHp;
  u.maxHp = maxUnitHp(game, u.owner, u.type, u.armorLevel);
  if (healDifference) u.hp = Math.min(u.maxHp, u.hp + (u.maxHp - oldMax));
  else u.hp = Math.min(u.hp, u.maxHp);
}

function applyStartingResources(game, player) {
  const modifier = modifierFor(game, player);
  player.wood = Math.floor(game.config.startingResources.wood * modifier.factor);
  player.food = Math.floor(game.config.startingResources.food * modifier.factor);
  player.gold = Math.floor(game.config.startingResources.gold * modifier.factor);
  player.stone = Math.floor((game.config.startingResources.stone || 0) * modifier.factor);
  player.iron = Math.floor((game.config.startingResources.iron || 0) * modifier.factor);
}

function closestBaseDistance(game, x, y) {
  let closest = Infinity;
  for (const b of game.buildings.values()) {
    if (b.type !== 'base' || b.hp <= 0) continue;
    closest = Math.min(closest, Math.hypot(x - b.x, y - b.y));
  }
  return closest;
}

function clearableLateSpawnResource(game, resource) {
  const def = game.config.resourceTypes[resource.type];
  return !!(def && def.clearOnLineBuild);
}

function validLateSpawn(game, spawn) {
  if (validatePlacement(game, 'base', spawn.x, spawn.y, { clearSmall: true, gridCells: gridSizeForType(game, 'base') })) return false;
  if (closestBaseDistance(game, spawn.x, spawn.y) < 500) return false;
  for (const r of game.resources.values()) {
    const clearance = 120 + r.radius;
    if (dist2(r.x, r.y, spawn.x, spawn.y) < clearance * clearance && !clearableLateSpawnResource(game, r)) return false;
  }
  for (const u of game.units.values()) {
    if (u.hp > 0 && dist2(u.x, u.y, spawn.x, spawn.y) < 40000) return false;
  }
  return true;
}

function clearLateSpawnResources(game, spawn) {
  let cleared = 0;
  for (const [id, r] of game.resources) {
    const clearance = 120 + r.radius;
    if (dist2(r.x, r.y, spawn.x, spawn.y) < clearance * clearance && clearableLateSpawnResource(game, r)) {
      game.resources.delete(id);
      cleared++;
    }
  }
  return cleared;
}

function findLateSpawn(game) {
  const candidates = getSpawnPoints(game, Math.min(game.config.maxPlayers, game.players.size));
  const step = game.mapSize / 12;
  for (let x = 1; x < 12; x++) {
    for (let y = 1; y < 12; y++) candidates.push(snapSpawnPoint(game, x * step, y * step));
  }
  let best = null;
  let bestDistance = -1;
  const goodDistance = Math.max(700, game.mapSize * 0.3);
  for (const candidate of candidates) {
    if (!validLateSpawn(game, candidate)) continue;
    const distance = closestBaseDistance(game, candidate.x, candidate.y);
    if (distance > bestDistance) {
      best = candidate;
      bestDistance = distance;
    }
    if (distance >= goodDistance) return candidate;
  }
  return best;
}

function initializeLateJoin(game, player) {
  const spawn = findLateSpawn(game);
  if (!spawn) return 'Kein freier Startplatz gefunden – bitte später erneut versuchen oder den Host um einen Neustart bitten.';
  const cleared = clearLateSpawnResources(game, spawn);
  applyStartingResources(game, player);
  player.stage = game.config.startingStage || 1;
  player.alive = true;
  player.disconnectedAt = null;
  player.explored = null;
  player.fogCache = null;
  const base = createBuilding(game, player.id, 'base', spawn.x, spawn.y, true, gridSizeForType(game, 'base'));
  player.baseId = base.id;
  for (let v = 0; v < game.config.startingVillagers; v++) {
    const a = (v / game.config.startingVillagers) * Math.PI * 2;
    createUnit(game, player.id, 'villager', spawn.x + Math.cos(a) * 70, spawn.y + Math.sin(a) * 70 + 30);
  }
  generateBaseResources(game, spawn);
  if (game.solo) {
    game.solo = false;
    addEvent(game, 0, '🧪 Der Solo-Test ist jetzt eine Mehrspielerpartie.');
  }
  addEvent(game, 0, `➕ ${player.name} ist nachträglich beigetreten und hat eine neue Basis bekommen.`, player.id);
  if (cleared > 0) addEvent(game, 0, `🪓 Für die neue Basis wurden ${cleared} kleine Bäume oder Büsche ohne Rohstoffgutschrift abgeräumt.`, player.id);
  return null;
}

function joinGame(game, rawName) {
  let name = String(rawName == null ? '' : rawName).replace(/[<>&"']/g, '').trim().slice(0, 16);
  if (!name) name = 'Spieler';

  const returning = [...game.players.values()].find(
    (p) => p.name.toLowerCase() === name.toLowerCase() && !p.connected
  );
  if (returning) {
    if (game.phase === 'playing' && !returning.alive) {
      return { error: 'Dein Platz ist bereits ausgeschieden – warte auf die nächste Runde oder bitte den Host um einen Neustart (↻).' };
    }
    if (game.modeVote) cancelModeVote(game, 'Die Spielerzahl hat sich geändert.');
    returning.connected = true;
    returning.disconnectedAt = null;
    if (game.phase !== 'lobby') addEvent(game, 0, `📶 ${returning.name} ist wieder da!`, returning.id);
    return { player: returning, rejoin: true };
  }

  if (game.phase !== 'lobby' && [...game.players.values()].some((p) => p.connected && p.name.toLowerCase() === name.toLowerCase())) {
    return { error: 'Dieser Name ist gerade noch verbunden. Warte einen Moment und versuche es erneut oder wähle einen anderen Namen.' };
  }

  if (game.players.size >= game.config.maxPlayers) {
    return { error: `Die Runde ist voll (max. ${game.config.maxPlayers} Spieler).` };
  }
  const existing = new Set([...game.players.values()].map((p) => p.name));
  if (existing.has(name)) {
    let i = 2;
    while (existing.has(`${name} (${i})`)) i++;
    name = `${name} (${i})`;
  }
  const usedColors = new Set([...game.players.values()].map((p) => p.color));
  const color = game.config.colors.find((c) => !usedColors.has(c)) || game.config.colors[0];
  const player = {
    id: game.nextPlayerId++,
    name,
    color,
    wood: 0,
    food: 0,
    gold: 0,
    stone: 0,
    iron: 0,
    stage: 1,
    modifier: 'normal',
    specialization: null,
    allianceId: null,
    allianceInviteFrom: null,
    allianceRequestTo: null,
    gatePolicy: 'auto',
    alive: game.phase === 'lobby',
    connected: true,
    baseId: null,
    lastBaseAlert: -10000,
    disconnectedAt: null,
    upgrades: freshUpgrades(),
    explored: null,
    fogCache: null,
  };
  game.players.set(player.id, player);
  if (game.phase === 'playing') {
    const err = initializeLateJoin(game, player);
    if (err) {
      game.players.delete(player.id);
      return { error: err };
    }
    if (game.modeVote) cancelModeVote(game, 'Die Spielerzahl hat sich geändert.');
    return { player, lateJoin: true };
  }
  if (game.modeVote) cancelModeVote(game, 'Die Spielerzahl hat sich geändert.');
  return { player };
}

function playerDisconnected(game, playerId) {
  const p = game.players.get(playerId);
  if (!p) return;
  p.connected = false;
  if (game.modeVote) cancelModeVote(game, `${p.name} ist offline.`);
  if (game.phase === 'playing' && p.alive) {
    p.disconnectedAt = Date.now();
    if (game.config.persistentWorld) {
      addEvent(game, 0, `📴 ${p.name} ist offline – Welt und Platz bleiben gespeichert. Mit dem gleichen Namen jederzeit wiederbeitreten.`, p.id);
    } else {
      const grace = Math.round((game.config.rejoinGraceMs || 120000) / 1000);
      addEvent(game, 0, `📴 ${p.name} ist offline – ${grace} s Zeit zum Wiederbeitritt (Seite neu laden, gleicher Name).`, p.id);
    }
  } else if (game.phase === 'lobby') {
    clearAllianceReferences(game, playerId);
    game.players.delete(playerId);
  }
}

function eliminatePlayer(game, p, reason) {
  if (!p.alive) return;
  p.alive = false;
  if (game.modeVote) cancelModeVote(game, `${p.name} ist ausgeschieden.`);
  for (const u of [...game.units.values()]) {
    if (u.owner === p.id) {
      game.units.delete(u.id);
      addFx(game, 2, u.x, u.y, u.x, u.y);
    }
  }
  for (const b of [...game.buildings.values()]) {
    if (b.owner === p.id) {
      if (b.type === 'road') game.roadVersion = (game.roadVersion || 0) + 1;
      game.buildings.delete(b.id);
      game.resources.delete(b.id);
      addFx(game, 2, b.x, b.y, b.x, b.y);
    }
  }
  addEvent(game, 2, `💀 ${p.name} ${reason}!`, p.id);
  checkWin(game);
}

function checkWin(game) {
  if (game.phase !== 'playing') return;
  const alive = [...game.players.values()].filter((p) => p.alive);
  if ((game.solo || isFriendlyMode(game)) && alive.length > 0) return;
  const groups = new Map();
  for (const p of alive) {
    const key = allianceKey(game, p);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(p);
  }
  if (groups.size <= 1) {
    const survivors = groups.size === 1 ? [...groups.values()][0] : [];
    const key = survivors.length > 0 ? allianceKey(game, survivors[0]) : null;
    const members = survivors.length > 0 ? [...game.players.values()].filter((p) => allianceKey(game, p) === key) : [];
    const winningAlive = members.filter((p) => p.alive);
    game.phase = 'gameover';
    game.winner = members.length > 0
      ? {
          id: winningAlive[0].id,
          ids: members.map((p) => p.id),
          name: members.map((p) => p.name).join(' & '),
          color: winningAlive[0].color,
          alliance: members.length > 1,
        }
      : null;
    if (game.winner) addEvent(game, 3, `🏆 ${game.winner.name} ${game.winner.alliance ? 'haben als Bündnis gewonnen' : 'hat gewonnen'}!`, game.winner.id);
    else addEvent(game, 3, '🤝 Unentschieden – alle Basen zerstört!');
  }
}

function endGame(game, playerId) {
  if (game.phase !== 'playing') return 'Das Spiel läuft nicht.';
  const p = game.players.get(playerId);
  if (!p) return 'Spieler nicht gefunden.';
  game.phase = 'gameover';
  game.winner = null;
  game.endReason = `🏁 ${p.name} hat das Spiel beendet.`;
  addEvent(game, 3, game.endReason, 0);
  return null;
}

function setResourceModifier(game, playerId, modifier) {
  if (game.phase !== 'lobby') return 'Startvorräte können nur in der Lobby geändert werden.';
  const player = game.players.get(playerId);
  if (!player) return 'Spieler nicht gefunden.';
  if (!game.config.resourceModifiers || !game.config.resourceModifiers[modifier]) return 'Unbekannter Startmodifikator.';
  player.modifier = modifier;
  return null;
}

function setFriendlyMode(game, enabled) {
  if (game.phase !== 'lobby') return 'Der freundliche Modus kann nur in der Lobby geändert werden.';
  game.friendly = enabled === true;
  game.attackMode = !game.friendly;
  game.fogLifted = false;
  game.modeVote = null;
  return null;
}

function cancelModeVote(game, reason) {
  if (!game.modeVote) return;
  game.modeVote = null;
  addEvent(game, 0, `🗳️ Abstimmung abgebrochen${reason ? ': ' + reason : '.'}`);
}

function modeVoteVoters(game) {
  return [...game.players.values()].filter((p) => p.alive && p.connected).map((p) => p.id);
}

function applyModeVote(game, action) {
  if (action === 'attack') {
    game.attackMode = true;
    game.fogLifted = false;
    for (const player of game.players.values()) {
      player.allianceId = null;
      player.allianceInviteFrom = null;
      player.allianceRequestTo = null;
    }
    addEvent(game, 3, '⚔️ Alle haben zugestimmt: Angriffsmodus und Nebel sind aktiv! Die bisherigen Friendly-Bündnisse sind gelöst.');
  } else if (action === 'friendly') {
    game.attackMode = false;
    game.fogLifted = false;
    addEvent(game, 3, '🤝 Alle haben zugestimmt: Zurück im freundlichen Modus mit Nebel.');
  } else if (action === 'fogLift') {
    game.fogLifted = true;
    addEvent(game, 3, '👀 Alle haben zugestimmt: Der Nebel ist im freundlichen Modus aufgehoben.');
  } else if (action === 'fogRestore') {
    game.fogLifted = false;
    addEvent(game, 3, '🌫️ Alle haben zugestimmt: Der Nebel kehrt zurück.');
  }
  for (const p of game.players.values()) p.fogCache = null;
}

function cmdModeVote(game, p, c) {
  if (game.phase !== 'playing') return 'Abstimmungen sind erst im Spiel möglich.';
  if (!game.friendly) return 'Modus-Abstimmungen gibt es nur im freundlichen Modus.';
  if (!p.connected) return 'Nur verbundene Spieler können abstimmen.';
  const action = c.action;
  const valid = action === 'attack' ? !game.attackMode
    : action === 'friendly' ? game.attackMode
      : action === 'fogLift' ? !game.attackMode && !game.fogLifted
        : action === 'fogRestore' ? !game.attackMode && game.fogLifted
          : false;
  if (!valid) return 'Diese Modus-Änderung ist gerade nicht verfügbar.';
  const approve = c.approve !== false;
  if (!game.modeVote) {
    if (!approve) return 'Es läuft keine passende Abstimmung.';
    game.modeVote = { action, initiator: p.id, votes: {} };
    addEvent(game, 0, `🗳️ ${p.name} startet eine Abstimmung: ${{ attack: 'Angriffsmodus', friendly: 'freundlicher Modus', fogLift: 'Nebel aufheben', fogRestore: 'Nebel zurückholen' }[action]}. Alle verbundenen Spieler müssen zustimmen.`);
  }
  const vote = game.modeVote;
  if (vote.action !== action) return 'Es läuft bereits eine andere Abstimmung.';
  if (vote.votes[p.id] != null) return 'Du hast bereits abgestimmt.';
  vote.votes[p.id] = approve;
  if (!approve) {
    cancelModeVote(game, `${p.name} hat mit Nein gestimmt.`);
    return null;
  }
  const voters = modeVoteVoters(game);
  if (voters.every((id) => vote.votes[id] === true)) {
    game.modeVote = null;
    applyModeVote(game, action);
  }
  return null;
}

function cmdGatePolicy(game, p, c) {
  const policy = c.policy;
  if (!['auto', 'open', 'closed'].includes(policy)) return 'Unbekannte Tor-Einstellung.';
  p.gatePolicy = policy;
  game.roadVersion = (game.roadVersion || 0) + 1;
  addEvent(game, 0, `🚪 ${p.name}: eigene Tore ${policy === 'auto' ? 'auf Automatik' : policy === 'open' ? 'für Freunde geöffnet' : 'für Freunde geschlossen'}.`, p.id);
  return null;
}

function clearAllianceReferences(game, playerId) {
  for (const p of game.players.values()) {
    if (p.allianceId === playerId) p.allianceId = null;
    if (p.allianceInviteFrom === playerId) p.allianceInviteFrom = null;
    if (p.allianceRequestTo === playerId) p.allianceRequestTo = null;
  }
}

function inviteAlliance(game, player, targetId) {
  const target = game.players.get(Number(targetId));
  if (!target || target.id === player.id) return 'Wähle einen anderen Spieler für das Bündnis.';
  if (player.allianceId || target.allianceId) return 'Bündnisse sind nur zu zweit und ein Spieler kann nur ein Bündnis haben.';
  if (player.allianceInviteFrom || player.allianceRequestTo) return 'Beantworte oder ziehe zuerst deine offene Bündnisanfrage zurück.';
  if (target.allianceInviteFrom || target.allianceRequestTo) return `${target.name} hat bereits eine offene Bündnisanfrage.`;
  player.allianceRequestTo = target.id;
  target.allianceInviteFrom = player.id;
  return null;
}

function respondAlliance(game, player, accept) {
  const sender = game.players.get(player.allianceInviteFrom);
  player.allianceInviteFrom = null;
  if (!sender || sender.allianceRequestTo !== player.id) return 'Diese Bündnisanfrage ist nicht mehr gültig.';
  sender.allianceRequestTo = null;
  if (!accept) return null;
  if (player.allianceId || sender.allianceId) return 'Einer der beiden Spieler ist bereits verbündet.';
  player.allianceId = sender.id;
  sender.allianceId = player.id;
  return null;
}

function cancelAllianceInvite(game, player) {
  const target = game.players.get(player.allianceRequestTo);
  if (target && target.allianceInviteFrom === player.id) target.allianceInviteFrom = null;
  player.allianceRequestTo = null;
  return null;
}

function leaveAlliance(game, player) {
  const partner = game.players.get(player.allianceId);
  player.allianceId = null;
  if (partner && partner.allianceId === player.id) partner.allianceId = null;
  return null;
}

function handleAllianceCommand(game, playerId, msg) {
  if (game.phase !== 'lobby') return 'Bündnisse können nur in der Lobby geändert werden.';
  const player = game.players.get(playerId);
  if (!player) return 'Spieler nicht gefunden.';
  if (msg.action === 'invite') return inviteAlliance(game, player, msg.targetId);
  if (msg.action === 'accept') return respondAlliance(game, player, true);
  if (msg.action === 'decline') return respondAlliance(game, player, false);
  if (msg.action === 'cancel') return cancelAllianceInvite(game, player);
  if (msg.action === 'leave') return leaveAlliance(game, player);
  return 'Unbekannte Bündnisaktion.';
}

function startGame(game, options = {}) {
  if (game.phase !== 'lobby') return 'Das Spiel läuft bereits.';
  const n = game.players.size;
  if (options.solo === true && n !== 1) return 'Der Solo-Test ist nur mit genau einem Spieler möglich.';
  if (options.solo !== true && n < game.config.minPlayers) {
    return `Mindestens ${game.config.minPlayers} Spieler zum Starten nötig (aktuell ${n}).`;
  }
  if (n > game.config.maxPlayers) return `Maximal ${game.config.maxPlayers} Spieler.`;
  game.solo = options.solo === true || n === 1;
  if (!game.solo && !game.friendly) {
    const groups = new Set([...game.players.values()].map((p) => allianceKey(game, p)));
    if (groups.size < 2) return 'Ein Bündnis braucht mindestens einen gegnerischen Spieler oder ein anderes Bündnis.';
  }
  game.units.clear();
  game.buildings.clear();
  game.resources.clear();
  game.treasures.clear();
  game.treasureRespawns = [];
  game.treasureHistory = [];
  game.attackMode = !game.friendly;
  game.fogLifted = false;
  game.modeVote = null;
  game.tick = 0;
  game.winner = null;
  game.endReason = null;
  game.fx = [];
  game.events = [];
  game.mapSize = game.config.mapSize;
  const players = [...game.players.values()];
  for (const p of players) {
    applyStartingResources(game, p);
    p.stage = game.config.startingStage || 1;
    p.specialization = null;
    p.allianceInviteFrom = null;
    p.allianceRequestTo = null;
    p.alive = true;
    p.baseId = null;
    p.lastBaseAlert = -10000;
    p.disconnectedAt = null;
    p.upgrades = freshUpgrades();
    p.explored = null;
    p.fogCache = null;
  }
  const spawns = getSpawnPoints(game, players.length);
  players.forEach((p, i) => {
    const s = spawns[i];
    const base = createBuilding(game, p.id, 'base', s.x, s.y, true, gridSizeForType(game, 'base'));
    p.baseId = base.id;
    for (let v = 0; v < game.config.startingVillagers; v++) {
      const a = (v / game.config.startingVillagers) * Math.PI * 2;
      createUnit(game, p.id, 'villager', s.x + Math.cos(a) * 70, s.y + Math.sin(a) * 70 + 30);
    }
  });
  generateResources(game, spawns);
  generateTreasures(game, spawns);
  game.phase = 'playing';
  for (const p of players) {
    const partner = alliancePartner(game, p);
    if (partner && p.id < partner.id && !game.friendly) addEvent(game, 0, `🤝 ${p.name} und ${partner.name} sind verbündet – gemeinsame Sicht, kein Friendly Fire, gemeinsamer Sieg!`, 0);
  }
  if (game.friendly) addEvent(game, 0, '🤝 Freundlicher Modus: gemeinsamer Bau mit Nebel, zunächst ohne PvP. Per einstimmiger Abstimmung könnt ihr Nebel aufheben oder in den Angriffsmodus wechseln.');
  addEvent(game, 0, game.solo ? '▶ Solo-Test gestartet. Der Host kann die Partie jederzeit beenden oder neu starten.' : `▶ Das Spiel hat begonnen – ${n} Spieler. Viel Spaß!`);
  return null;
}

function resetToLobby(game) {
  for (const [id, p] of [...game.players.entries()]) {
    if (!p.connected) {
      clearAllianceReferences(game, id);
      game.players.delete(id);
    }
  }
  game.units.clear();
  game.buildings.clear();
  game.resources.clear();
  game.treasures.clear();
  game.treasureRespawns = [];
  game.treasureHistory = [];
  game.attackMode = !game.friendly;
  game.fogLifted = false;
  game.modeVote = null;
  game.phase = 'lobby';
  game.winner = null;
  game.endReason = null;
  game.solo = false;
  game.tick = 0;
  game.fx = [];
  game.events = [];
  for (const p of game.players.values()) {
    p.alive = true;
    p.baseId = null;
    p.wood = 0;
    p.food = 0;
    p.gold = 0;
    p.stone = 0;
    p.iron = 0;
    p.stage = 1;
    p.specialization = null;
    p.upgrades = freshUpgrades();
    p.explored = null;
    p.fogCache = null;
  }
}

function createUnit(game, owner, type, x, y) {
  const def = game.config.unitTypes[type];
  const ownerPl = game.players.get(owner);
  const maxHp = maxUnitHp(game, owner, type, 0);
  const u = {
    id: game.nextId++,
    owner,
    type,
    x: clamp(x, def.radius, game.mapSize - def.radius),
    y: clamp(y, def.radius, game.mapSize - def.radius),
    hp: maxHp,
    maxHp,
    radius: def.radius,
    speed: unitSpeed(game, owner, type),
    order: { type: 'idle' },
    buildQueue: [],
    cooldown: 0,
    carry: null,
    state: 0,
    armorLevel: 0,
    damageLevel: 0,
    shieldLevel: 0,
    retargetIn: rand(game) * 0.5,
    hidden: !!def.stealth,
    lastHarvestFxTick: -1000,
    lastDamagedTick: -1000,
    lastRepairFxTick: -1000,
  };
  game.units.set(u.id, u);
  if (ownerPl) ownerPl.fogCache = null;
  return u;
}

function createFieldResource(game, building) {
  if (!building.complete || game.resources.has(building.id)) return;
  const resourceType = game.config.buildingTypes[building.type].resourceType || 'field';
  const def = game.config.resourceTypes[resourceType];
  game.resources.set(building.id, {
    id: building.id,
    type: resourceType,
    owner: building.owner,
    x: building.x,
    y: building.y,
    radius: def.radius,
    amount: def.amount,
    maxAmount: def.amount,
    yields: def.yields,
  });
}

function createBuilding(game, owner, type, x, y, complete, gridSize = 0) {
  const def = game.config.buildingTypes[type];
  const b = {
    id: game.nextId++,
    owner,
    type,
    x,
    y,
    w: def.w,
    h: def.h,
    gridSize: Math.max(0, Number(gridSize) || 0),
    hp: complete ? def.hp : Math.round(def.hp * 0.25),
    maxHp: def.hp,
    complete: !!complete,
    progress: complete ? 100 : 0,
    upgraded: false,
    queue: [],
    rally: null,
    cooldown: 0,
  };
  game.buildings.set(b.id, b);
  if (complete && type === 'road') game.roadVersion = (game.roadVersion || 0) + 1;
  if (complete && def.foodField) createFieldResource(game, b);
  const ownerPlayer = game.players.get(owner);
  if (ownerPlayer) ownerPlayer.fogCache = null;
  return b;
}

function addFx(game, kind, x1, y1, x2, y2) {
  if (game.fx.length > 200) return;
  game.fx.push([game.fxId++, kind, Math.round(x1), Math.round(y1), Math.round(x2), Math.round(y2)]);
}

function addEvent(game, kind, msg, playerId) {
  game.events.push([game.eventId++, kind, msg, playerId || 0]);
  if (game.events.length > 50) game.events.shift();
}

function ownedUnits(game, p, ids) {
  if (!Array.isArray(ids)) return [];
  const out = [];
  for (const id of ids.slice(0, 200)) {
    const u = game.units.get(id);
    if (u && u.owner === p.id && u.hp > 0) out.push(u);
  }
  return out;
}

function checkCost(p, cost) {
  for (const [res, amount] of Object.entries(cost)) {
    if ((p[res] || 0) < amount) {
      const names = { wood: 'Holz', food: 'Nahrung', gold: 'Gold', stone: 'Stein', iron: 'Eisen' };
      return `Nicht genug ${names[res] || res} (${Math.floor(p[res] || 0)}/${amount}).`;
    }
  }
  return null;
}

function payCost(p, cost) {
  for (const [res, amount] of Object.entries(cost)) p[res] -= amount;
}

function refundCost(p, cost, ratio) {
  for (const [res, amount] of Object.entries(cost || {})) {
    p[res] = (p[res] || 0) + Math.floor(amount * ratio);
  }
}

function formationPositions(n, x, y, formation, dirX, dirY) {
  if (n === 1) return [{ x, y }];
  const spacing = 24;
  if (formation === 'line' || formation === 'block') {
    const length = Math.hypot(dirX, dirY) || 1;
    const forwardX = dirX / length;
    const forwardY = dirY / length;
    const rightX = -forwardY;
    const rightY = forwardX;
    const out = [];
    if (formation === 'line') {
      for (let i = 0; i < n; i++) {
        const offset = (i - (n - 1) / 2) * spacing;
        out.push({ x: x + rightX * offset, y: y + rightY * offset });
      }
      return out;
    }
    const cols = Math.ceil(Math.sqrt(n));
    const rows = Math.ceil(n / cols);
    for (let i = 0; i < n; i++) {
      const localX = ((i % cols) - (cols - 1) / 2) * spacing;
      const localY = (Math.floor(i / cols) - (rows - 1) / 2) * spacing;
      out.push({ x: x + rightX * localX + forwardX * localY, y: y + rightY * localX + forwardY * localY });
    }
    return out;
  }
  const cols = Math.ceil(Math.sqrt(n));
  const rows = Math.ceil(n / cols);
  const out = [];
  for (let i = 0; i < n; i++) {
    const cx = i % cols;
    const cy = Math.floor(i / cols);
    out.push({
      x: x + (cx - (cols - 1) / 2) * spacing,
      y: y + (cy - (rows - 1) / 2) * spacing,
    });
  }
  return out;
}

function formationRole(game, u) {
  const def = game.config.unitTypes[u.type];
  if (def.projectile && def.attackRange >= 100) return 'rear';
  if (def.frontline || ['swordsman', 'spearman', 'cavalry'].includes(u.type)) return 'front';
  return 'middle';
}

function tacticalFormationPositions(game, units, x, y, dirX, dirY) {
  const roles = units.map((u) => formationRole(game, u));
  if (!roles.includes('front') || !roles.includes('rear')) return null;
  const length = Math.hypot(dirX, dirY) || 1;
  const forwardX = dirX / length;
  const forwardY = dirY / length;
  const rightX = -forwardY;
  const rightY = forwardX;
  const positions = new Array(units.length);
  for (const role of ['front', 'middle', 'rear']) {
    const indices = roles.map((value, index) => value === role ? index : -1).filter((index) => index >= 0);
    const depth = role === 'front' ? 38 : role === 'rear' ? -46 : 0;
    indices.forEach((unitIndex, i) => {
      const row = Math.floor(i / 6);
      const column = i % 6;
      const rowCount = Math.min(6, indices.length - row * 6);
      const lateral = (column - (rowCount - 1) / 2) * 26;
      const forward = depth - row * 26;
      positions[unitIndex] = {
        x: x + rightX * lateral + forwardX * forward,
        y: y + rightY * lateral + forwardY * forward,
      };
    });
  }
  return positions;
}

function cmdMove(game, p, c) {
  const units = ownedUnits(game, p, c.ids);
  if (units.length === 0) return 'Keine eigenen Einheiten ausgewählt.';
  const x = clamp(Number(c.x) || 0, 20, game.mapSize - 20);
  const y = clamp(Number(c.y) || 0, 20, game.mapSize - 20);
  const formation = c.formation === 'line' || c.formation === 'block' ? c.formation : null;
  let dirX = Number(c.dirX) || 0;
  let dirY = Number(c.dirY) || 0;
  if (dirX === 0 && dirY === 0) {
    const centerX = units.reduce((sum, u) => sum + u.x, 0) / units.length;
    const centerY = units.reduce((sum, u) => sum + u.y, 0) / units.length;
    dirX = x - centerX;
    dirY = y - centerY;
    if (dirX === 0 && dirY === 0) dirY = 1;
  }
  const positions = formation
    ? formationPositions(units.length, x, y, formation, dirX, dirY)
    : tacticalFormationPositions(game, units, x, y, dirX, dirY) || formationPositions(units.length, x, y, null, dirX, dirY);
  for (const position of positions) {
    position.x = clamp(position.x, 20, game.mapSize - 20);
    position.y = clamp(position.y, 20, game.mapSize - 20);
  }
  units.forEach((u, i) => {
    u.order = { type: 'move', x: positions[i].x, y: positions[i].y };
    u.buildQueue = [];
    planRoute(game, u);
  });
  return null;
}

function cmdStop(game, p, c) {
  const units = ownedUnits(game, p, c.ids);
  if (units.length === 0) return 'Keine eigenen Einheiten ausgewählt.';
  for (const u of units) {
    u.order = { type: 'idle', hold: true };
    u.buildQueue = [];
    u.state = 0;
  }
  return null;
}

function cmdAttack(game, p, c) {
  if (isFriendlyMode(game)) return 'Im freundlichen Modus gibt es keine Angriffe.';
  const units = ownedUnits(game, p, c.ids);
  if (units.length === 0) return 'Keine eigenen Einheiten ausgewählt.';
  const target = game.units.get(c.targetId) || game.buildings.get(c.targetId);
  if (!target || target.hp <= 0) return 'Ziel nicht gefunden.';
  if (isFriendly(game, p.id, target.owner)) return 'Das ist ein eigenes oder verbündetes Ziel.';
  if (!canSeeEntity(game, p, target)) return 'Das Ziel liegt außerhalb deines Sichtbereichs oder ist getarnt.';
  const centerX = units.reduce((sum, u) => sum + u.x, 0) / units.length;
  const centerY = units.reduce((sum, u) => sum + u.y, 0) / units.length;
  const awayDistance = Math.hypot(centerX - target.x, centerY - target.y);
  const awayLength = awayDistance || 1;
  const awayX = units.length > 1 && awayDistance > 0 ? (centerX - target.x) / awayLength : 0;
  const awayY = units.length > 1 ? (awayDistance > 0 ? (centerY - target.y) / awayLength : -1) : 0;
  const rightX = -awayY;
  const rightY = awayX;
  const targetRadius = target.radius || Math.max(target.w || 0, target.h || 0) / 2;
  const roleTotals = { front: 0, middle: 0, rear: 0 };
  const roleSeen = { front: 0, middle: 0, rear: 0 };
  for (const u of units) roleTotals[formationRole(game, u)]++;
  for (const u of units) {
    const order = { type: 'attack', targetId: target.id, auto: false };
    if (units.length > 1) {
      const role = formationRole(game, u);
      const index = roleSeen[role]++;
      const lateral = (index - (roleTotals[role] - 1) / 2) * 24;
      const def = game.config.unitTypes[u.type];
      const distance = Math.max(0, (def.attackRange + targetRadius + u.radius) * 0.82);
      order.formationOffsetX = awayX * distance + rightX * lateral;
      order.formationOffsetY = awayY * distance + rightY * lateral;
      order.formationMove = role === 'rear';
    }
    u.order = order;
    u.buildQueue = [];
    planRoute(game, u);
  }
  return null;
}

function cmdBombard(game, p, c) {
  if (isFriendlyMode(game)) return 'Im freundlichen Modus gibt es keinen Beschuss.';
  const units = ownedUnits(game, p, c.ids).filter((u) => u.type === 'catapult');
  if (units.length === 0) return 'Wähle zuerst ein Katapult aus.';
  const x = clamp(Number(c.x) || 0, 20, game.mapSize - 20);
  const y = clamp(Number(c.y) || 0, 20, game.mapSize - 20);
  if (!canSeePoint(game, p, x, y)) return 'Das Zielgebiet liegt außerhalb deines Sichtbereichs.';
  for (const u of units) {
    u.order = { type: 'bombard', x, y };
    u.buildQueue = [];
    planRoute(game, u);
  }
  return null;
}

function cmdGather(game, p, c) {
  const node = game.resources.get(c.resourceId);
  if (!node) return 'Ressource nicht gefunden.';
  if (node.owner && node.owner !== p.id) return 'Dieses Feld gehört einem anderen Spieler.';
  if (!canSeePoint(game, p, node.x, node.y)) return 'Die Ressource liegt außerhalb deines Sichtbereichs.';
  const units = ownedUnits(game, p, c.ids).filter((u) => u.type === 'villager');
  if (units.length === 0) return 'Nur Dorfbewohner können sammeln.';
  for (const u of units) {
    const depositFirst = u.carry && u.carry.amount > 0 && u.carry.type !== node.yields;
    u.order = { type: 'gather', resourceId: node.id, phase: depositFirst ? 'back' : 'to', yieldsType: node.yields };
    u.buildQueue = [];
    planRoute(game, u);
  }
  return null;
}

function placementRect(game, type, x, y, gridSize = 0, includePadding = true) {
  const def = game.config.buildingTypes[type];
  const w = gridSize > 0 ? gridSize * GRID_CELL_SIZE : def.w;
  const h = gridSize > 0 ? gridSize * GRID_CELL_SIZE : def.h;
  const pad = includePadding && gridSize === 0 && type !== 'wall' && type !== 'gate' && type !== 'road' ? 8 : 0;
  return { x: x - w / 2 - pad, y: y - h / 2 - pad, w: w + 2 * pad, h: h + 2 * pad };
}

function existingBuildingRect(b, margin = 0) {
  const w = (b.gridSize > 0 ? b.gridSize * GRID_CELL_SIZE : b.w) + 2 * margin;
  const h = (b.gridSize > 0 ? b.gridSize * GRID_CELL_SIZE : b.h) + 2 * margin;
  return { x: b.x - w / 2, y: b.y - h / 2, w, h };
}

function validatePlacement(game, type, x, y, options = {}) {
  const def = game.config.buildingTypes[type];
  if (!def || !Number.isFinite(x) || !Number.isFinite(y)) return 'Ungültige Bauposition.';
  const gridSize = options.gridCells === true ? gridSizeForType(game, type) : Math.max(0, Number(options.gridCells) || 0);
  if (gridSize > 0 && (!gridCoordinateValid(x, gridSize) || !gridCoordinateValid(y, gridSize))) {
    return 'Die Bauposition muss zum 40er-Bauraster passen.';
  }
  const boundaryRect = placementRect(game, type, x, y, gridSize, false);
  if (boundaryRect.x < 10 || boundaryRect.y < 10 || boundaryRect.x + boundaryRect.w > game.mapSize - 10 || boundaryRect.y + boundaryRect.h > game.mapSize - 10) {
    return 'Nicht genug Platz am Kartenrand.';
  }
  const rect = placementRect(game, type, x, y, gridSize);
  for (const b of game.buildings.values()) {
    if (rectsOverlap(rect, existingBuildingRect(b))) return 'Hier steht schon ein Gebäude.';
  }
  for (const r of game.resources.values()) {
    const resourceDef = game.config.resourceTypes[r.type];
    const linked = game.buildings.get(r.id);
    const linkedDef = linked && game.config.buildingTypes[linked.type];
    if (linkedDef && linkedDef.foodField) continue;
    if (options.clearSmall && resourceDef.clearOnLineBuild) continue;
    if (circleRectDist(r.x, r.y, rect) < r.radius + 4) return 'Hier sind Ressourcen im Weg.';
  }
  return null;
}

function collectLineClearable(game, rect, cleared) {
  for (const r of game.resources.values()) {
    const def = game.config.resourceTypes[r.type];
    if (def.clearOnLineBuild && circleRectDist(r.x, r.y, rect) < r.radius + 4) cleared.set(r.id, r);
  }
}

function validateDeployment(game, player, type, x, y) {
  const def = game.config.unitTypes[type];
  if (!Number.isFinite(x) || !Number.isFinite(y)) return 'Wähle einen freien Punkt auf der Karte.';
  if (x < def.radius + 10 || y < def.radius + 10 || x > game.mapSize - def.radius - 10 || y > game.mapSize - def.radius - 10) {
    return 'Der Ninja muss vollständig auf der Karte stehen.';
  }
  if (!canSeePoint(game, player, x, y)) return 'Der Ninja kann nur im eigenen Sichtbereich platziert werden.';
  for (const b of game.buildings.values()) {
    if (game.config.buildingTypes[b.type].walkable) continue;
    const rect = existingBuildingRect(b);
    if (circleRectDist(x, y, rect) < def.radius + 4) return 'Auf einem Gebäude ist kein Platz.';
  }
  for (const r of game.resources.values()) {
    const resource = game.config.resourceTypes[r.type];
    const minDist = resource.radius + def.radius + 2;
    if (dist2(x, y, r.x, r.y) < minDist * minDist) return 'Hier steht eine Ressource im Weg.';
  }
  for (const u of game.units.values()) {
    if (u.hp <= 0) continue;
    const minDist = u.radius + def.radius + 2;
    if (dist2(x, y, u.x, u.y) < minDist * minDist) return 'Hier steht schon eine Einheit.';
  }
  return null;
}

function validateUniqueBuilding(game, p, type) {
  const def = game.config.buildingTypes[type];
  if (!def.unique) return null;
  for (const b of game.buildings.values()) {
    if (b.owner === p.id && b.type === type) return `Es kann nur ein ${def.name} pro Spieler geben.`;
  }
  return null;
}

function cmdBuild(game, p, c) {
  const type = c.buildingType;
  const def = game.config.buildingTypes[type];
  if (!def || type === 'base' || !def.cost) return 'Dieses Gebäude kann nicht gebaut werden.';
  if (def.stage && p.stage < def.stage) return `${def.name} erfordert Stufe ${def.stage}.`;
  const uniqueErr = validateUniqueBuilding(game, p, type);
  if (uniqueErr) return uniqueErr;
  const builders = ownedUnits(game, p, c.ids).filter((u) => u.type === 'villager');
  if (builders.length === 0) return 'Wähle zuerst Dorfbewohner zum Bauen aus.';
  const costErr = checkCost(p, def.cost);
  if (costErr) return costErr;
  const x = Number(c.x);
  const y = Number(c.y);
  const gridSize = gridSizeForType(game, type);
  const posErr = validatePlacement(game, type, x, y, { gridCells: gridSize });
  if (posErr) return posErr;
  payCost(p, def.cost);
  const site = createBuilding(game, p.id, type, x, y, false, gridSize);
  if (type !== 'wall' && !def.connector) addEvent(game, 0, `🔨 ${p.name} baut: ${def.name}.`, p.id);
  for (const u of builders) {
    enqueueBuild(u, site.id);
    planRoute(game, u);
  }
  return null;
}

function cmdBuildMany(game, p, c) {
  const type = c.buildingType;
  const def = game.config.buildingTypes[type];
  if (!def || (type !== 'wall' && type !== 'road' && !def.connector)) return 'Nur Mauern, Wege und Verbinder können als Strecke gebaut werden.';
  if (def.stage && p.stage < def.stage) return `${def.name} erfordert Stufe ${def.stage}.`;
  const builders = ownedUnits(game, p, c.ids).filter((u) => u.type === 'villager');
  if (builders.length === 0) return 'Wähle zuerst Dorfbewohner zum Bauen aus.';
  if (!Array.isArray(c.points) || c.points.length === 0 || c.points.length > 200) return 'Die Baustrecke muss zwischen 1 und 200 Segmente haben.';
  const points = [];
  const planned = [];
  const cleared = new Map();
  const gridSize = gridSizeForType(game, type);
  for (const raw of c.points) {
    const rawX = Number(raw && raw.x);
    const rawY = Number(raw && raw.y);
    if (!Number.isFinite(rawX) || !Number.isFinite(rawY)) return 'Ungültige Bauposition.';
    const x = gridSize > 0 ? rawX : Math.round(rawX / GRID_CELL_SIZE) * GRID_CELL_SIZE;
    const y = gridSize > 0 ? rawY : Math.round(rawY / GRID_CELL_SIZE) * GRID_CELL_SIZE;
    const posErr = validatePlacement(game, type, x, y, { clearSmall: true, gridCells: gridSize });
    if (posErr) return posErr;
    const rect = placementRect(game, type, x, y, gridSize, false);
    if (planned.some((other) => rectsOverlap(rect, other))) return 'Die Baustrecke enthält doppelte oder überlappende Segmente.';
    planned.push(rect);
    collectLineClearable(game, rect, cleared);
    points.push({ x, y });
  }
  const totalCost = {};
  for (const [resource, amount] of Object.entries(def.cost)) totalCost[resource] = amount * points.length;
  const costErr = checkCost(p, totalCost);
  if (costErr) return costErr;
  for (const r of cleared.values()) {
    if (r.yields && p[r.yields] != null) p[r.yields] += r.amount;
    game.resources.delete(r.id);
    addFx(game, 6, r.x, r.y, r.x, r.y);
  }
  payCost(p, totalCost);
  const sites = points.map((point) => createBuilding(game, p.id, type, point.x, point.y, false, gridSize));
  sites.forEach((site, index) => enqueueBuild(builders[index % builders.length], site.id));
  for (const u of builders) planRoute(game, u);
  addEvent(game, 0, `🔨 ${p.name} baut ${points.length} ${def.name}-Segmente.${cleared.size ? ` ${cleared.size} kleine Hindernisse wurden abgeräumt und ihre Rohstoffe gutgeschrieben.` : ''}`, p.id);
  return null;
}

function cmdRepair(game, p, c) {
  const building = game.buildings.get(c.buildingId);
  if (!building || building.owner !== p.id) return 'Gebäude nicht gefunden.';
  if (!building.complete) return 'Baustellen werden mit Bauhilfe fertiggestellt.';
  if (building.hp >= building.maxHp) return 'Das Gebäude ist bereits vollständig repariert.';
  let builders = ownedUnits(game, p, c.ids).filter((u) => u.type === 'villager');
  if (!Array.isArray(c.ids) || c.ids.length === 0) {
    builders = [...game.units.values()]
      .filter((u) => u.owner === p.id && u.type === 'villager' && u.hp > 0)
      .sort((a, b) => dist2(a.x, a.y, building.x, building.y) - dist2(b.x, b.y, building.x, building.y))
      .slice(0, 1);
  }
  if (builders.length === 0) return 'Nur Dorfbewohner können reparieren.';
  for (const u of builders) {
    u.order = { type: 'repair', buildingId: building.id };
    u.buildQueue = [];
    planRoute(game, u);
  }
  return null;
}

function cmdAssist(game, p, c) {
  const site = game.buildings.get(c.siteId);
  if (!site || site.owner !== p.id) return 'Baustelle nicht gefunden.';
  if (site.complete) return 'Das Gebäude ist schon fertig.';
  const builders = ownedUnits(game, p, c.ids).filter((u) => u.type === 'villager');
  if (builders.length === 0) return 'Nur Dorfbewohner können bauen.';
  for (const u of builders) {
    enqueueBuild(u, site.id);
    planRoute(game, u);
  }
  return null;
}

function cmdDemolish(game, p, c) {
  const b = game.buildings.get(c.buildingId);
  if (!b || b.owner !== p.id) return 'Gebäude nicht gefunden.';
  if (b.type === 'base') return 'Die Basis kann nicht abgerissen werden.';
  const def = game.config.buildingTypes[b.type];
  if (b.type === 'road') game.roadVersion = (game.roadVersion || 0) + 1;
  game.buildings.delete(b.id);
  game.resources.delete(b.id);
  refundCost(p, def.cost, b.complete ? 0.25 : 1);
  const upgrade = buildingUpgrade(game, b.type);
  if (b.upgraded && upgrade) refundCost(p, upgrade.cost, b.complete ? 0.25 : 1);
  addFx(game, 2, b.x, b.y, b.x, b.y);
  for (const u of game.units.values()) {
    if (u.owner !== p.id) continue;
    const order = finalOrder(u);
    u.buildQueue = u.buildQueue.filter((id) => id !== b.id);
    if (order.type === 'build' && order.siteId === b.id) advanceBuildQueue(game, u);
    if (order.type === 'repair' && order.buildingId === b.id) {
      u.order = { type: 'idle' };
      u.state = 0;
    }
  }
  return null;
}

function cmdTrain(game, p, c) {
  const b = game.buildings.get(c.buildingId);
  if (!b || b.owner !== p.id) return 'Gebäude nicht gefunden.';
  if (!b.complete) return 'Das Gebäude ist noch nicht fertig.';
  const def = game.config.buildingTypes[b.type];
  if (!def.trains.includes(c.unitType)) return 'Das kann dieses Gebäude nicht ausbilden.';
  if (b.queue.length >= 5) return 'Die Warteschlange ist voll (max. 5).';
  const udef = game.config.unitTypes[c.unitType];
  if (!udef) return 'Unbekannte Einheit.';
  if (udef.stage && p.stage < udef.stage) return `${udef.name} erfordert Stufe ${udef.stage}.`;
  const costErr = checkCost(p, udef.cost);
  if (costErr) return costErr;
  let deployment = null;
  if (udef.deploy) {
    const x = Number(c.x);
    const y = Number(c.y);
    const deploymentErr = validateDeployment(game, p, c.unitType, x, y);
    if (deploymentErr) return deploymentErr;
    deployment = { x, y };
  }
  payCost(p, udef.cost);
  const trainTime = unitTrainTime(game, p, udef) * buildingEffectValue(game, b, 'trainTimeMultiplier', 1);
  const item = { type: c.unitType, timeLeft: trainTime, total: trainTime };
  if (deployment) {
    item.x = deployment.x;
    item.y = deployment.y;
  }
  b.queue.push(item);
  return null;
}

function cmdRally(game, p, c) {
  const b = game.buildings.get(c.buildingId);
  if (!b || b.owner !== p.id) return 'Gebäude nicht gefunden.';
  const def = game.config.buildingTypes[b.type];
  if (!def.trains || def.trains.length === 0) return 'Dieses Gebäude hat keinen Sammelpunkt.';
  b.rally = {
    x: clamp(Number(c.x) || 0, 20, game.mapSize - 20),
    y: clamp(Number(c.y) || 0, 20, game.mapSize - 20),
  };
  return null;
}

function cmdVillagerRally(game, p) {
  const base = p.baseId ? game.buildings.get(p.baseId) : null;
  if (!base || !base.complete) return 'Dafür brauchst du eine fertige Basis.';
  const villagers = [...game.units.values()].filter((u) => u.owner === p.id && u.type === 'villager' && u.hp > 0);
  if (villagers.length === 0) return 'Du hast keine Dorfbewohner.';
  villagers.forEach((u, i) => {
    const ring = Math.floor(i / 12);
    const slot = i % 12;
    const ringCount = Math.min(12, villagers.length - ring * 12);
    const angle = (slot / ringCount) * Math.PI * 2 + ring * 0.3;
    const radius = 90 + ring * 28;
    u.order = {
      type: 'move',
      x: clamp(base.x + Math.cos(angle) * radius, 20, game.mapSize - 20),
      y: clamp(base.y + Math.sin(angle) * radius, 20, game.mapSize - 20),
    };
    u.buildQueue = [];
    planRoute(game, u);
  });
  addEvent(game, 0, `🔔 ${p.name} holt ${villagers.length} Dorfbewohner zur Basis.`, p.id);
  return null;
}

function cmdUpgrade(game, p, c) {
  const key = c.key;
  const def = game.config.upgrades[key];
  if (!def) return 'Unbekannte Aufwertung.';
  if (def.stage && p.stage < def.stage) return `${def.name} erfordert Stufe ${def.stage}.`;
  if (!p.upgrades) p.upgrades = {};
  if (p.upgrades[key]) return 'Das ist bereits erforscht.';
  const base = p.baseId ? game.buildings.get(p.baseId) : null;
  if (!base || !base.complete) return 'Dafür brauchst du eine fertige Basis.';
  const costErr = checkCost(p, def.cost);
  if (costErr) return costErr;
  payCost(p, def.cost);
  p.upgrades[key] = true;
  for (const u of game.units.values()) {
    if (u.owner !== p.id) continue;
    if (key === 'armor') refreshUnitHp(game, u, true);
    else if (key === 'speed') u.speed = unitSpeed(game, u.owner, u.type);
  }
  addEvent(game, 0, `🔧 ${p.name} erforscht ${def.name}!`, 0);
  return null;
}

function cmdUpgradeBuilding(game, p, c) {
  const b = game.buildings.get(c.buildingId);
  if (!b || b.owner !== p.id) return 'Gebäude nicht gefunden.';
  if (!b.complete) return 'Das Gebäude ist noch nicht fertig.';
  const upgrade = buildingUpgrade(game, b.type);
  if (!upgrade) return 'Für dieses Gebäude gibt es keinen Ausbau.';
  if (b.upgraded) return `${upgrade.name} ist bereits aktiv.`;
  if (upgrade.stage && p.stage < upgrade.stage) return `${upgrade.name} erfordert Stufe ${upgrade.stage}.`;
  const costErr = checkCost(p, upgrade.cost);
  if (costErr) return costErr;
  payCost(p, upgrade.cost);
  b.upgraded = true;
  const hpMultiplier = buildingEffectValue(game, b, 'hpMultiplier', 1);
  if (hpMultiplier !== 1) {
    const oldMax = b.maxHp;
    b.maxHp = Math.round(oldMax * hpMultiplier);
    b.hp = Math.min(b.maxHp, b.hp + (b.maxHp - oldMax));
  }
  if (b.type === 'road') game.roadVersion = (game.roadVersion || 0) + 1;
  for (const player of game.players.values()) player.fogCache = null;
  const def = game.config.buildingTypes[b.type];
  addEvent(game, 3, `⭐ ${p.name}: ${def.name} – ${upgrade.name} ist jetzt aktiv!`, p.id);
  return null;
}

function unitUpgradeCost(game, u, track, nextLevel) {
  const def = game.config.unitTypes[u.type];
  const config = game.config.unitUpgrades;
  const trackDef = config[track];
  if (trackDef.cost != null) return trackDef.cost;
  return Math.round((def.upgradeCost || 20) * config.costSteps[nextLevel - 1] * trackDef.costMultiplier);
}

function cmdUnitUpgrade(game, p, c) {
  const track = c.track;
  const trackDef = game.config.unitUpgrades[track];
  if (!trackDef) return 'Unbekannte Einzelaufrüstung.';
  let units = ownedUnits(game, p, c.ids).filter((u) => u.type !== 'villager');
  if (units.length === 0) return 'Wähle zuerst Kampfeinheiten aus.';
  if (trackDef.unitTypes) units = units.filter((u) => trackDef.unitTypes.includes(u.type));
  if (units.length === 0) return `${trackDef.name} können diese Einheiten nicht kaufen.`;
  const levelKey = track === 'armor' ? 'armorLevel' : track === 'damage' ? 'damageLevel' : 'shieldLevel';
  const maxLevel = trackDef.maxLevel || game.config.unitUpgrades.maxLevel;
  const candidates = units.filter((u) => (u[levelKey] || 0) < maxLevel);
  if (candidates.length === 0) return 'Alle ausgewählten Einheiten haben bereits die maximale Stufe.';
  const eligible = [];
  let requiredStage = Infinity;
  let total = 0;
  for (const u of candidates) {
    const nextLevel = (u[levelKey] || 0) + 1;
    const stage = trackDef.stage || game.config.unitUpgrades.levelStages[nextLevel - 1];
    if (p.stage < stage) {
      requiredStage = Math.min(requiredStage, stage);
      continue;
    }
    const cost = unitUpgradeCost(game, u, track, nextLevel);
    eligible.push({ u, nextLevel });
    total += cost;
  }
  if (eligible.length === 0) return `Dafür wird Entwicklungsstufe ${requiredStage} benötigt.`;
  const costErr = checkCost(p, { gold: total });
  if (costErr) return costErr;
  payCost(p, { gold: total });
  for (const item of eligible) {
    item.u[levelKey] = item.nextLevel;
    if (track === 'armor') refreshUnitHp(game, item.u, true);
  }
  addEvent(game, 0, `${track === 'damage' ? '⚔️' : '🛡️'} ${p.name} rüstet ${eligible.length} Einheiten auf: ${trackDef.name}.`, p.id);
  return null;
}

function cmdSpecialize(game, p, c) {
  const def = game.config.specializations && game.config.specializations[c.key];
  if (!def || !def.levels) return 'Unbekannter Spielstil.';
  if (p.stage < def.stage) return `${def.name} kannst du ab Stufe ${def.stage} wählen.`;
  if (p.specialization) return 'Du hast deinen Spielstil bereits gewählt. Er verbessert sich automatisch in Stufe 4.';
  const base = p.baseId ? game.buildings.get(p.baseId) : null;
  if (!base || !base.complete) return 'Wähle den Spielstil in deiner fertigen Basis.';
  p.specialization = c.key;
  for (const u of game.units.values()) {
    if (u.owner === p.id) refreshUnitHp(game, u, false);
  }
  const specialization = specializationFor(game, p);
  addEvent(game, 3, `${def.icon} ${p.name} wählt ${def.name}: ${specialization.effects.text}!`, 0);
  return null;
}

function cmdAdvance(game, p, c) {
  const stage = Number(c.stage);
  const def = game.config.ages[stage];
  if (!def || stage !== p.stage + 1) return 'Diese Entwicklungsstufe ist nicht verfügbar.';
  const base = p.baseId ? game.buildings.get(p.baseId) : null;
  if (!base || !base.complete) return 'Dafür brauchst du eine fertige Basis.';
  const costErr = checkCost(p, def.cost);
  if (costErr) return costErr;
  payCost(p, def.cost);
  p.stage = stage;
  addEvent(game, 3, `🎉 ${p.name} ist jetzt in Stufe ${stage} (${def.name}) weiterentwickelt! Freigeschaltet: ${def.unlocks}.`, 0);
  const specialization = specializationFor(game, p);
  if (specialization && stage === specialization.def.masterStage) {
    for (const u of game.units.values()) {
      if (u.owner === p.id) refreshUnitHp(game, u, false);
    }
    addEvent(game, 3, `${specialization.def.icon} ${p.name}s ${specialization.def.name} ist jetzt Stufe 2: ${specialization.effects.text}!`, 0);
  }
  return null;
}

function handleCommand(game, playerId, c) {
  if (!c || typeof c !== 'object') return 'Ungültiger Befehl.';
  const p = game.players.get(playerId);
  if (!p || !p.alive) return 'Du bist nicht mehr im Spiel.';
  switch (c.t) {
    case 'move':
      return cmdMove(game, p, c);
    case 'stop':
      return cmdStop(game, p, c);
    case 'attack':
      return cmdAttack(game, p, c);
    case 'bombard':
      return cmdBombard(game, p, c);
    case 'gather':
      return cmdGather(game, p, c);
    case 'collectTreasure':
    case 'treasure':
      return cmdCollectTreasure(game, p, c);
    case 'build':
      return cmdBuild(game, p, c);
    case 'buildMany':
      return cmdBuildMany(game, p, c);
    case 'repair':
      return cmdRepair(game, p, c);
    case 'assist':
      return cmdAssist(game, p, c);
    case 'demolish':
      return cmdDemolish(game, p, c);
    case 'train':
      return cmdTrain(game, p, c);
    case 'rally':
      return cmdRally(game, p, c);
    case 'villagerRally':
      return cmdVillagerRally(game, p);
    case 'upgrade':
      return cmdUpgrade(game, p, c);
    case 'upgradeBuilding':
      return cmdUpgradeBuilding(game, p, c);
    case 'unitUpgrade':
      return cmdUnitUpgrade(game, p, c);
    case 'modeVote':
    case 'voteMode':
      return cmdModeVote(game, p, c);
    case 'gatePolicy':
    case 'setGatePolicy':
      return cmdGatePolicy(game, p, c);
    case 'specialize':
      return cmdSpecialize(game, p, c);
    case 'advance':
      return cmdAdvance(game, p, c);
    default:
      return 'Unbekannter Befehl.';
  }
}

function blockingResourceAt(game, x, y, radius) {
  for (const r of game.resources.values()) {
    const def = game.config.resourceTypes[r.type];
    if (!def.blocks) continue;
    const minDist = radius + r.radius;
    if (Math.abs(x - r.x) > minDist || Math.abs(y - r.y) > minDist) continue;
    if (dist2(x, y, r.x, r.y) < minDist * minDist) return r;
  }
  return null;
}

function slideAroundResource(game, u, hit, dx, dy, step) {
  let radialX = u.x - hit.x;
  let radialY = u.y - hit.y;
  let length = Math.hypot(radialX, radialY);
  if (length < 0.001) {
    radialX = dx;
    radialY = dy;
    length = Math.hypot(radialX, radialY) || 1;
  }
  radialX /= length;
  radialY /= length;
  const tangentX = -radialY;
  const tangentY = radialX;
  const preferred = tangentX * dx + tangentY * dy >= 0 ? 1 : -1;
  for (const direction of [preferred, -preferred]) {
    const x = clamp(u.x + tangentX * direction * step, u.radius, game.mapSize - u.radius);
    const y = clamp(u.y + tangentY * direction * step, u.radius, game.mapSize - u.radius);
    if (!blockingResourceAt(game, x, y, u.radius)) return { x, y };
  }
  return { x: u.x, y: u.y };
}

function roadSpeedMultiplier(game, u, x, y) {
  let multiplier = 1;
  for (const b of game.buildings.values()) {
    if (!b.complete || b.type !== 'road' || b.hp <= 0 || !isFriendly(game, u.owner, b.owner)) continue;
    const rect = existingBuildingRect(b);
    if (Math.abs(x - b.x) > rect.w / 2 || Math.abs(y - b.y) > rect.h / 2) continue;
    multiplier = Math.max(multiplier, buildingEffectValue(game, b, 'speedMultiplier', game.config.buildingTypes.road.speedMultiplier || 1.75));
  }
  return multiplier;
}

function moveToward(game, u, tx, ty, dt, stopDist) {
  const dx = tx - u.x;
  const dy = ty - u.y;
  const dist = Math.hypot(dx, dy);
  const stop = stopDist || 0;
  if (dist <= stop + 0.01) return true;
  const baseStep = Math.min(u.speed * dt, dist - stop);
  if (baseStep <= 0) return true;
  const probeX = u.x + (dx / dist) * baseStep;
  const probeY = u.y + (dy / dist) * baseStep;
  const roadMultiplier = Math.max(roadSpeedMultiplier(game, u, u.x, u.y), roadSpeedMultiplier(game, u, probeX, probeY));
  const step = Math.min(baseStep * roadMultiplier, dist - stop);
  let x = clamp(u.x + (dx / dist) * step, u.radius, game.mapSize - u.radius);
  let y = clamp(u.y + (dy / dist) * step, u.radius, game.mapSize - u.radius);
  const hit = blockingResourceAt(game, x, y, u.radius);
  if (hit) {
    const slide = slideAroundResource(game, u, hit, dx, dy, step);
    x = slide.x;
    y = slide.y;
  }
  u.x = x;
  u.y = y;
  return Math.hypot(tx - u.x, ty - u.y) <= stop + 0.01;
}

function moveTowardRect(game, u, b, dt, stopDist) {
  const rect = existingBuildingRect(b);
  const cx = clamp(u.x, rect.x, rect.x + rect.w);
  const cy = clamp(u.y, rect.y, rect.y + rect.h);
  const dist = Math.hypot(cx - u.x, cy - u.y);
  if (dist <= stopDist) return true;
  return moveToward(game, u, cx, cy, dt, stopDist);
}

function findNearestEnemy(game, u, range) {
  let best = null;
  let bestD = range * range;
  for (const o of game.units.values()) {
    if (isFriendly(game, u.owner, o.owner) || o.hp <= 0 || isHiddenFrom(game, u.owner, o)) continue;
    const d = dist2(o.x, o.y, u.x, u.y);
    if (d < bestD) {
      bestD = d;
      best = o;
    }
  }
  for (const b of game.buildings.values()) {
    if (isFriendly(game, u.owner, b.owner) || b.hp <= 0) continue;
    const rect = existingBuildingRect(b);
    const cx = clamp(u.x, rect.x, rect.x + rect.w);
    const cy = clamp(u.y, rect.y, rect.y + rect.h);
    const d = dist2(cx, cy, u.x, u.y);
    if (d < bestD) {
      bestD = d;
      best = b;
    }
  }
  return best;
}

function findNearestResource(game, x, y, yields, maxDist, ownerId) {
  let best = null;
  let bestD = maxDist * maxDist;
  for (const r of game.resources.values()) {
    if (r.amount <= 0 || r.yields !== yields || (r.owner && r.owner !== ownerId)) continue;
    const d = dist2(r.x, r.y, x, y);
    if (d < bestD) {
      bestD = d;
      best = r;
    }
  }
  return best;
}

function findNearestDropOff(game, u) {
  let best = null;
  let bestD = Infinity;
  for (const b of game.buildings.values()) {
    if (b.owner !== u.owner || !b.complete || b.hp <= 0) continue;
    const def = game.config.buildingTypes[b.type];
    if (!def.dropOff) continue;
    if (def.dropOffResources && (!u.carry || !def.dropOffResources.includes(u.carry.type))) continue;
    const rect = existingBuildingRect(b);
    const cx = clamp(u.x, rect.x, rect.x + rect.w);
    const cy = clamp(u.y, rect.y, rect.y + rect.h);
    const d = dist2(cx, cy, u.x, u.y);
    if (d < bestD) {
      bestD = d;
      best = b;
    }
  }
  return best;
}

function damageTarget(game, target, dmg) {
  if (isFriendlyMode(game)) return;
  if (game.units.has(target.id) && target.shieldLevel > 0) {
    const shield = game.config.unitUpgrades.shield;
    dmg *= 1 - (shield ? shield.damageReduction : 0) * Math.min(1, target.shieldLevel);
  }
  target.hp -= dmg;
  if (dmg > 0 && game.units.has(target.id)) target.lastDamagedTick = game.tick;
  const b = game.buildings.get(target.id);
  if (b && b.type === 'base') {
    const victim = game.players.get(b.owner);
    if (victim && victim.alive && game.tick - victim.lastBaseAlert > 100) {
      victim.lastBaseAlert = game.tick;
      addEvent(game, 1, `⚔️ ${victim.name}s Basis wird angegriffen!`, victim.id);
    }
  }
}

function modifiedDamage(game, u, dmg) {
  const owner = game.players.get(u.owner);
  const training = u.type === 'villager' && owner && owner.upgrades && owner.upgrades.training ? 4 : 0;
  const weapons = owner && owner.upgrades && owner.upgrades.weapons ? 1.25 : 1;
  const individual = 1 + game.config.unitUpgrades.damage.damagePerLevel * (u.damageLevel || 0);
  const specialization = specializationFor(game, owner);
  const styleDamage = specialization ? specialization.effects.damageMultiplier : 1;
  return (dmg + training) * weapons * individual * styleDamage;
}

function dealAreaDamage(game, u, x, y, def) {
  const radius = def.splashRadius || 0;
  addFx(game, u.type === 'catapult' && u.damageLevel > 0 ? 5 : 0, u.x, u.y, x, y);
  addFx(game, 4, x, y, x, y);
  for (const target of game.units.values()) {
    if (isFriendly(game, u.owner, target.owner) || target.hp <= 0 || isHiddenFrom(game, u.owner, target)) continue;
    if (dist2(target.x, target.y, x, y) <= (radius + target.radius) * (radius + target.radius)) {
      damageTarget(game, target, modifiedDamage(game, u, def.splashDamage || def.attackDamage));
    }
  }
  for (const target of game.buildings.values()) {
    if (isFriendly(game, u.owner, target.owner) || target.hp <= 0) continue;
    const rect = { x: target.x - target.w / 2, y: target.y - target.h / 2, w: target.w, h: target.h };
    if (circleRectDist(x, y, rect) <= radius) {
      damageTarget(game, target, modifiedDamage(game, u, def.attackDamage + (def.siegeBonus || 0)));
    }
  }
}

function dealDamage(game, u, target, def) {
  if (isFriendly(game, u.owner, target.owner) || isHiddenFrom(game, u.owner, target)) return;
  if (def.splashRadius) {
    dealAreaDamage(game, u, target.x, target.y, def);
    return;
  }
  const isBuilding = game.buildings.has(target.id);
  const targetDef = isBuilding ? null : game.config.unitTypes[target.type];
  const cavalryBonus = targetDef && targetDef.cavalry && def.cavalryBonus ? def.cavalryBonus : 0;
  const dmg = def.attackDamage + (isBuilding && def.siegeBonus ? def.siegeBonus : 0) + cavalryBonus;
  damageTarget(game, target, modifiedDamage(game, u, dmg));
  if (def.projectile) addFx(game, 0, u.x, u.y, target.x, target.y);
  else addFx(game, 1, target.x, target.y, target.x, target.y);
}

function updateTower(game, b, dt, def) {
  b.cooldown = Math.max(0, b.cooldown - dt);
  if (b.cooldown > 0) return;
  const target = findNearestEnemy(game, b, def.attackRange);
  if (!target) return;
  b.cooldown = def.attackCooldown;
  damageTarget(game, target, def.attackDamage * buildingEffectValue(game, b, 'damageMultiplier', 1));
  addFx(game, 0, b.x, b.y, target.x, target.y);
}

function updateAttackOrder(game, u, dt, def) {
  const order = u.order;
  const target = game.units.get(order.targetId) || game.buildings.get(order.targetId);
  if (!target || target.hp <= 0 || isFriendly(game, u.owner, target.owner) || isHiddenFrom(game, u.owner, target)) {
    u.order = { type: 'idle' };
    u.state = 0;
    return;
  }
  const targetRadius = target.radius || Math.max(target.w, target.h) / 2;
  const dist = Math.hypot(target.x - u.x, target.y - u.y);
  const range = def.attackRange + targetRadius + u.radius;
  if (order.auto) {
    const anchorDist = Math.hypot(u.x - order.anchorX, u.y - order.anchorY);
    if (anchorDist > 260) {
      u.order = { type: 'move', x: order.anchorX, y: order.anchorY };
      planRoute(game, u);
      return;
    }
  }
  const hasFormation = Number.isFinite(order.formationOffsetX) && Number.isFinite(order.formationOffsetY);
  const destinationX = hasFormation ? target.x + order.formationOffsetX : target.x;
  const destinationY = hasFormation ? target.y + order.formationOffsetY : target.y;
  const formationDistance = Math.hypot(destinationX - u.x, destinationY - u.y);
  if (hasFormation) order.formationTime = (order.formationTime || 0) + dt;
  if (hasFormation && order.formationMove && formationDistance > 4 && (dist > range || order.formationTime <= 1.5)) {
    u.state = 1;
    moveToward(game, u, destinationX, destinationY, dt, 3);
    return;
  }
  if (dist > range) {
    u.state = 1;
    moveToward(game, u, destinationX, destinationY, dt, hasFormation ? 3 : range * 0.9);
  } else {
    u.state = 3;
    if (u.cooldown <= 0) {
      u.cooldown = def.attackCooldown;
      dealDamage(game, u, target, def);
    }
  }
}

function updateBombardOrder(game, u, dt, def) {
  const order = u.order;
  const dist = Math.hypot(order.x - u.x, order.y - u.y);
  const range = def.attackRange + u.radius;
  if (dist > range) {
    u.state = 1;
    moveToward(game, u, order.x, order.y, dt, range * 0.9);
    return;
  }
  u.state = 3;
  if (u.cooldown <= 0) {
    u.cooldown = def.attackCooldown;
    dealAreaDamage(game, u, order.x, order.y, def);
  }
}

function auraBuilding(game, ownerId, x, y, type) {
  let best = null;
  let bestD = Infinity;
  for (const b of game.buildings.values()) {
    if (!b.complete || b.owner !== ownerId || b.type !== type || b.hp <= 0) continue;
    const def = game.config.buildingTypes[type];
    const range = def.auraRange || game.config.villageAuraRange || 420;
    const d = dist2(x, y, b.x, b.y);
    const preferred = !best || (b.upgraded && !best.upgraded) || (!!b.upgraded === !!best.upgraded && d < bestD);
    if (d <= range * range && preferred) {
      best = b;
      bestD = d;
    }
  }
  return best;
}

function workMultiplier(game, u) {
  const plaza = auraBuilding(game, u.owner, u.x, u.y, 'plaza');
  return plaza ? buildingEffectValue(game, plaza, 'workMultiplier', game.config.buildingTypes.plaza.workMultiplier || 1.25) : 1;
}

function resourceYieldMultiplier(game, node, ownerId) {
  if (node.type === 'apples') {
    const tree = game.buildings.get(node.id);
    return tree && tree.owner === ownerId ? buildingEffectValue(game, tree, 'harvestMultiplier', 1) : 1;
  }
  let bonus = 0;
  let ownFieldBonus = 0;
  for (const b of game.buildings.values()) {
    if (!b.complete || b.owner !== ownerId || b.hp <= 0) continue;
    const def = game.config.buildingTypes[b.type];
    if (b.type === 'field' && node.id === b.id) {
      ownFieldBonus = Math.max(ownFieldBonus, buildingEffectValue(game, b, 'fieldBonus', 0));
      continue;
    }
    let range = 0;
    let amount = 0;
    if (b.type === 'windmill' && node.type === 'field') {
      range = def.fieldRange;
      amount = buildingEffectValue(game, b, 'fieldBonus', def.fieldBonus || 0);
    } else if (def.gatherResources && def.gatherResources.includes(node.yields)) {
      range = def.auraRange || game.config.villageAuraRange || 420;
      amount = buildingEffectValue(game, b, 'gatherBonus', def.gatherBonus || 0);
    }
    if (range > 0 && dist2(node.x, node.y, b.x, b.y) <= range * range) bonus = Math.max(bonus, amount);
  }
  return 1 + bonus + ownFieldBonus;
}

function apiaryYieldMultiplier(game, apiary) {
  const flowerDef = game.config.buildingTypes.flowerbed;
  if (!flowerDef) return 1;
  let bonus = 0;
  for (const b of game.buildings.values()) {
    if (b.owner !== apiary.owner || b.type !== 'flowerbed' || !b.complete || b.hp <= 0) continue;
    const range = flowerDef.auraRange || game.config.villageAuraRange || 420;
    if (dist2(apiary.x, apiary.y, b.x, b.y) > range * range) continue;
    bonus = Math.max(bonus, buildingEffectValue(game, b, 'apiaryBonus', flowerDef.apiaryBonus || 0));
  }
  return 1 + bonus;
}

function carryCapacityFor(game, u, def) {
  const owner = game.players.get(u.owner);
  let capacity = def.carryCapacity + (owner && owner.upgrades && owner.upgrades.carry ? 10 : 0);
  let siloBonus = 0;
  for (const b of game.buildings.values()) {
    if (b.owner !== u.owner || b.type !== 'silo' || !b.complete || b.hp <= 0 || !b.upgraded) continue;
    siloBonus = Math.max(siloBonus, buildingEffectValue(game, b, 'carryBonus', 0));
  }
  return capacity + siloBonus;
}

function updateGatherOrder(game, u, dt, def) {
  const order = u.order;
  const owner = game.players.get(u.owner);
  const carryCapacity = carryCapacityFor(game, u, def);
  let node = game.resources.get(order.resourceId);
  if (!node && order.phase !== 'back') {
    node = order.yieldsType ? findNearestResource(game, u.x, u.y, order.yieldsType, 600, u.owner) : null;
    if (!node) {
      u.order = { type: 'idle' };
      u.state = 0;
      return;
    }
    order.resourceId = node.id;
  }
  if (order.phase !== 'gather') {
    const routeTarget = order.phase === 'back' ? findNearestDropOff(game, u) : node;
    const routeKey = routeTarget ? order.phase + ':' + routeTarget.id : null;
    if (routeTarget && order.routeKey !== routeKey) {
      order.routeKey = routeKey;
      planRoute(game, u);
      if (u.order !== order) return;
    }
  }
  if (order.phase === 'to') {
    u.state = 1;
    const arrived = moveToward(game, u, node.x, node.y, dt, node.radius + u.radius + 2);
    if (arrived) {
      order.phase = 'gather';
      u.state = 2;
    }
  } else if (order.phase === 'gather') {
    u.state = 2;
    if (!u.carry || u.carry.type !== node.yields) {
      u.carry = { type: node.yields, amount: 0 };
    }
    const tools = owner && owner.upgrades && owner.upgrades.tools ? 1.5 : 1;
    const rate = def.gatherRate * tools * resourceYieldMultiplier(game, node, u.owner) * workMultiplier(game, u) * dt;
    const space = carryCapacity - u.carry.amount;
    const take = Math.min(rate, space, node.amount);
    u.carry.amount += take;
    node.amount -= take;
    if (take > 0 && game.tick - u.lastHarvestFxTick >= 10) {
      addFx(game, 6, node.x, node.y, node.x, node.y);
      u.lastHarvestFxTick = game.tick;
    }
    const resourceDef = game.config.resourceTypes[node.type];
    if (node.amount <= 0 && resourceDef.renewable) {
      node.amount = node.maxAmount;
      addFx(game, 6, node.x, node.y, node.x, node.y);
    }
    if (node.amount <= 0) {
      game.resources.delete(node.id);
      addFx(game, 6, node.x, node.y, node.x, node.y);
      addFx(game, 2, node.x, node.y, node.x, node.y);
      if (u.carry.amount >= carryCapacity - 0.001) {
        order.phase = 'back';
      } else {
        const next = findNearestResource(game, u.x, u.y, node.yields, 600, u.owner);
        if (next) {
          order.resourceId = next.id;
          order.phase = 'to';
        } else if (u.carry.amount > 0) {
          order.phase = 'back';
        } else {
          u.order = { type: 'idle' };
          u.state = 0;
        }
      }
    } else if (u.carry.amount >= carryCapacity - 0.001) {
      order.phase = 'back';
    }
  } else if (order.phase === 'back') {
    const player = game.players.get(u.owner);
    const dropOff = findNearestDropOff(game, u);
    if (!player || !dropOff) {
      u.order = { type: 'idle' };
      u.state = 0;
      return;
    }
    order.dropOffId = dropOff.id;
    u.state = 1;
    const arrived = moveTowardRect(game, u, dropOff, dt, u.radius + 6);
    if (arrived) {
      if (u.carry && u.carry.amount > 0) {
        player[u.carry.type] += u.carry.amount;
      }
      u.carry = null;
      order.phase = 'to';
    }
  }
}

function nextBuildSite(game, u) {
  while (u.buildQueue.length > 0) {
    const id = u.buildQueue.shift();
    const s = game.buildings.get(id);
    if (s && !s.complete && s.hp > 0) return id;
  }
  return null;
}

function advanceBuildQueue(game, u) {
  const next = nextBuildSite(game, u);
  if (next) {
    u.order = { type: 'build', siteId: next };
  } else {
    u.order = { type: 'idle' };
    u.state = 0;
  }
  planRoute(game, u);
}

function finalOrder(u) {
  let order = u.order;
  while (order.then) order = order.then;
  return order;
}

function enqueueBuild(u, siteId) {
  const order = finalOrder(u);
  if (order.type === 'build' && order.siteId === siteId) return;
  if (u.buildQueue.includes(siteId)) return;
  if (order.type === 'build') {
    u.buildQueue.push(siteId);
    if (u.buildQueue.length > 200) u.buildQueue.shift();
  } else {
    u.order = { type: 'build', siteId };
    u.buildQueue = [];
  }
}

function segmentHitsRect(x1, y1, x2, y2, r) {
  let t0 = 0;
  let t1 = 1;
  const dx = x2 - x1;
  const dy = y2 - y1;
  const p = [-dx, dx, -dy, dy];
  const q = [x1 - r.x, r.x + r.w - x1, y1 - r.y, r.y + r.h - y1];
  for (let i = 0; i < 4; i++) {
    if (p[i] === 0) {
      if (q[i] < 0) return false;
    } else {
      const t = q[i] / p[i];
      if (p[i] < 0) {
        if (t > t1) return false;
        if (t > t0) t0 = t;
      } else {
        if (t < t0) return false;
        if (t < t1) t1 = t;
      }
    }
  }
  return true;
}

function findBuildingRoute(game, u, tx, ty, obstacles, useRoads) {
  const cell = 40;
  const cols = Math.floor(game.mapSize / cell) + 1;
  const rows = Math.floor(game.mapSize / cell) + 1;
  const size = cols * rows;
  const blocked = new Uint8Array(size);
  const roadMultipliers = new Float64Array(size);
  roadMultipliers.fill(1);
  let maxRoadMultiplier = 1;
  if (useRoads) {
    for (const b of game.buildings.values()) {
      if (!b.complete || b.type !== 'road' || b.hp <= 0 || !isFriendly(game, u.owner, b.owner)) continue;
      const multiplier = buildingEffectValue(game, b, 'speedMultiplier', game.config.buildingTypes.road.speedMultiplier || 1.75);
      maxRoadMultiplier = Math.max(maxRoadMultiplier, multiplier);
      const rect = existingBuildingRect(b);
      const minCol = Math.max(0, Math.ceil(rect.x / cell));
      const maxCol = Math.min(cols - 1, Math.floor((rect.x + rect.w) / cell));
      const minRow = Math.max(0, Math.ceil(rect.y / cell));
      const maxRow = Math.min(rows - 1, Math.floor((rect.y + rect.h) / cell));
      for (let row = minRow; row <= maxRow; row++) {
        for (let col = minCol; col <= maxCol; col++) {
          const index = row * cols + col;
          roadMultipliers[index] = Math.max(roadMultipliers[index], multiplier);
        }
      }
    }
  }
  const margin = u.radius + 2;
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      const x = col * cell;
      const y = row * cell;
      if (x < margin || y < margin || x > game.mapSize - margin || y > game.mapSize - margin) blocked[row * cols + col] = 1;
    }
  }
  for (const rect of obstacles) {
    const minCol = Math.max(0, Math.ceil(rect.x / cell));
    const maxCol = Math.min(cols - 1, Math.floor((rect.x + rect.w) / cell));
    const minRow = Math.max(0, Math.ceil(rect.y / cell));
    const maxRow = Math.min(rows - 1, Math.floor((rect.y + rect.h) / cell));
    for (let row = minRow; row <= maxRow; row++) {
      for (let col = minCol; col <= maxCol; col++) {
        const x = col * cell;
        const y = row * cell;
        if (x >= rect.x && x <= rect.x + rect.w && y >= rect.y && y <= rect.y + rect.h) blocked[row * cols + col] = 1;
      }
    }
  }
  const nearestWalkable = (px, py) => {
    const baseCol = clamp(Math.round(px / cell), 0, cols - 1);
    const baseRow = clamp(Math.round(py / cell), 0, rows - 1);
    if (!blocked[baseRow * cols + baseCol]) return baseRow * cols + baseCol;
    for (let radius = 1; radius <= 8; radius++) {
      let best = -1;
      let bestD = Infinity;
      for (let dy = -radius; dy <= radius; dy++) {
        for (let dx = -radius; dx <= radius; dx++) {
          if (Math.max(Math.abs(dx), Math.abs(dy)) !== radius) continue;
          const col = baseCol + dx;
          const row = baseRow + dy;
          if (col < 0 || row < 0 || col >= cols || row >= rows) continue;
          const idx = row * cols + col;
          if (blocked[idx]) continue;
          const d = dist2(px, py, col * cell, row * cell);
          if (d < bestD) {
            bestD = d;
            best = idx;
          }
        }
      }
      if (best >= 0) return best;
    }
    return -1;
  };
  const start = nearestWalkable(u.x, u.y);
  const goal = nearestWalkable(tx, ty);
  if (start < 0 || goal < 0 || start === goal) return null;
  const gScore = new Float64Array(size);
  const fScore = new Float64Array(size);
  gScore.fill(Infinity);
  fScore.fill(Infinity);
  const cameFrom = new Int32Array(size);
  cameFrom.fill(-1);
  const closed = new Uint8Array(size);
  const heap = [];
  const heuristic = (idx) => {
    const dx = Math.abs((idx % cols) - (goal % cols));
    const dy = Math.abs(Math.floor(idx / cols) - Math.floor(goal / cols));
    return (dx + dy + (Math.SQRT2 - 2) * Math.min(dx, dy)) / maxRoadMultiplier;
  };
  const push = (idx) => {
    heap.push(idx);
    let i = heap.length - 1;
    while (i > 0) {
      const parent = (i - 1) >> 1;
      if (fScore[heap[parent]] <= fScore[heap[i]]) break;
      [heap[parent], heap[i]] = [heap[i], heap[parent]];
      i = parent;
    }
  };
  const pop = () => {
    const root = heap[0];
    const last = heap.pop();
    if (heap.length > 0) {
      heap[0] = last;
      let i = 0;
      while (true) {
        const left = i * 2 + 1;
        const right = left + 1;
        let smallest = i;
        if (left < heap.length && fScore[heap[left]] < fScore[heap[smallest]]) smallest = left;
        if (right < heap.length && fScore[heap[right]] < fScore[heap[smallest]]) smallest = right;
        if (smallest === i) break;
        [heap[i], heap[smallest]] = [heap[smallest], heap[i]];
        i = smallest;
      }
    }
    return root;
  };
  gScore[start] = 0;
  fScore[start] = heuristic(start);
  push(start);
  let reached = false;
  let iterations = 0;
  const maxIterations = useRoads ? Math.min(size * 4, 16000) : size * 4;
  while (heap.length > 0 && iterations++ < maxIterations) {
    const current = pop();
    if (closed[current]) continue;
    if (current === goal) {
      reached = true;
      break;
    }
    closed[current] = 1;
    const col = current % cols;
    const row = Math.floor(current / cols);
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        if (dx === 0 && dy === 0) continue;
        const nx = col + dx;
        const ny = row + dy;
        if (nx < 0 || ny < 0 || nx >= cols || ny >= rows) continue;
        const next = ny * cols + nx;
        if (blocked[next] || closed[next]) continue;
        if (dx !== 0 && dy !== 0 && (blocked[row * cols + nx] || blocked[ny * cols + col])) continue;
        const tentative = gScore[current] + (dx !== 0 && dy !== 0 ? Math.SQRT2 : 1) / roadMultipliers[next];
        if (tentative >= gScore[next]) continue;
        cameFrom[next] = current;
        gScore[next] = tentative;
        fScore[next] = tentative + heuristic(next);
        push(next);
      }
    }
  }
  if (!reached) return null;
  const indices = [];
  let current = goal;
  while (current >= 0) {
    indices.push(current);
    if (current === start) break;
    current = cameFrom[current];
  }
  if (indices[indices.length - 1] !== start) return null;
  indices.reverse();
  const path = indices.map((idx) => ({ x: (idx % cols) * cell, y: Math.floor(idx / cols) * cell }));
  path.cost = gScore[goal] * cell;
  return path;
}

function planRoute(game, u) {
  const o = finalOrder(u);
  u.order = o;
  o.roadVersion = game.roadVersion || 0;
  let tx;
  let ty;
  let targetBuildingId = null;
  let targetResourceId = null;
  if (o.type === 'move' || o.type === 'bombard') {
    tx = o.x;
    ty = o.y;
    if (o.type === 'bombard') {
      const def = game.config.unitTypes[u.type];
      if (Math.hypot(tx - u.x, ty - u.y) <= def.attackRange + u.radius) return;
    }
  } else if (o.type === 'attack') {
    const target = game.units.get(o.targetId) || game.buildings.get(o.targetId);
    if (!target) return;
    const hasFormation = Number.isFinite(o.formationOffsetX) && Number.isFinite(o.formationOffsetY);
    tx = target.x + (hasFormation ? o.formationOffsetX : 0);
    ty = target.y + (hasFormation ? o.formationOffsetY : 0);
    targetBuildingId = game.buildings.has(target.id) ? target.id : null;
    const def = game.config.unitTypes[u.type];
    const targetRadius = target.radius || Math.max(target.w, target.h) / 2;
    if (Math.hypot(target.x - u.x, target.y - u.y) <= def.attackRange + targetRadius + u.radius &&
      (!o.formationMove || Math.hypot(tx - u.x, ty - u.y) <= 4)) return;
  } else if (o.type === 'gather') {
    if (o.phase === 'gather') return;
    if (o.phase === 'back') {
      const dropOff = game.buildings.get(o.dropOffId) || findNearestDropOff(game, u);
      if (!dropOff) return;
      o.dropOffId = dropOff.id;
      tx = dropOff.x;
      ty = dropOff.y;
      targetBuildingId = dropOff.id;
      o.routeKey = 'back:' + dropOff.id;
    } else {
      const node = game.resources.get(o.resourceId) || findNearestResource(game, u.x, u.y, o.yieldsType, 600, u.owner);
      if (!node) return;
      o.resourceId = node.id;
      targetResourceId = node.id;
      tx = node.x;
      ty = node.y;
      o.routeKey = o.phase + ':' + node.id;
    }
  } else if (o.type === 'build' || o.type === 'repair') {
    const site = game.buildings.get(o.siteId || o.buildingId);
    if (!site) return;
    tx = site.x;
    ty = site.y;
    targetBuildingId = site.id;
  } else {
    return;
  }
  const margin = u.radius + 2;
  const directDistance = Math.hypot(tx - u.x, ty - u.y);
  const roadSearchMargin = Math.max(240, Math.min(600, directDistance * 0.5));
  const obstacles = [];
  let blocked = false;
  let hasRoad = false;
  for (const b of game.buildings.values()) {
    const bdef = game.config.buildingTypes[b.type];
    if (b.complete && b.type === 'road' && b.hp > 0 && isFriendly(game, u.owner, b.owner) &&
      b.x >= Math.min(u.x, tx) - roadSearchMargin && b.x <= Math.max(u.x, tx) + roadSearchMargin &&
      b.y >= Math.min(u.y, ty) - roadSearchMargin && b.y <= Math.max(u.y, ty) + roadSearchMargin) hasRoad = true;
    if (!b.complete || bdef.walkable || (b.type === 'gate' && gatePassable(game, u.owner, b.owner))) continue;
    const rect = existingBuildingRect(b, margin);
    obstacles.push(rect);
    if (b.id !== targetBuildingId && !blocked && segmentHitsRect(u.x, u.y, tx, ty, rect)) blocked = true;
  }
  for (const r of game.resources.values()) {
    const def = game.config.resourceTypes[r.type];
    if (!def.blocks || r.id === targetResourceId) continue;
    const rect = { x: r.x - r.radius - margin, y: r.y - r.radius - margin, w: (r.radius + margin) * 2, h: (r.radius + margin) * 2 };
    obstacles.push(rect);
    if (!blocked && segmentHitsRect(u.x, u.y, tx, ty, rect)) blocked = true;
  }
  if (!blocked && !hasRoad) return;
  const path = findBuildingRoute(game, u, tx, ty, obstacles, hasRoad);
  if (!path || path.length < 2) return;
  if (!blocked && hasRoad && path.cost >= directDistance * 0.95) return;
  let chain = o;
  for (let i = path.length - 1; i >= 0; i--) {
    chain = { type: 'move', x: path[i].x, y: path[i].y, then: chain, waypoint: true };
  }
  u.order = chain;
}

function updateRepairOrder(game, u, dt, def) {
  const order = u.order;
  const building = game.buildings.get(order.buildingId);
  if (!building || !building.complete || building.hp <= 0 || building.hp >= building.maxHp) {
    u.order = { type: 'idle' };
    u.state = 0;
    return;
  }
  const arrived = moveTowardRect(game, u, building, dt, u.radius + 8);
  if (!arrived) {
    u.state = 1;
    return;
  }
  const owner = game.players.get(u.owner);
  if (!owner) return;
  u.state = 4;
  const buildingDef = game.config.buildingTypes[building.type];
  const smithy = auraBuilding(game, u.owner, building.x, building.y, 'smithy');
  const smithyDef = game.config.buildingTypes.smithy;
  const speed = workMultiplier(game, u) * (smithy ? buildingEffectValue(game, smithy, 'repairSpeedMultiplier', smithyDef.repairSpeedMultiplier || 1.5) : 1);
  const amount = Math.min(building.maxHp - building.hp, (building.maxHp / Math.max(2, buildingDef.buildTime || 8)) * 0.35 * dt * speed);
  const baseCost = buildingDef.repairCost || buildingDef.cost || { wood: 50, stone: 25 };
  const costMultiplier = smithy ? smithyDef.repairCostMultiplier || 0.8 : 1;
  const cost = {};
  for (const [resource, value] of Object.entries(baseCost)) cost[resource] = (amount / building.maxHp) * value * costMultiplier;
  for (const [resource, value] of Object.entries(cost)) {
    if ((owner[resource] || 0) + 0.000001 < value) {
      u.order = { type: 'idle' };
      u.state = 0;
      const resourceNames = { wood: 'Holz', food: 'Nahrung', gold: 'Gold', stone: 'Stein', iron: 'Eisen' };
      addEvent(game, 1, `Für die Reparatur fehlen ${resourceNames[resource] || resource}.`, owner.id);
      return;
    }
  }
  for (const [resource, value] of Object.entries(cost)) owner[resource] = Math.max(0, owner[resource] - value);
  building.hp = Math.min(building.maxHp, building.hp + amount);
  if (game.tick - u.lastRepairFxTick >= 10) {
    addFx(game, 7, building.x, building.y, building.x, building.y);
    u.lastRepairFxTick = game.tick;
  }
  if (building.hp >= building.maxHp - 0.001) {
    building.hp = building.maxHp;
    addFx(game, 3, building.x, building.y, building.x, building.y);
    addEvent(game, 0, `✅ ${owner.name}s ${buildingDef.name} ist repariert.`, owner.id);
    u.order = { type: 'idle' };
    u.state = 0;
  }
}

function updateBuildOrder(game, u, dt, def) {
  const order = u.order;
  const site = game.buildings.get(order.siteId);
  if (!site || site.complete || site.hp <= 0) {
    advanceBuildQueue(game, u);
    return;
  }
  const arrived = moveTowardRect(game, u, site, dt, u.radius + 8);
  if (!arrived) {
    u.state = 1;
    return;
  }
  u.state = 4;
  const bdef = game.config.buildingTypes[site.type];
  site.progress = Math.min(100, site.progress + (100 / bdef.buildTime) * workMultiplier(game, u) * dt);
  site.hp = Math.round(site.maxHp * (0.25 + 0.75 * (site.progress / 100)));
  if (site.progress >= 100) {
    site.complete = true;
    site.hp = site.maxHp;
    if (site.type === 'road') game.roadVersion = (game.roadVersion || 0) + 1;
    if (bdef.foodField) createFieldResource(game, site);
    addFx(game, 3, site.x, site.y, site.x, site.y);
    const owner = game.players.get(site.owner);
    if (site.type !== 'wall' && site.type !== 'gate' && !bdef.connector) addEvent(game, 0, `✅ ${owner ? owner.name + 's' : 'Die'} ${bdef.name} ist fertig!`, site.owner);
    advanceBuildQueue(game, u);
  }
}

function updateUnit(game, u, dt) {
  const def = game.config.unitTypes[u.type];
  u.cooldown = Math.max(0, u.cooldown - dt);
  const order = u.order;
  switch (order.type) {
    case 'idle': {
      u.state = 0;
      if (!order.hold) {
        u.retargetIn -= dt;
        if (u.retargetIn <= 0) {
          u.retargetIn = 0.4 + rand(game) * 0.3;
          const target = findNearestEnemy(game, u, def.aggroRange);
          if (target) {
            u.order = { type: 'attack', targetId: target.id, auto: true, anchorX: u.x, anchorY: u.y };
            planRoute(game, u);
          }
        }
      }
      break;
    }
    case 'move': {
      u.state = 1;
      const arrived = moveToward(game, u, order.x, order.y, dt, order.waypoint ? 8 : 4);
      if (arrived) {
        if (order.then) {
          u.order = order.then;
        } else {
          u.order = { type: 'idle' };
          u.state = 0;
        }
      }
      break;
    }
    case 'attack':
      updateAttackOrder(game, u, dt, def);
      break;
    case 'bombard':
      updateBombardOrder(game, u, dt, def);
      break;
    case 'gather':
      updateGatherOrder(game, u, dt, def);
      break;
    case 'build':
      updateBuildOrder(game, u, dt, def);
      break;
    case 'repair':
      updateRepairOrder(game, u, dt, def);
      break;
    default:
      u.order = { type: 'idle' };
  }
}

function pushOutOfRect(u, b) {
  const rect = existingBuildingRect(b);
  const hw = rect.w / 2;
  const hh = rect.h / 2;
  const cx = clamp(u.x, b.x - hw, b.x + hw);
  const cy = clamp(u.y, b.y - hh, b.y + hh);
  const dx = u.x - cx;
  const dy = u.y - cy;
  const dist = Math.hypot(dx, dy);
  if (dist > u.radius) return;
  if (dist < 0.001) {
    const left = u.x - (b.x - hw);
    const right = b.x + hw - u.x;
    const top = u.y - (b.y - hh);
    const bottom = b.y + hh - u.y;
    const m = Math.min(left, right, top, bottom);
    if (m === left) u.x = b.x - hw - u.radius;
    else if (m === right) u.x = b.x + hw + u.radius;
    else if (m === top) u.y = b.y - hh - u.radius;
    else u.y = b.y + hh + u.radius;
    return;
  }
  const push = u.radius - dist;
  u.x += (dx / dist) * push;
  u.y += (dy / dist) * push;
}

function pushOutOfCircle(game, u, r) {
  const minDist = u.radius + r.radius;
  let dx = u.x - r.x;
  let dy = u.y - r.y;
  if (Math.abs(dx) > minDist || Math.abs(dy) > minDist) return;
  let dist = Math.hypot(dx, dy);
  if (dist >= minDist) return;
  if (dist < 0.001) {
    const angle = rand(game) * Math.PI * 2;
    u.x = r.x + Math.cos(angle) * minDist;
    u.y = r.y + Math.sin(angle) * minDist;
    return;
  }
  const push = minDist - dist;
  u.x += (dx / dist) * push;
  u.y += (dy / dist) * push;
}

function resolveCollisions(game) {
  const units = [...game.units.values()];
  const buildings = [...game.buildings.values()].filter((b) => b.complete && !game.config.buildingTypes[b.type].walkable);
  for (let i = 0; i < units.length; i++) {
    const a = units[i];
    for (let j = i + 1; j < units.length; j++) {
      const b = units[j];
      const minDist = a.radius + b.radius;
      let dx = b.x - a.x;
      let dy = b.y - a.y;
      if (Math.abs(dx) > minDist || Math.abs(dy) > minDist) continue;
      let dist = Math.hypot(dx, dy);
      if (dist >= minDist) continue;
      if (dist < 0.001) {
        dx = rand(game) - 0.5;
        dy = rand(game) - 0.5;
        dist = Math.hypot(dx, dy) || 1;
      }
      const push = (minDist - dist) / 2;
      const nx = dx / dist;
      const ny = dy / dist;
      a.x -= nx * push;
      a.y -= ny * push;
      b.x += nx * push;
      b.y += ny * push;
    }
  }
  for (const u of units) {
    for (const b of buildings) {
      if (b.type === 'gate' && gatePassable(game, u.owner, b.owner)) continue;
      pushOutOfRect(u, b);
    }
    for (const r of game.resources.values()) {
      const def = game.config.resourceTypes[r.type];
      if (def.blocks) pushOutOfCircle(game, u, r);
    }
    u.x = clamp(u.x, u.radius, game.mapSize - u.radius);
    u.y = clamp(u.y, u.radius, game.mapSize - u.radius);
  }
}

function sweepDeaths(game) {
  for (const u of [...game.units.values()]) {
    if (u.hp <= 0) {
      game.units.delete(u.id);
      addFx(game, 2, u.x, u.y, u.x, u.y);
    }
  }
  for (const b of [...game.buildings.values()]) {
    if (b.hp <= 0) {
      if (b.type === 'road') game.roadVersion = (game.roadVersion || 0) + 1;
      game.buildings.delete(b.id);
      game.resources.delete(b.id);
      addFx(game, 2, b.x, b.y, b.x, b.y);
      if (b.type === 'base') {
        const victim = game.players.get(b.owner);
        if (victim) {
          victim.baseId = null;
          eliminatePlayer(game, victim, 'wurde besiegt');
        }
      }
    }
  }
}

function countUnits(game, ownerId) {
  let n = 0;
  for (const u of game.units.values()) if (u.owner === ownerId) n++;
  return n;
}

function spawnTrainedUnit(game, b, type, item) {
  const def = game.config.unitTypes[type];
  if (item && Number.isFinite(item.x) && Number.isFinite(item.y)) {
    const u = createUnit(game, b.owner, type, item.x, item.y);
    addFx(game, 3, item.x, item.y, item.x, item.y);
    return u;
  }
  let dx = 0;
  let dy = 1;
  if (b.rally) {
    const rx = b.rally.x - b.x;
    const ry = b.rally.y - b.y;
    const d = Math.hypot(rx, ry) || 1;
    dx = rx / d;
    dy = ry / d;
  }
  const rect = existingBuildingRect(b);
  const x = clamp(b.x + dx * (rect.w / 2 + def.radius + 6), def.radius, game.mapSize - def.radius);
  const y = clamp(b.y + dy * (rect.h / 2 + def.radius + 6), def.radius, game.mapSize - def.radius);
  const u = createUnit(game, b.owner, type, x, y);
  if (b.rally) {
    u.order = { type: 'move', x: b.rally.x, y: b.rally.y };
    planRoute(game, u);
  }
  addFx(game, 3, x, y, x, y);
  return u;
}

function checkDisconnected(game) {
  if (game.config.persistentWorld) return;
  const now = Date.now();
  const grace = game.config.rejoinGraceMs || 120000;
  for (const p of game.players.values()) {
    if (p.alive && !p.connected && p.disconnectedAt && now - p.disconnectedAt > grace) {
      eliminatePlayer(game, p, 'hat das Spiel verlassen');
    }
  }
}

function updateWellHealing(game, dt) {
  for (const u of game.units.values()) {
    if (u.hp <= 0 || u.hp >= u.maxHp || game.tick - (u.lastDamagedTick == null ? -1000 : u.lastDamagedTick) < 50) continue;
    const well = auraBuilding(game, u.owner, u.x, u.y, 'well');
    if (!well) continue;
    const def = game.config.buildingTypes.well;
    u.hp = Math.min(u.maxHp, u.hp + buildingEffectValue(game, well, 'healPerSecond', def.healPerSecond || 2) * dt);
  }
}

function updateTreasures(game) {
  if (!game.treasures) return;
  const discoverRadius = game.config.treasureDiscoverRadius || 60;
  const units = [...game.units.values()].filter((u) => u.hp > 0);
  for (const treasure of game.treasures.values()) {
    if (!treasure.foundBy) treasure.foundBy = [];
    for (const p of game.players.values()) {
      if (!p.alive || treasure.foundBy.includes(p.id)) continue;
      const found = units.some((u) => u.owner && isFriendly(game, p.id, u.owner) && dist2(u.x, u.y, treasure.x, treasure.y) <= discoverRadius * discoverRadius);
      if (!found) continue;
      treasure.foundBy.push(p.id);
      addEvent(game, 3, `💎 ${p.name} hat einen ${treasure.kind === 'decoration' ? 'Deko-' : ''}Schatz entdeckt! Mit einer Einheit in der Nähe rechtsklicken, um ihn zu heben.`, p.id);
      addFx(game, 3, treasure.x, treasure.y, treasure.x, treasure.y);
    }
  }
  if (!game.treasureRespawns) game.treasureRespawns = [];
  for (let i = game.treasureRespawns.length - 1; i >= 0; i--) {
    const item = game.treasureRespawns[i];
    if (item.dueTick > game.tick) continue;
    const treasure = respawnTreasure(game, 'resource');
    if (treasure) game.treasureRespawns.splice(i, 1);
    else item.dueTick = game.tick + 100;
  }
}

function placeTreasureDecoration(game, p, treasure) {
  for (let ring = 0; ring <= 5; ring++) {
    for (let dx = -ring; dx <= ring; dx++) {
      for (let dy = -ring; dy <= ring; dy++) {
        if (ring > 0 && Math.abs(dx) !== ring && Math.abs(dy) !== ring) continue;
        const x = snapGridCoordinate(treasure.x + dx * GRID_CELL_SIZE, 1);
        const y = snapGridCoordinate(treasure.y + dy * GRID_CELL_SIZE, 1);
        if (validatePlacement(game, 'flowerArch', x, y, { gridCells: true })) continue;
        return createBuilding(game, p.id, 'flowerArch', x, y, true, 1);
      }
    }
  }
  return null;
}

function cmdCollectTreasure(game, p, c) {
  if (game.phase !== 'playing') return 'Das Spiel läuft nicht.';
  const treasure = game.treasures && game.treasures.get(c.treasureId);
  if (!treasure) return 'Schatz nicht gefunden.';
  if (!treasure.foundBy || !treasure.foundBy.includes(p.id)) return 'Diesen Schatz hast du noch nicht entdeckt.';
  const radius = (game.config.treasureDiscoverRadius || 60) + 15;
  const unit = ownedUnits(game, p, c.ids).find((u) => dist2(u.x, u.y, treasure.x, treasure.y) <= radius * radius);
  if (!unit) return 'Bringe eine ausgewählte eigene Einheit näher an den Schatz.';
  game.treasures.delete(treasure.id);
  if (!game.treasureHistory) game.treasureHistory = [];
  game.treasureHistory.push({ id: treasure.id, kind: treasure.kind, x: treasure.x, y: treasure.y, by: p.id, tick: game.tick });
  addFx(game, 3, treasure.x, treasure.y, treasure.x, treasure.y);
  if (treasure.kind === 'decoration') {
    const decoration = placeTreasureDecoration(game, p, treasure);
    if (decoration) addEvent(game, 3, `🌸 ${p.name} hebt einen einmaligen Deko-Schatz: Ein Blumenbogen wurde aufgebaut!`, p.id);
    else {
      p.wood += 40;
      addEvent(game, 3, `🌸 ${p.name} hebt einen einmaligen Deko-Schatz. Für den Blumenbogen war kein Platz frei, daher gibt es 40 Holz.`, p.id);
    }
    return null;
  }
  const rewards = [
    { resource: 'wood', amount: 120, icon: '🪵' },
    { resource: 'food', amount: 120, icon: '🍎' },
    { resource: 'gold', amount: 80, icon: '🪙' },
    { resource: 'stone', amount: 80, icon: '🪨' },
    { resource: 'iron', amount: 30, icon: '⚙️' },
  ];
  const reward = rewards[Math.floor(rand(game) * rewards.length)];
  p[reward.resource] = (p[reward.resource] || 0) + reward.amount;
  if (!game.treasureRespawns) game.treasureRespawns = [];
  const seconds = game.config.treasureRespawnSeconds != null ? game.config.treasureRespawnSeconds : 600;
  const ticks = Math.max(1, Math.ceil(seconds * 1000 / (game.config.tickMs || 100)));
  game.treasureRespawns.push({ dueTick: game.tick + ticks, kind: 'resource' });
  addEvent(game, 3, `${reward.icon} ${p.name} hebt einen Schatz: +${reward.amount} ${{ wood: 'Holz', food: 'Nahrung', gold: 'Gold', stone: 'Stein', iron: 'Eisen' }[reward.resource]}! Ein neuer Schatz erscheint später.`, p.id);
  return null;
}

function tick(game, dt) {
  game.tick++;
  game.fx = [];
  for (const b of game.buildings.values()) {
    if (!b.complete || b.hp <= 0) continue;
    const def = game.config.buildingTypes[b.type];
    const owner = game.players.get(b.owner);
    if (def.passiveResource && owner && owner.alive) {
      let rate = buildingEffectValue(game, b, 'passiveRate', def.passiveRate);
      if (b.type === 'apiary') rate *= apiaryYieldMultiplier(game, b);
      owner[def.passiveResource] = (owner[def.passiveResource] || 0) + rate * dt;
    }
    if (def.attackRange) updateTower(game, b, dt, def);
    if (b.queue.length === 0) continue;
    if (!owner || !owner.alive) continue;
    if (countUnits(game, b.owner) >= maxUnitsForPlayer(game, owner)) continue;
    const item = b.queue[0];
    item.timeLeft -= dt;
    if (item.timeLeft <= 0) {
      b.queue.shift();
      spawnTrainedUnit(game, b, item.type, item);
    }
  }
  const previousPositions = new Map();
  for (const u of game.units.values()) previousPositions.set(u.id, { x: u.x, y: u.y });
  for (const u of [...game.units.values()]) {
    if (u.hp <= 0) continue;
    const routeOrder = finalOrder(u);
    const roadVersion = game.roadVersion || 0;
    if (roadVersion > 0 && routeOrder.roadVersion !== roadVersion && ['move', 'attack', 'gather', 'build', 'repair', 'bombard'].includes(routeOrder.type)) planRoute(game, u);
    updateUnit(game, u, dt);
  }
  resolveCollisions(game);
  updateTreasures(game);
  updateWellHealing(game, dt);
  for (const u of game.units.values()) {
    const def = game.config.unitTypes[u.type];
    if (!def.stealth) continue;
    const previous = previousPositions.get(u.id);
    u.hidden = !previous || Math.hypot(u.x - previous.x, u.y - previous.y) <= 0.01;
  }
  sweepDeaths(game);
  checkDisconnected(game);
  checkWin(game);
}

function buildSnapshot(game, viewerId) {
  const viewer = viewerId == null ? null : game.players.get(viewerId);
  const fog = viewer && viewer.alive && !isFogLifted(game) && game.phase === 'playing' && game.config.fogEnabled !== false ? computeFog(game, viewer) : null;
  const modeVote = game.modeVote ? {
    action: game.modeVote.action,
    initiator: game.modeVote.initiator,
    yes: Object.keys(game.modeVote.votes).filter((id) => game.modeVote.votes[id]).map(Number),
    no: Object.keys(game.modeVote.votes).filter((id) => !game.modeVote.votes[id]).map(Number),
    required: modeVoteVoters(game),
  } : null;
  const visibleToViewer = (entity) => {
    if (!viewer || !viewer.alive) return true;
    if (isHiddenFrom(game, viewer.id, entity)) return false;
    return !fog || isFriendly(game, viewer.id, entity.owner) || fogAt(fog, entity.x, entity.y) === 2;
  };
  return {
    t: 'state',
    tick: game.tick,
    phase: game.phase,
    solo: !!game.solo,
    friendly: isFriendlyMode(game),
    friendlyMode: !!game.friendly,
    attackMode: !!game.attackMode,
    fogLifted: isFogLifted(game),
    modeVote,
    mapSize: game.mapSize,
    winner: game.winner,
    endReason: game.endReason || null,
    players: [...game.players.values()].map((p) => {
      const specialization = specializationFor(game, p);
      const partner = alliancePartner(game, p);
      return {
        id: p.id,
        name: p.name,
        color: p.color,
        wood: Math.floor(p.wood),
        food: Math.floor(p.food),
        gold: Math.floor(p.gold),
        stone: Math.floor(p.stone || 0),
        iron: Math.floor(p.iron || 0),
        stage: p.stage || 1,
        modifier: p.modifier || 'normal',
        modifierName: modifierFor(game, p).name,
        specialization: p.specialization || null,
        specializationName: specialization ? specialization.def.name : null,
        specializationIcon: specialization ? specialization.def.icon : null,
        specializationLevel: specialization ? specialization.level : 0,
        specializationText: specialization ? specialization.effects.text : null,
        allianceId: partner ? partner.id : null,
        allianceName: partner ? partner.name : null,
        unitCount: countUnits(game, p.id),
        unitCap: maxUnitsForPlayer(game, p),
        alive: p.alive,
        connected: p.connected,
        gatePolicy: p.gatePolicy || 'auto',
        upgrades: p.upgrades || {},
      };
    }),
    units: [...game.units.values()].filter(visibleToViewer).map((u) => [
      u.id,
      u.owner,
      UNIT_INDEX[u.type],
      u.x,
      u.y,
      Math.max(0, Math.ceil(u.hp)),
      u.carry ? CARRY_INDEX[u.carry.type] : -1,
      u.carry ? Math.round(u.carry.amount) : 0,
      u.state,
      u.maxHp,
      u.armorLevel || 0,
      u.damageLevel || 0,
      u.hidden ? 1 : 0,
      u.shieldLevel || 0,
    ]),
    bombards: [...game.units.values()]
      .filter(visibleToViewer)
      .map((u) => ({ u, order: finalOrder(u) }))
      .filter(({ u, order }) => order.type === 'bombard' && (!fog || isFriendly(game, viewer.id, u.owner) || fogAt(fog, order.x, order.y) === 2))
      .map(({ u, order }) => [u.id, Math.round(order.x), Math.round(order.y), game.config.unitTypes[u.type].splashRadius]),
    buildings: [...game.buildings.values()].filter(visibleToViewer).map((b) => [
      b.id,
      b.owner,
      BUILDING_INDEX[b.type],
      b.x,
      b.y,
      Math.max(0, Math.ceil(b.hp)),
      b.maxHp,
      b.complete ? -1 : Math.round(b.progress),
      b.queue.map((q) => [UNIT_INDEX[q.type], Math.round(100 * (1 - q.timeLeft / q.total))]),
      b.rally ? [Math.round(b.rally.x), Math.round(b.rally.y)] : null,
      b.upgraded ? 1 : 0,
      b.gridSize || 0,
    ]),
    resources: [...game.resources.values()].filter((r) => !fog || fogAt(fog, r.x, r.y) === 2).map((r) => [
      r.id,
      RESOURCE_INDEX[r.type],
      r.x,
      r.y,
      Math.ceil(r.amount),
      r.maxAmount,
    ]),
    treasures: [...(game.treasures || new Map()).values()]
      .filter((treasure) => {
        const foundBy = treasure.foundBy || [];
        return viewer && viewer.alive ? foundBy.includes(viewer.id) : foundBy.length > 0;
      })
      .map((treasure) => [treasure.id, treasure.kind === 'decoration' ? 1 : 0, treasure.x, treasure.y]),
    fx: game.fx.filter((f) => !fog || fogAt(fog, f[2], f[3]) === 2 || fogAt(fog, f[4], f[5]) === 2),
    events: game.events,
    fog: fog ? { cell: fog.cell, cols: fog.cols, rows: fog.rows, data: Array.from(fog.data) } : null,
  };
}

module.exports = {
  createGame,
  joinGame,
  playerDisconnected,
  startGame,
  setResourceModifier,
  setFriendlyMode,
  handleAllianceCommand,
  resetToLobby,
  endGame,
  createUnit,
  createBuilding,
  handleCommand,
  tick,
  buildSnapshot,
  gatePassable,
  damageTarget,
};
