'use strict';

const fs = require('fs');
const path = require('path');
const assert = require('assert');
const { execFileSync } = require('child_process');
const CONFIG = require('../server/config');
const Game = require('../server/game');

const html = fs.readFileSync(path.join(__dirname, '..', 'public', 'index.html'), 'utf8');
let failed = false;

const m = html.match(/<script>([\s\S]*?)<\/script>/);
if (!m) {
  console.error('  FAIL - kein <script>-Block in index.html gefunden');
  process.exit(1);
}
const tmp = path.join(__dirname, '.client-extracted.js');
fs.writeFileSync(tmp, m[1]);
try {
  execFileSync(process.execPath, ['--check', tmp], { stdio: 'pipe' });
  console.log('  ok - Client-JavaScript: Syntax fehlerfrei (node --check)');
} catch (e) {
  failed = true;
  console.error('  FAIL - Client-JavaScript Syntaxfehler:');
  console.error(e.stderr ? e.stderr.toString() : e.message);
} finally {
  fs.unlinkSync(tmp);
}

const jsSource = m[1];

try {
  const start = jsSource.indexOf('const UNIT_DEFS');
  const end = jsSource.indexOf('const INTERP_DELAY');
  const defs = new Function(jsSource.slice(start, end) + '\nreturn { UNIT_DEFS, BUILDING_DEFS, BUILDING_UPGRADE_DEFS, BUILDING_GRID_SIZES, RES_DEFS, BUILD_HOTKEYS, AGE_DEFS, UPGRADE_DEFS, SPECIALIZATION_DEFS, UNIT_UPGRADE_DEFS };')();
  for (const [key, def] of Object.entries(CONFIG.unitTypes)) {
    const client = Object.values(defs.UNIT_DEFS).find((d) => d.key === key);
    assert(client, 'Client-Einheit fehlt: ' + key);
    assert.deepStrictEqual(client.cost, def.cost, 'Einheitenkosten unterscheiden sich: ' + key);
    assert.strictEqual(client.maxHp, def.hp, 'HP unterscheiden sich: ' + key);
    assert.strictEqual(client.stage || 1, def.stage || 1, 'Stufe unterscheidet sich: ' + key);
    assert.strictEqual(client.upgradeCost || 0, def.upgradeCost || 0, 'Einzelupgrade-Kosten unterscheiden sich: ' + key);
    assert.strictEqual(!!client.deploy, !!def.deploy, 'Platzierungsart unterscheidet sich: ' + key);
    assert.strictEqual(!!client.stealth, !!def.stealth, 'Tarnung unterscheidet sich: ' + key);
  }
  for (const [key, def] of Object.entries(CONFIG.buildingTypes)) {
    const client = Object.values(defs.BUILDING_DEFS).find((d) => d.key === key);
    assert(client, 'Client-Gebäude fehlt: ' + key);
    assert.deepStrictEqual(client.cost, def.cost, 'Gebäudekosten unterscheiden sich: ' + key);
    assert.strictEqual(client.maxHp, def.hp, 'Gebäude-HP unterscheiden sich: ' + key);
    assert.strictEqual(client.stage || 1, def.stage || 1, 'Gebäudestufe unterscheidet sich: ' + key);
    assert.strictEqual(client.w, def.w, 'Gebäudebreite unterscheidet sich: ' + key);
    assert.strictEqual(client.h, def.h, 'Gebäudehöhe unterscheidet sich: ' + key);
    assert.strictEqual(client.attackRange || 0, def.attackRange || 0, 'Gebäudereichweite unterscheidet sich: ' + key);
    assert.strictEqual(client.attackDamage || 0, def.attackDamage || 0, 'Gebäudeschaden unterscheidet sich: ' + key);
    assert.strictEqual(!!client.walkable, !!def.walkable, 'Begehbarkeit unterscheidet sich: ' + key);
    assert.strictEqual(!!client.repeatBuild, !!def.repeatBuild, 'Wiederhol-Baumodus unterscheidet sich: ' + key);
    assert.strictEqual(!!client.connector, !!def.connector, 'Verbinder-Funktion unterscheidet sich: ' + key);
    assert.strictEqual(!!client.dropOff, !!def.dropOff, 'Ablage-Funktion unterscheidet sich: ' + key);
    assert.strictEqual(!!client.foodField, !!def.foodField, 'Feld-Funktion unterscheidet sich: ' + key);
    assert.strictEqual(client.resourceType || null, def.resourceType || null, 'Verknüpfter Ressourcentyp unterscheidet sich: ' + key);
    assert.strictEqual(client.fieldRange || 0, def.fieldRange || 0, 'Windmühlen-Umkreis unterscheidet sich: ' + key);
    assert.strictEqual(client.fieldBonus || 0, def.fieldBonus || 0, 'Windmühlen-Bonus unterscheidet sich: ' + key);
    assert.strictEqual(client.unitCapBonus || 0, def.unitCapBonus || 0, 'Gebäude-Limit unterscheidet sich: ' + key);
    assert.strictEqual(client.auraRange || 0, def.auraRange || 0, 'Aura-Radius unterscheidet sich: ' + key);
    assert.strictEqual(client.healPerSecond || 0, def.healPerSecond || 0, 'Heilung unterscheidet sich: ' + key);
    assert.strictEqual(client.passiveRate || 0, def.passiveRate || 0, 'Passiver Ertrag unterscheidet sich: ' + key);
    assert.strictEqual(client.passiveResource || null, def.passiveResource || null, 'Passive Ressource unterscheidet sich: ' + key);
    assert.strictEqual(client.apiaryBonus || 0, def.apiaryBonus || 0, 'Blumenbeet-Bonus unterscheidet sich: ' + key);
    assert.strictEqual(client.speedMultiplier || 0, def.speedMultiplier || 0, 'Weg-Tempo unterscheidet sich: ' + key);
    assert.strictEqual(client.workMultiplier || 0, def.workMultiplier || 0, 'Arbeitstempo unterscheidet sich: ' + key);
    assert.strictEqual(client.repairSpeedMultiplier || 0, def.repairSpeedMultiplier || 0, 'Reparaturtempo unterscheidet sich: ' + key);
    assert.strictEqual(client.repairCostMultiplier || 0, def.repairCostMultiplier || 0, 'Reparaturkosten unterscheiden sich: ' + key);
    assert.strictEqual(client.gatherBonus || 0, def.gatherBonus || 0, 'Sammelbonus unterscheidet sich: ' + key);
    assert.deepStrictEqual(client.dropOffResources || [], def.dropOffResources || [], 'Ablage-Rohstoffe unterscheiden sich: ' + key);
    assert.deepStrictEqual(client.gatherResources || [], def.gatherResources || [], 'Sammel-Rohstoffe unterscheiden sich: ' + key);
    assert.strictEqual(!!client.unique, !!def.unique, 'Einzigartigkeit unterscheidet sich: ' + key);
    if (key === 'watchtower') assert.strictEqual(client.sightRange, def.sightRange, 'Sichtweite unterscheidet sich: ' + key);
  }
  assert.deepStrictEqual(defs.BUILDING_GRID_SIZES, CONFIG.buildingGridSizes, 'Bauraster-Größen unterscheiden sich zwischen Client und Server');
  assert.strictEqual(defs.BUILDING_GRID_SIZES.tower, 1, 'Normaler Turm ist nicht 1×1');
  assert.strictEqual(defs.BUILDING_GRID_SIZES.watchtower, 2, 'Aussichtsturm ist nicht 2×2');
  assert.strictEqual(defs.BUILDING_GRID_SIZES.field, 2, 'Feld ist nicht 2×2');
  assert.deepStrictEqual(defs.BUILDING_UPGRADE_DEFS, CONFIG.buildingUpgrades, 'Gebäude-Ausbauten unterscheiden sich zwischen Client und Server');
  assert.deepStrictEqual(Object.keys(defs.BUILDING_UPGRADE_DEFS).sort(), Object.keys(CONFIG.buildingTypes).sort(), 'Nicht jedes Gebäude hat genau einen Ausbau');
  for (const [key, def] of Object.entries(CONFIG.resourceTypes)) {
    const client = Object.values(defs.RES_DEFS).find((d) => d.key === key);
    assert(client, 'Client-Ressource fehlt: ' + key);
    assert.strictEqual(client.radius, def.radius, 'Ressourcenradius unterscheidet sich: ' + key);
    assert.strictEqual(!!client.renewable, !!def.renewable, 'Erneuerbarkeit unterscheidet sich: ' + key);
    assert.strictEqual(!!client.lineClear, !!def.clearOnLineBuild, 'Strecken-Räumung unterscheidet sich: ' + key);
  }
  assert.strictEqual(Object.keys(defs.BUILD_HOTKEYS).length, 11);
  assert.strictEqual(defs.BUILD_HOTKEYS[11], 'N');
  for (const stage of Object.keys(CONFIG.ages)) {
    assert.deepStrictEqual(defs.AGE_DEFS[stage].cost, CONFIG.ages[stage].cost, 'Stufenkosten unterscheiden sich: ' + stage);
    assert.strictEqual(defs.AGE_DEFS[stage].name, CONFIG.ages[stage].name, 'Stufenname unterscheidet sich: ' + stage);
    assert.strictEqual(defs.AGE_DEFS[stage].unlocks, CONFIG.ages[stage].unlocks, 'Stufenfreischaltungen unterscheiden sich: ' + stage);
  }
  for (const [key, def] of Object.entries(CONFIG.upgrades)) {
    assert.deepStrictEqual(defs.UPGRADE_DEFS[key].cost, def.cost, 'Upgrade-Kosten unterscheiden sich: ' + key);
    assert.strictEqual(defs.UPGRADE_DEFS[key].stage, def.stage, 'Upgrade-Stufe unterscheidet sich: ' + key);
  }
  assert.deepStrictEqual(defs.SPECIALIZATION_DEFS, CONFIG.specializations, 'Spielstile unterscheiden sich zwischen Client und Server');
  assert.strictEqual(defs.UNIT_UPGRADE_DEFS.maxLevel, CONFIG.unitUpgrades.maxLevel);
  assert.deepStrictEqual(defs.UNIT_UPGRADE_DEFS.levelStages, CONFIG.unitUpgrades.levelStages);
  assert.deepStrictEqual(defs.UNIT_UPGRADE_DEFS.costSteps, CONFIG.unitUpgrades.costSteps);
  for (const track of ['armor', 'damage']) {
    assert.strictEqual(defs.UNIT_UPGRADE_DEFS[track].costMultiplier, CONFIG.unitUpgrades[track].costMultiplier);
  }
  console.log('  ok - Client- und Server-Definitionen für Kosten, HP, Stufen und Spielstile sind synchron');
} catch (e) {
  failed = true;
  console.error('  FAIL - Definitionsabgleich: ' + e.message);
}

try {
  const start = jsSource.indexOf('function detectSounds');
  const end = jsSource.indexOf('function processEvents');
  const calls = { coin: 0, ready: 0 };
  const detectSounds = new Function('myId', 'sound', jsSource.slice(start, end) + '\nreturn detectSounds;')(1, {
    coin: () => calls.coin++,
    ready: () => calls.ready++,
  });
  const player = (amount) => ({ alive: true, wood: amount, food: amount, gold: amount, stone: amount, iron: amount });
  const oldSnap = {
    players: new Map([[1, player(0)]]),
    buildings: new Map([[1, { owner: 1, queue: ['villager'] }]]),
  };
  const gathered = {
    players: new Map([[1, player(20)]]),
    buildings: new Map([[1, { owner: 1, queue: ['villager'] }]]),
  };
  detectSounds(oldSnap, gathered);
  assert.strictEqual(calls.coin, 0, 'Rohstoffzuwachs löst noch einen Sammel-Ton aus');
  assert.strictEqual(calls.ready, 0, 'Unveränderte Warteschlange löst einen Ready-Ton aus');
  const finished = {
    players: new Map([[1, player(20)]]),
    buildings: new Map([[1, { owner: 1, queue: [] }]]),
  };
  detectSounds(gathered, finished);
  assert.strictEqual(calls.coin, 0, 'Ausbildungsabschluss löst einen Sammel-Ton aus');
  assert.strictEqual(calls.ready, 1, 'Ausbildungsabschluss ist nicht mehr hörbar');
  console.log('  ok - Rohstoffzuwachs bleibt stumm; abgeschlossene Ausbildung meldet sich weiter');
} catch (e) {
  failed = true;
  console.error('  FAIL - Sammel-Sound: ' + e.message);
}

try {
  const defsStart = jsSource.indexOf('const UNIT_DEFS');
  const defsEnd = jsSource.indexOf('const INTERP_DELAY');
  const start = jsSource.indexOf('function buildingEffectText');
  const end = jsSource.indexOf('function updateSelInfo');
  const api = new Function(jsSource.slice(defsStart, defsEnd) + jsSource.slice(start, end) + '\nreturn { buildingEffectText, BUILDING_DEFS };')();
  const windmill = api.buildingEffectText(api.BUILDING_DEFS[9]);
  assert(windmill.includes('Nahrungs-Abgabe') && windmill.includes('+50 % Feld-Ernte'), 'Windmühlen-Ablage oder Feldbonus fehlt in der Auswahlinfo');
  assert(!windmill.includes('NaN') && !windmill.includes('undefined'), 'Windmühlen-Ablage erzeugt ungültige Anzeigewerte');
  const sawmill = api.buildingEffectText(api.BUILDING_DEFS[17]);
  assert(sawmill.includes('Holz') && sawmill.includes('+50 % Abbau'), 'Sägewerk-Anzeige wurde verändert');
  const vegetablebed = api.buildingEffectText(api.BUILDING_DEFS[21]);
  const flowerbed = api.buildingEffectText(api.BUILDING_DEFS[22]);
  assert(vegetablebed.includes('+4 Nahrung'), 'Gemüsebeet-Ertrag fehlt in der Auswahlinfo');
  assert(flowerbed.includes('+10 %') && flowerbed.includes('420') && flowerbed.includes('stapelt nicht'), 'Blumenbeet-Wirkung fehlt in der Auswahlinfo');
  console.log('  ok - Windmühle und neue Beete zeigen ihre Funktionen ohne ungültige Werte');
} catch (e) {
  failed = true;
  console.error('  FAIL - Gebäude-Effekttexte: ' + e.message);
}

try {
  const start = jsSource.indexOf('function drawWell');
  const end = jsSource.indexOf('function drawWall');
  const fills = [];
  const ctx = new Proxy({ calls: 0 }, {
    get(target, property) {
      if (property in target) return target[property];
      return (...args) => {
        for (const arg of args) {
          if (typeof arg === 'number') assert(Number.isFinite(arg), 'Ungültige Canvas-Koordinate in drawWell');
        }
        if (property === 'fill' || property === 'fillRect') fills.push(target.fillStyle);
        target.calls++;
      };
    },
    set(target, property, value) {
      target[property] = value;
      return true;
    },
  });
  const draw = new Function('ctx', jsSource.slice(start, end) + '\nreturn drawWell;')(ctx);
  draw({ id: 1, x: 100, y: 100 }, { w: 50, h: 50 }, '#e74c3c', 1000);
  draw({ id: 2, x: 200, y: 200 }, { w: 80, h: 80 }, '#3498db', 2000);
  assert(ctx.calls > 40, 'Neue Brunnen-Grafik wird nicht vollständig gezeichnet');
  for (const color of ['#29b6f6', '#c97b63', '#f06292', '#ffd54a', '#e74c3c', '#3498db']) {
    assert(fills.includes(color), 'Brunnen-Detail fehlt: ' + color);
  }
  assert(!fills.includes('#757575'), 'Der alte dunkle Brunnenkörper ist noch aktiv');
  console.log('  ok - Heller Brunnen mit Wasser, warmem Dach, Blumen und Besitzerfähnchen');
} catch (e) {
  failed = true;
  console.error('  FAIL - Brunnen-Grafik: ' + e.message);
}

try {
  const start = jsSource.indexOf('function drawWall');
  const end = jsSource.indexOf('function roadStyleForStage');
  const source = jsSource.slice(start, end);
  const render = (wall, others) => {
    const calls = [];
    const ctx = new Proxy({}, {
      get(target, property) {
        if (property in target) return target[property];
        return (...args) => {
          for (const arg of args) if (typeof arg === 'number') assert(Number.isFinite(arg), 'Ungültige Mauerkoordinate');
          if (property === 'fillRect') calls.push({ args, fillStyle: target.fillStyle });
        };
      },
      set(target, property, value) {
        target[property] = value;
        return true;
      },
    });
    const draw = new Function('ctx', source + '\nreturn drawWall;')(ctx);
    const buildings = new Map([[wall.id, wall], ...others.map((other) => [other.id, other])]);
    draw(wall, { w: 40, h: 40 }, '#e74c3c', { buildings });
    return calls;
  };
  const wall = { id: 2, type: 2, x: 140, y: 100, progress: -1 };
  const neighbor = (id, type, x, y, progress = -1) => ({ id, type, x, y, progress });
  const posts = (calls) => calls.filter((call) => call.fillStyle === '#c4bdb2');
  const straight = render(wall, [neighbor(1, 2, 100, 100), neighbor(3, 2, 180, 100)]);
  assert.strictEqual(posts(straight).length, 0, 'Gerade Mauern haben unnötige dicke Pfosten');
  assert(straight.some((call) => call.args[2] === 40 && call.args[3] === 14), 'Gerade Mauer hat nicht die kräftige 14-Pixel-Strecke');
  const vertical = render(wall, [neighbor(1, 2, 140, 60), neighbor(3, 2, 140, 140)]);
  assert.strictEqual(posts(vertical).length, 0, 'Senkrechte Mauer hat unnötige dicke Pfosten');
  assert(vertical.some((call) => call.args[2] === 14 && call.args[3] === 40), 'Senkrechte Mauer hat nicht die kräftige 14-Pixel-Strecke');
  const corner = render(wall, [neighbor(1, 2, 100, 100), neighbor(3, 2, 140, 140)]);
  assert.strictEqual(posts(corner).length, 1, 'Mauer-Ecke hat nicht genau einen kräftigen Verbinder');
  assert.deepStrictEqual(posts(corner)[0].args.slice(0, 2), [131, 91], 'Eckverbinder sitzt nicht in der Mauermitte');
  assert.strictEqual(posts(corner)[0].args[2], 18);
  assert.strictEqual(posts(corner)[0].args[3], 18);
  assert(corner.some((call) => call.args[2] === 20 && call.args[3] === 14), 'Horizontale Eckverbindung fehlt');
  assert(corner.some((call) => call.args[2] === 14 && call.args[3] === 20), 'Vertikale Eckverbindung fehlt');
  const junction = render(wall, [neighbor(1, 2, 100, 100), neighbor(3, 2, 180, 100), neighbor(4, 2, 140, 140)]);
  assert.strictEqual(posts(junction).length, 1, 'Mauer-Verzweigung hat nicht genau einen Verbinder');
  assert.strictEqual(posts(render(wall, [])).length, 2, 'Einzelne Mauer hat nicht zwei Endpfosten');
  const gate = render(wall, [neighbor(3, 5, 180, 100)]);
  assert.strictEqual(posts(gate).length, 1, 'Mauer verbindet nicht kräftig mit einem Tor');
  assert(gate.some((call) => call.args[2] === 40 && call.args[3] === 14), 'Torverbindung ist unterbrochen oder zu dünn');
  assert.strictEqual(posts(render(wall, [neighbor(3, 2, 180, 100, 50)])).length, 2, 'Baustelle wird fälschlich als fertiger Verbinder gezählt');
  const buildingsSource = jsSource.slice(jsSource.indexOf('function drawBuildings'), jsSource.indexOf('function drawUnits'));
  assert(buildingsSource.includes('drawWall(b, def, color, view)'), 'Mauern verwenden die neue Verbindungsgrafik nicht');
  console.log('  ok - Kräftige 14-Pixel-Mauern verbinden sich mit Toren und haben 18-Pixel-Pfosten nur an Enden und Ecken');
} catch (e) {
  failed = true;
  console.error('  FAIL - Mauer-Grafik: ' + e.message);
}

try {
  const start = jsSource.indexOf('function drawBuildings');
  const end = jsSource.indexOf('function drawUnitLegs');
  const renderGate = (policy) => {
    const calls = [];
    const ctx = new Proxy({}, {
      get(target, property) {
        if (property in target) return target[property];
        return (...args) => {
          for (const arg of args) if (typeof arg === 'number') assert(Number.isFinite(arg), 'Ungültige Tor-Koordinate');
          if (property === 'fillRect' || property === 'arc') calls.push({ method: property, args, fillStyle: target.fillStyle });
        };
      },
      set(target, property, value) {
        target[property] = value;
        return true;
      },
    });
    const drawBuildings = new Function('ctx', 'BUILDING_DEFS', 'buildingDrawDef', 'drawBuildingGround', 'hexA', 'drawBar', 'shade', 'selectedBuilding', jsSource.slice(start, end) + '\nreturn drawBuildings;')(
      ctx,
      { 5: { key: 'gate', w: 40, h: 40, maxHp: 500 } },
      (b, def) => def,
      () => {},
      () => '#ffffff',
      () => {},
      (color) => color,
      null
    );
    const gate = { id: 5, owner: 1, type: 5, x: 1000, y: 1000, hp: 500, maxHp: 500, progress: -1, queue: [], upgraded: 0, gridSize: 1 };
    drawBuildings({ buildings: new Map([[5, gate]]), players: new Map([[1, { gatePolicy: policy }]]) }, 1000);
    return calls;
  };
  const open = renderGate('open');
  const closed = renderGate('closed');
  assert(open.some((call) => call.fillStyle === 'rgba(105,240,174,0.10)'), 'Offenes Tor zeigt keinen freien Durchgang');
  assert(open.some((call) => call.method === 'arc' && call.fillStyle === '#69f0ae'), 'Offenes Tor fehlt die grüne Markierung');
  assert(closed.some((call) => call.method === 'fillRect' && call.fillStyle === '#8d6e63' && call.args[2] === 24), 'Geschlossenes Tor zeigt keine durchgehende Tür');
  assert(closed.some((call) => call.method === 'arc' && call.fillStyle === '#ff5252'), 'Geschlossenes Tor fehlt die rote Markierung');
  console.log('  ok - Tor-Grafik zeigt offenen Durchgang oder geschlossene Flügel mit passender Markierung');
} catch (e) {
  failed = true;
  console.error('  FAIL - Tor-Grafik: ' + e.message);
}

try {
  const start = jsSource.indexOf('function drawUnitLegs');
  const end = jsSource.indexOf('function drawFx');
  const calls = [];
  const ctx = new Proxy({}, {
    get(target, property) {
      if (property in target) return target[property];
      return (...args) => {
        for (const arg of args) {
          if (typeof arg === 'number') assert(Number.isFinite(arg), 'Ungültige Canvas-Koordinate in Einheitsgrafik');
        }
        calls.push({ method: property, fillStyle: target.fillStyle, strokeStyle: target.strokeStyle });
      };
    },
    set(target, property, value) {
      target[property] = value;
      return true;
    },
  });
  const draw = new Function(
    'ctx',
    'UNIT_DEFS',
    'UNIT_UPGRADE_DEFS',
    'selectedUnits',
    'shade',
    'CARRY_COLORS',
    'drawBar',
    'drawWheel',
    jsSource.slice(start, end) + '\nreturn drawUnits;'
  )(
    ctx,
    { 1: { radius: 9, maxHp: 90 }, 3: { radius: 10, maxHp: 120 }, 6: { radius: 10, maxHp: 90 } },
    { maxLevel: 3 },
    new Set(),
    (color) => color,
    [],
    () => {},
    () => {}
  );
  const render = (type, armorLevel, color) => {
    const maxHp = type === 3 ? 120 : type === 6 ? 90 : 90;
    ctx.fillStyle = '#000000';
    ctx.strokeStyle = '#000000';
    ctx.lineWidth = 1;
    calls.length = 0;
    draw({
      units: new Map([[1, { id: 1, owner: 1, type, x: 100, y: 100, hp: maxHp, maxHp, state: 0, armorLevel, carryType: -1, carryAmt: 0 }]]),
      players: new Map([[1, { color }]]),
    }, 1000);
    return calls.slice();
  };
  for (const [type, color] of [[3, '#e74c3c'], [6, '#3498db']]) {
    const golden = render(type, 3, color);
    assert(golden.some((call) => call.method === 'fill' && call.fillStyle === '#ffd54a'), 'Goldene Pferdepanzerung fehlt für Typ ' + type);
    assert(golden.some((call) => call.fillStyle === color && (call.method === 'fill' || call.method === 'fillRect')), 'Spielerfarbe fehlt für Typ ' + type);
    assert(!golden.some((call) => call.method === 'ellipse' && call.strokeStyle === '#ffd54a'), 'Goldener Außenkreis bleibt für Typ ' + type + ' bestehen');
    const lower = render(type, 2, color);
    assert(!lower.some((call) => call.fillStyle === '#ffd54a'), 'Goldene Panzerung erscheint vor Stufe III für Typ ' + type);
  }
  const control = render(1, 3, '#e74c3c');
  assert(control.some((call) => call.method === 'ellipse' && call.strokeStyle === '#ffd54a'), 'Übrige Einheiten verlieren ihre bisherige Goldenanzeige');
  console.log('  ok - Pferde mit Stufe III tragen goldene Panzerung ohne Außenkreis und behalten ihre Spielerfarbe');
} catch (e) {
  failed = true;
  console.error('  FAIL - Goldene Pferdepanzerung: ' + e.message);
}

try {
  const defsStart = jsSource.indexOf('const UNIT_DEFS');
  const defsEnd = jsSource.indexOf('const INTERP_DELAY');
  const start = jsSource.indexOf('function roadStyleForStage');
  const end = jsSource.indexOf('function drawBuildings');
  const ctx = new Proxy({ calls: 0 }, {
    get(target, property) {
      if (property in target) return target[property];
      return (...args) => {
        for (const arg of args) {
          if (typeof arg === 'number') assert(Number.isFinite(arg), 'Ungültige Canvas-Koordinate in Dorfgrafik');
        }
        target.calls++;
      };
    },
    set(target, property, value) {
      target[property] = value;
      return true;
    },
  });
  const factory = new Function(
    'ctx',
    'nodeRand',
    'hexA',
    'drawFlag',
    'drawWell',
    'drawTower',
    'drawHouse',
    'shade',
    jsSource.slice(defsStart, defsEnd) + jsSource.slice(start, end) + '\nreturn { roadStyleForStage, buildingDimensions, buildingDrawDef, buildingGroundRect, drawBuildingGround, drawRoad, drawPasture, drawApiary, drawPlaza, drawVegetableBed, drawFlowerBed, BUILDING_DEFS };'
  );
  const api = factory(ctx, (id, i) => ((id * 13 + i * 17) % 97) / 97, () => 'rgba(0,0,0,0.5)', () => {}, () => {}, () => {}, () => {}, () => '#795548');
  assert.strictEqual(api.roadStyleForStage(1), 'dirt');
  assert.strictEqual(api.roadStyleForStage(2), 'gravel');
  assert.strictEqual(api.roadStyleForStage(3), 'paved');
  assert.strictEqual(api.roadStyleForStage(5), 'paved');
  assert.deepStrictEqual(api.buildingDimensions({ gridSize: 1 }, api.BUILDING_DEFS[13]), { w: 40, h: 40 });
  assert.strictEqual(api.buildingDrawDef({ gridSize: 2 }, api.BUILDING_DEFS[10]).w, 80);
  assert.strictEqual(api.buildingDrawDef({ gridSize: 2 }, api.BUILDING_DEFS[10]).h, 80);
  assert.strictEqual(api.buildingDrawDef({ gridSize: 0 }, api.BUILDING_DEFS[10]).w, 60);
  const groundSource = jsSource.slice(jsSource.indexOf('function drawBuildingGround'), jsSource.indexOf('function drawRoad'));
  assert(!groundSource.includes('hexA(color'), 'Gebäudeboden hat wieder eine Besitzerfarben-Kontur');
  assert(groundSource.includes("style === 'dirt' ? '#8d6e63'"), 'Deckender Weg-Boden fehlt');
  assert(groundSource.includes('ctx.fillRect(rect.x, rect.y, rect.w, rect.h)'), 'Boden füllt nicht den vollen Footprint');
  assert(!groundSource.includes('rgba(74,64,47,0.20)'), 'Alter Außenrahmen ist noch vorhanden');
  assert(!groundSource.includes('ctx.strokeRect'), 'Gebäudeboden hat noch eine Außenkontur');
  const wellSource = jsSource.slice(jsSource.indexOf('function drawWell'), jsSource.indexOf('function roadStyleForStage'));
  assert(!wellSource.includes('ctx.strokeStyle = color'), 'Brunnen hat noch eine Besitzerfarben-Kante');
  const roadSource = jsSource.slice(jsSource.indexOf('function drawRoad'), jsSource.indexOf('function drawPasture'));
  assert(!roadSource.includes('hexA(color'), 'Pflasterweg hat noch eine Besitzerfarben-Kante');
  assert.deepStrictEqual(api.buildingGroundRect({ x: 500, y: 500, gridSize: 2 }, api.BUILDING_DEFS[10]), { x: 460, y: 460, w: 80, h: 80 });
  assert.deepStrictEqual(api.buildingGroundRect({ x: 500, y: 500, gridSize: 0 }, api.BUILDING_DEFS[10]), { x: 470, y: 475, w: 60, h: 50 });
  const view = (stage) => ({ players: new Map([[1, { id: 1, stage, color: '#e74c3c' }]]) });
  for (const stage of [1, 2, 3]) {
    api.drawRoad({ id: 30, owner: 1, type: 11, x: 500, y: 500 }, api.BUILDING_DEFS[11], '#e74c3c', 1000, view(stage));
    api.drawBuildingGround({ id: 31, owner: 1, type: 10, x: 500, y: 500, gridSize: 2 }, api.BUILDING_DEFS[10], '#e74c3c', view(stage));
  }
  const beforeLineGround = ctx.calls;
  api.drawBuildingGround({ id: 32, owner: 1, type: 11, x: 500, y: 500, gridSize: 1 }, api.BUILDING_DEFS[11], '#e74c3c', view(3));
  assert.strictEqual(ctx.calls, beforeLineGround, 'Wege erhalten unnötig einen zusätzlichen Gebäudeboden');
  for (const [type, name] of [[20, 'drawPasture'], [13, 'drawApiary'], [15, 'drawPlaza'], [21, 'drawVegetableBed'], [22, 'drawFlowerBed']]) {
    api[name]({ id: 40 + type, owner: 1, type, x: 500, y: 500, upgraded: 1 }, api.BUILDING_DEFS[type], '#e74c3c', 1000, view(3));
  }
  assert(ctx.calls > 250, 'Neue Dorf- und Weggrafiken werden nicht vollständig gezeichnet');
  console.log('  ok - Wegstile und neue Dorfgrafiken laufen ohne ungültige Canvas-Koordinaten');
} catch (e) {
  failed = true;
  console.error('  FAIL - Dorf- und Weggrafiken: ' + e.message);
}

try {
  const start = jsSource.indexOf('function drawField');
  const end = jsSource.indexOf('function drawWindmill');
  const moves = [];
  const ctx = new Proxy({}, {
    get(target, property) {
      if (property in target) return target[property];
      return (...args) => {
        for (const arg of args) if (typeof arg === 'number') assert(Number.isFinite(arg), 'Ungültige Feldkoordinate');
        if (property === 'moveTo') moves.push(args);
      };
    },
    set(target, property, value) {
      target[property] = value;
      return true;
    },
  });
  const drawField = new Function('ctx', 'shade', jsSource.slice(start, end) + '\nreturn drawField;')(ctx, () => '#000000');
  drawField({ id: 1, x: 500, y: 500 }, { w: 80, h: 80 }, '#e74c3c', { resources: new Map([[1, { amount: 80, maxAmount: 80 }]]) });
  assert(moves.length >= 60, 'Getreide füllt nicht die volle 2×2-Feldfläche');
  assert(Math.max(...moves.map((point) => point[1])) >= 530, 'Getreide reicht nicht bis in den unteren Feldbereich');
  console.log('  ok - Getreide verteilt sich über die volle 2×2-Feldfläche');
} catch (e) {
  failed = true;
  console.error('  FAIL - Feldgrafik: ' + e.message);
}

try {
  const start = jsSource.indexOf('function drawAppleTree');
  const end = jsSource.indexOf('function drawWindmill');
  const apples = [];
  const ctx = new Proxy({}, {
    get(target, property) {
      if (property in target) return target[property];
      return (...args) => {
        for (const arg of args) if (typeof arg === 'number') assert(Number.isFinite(arg), 'Ungültige Obstbaum-Koordinate');
        if (property === 'arc' && target.fillStyle === '#e53935') apples.push(args);
      };
    },
    set(target, property, value) {
      target[property] = value;
      return true;
    },
  });
  const drawAppleTree = new Function('ctx', 'nodeRand', jsSource.slice(start, end) + '\nreturn drawAppleTree;')(ctx, (id, i) => ((id * 13 + i * 17) % 97) / 97);
  const view = (amount) => ({ resources: new Map([[2, { amount, maxAmount: 60 }]]) });
  drawAppleTree({ id: 2, x: 500, y: 500 }, { w: 40, h: 40 }, '#e74c3c', view(60));
  assert.strictEqual(apples.length, 8, 'Voller Obstbaum zeigt nicht alle Äpfel');
  apples.length = 0;
  drawAppleTree({ id: 2, x: 500, y: 500 }, { w: 40, h: 40 }, '#e74c3c', view(0));
  assert.strictEqual(apples.length, 0, 'Geenterter Obstbaum zeigt noch Äpfel');
  const resourceSource = jsSource.slice(jsSource.indexOf('function drawResources'), jsSource.indexOf('function drawBuildings'));
  assert(resourceSource.includes('BUILDING_DEFS[linked.type].foodField'), 'Verknüpfte Apfelvorräte werden doppelt gezeichnet');
  console.log('  ok - Obstbaum-Grafik zeigt die aktuelle Apfelmenge ohne ungültige Koordinaten');
} catch (e) {
  failed = true;
  console.error('  FAIL - Obstbaum-Grafik: ' + e.message);
}

try {
  const start = jsSource.indexOf('function drawHouse');
  const end = jsSource.indexOf('function drawTower');
  const rotations = [];
  const curves = [];
  let calls = 0;
  const ctx = new Proxy({}, {
    get(target, property) {
      if (property in target) return target[property];
      return (...args) => {
        calls++;
        for (const arg of args) if (typeof arg === 'number') assert(Number.isFinite(arg), 'Ungültige Hauskoordinate');
        if (property === 'rotate') rotations.push(args[0]);
        if (property === 'quadraticCurveTo') curves.push(args);
      };
    },
    set(target, property, value) {
      target[property] = value;
      return true;
    },
  });
  const api = new Function('ctx', 'hexA', jsSource.slice(start, end) + '\nreturn { drawHouse, drawHouseDetails };')(ctx, (color) => color);
  const house = { id: 3, x: 500, y: 500 };
  api.drawHouse(house, { w: 80, h: 80 }, '#e74c3c', '#795548');
  api.drawHouseDetails(house, { w: 80, h: 80 }, 1000);
  assert(calls > 40, 'Hausgrafik wird nicht vollständig gezeichnet');
  assert.strictEqual(curves.length, 0, 'Das verworfene runde Haus-Redesign ist noch aktiv');
  assert(!jsSource.slice(start, end).includes('roundedRectPath'), 'Die verworfene Rundungsfunktion ist noch vorhanden');
  assert.strictEqual(rotations.length, 1, 'Haus hat mehr als eine rotierende Wetterfahne');
  api.drawHouseDetails(house, { w: 80, h: 80 }, 2400);
  assert.strictEqual(rotations.length, 2);
  assert.notStrictEqual(rotations[0], rotations[1], 'Wetterfahne bewegt sich nicht');
  console.log('  ok - Hausgrafik ist auf den vorherigen Stand zurückgesetzt und behält genau eine Wetterfahne');
} catch (e) {
  failed = true;
  console.error('  FAIL - Hausgrafik: ' + e.message);
}

try {
  const start = jsSource.indexOf('function drawBuildGrid');
  const end = jsSource.indexOf('function drawPlacementGhost');
  const moves = [];
  const ctx = new Proxy({ calls: 0 }, {
    get(target, property) {
      if (property in target) return target[property];
      return (...args) => {
        for (const arg of args) if (typeof arg === 'number') assert(Number.isFinite(arg), 'Ungültige Rasterkoordinate');
        if (property === 'moveTo') moves.push(args);
        target.calls++;
      };
    },
    set(target, property, value) {
      target[property] = value;
      return true;
    },
  });
  const mode = { grid: true };
  const factory = new Function('ctx', 'placementMode', 'camera', 'viewW', 'viewH', jsSource.slice(start, end) + '\nreturn drawBuildGrid;');
  const drawBuildGrid = factory(ctx, mode, { x: 1000, y: 1000, zoom: 1 }, 800, 600);
  drawBuildGrid({ mapSize: 2800 });
  assert(ctx.calls > 20 && moves.some((args) => args[0] === 580), 'Sichtbarer Bau-Rasterbereich fehlt oder ist falsch ausgerichtet');
  const before = ctx.calls;
  const drawWithoutPlacement = factory(ctx, null, { x: 1000, y: 1000, zoom: 1 }, 800, 600);
  drawWithoutPlacement({ mapSize: 2800 });
  assert(ctx.calls > before, 'Raster fehlt außerhalb des Baumodus');
  console.log('  ok - 40er-Raster ist im Bau- und Normalmodus über dem sichtbaren Kartenbereich sichtbar');
} catch (e) {
  failed = true;
  console.error('  FAIL - Sichtbarer Bau-Rasterbereich: ' + e.message);
}

try {
  const defsStart = jsSource.indexOf('const UNIT_DEFS');
  const defsEnd = jsSource.indexOf('const INTERP_DELAY');
  const start = jsSource.indexOf('function drawPlacementGhost');
  const end = jsSource.indexOf('function drawDeployGhost');
  const fills = [];
  const strokes = [];
  const ctx = new Proxy({ calls: 0 }, {
    get(target, property) {
      if (property in target) return target[property];
      return (...args) => {
        for (const arg of args) if (typeof arg === 'number') assert(Number.isFinite(arg), 'Ungültige Vorschau-Koordinate');
        if (property === 'fillRect') fills.push(args);
        if (property === 'strokeRect') strokes.push(args);
        target.calls++;
      };
    },
    set(target, property, value) {
      target[property] = value;
      return true;
    },
  });
  const mode = { type: 10, grid: true, drag: null };
  const factory = new Function(
    'ctx',
    'placementMode',
    'mousePos',
    'curSnap',
    'screenToWorld',
    'placementValid',
    'isLineBuildType',
    jsSource.slice(defsStart, defsEnd) + jsSource.slice(start, end) + '\nreturn drawPlacementGhost;'
  );
  const drawPlacementGhost = factory(ctx, mode, { x: 0, y: 0 }, {}, () => ({ x: 1000, y: 1000 }), () => true, () => false);
  drawPlacementGhost();
  assert.strictEqual(fills.length, 4, '2×2-Vorschau besteht nicht aus vier Einzelkästchen');
  assert.strictEqual(strokes.length, 5, 'Vorschau-Kästchen oder Außenrand fehlen');
  assert(fills.every((args) => args[2] === 40 && args[3] === 40), 'Vorschau-Kästchen sind kleiner als das 40er-Raster');
  assert(strokes.slice(0, 4).every((args) => args[2] === 39 && args[3] === 39), 'Vorschau-Zellrändern fehlt die volle Rastergröße');
  fills.length = 0;
  strokes.length = 0;
  mode.type = 13;
  drawPlacementGhost();
  assert.strictEqual(fills.length, 1, 'Bienenstock passt nicht in ein 1×1-Kästchen');
  assert.strictEqual(fills[0][2], 40);
  assert.strictEqual(fills[0][3], 40);
  assert.strictEqual(strokes.length, 2, 'Bienenstock-Vorschau oder Außenrand fehlt');
  fills.length = 0;
  strokes.length = 0;
  mode.type = 20;
  drawPlacementGhost();
  assert.strictEqual(fills.length, 9, '3×3-Vorschau besteht nicht aus neun vollen Kästchen');
  assert(fills.every((args) => args[2] === 40 && args[3] === 40));
  mode.type = 10;
  mode.grid = false;
  fills.length = 0;
  strokes.length = 0;
  drawPlacementGhost();
  assert.strictEqual(fills.length, 4, 'Alter Freiraum-Modus umgeht die Rasterpflicht');
  assert.strictEqual(strokes.length, 5, 'Rastervorschau fehlt bei altem grid=false');
  assert(fills.every((args) => args[2] === 40 && args[3] === 40));
  console.log('  ok - Volle 40er-Vorschau für 1×1, 2×2 und 3×3 inklusive Bienenstock; kein Freiraum-Modus mehr');
} catch (e) {
  failed = true;
  console.error('  FAIL - Raster-Vorschau: ' + e.message);
}

const fnStart = jsSource.indexOf('function decodeSnapshot');
const fnEnd = jsSource.indexOf('function onState');
if (fnStart < 0 || fnEnd < 0) {
  failed = true;
  console.error('  FAIL - decodeSnapshot im Client nicht auffindbar');
} else {
  try {
    const defsStart = jsSource.indexOf('const UNIT_DEFS');
    const defsEnd = jsSource.indexOf('const INTERP_DELAY');
    const decodeSnapshot = new Function(jsSource.slice(defsStart, defsEnd) + jsSource.slice(fnStart, fnEnd) + '\nreturn decodeSnapshot;')();
    const sample = {
      tick: 1,
      phase: 'playing',
      friendly: true,
      friendlyMode: true,
      attackMode: false,
      fogLifted: false,
      modeVote: { action: 'attack', initiator: 1, yes: [1], no: [], required: [1, 2] },
      mapSize: 2800,
      winner: null,
      endReason: '🏁 Testende',
      players: [
        { id: 1, name: 'A', color: '#ffffff', wood: 5, food: 6, gold: 7, stone: 8, iron: 9, stage: 2, gatePolicy: 'closed', specialization: 'defense', specializationLevel: 2, allianceId: 2, allianceName: 'B', alive: true, connected: true, upgrades: { tools: false, armor: false, weapons: true } },
        { id: 2, name: 'B', color: '#000000', allianceId: 1, allianceName: 'A', alive: true, connected: true },
      ],
      units: [[1, 1, 0, 100, 100, 50, -1, 0, 0, 50, 0, 0, 0, 0], [2, 1, 5, 140, 140, 220, -1, 0, 0, 220, 3, 2, 0, 0], [3, 1, 6, 160, 160, 90, -1, 0, 0, 90, 0, 0, 0, 0], [4, 1, 7, 180, 180, 80, -1, 0, 0, 80, 0, 0, 0, 1], [5, 1, 4, 200, 200, 150, -1, 0, 0, 150, 0, 2, 0, 0], [6, 1, 8, 220, 220, 70, -1, 0, 0, 70, 0, 0, 1, 0], [7, 1, 9, 240, 240, 125, -1, 0, 0, 125, 0, 0, 0, 0], [8, 1, 10, 260, 260, 170, -1, 0, 0, 170, 0, 0, 0, 0]],
      bombards: [[5, 500, 600, 55]],
      buildings: [
        [10, 1, 0, 400, 400, 1500, 1500, -1, [], null, 1, 3],
        [11, 1, 1, 500, 500, 175, 700, 40, [[1, 50]], null],
        [12, 1, 2, 600, 600, 350, 350, -1, [], null],
        [13, 1, 6, 700, 700, 500, 500, -1, [], null],
        [14, 1, 7, 800, 800, 650, 650, -1, [], null],
        [15, 1, 23, 900, 900, 160, 160, -1, [], null, 0, 1],
      ],
      resources: [[20, 0, 300, 300, 120, 120], [21, 3, 350, 350, 150, 150], [22, 4, 400, 400, 180, 180], [23, 5, 450, 450, 300, 300], [24, 7, 900, 900, 60, 60]],
      treasures: [[30, 0, 500, 500], [31, 1, 600, 600]],
      fog: { cell: 70, cols: 2, rows: 2, data: [2, 1, 0, 2] },
    };
    const snap = decodeSnapshot(sample);
    const done = snap.buildings.get(10);
    const site = snap.buildings.get(11);
    if (done.complete !== true) {
      throw new Error('fertiges Gebaeude muss complete=true haben (Regression: Ausbilden-Buttons waren dauerhaft deaktiviert)');
    }
    if (done.upgraded !== 1 || done.gridSize !== 3 || snap.friendly !== true) {
      throw new Error('Gebäude-Ausbau, Rastergröße oder freundlicher Modus wurde nicht dekodiert');
    }
    if (site.complete !== false || site.progress !== 40) {
      throw new Error('Baustelle muss complete=false mit progress=40 haben');
    }
    if (snap.units.get(1).type !== 0 || snap.players.get(1).wood !== 5) {
      throw new Error('Einheiten-/Spieler-Dekodierung fehlerhaft');
    }
    if (snap.players.get(1).specialization !== 'defense' || snap.players.get(1).specializationLevel !== 2 || snap.players.get(1).allianceName !== 'B' || snap.players.get(2).allianceId !== 1) {
      throw new Error('Spielstil-/Bündnis-Dekodierung fehlerhaft');
    }
    if (snap.buildings.get(12).complete !== true) {
      throw new Error('Mauer-Dekodierung fehlerhaft');
    }
    if (snap.resources.get(21).type !== 3 || snap.players.get(1).stone !== 8) {
      throw new Error('Stein-Dekodierung fehlerhaft');
    }
    if (snap.resources.get(22).type !== 4 || snap.resources.get(23).type !== 5 || snap.players.get(1).iron !== 9) {
      throw new Error('Eisen-/Wald-Dekodierung fehlerhaft');
    }
    if (!snap.fog || !(snap.fog.data instanceof Uint8Array) || snap.fog.data[0] !== 2 || snap.fog.data[2] !== 0) {
      throw new Error('Nebel-Dekodierung fehlerhaft');
    }
    if (snap.units.get(2).type !== 5 || snap.buildings.get(13).type !== 6 || snap.players.get(1).stage !== 2 || snap.endReason !== '🏁 Testende') {
      throw new Error('Rammbock-/Silo-/Stufen-Dekodierung fehlerhaft');
    }
    if (snap.units.get(3).type !== 6 || snap.units.get(4).type !== 7) {
      throw new Error('Berittener-Bogenschütze-/Lanzenträger-Dekodierung fehlerhaft');
    }
    if (snap.units.get(6).type !== 8 || snap.units.get(6).hidden !== 1 || snap.units.get(1).hidden !== 0) {
      throw new Error('Ninja-/Tarnungs-Dekodierung fehlerhaft');
    }
    if (snap.buildings.get(14).type !== 7 || snap.buildings.get(14).maxHp !== 650) {
      throw new Error('Turm-Dekodierung fehlerhaft');
    }
    if (snap.buildings.get(15).type !== 23 || snap.resources.get(24).type !== 7) {
      throw new Error('Obstbaum-/Apfel-Dekodierung fehlerhaft');
    }
    if (snap.units.get(2).maxHp !== 220 || snap.units.get(2).armorLevel !== 3 || snap.units.get(2).damageLevel !== 2) {
      throw new Error('Einzelupgrade-Dekodierung fehlerhaft');
    }
    if (snap.units.get(5).damageLevel !== 2 || !snap.bombards.get(5) || snap.bombards.get(5).x !== 500 || snap.bombards.get(5).radius !== 55) {
      throw new Error('Beschusskreis-Dekodierung fehlerhaft');
    }
    if (snap.units.get(4).shieldLevel !== 1 || snap.units.get(7).type !== 9 || snap.units.get(8).type !== 10) {
      throw new Error('Schild- oder neue Einheiten-Dekodierung fehlerhaft');
    }
    if (!snap.friendlyMode || snap.attackMode || snap.fogLifted || snap.modeVote.action !== 'attack' || snap.players.get(1).gatePolicy !== 'closed') {
      throw new Error('Modus-, Abstimmungs- oder Tor-Dekodierung fehlerhaft');
    }
    if (snap.treasures.get(30).kind !== 'resource' || snap.treasures.get(31).kind !== 'decoration') {
      throw new Error('Schatz-Dekodierung fehlerhaft');
    }
    console.log('  ok - Snapshot-Dekodierung: Gebäude, Einheiten, Schilde, Modi, Tore, Schätze und Nebel korrekt');
  } catch (e) {
    failed = true;
    console.error('  FAIL - Snapshot-Dekodierung: ' + e.message);
  }
}

try {
  const start = jsSource.indexOf('function clickSelect');
  const end = jsSource.indexOf('function boxSelect');
  const factory = new Function(
    'addSelectMode',
    'hitTest',
    'selectedUnits',
    'selectedBuilding',
    'myId',
    'expandBottombarForSelection',
    'updateButtons',
    'updateSelInfo',
    jsSource.slice(start, end) + '\nreturn { clickSelect, selected: () => selectedUnits };'
  );
  let expanded = false;
  const selection = factory(
    true,
    () => ({ kind: 'unit', entity: { id: 2, owner: 1 } }),
    new Set([1]),
    null,
    1,
    () => { expanded = true; },
    () => {},
    () => {}
  );
  selection.clickSelect({ x: 10, y: 10 }, false);
  assert(selection.selected().has(1) && selection.selected().has(2), '➕ hat die bisherige Auswahl verworfen');
  assert(expanded, 'Befehlsfeld wurde bei Auswahl nicht wieder geöffnet');
  console.log('  ok - ➕-Auswahl erweitert die Auswahl und öffnet das Befehlsfeld');
} catch (e) {
  failed = true;
  console.error('  FAIL - ➕-Auswahl: ' + e.message);
}

try {
  const start = jsSource.indexOf('function keepBottombarInViewport');
  const end = jsSource.indexOf('function updateTopbar');
  const factory = new Function('document', 'window', 'bottombarDrag', 'selectedUnits', 'selectedBuilding', jsSource.slice(start, end) + '\nreturn { initBottombarToggle };');
  const makeClassList = () => {
    const classes = new Set();
    return {
      contains: (name) => classes.has(name),
      toggle: (name, force) => {
        if (force) classes.add(name);
        else classes.delete(name);
      },
    };
  };
  const bar = {
    style: {},
    dataset: {},
    offsetWidth: 600,
    offsetHeight: 100,
    classList: makeClassList(),
    getBoundingClientRect: () => ({ left: 100, top: 300, width: 600, height: 100 }),
  };
  const toggle = {
    handlers: {},
    textContent: '',
    addEventListener(name, fn) { this.handlers[name] = fn; },
    setPointerCapture() {},
    setAttribute() {},
  };
  const document = {
    body: { classList: makeClassList() },
    getElementById: (id) => id === 'bottombar' ? bar : toggle,
  };
  const window = { innerWidth: 1000, innerHeight: 800 };
  const api = factory(document, window, null, new Set(), null);
  api.initBottombarToggle();
  const event = (x, y) => ({ clientX: x, clientY: y, pointerId: 1, preventDefault() {} });
  toggle.handlers.pointerdown(event(200, 300));
  toggle.handlers.pointermove(event(300, 350));
  toggle.handlers.pointerup(event(300, 350));
  assert.strictEqual(bar.style.left, '200px', 'Befehlsfeld wurde horizontal nicht verschoben');
  assert.strictEqual(bar.style.top, '350px', 'Befehlsfeld wurde vertikal nicht verschoben');
  assert.strictEqual(bar.dataset.moved, 'true');
  assert.strictEqual(bar.classList.contains('collapsed'), false, 'Ziehen hat das Feld unerwartet eingeklappt');
  toggle.handlers.pointerdown(event(300, 350));
  toggle.handlers.pointerup(event(300, 350));
  assert.strictEqual(bar.classList.contains('collapsed'), true, 'Antippen klappt das Feld nicht mehr ein');
  toggle.handlers.pointerdown(event(300, 350));
  toggle.handlers.pointerup(event(300, 350));
  assert.strictEqual(bar.classList.contains('collapsed'), false, 'Erneutes Antippen öffnet das Feld nicht');
  console.log('  ok - Befehlsfeld lässt sich verschieben und per Griff ein-/ausklappen');
} catch (e) {
  failed = true;
  console.error('  FAIL - Befehlsfeld verschieben: ' + e.message);
}

try {
  const start = jsSource.indexOf('function issueRightClick');
  const end = jsSource.indexOf('function anyVillagerSelected');
  const factory = new Function(
    'curSnap',
    'gameScreen',
    'me',
    'selectedUnits',
    'selectedBuilding',
    'hitTest',
    'formationMode',
    'setFormationMode',
    'barrageMode',
    'setBarrageMode',
    'send',
    'pingAt',
    'sound',
    'myId',
    'deployMode',
    jsSource.slice(jsSource.indexOf('const UNIT_DEFS'), jsSource.indexOf('const INTERP_DELAY')) + jsSource.slice(start, end) + '\nreturn issueRightClick;'
  );
  const sent = [];
  const issue = factory(
    { units: new Map([[1, { id: 1, owner: 1, type: 4 }]]) },
    'playing',
    () => ({ alive: true }),
    new Set([1]),
    null,
    () => null,
    null,
    () => {},
    true,
    () => {},
    (msg) => sent.push(msg),
    () => {},
    { click() {}, place() {} },
    1,
    null
  );
  issue({ x: 500, y: 600 });
  assert.strictEqual(sent.length, 1);
  assert.strictEqual(sent[0].c.t, 'bombard');
  assert.strictEqual(sent[0].c.x, 500);
  assert.strictEqual(sent[0].c.y, 600);
  assert.deepStrictEqual(sent[0].c.ids, [1]);
  console.log('  ok - 🎯 sendet Flächenbeschuss auf den gewählten Kartenpunkt');
} catch (e) {
  failed = true;
  console.error('  FAIL - Katapult-Zielbefehl: ' + e.message);
}

try {
  const start = jsSource.indexOf('function issueRightClick');
  const end = jsSource.indexOf('function anyVillagerSelected');
  const factory = new Function('curSnap', 'gameScreen', 'me', 'selectedUnits', 'selectedBuilding', 'hitTest', 'formationMode', 'setFormationMode', 'barrageMode', 'setBarrageMode', 'send', 'pingAt', 'sound', 'myId', 'deployMode', jsSource.slice(jsSource.indexOf('const UNIT_DEFS'), jsSource.indexOf('const INTERP_DELAY')) + jsSource.slice(start, end) + '\nreturn issueRightClick;');
  const sent = [];
  let cleared = 'nicht aufgerufen';
  const issue = factory(
    { units: new Map([[1, { id: 1, owner: 1, type: 1, x: 100, y: 100 }], [2, { id: 2, owner: 1, type: 1, x: 200, y: 100 }], [3, { id: 3, owner: 1, type: 1, x: 300, y: 100 }]]) },
    'playing',
    () => ({ alive: true }),
    new Set([1, 2, 3]),
    null,
    () => null,
    'line',
    (mode) => { cleared = mode; },
    false,
    () => {},
    (msg) => sent.push(msg),
    () => {},
    { click() {} },
    1,
    null
  );
  issue({ x: 500, y: 600 });
  assert.strictEqual(sent.length, 1);
  assert.strictEqual(sent[0].c.t, 'move');
  assert.strictEqual(sent[0].c.formation, 'line');
  assert.strictEqual(sent[0].c.dirX, 300);
  assert.strictEqual(sent[0].c.dirY, 500);
  assert.strictEqual(cleared, null);
  console.log('  ok - Formationsklick sendet Art und Blickrichtung');
} catch (e) {
  failed = true;
  console.error('  FAIL - Formationsklick: ' + e.message);
}

try {
  const start = jsSource.indexOf('function issueRightClick');
  const end = jsSource.indexOf('function anyVillagerSelected');
  const factory = new Function('curSnap', 'gameScreen', 'me', 'selectedUnits', 'selectedBuilding', 'hitTest', 'formationMode', 'setFormationMode', 'barrageMode', 'setBarrageMode', 'send', 'pingAt', 'sound', 'myId', 'deployMode', jsSource.slice(jsSource.indexOf('const UNIT_DEFS'), jsSource.indexOf('const INTERP_DELAY')) + jsSource.slice(start, end) + '\nreturn issueRightClick;');
  const sent = [];
  const field = { id: 99, owner: 1, type: 8, complete: true, progress: -1 };
  const appletree = { id: 100, owner: 1, type: 23, complete: true, progress: -1 };
  let target = field;
  const issue = factory(
    { units: new Map([[1, { id: 1, owner: 1, type: 0 }], [2, { id: 2, owner: 1, type: 1 }]]), buildings: new Map() },
    'playing',
    () => ({ alive: true }),
    new Set([1, 2]),
    null,
    () => ({ kind: 'building', entity: target }),
    null,
    () => {},
    false,
    () => {},
    (msg) => sent.push(msg),
    () => {},
    { click() {} },
    1,
    null
  );
  issue({ x: 500, y: 600 });
  assert.strictEqual(sent.length, 1);
  assert.strictEqual(sent[0].c.t, 'gather');
  assert.strictEqual(sent[0].c.resourceId, 99);
  assert.deepStrictEqual(sent[0].c.ids, [1], 'Feld-Befehl muss nur Dorfbewohner schicken');
  target = appletree;
  issue({ x: 500, y: 600 });
  assert.strictEqual(sent.length, 2);
  assert.strictEqual(sent[1].c.t, 'gather');
  assert.strictEqual(sent[1].c.resourceId, 100);
  assert.deepStrictEqual(sent[1].c.ids, [1], 'Obstbaum-Befehl muss nur Dorfbewohner schicken');
  console.log('  ok - Rechtsklick auf Feld und Obstbaum schickt nur Dorfbewohner zur Ernte');
} catch (e) {
  failed = true;
  console.error('  FAIL - Feld-Befehl: ' + e.message);
}

try {
  const defsStart = jsSource.indexOf('const UNIT_DEFS');
  const defsEnd = jsSource.indexOf('const INTERP_DELAY');
  const start = jsSource.indexOf('function specializationForPlayer');
  const end = jsSource.indexOf('function addBaseDevelopmentButtons');
  const factory = new Function('document', 'send', 'sound', 'overlayEl', 'me', jsSource.slice(defsStart, defsEnd) + jsSource.slice(start, end) + '\nreturn { addSpecializationButtons, showSpecializationChoicePopup };');
  const sent = [];
  const choiceButtons = [];
  const overlay = {
    classList: { add() {}, remove() {} },
    innerHTML: '',
    querySelectorAll: (selector) => {
      if (selector !== '[data-specialization-choice]') return [];
      const keys = [...overlay.innerHTML.matchAll(/data-specialization-choice="([^"]+)"/g)].map((match) => match[1]);
      return keys.map((key) => {
        const btn = { dataset: { specializationChoice: key } };
        choiceButtons.push(btn);
        return btn;
      });
    },
  };
  const document = { createElement: () => ({ dataset: {} }), getElementById: () => ({}) };
  const api = factory(document, (msg) => sent.push(msg), { ready() {} }, overlay, () => null);
  const buttons = [];
  api.addSpecializationButtons({ appendChild: (btn) => buttons.push(btn) }, { stage: 2, alive: true, specialization: null });
  const open = buttons.find((btn) => btn.dataset.specializationOpen);
  assert(open, 'Button zum Öffnen des Spielstil-Pop-ups fehlt');
  assert(buttons[0].textContent.includes('Stufe 4'), 'Hinweis auf die spätere Verbesserung fehlt');
  api.showSpecializationChoicePopup({ stage: 2, alive: true, specialization: null });
  assert.strictEqual(choiceButtons.length, 3, 'Pop-up bietet nicht genau drei Spielstile');
  assert(overlay.innerHTML.includes('einmal kostenlos'), 'Kindgerechter Hinweis zum Spielstil fehlt');
  const attack = choiceButtons.find((btn) => btn.dataset.specializationChoice === 'attack');
  attack.onclick();
  assert.strictEqual(sent[0].c.t, 'specialize');
  assert.strictEqual(sent[0].c.key, 'attack');
  const status = [];
  api.addSpecializationButtons({ appendChild: (btn) => status.push(btn) }, { stage: 4, alive: true, specialization: 'attack', specializationLevel: 2 });
  assert.strictEqual(status.length, 1, 'Nach der Wahl sollten nur noch Statusinformationen erscheinen');
  assert(status[0].textContent.includes('Stufe 2'), 'Verbesserter Spielstil wird nicht angezeigt');
  const late = [];
  api.addSpecializationButtons({ appendChild: (btn) => late.push(btn) }, { stage: 4, alive: true, specialization: null });
  assert(late[0].textContent.includes('direkt'), 'Späte Wahl erklärt die sofortige Stufe II nicht');
  choiceButtons.length = 0;
  api.showSpecializationChoicePopup({ stage: 4, alive: true, specialization: null });
  assert(overlay.innerHTML.includes('+35 % Schaden'), 'Späte Wahl zeigt noch die alten Stufe-I-Werte');
  console.log('  ok - Spielstil-Pop-up mit drei Auswahlmöglichkeiten, korrekter Spätwahl und Statusanzeige');
} catch (e) {
  failed = true;
  console.error('  FAIL - Spielstil-Pop-up: ' + e.message);
}

try {
  const defsStart = jsSource.indexOf('const UNIT_DEFS');
  const defsEnd = jsSource.indexOf('const INTERP_DELAY');
  const start = jsSource.indexOf('function isLineBuildType');
  const end = jsSource.indexOf('function cancelPlacement');
  const factory = new Function('placementMode', 'selectedUnits', 'curSnap', 'myId', 'placementValid', 'canAfford', 'costHtml', 'document', 'send', 'sound', 'showError', 'cancelPlacement', jsSource.slice(defsStart, defsEnd) + jsSource.slice(start, end) + '\nreturn { lineBuildPoints, beginLinePlacement, updateLinePlacement, finishLinePlacement };');
  const mode = { type: 11, drag: null };
  const sent = [];
  const errors = [];
  let cancelled = 0;
  const element = () => ({ innerHTML: '', style: {} });
  const api = factory(
    mode,
    new Set([1]),
    { units: new Map([[1, { id: 1, type: 0, owner: 1 }]]) },
    1,
    () => true,
    () => true,
    (cost) => JSON.stringify(cost),
    { getElementById: element },
    (msg) => sent.push(msg),
    { place() {} },
    (msg) => errors.push(msg),
    () => { cancelled++; }
  );
  assert.deepStrictEqual(api.lineBuildPoints({ x: 0, y: 0 }, { x: 80, y: 80 }), [{ x: 0, y: 0 }, { x: 40, y: 40 }, { x: 80, y: 80 }]);
  api.beginLinePlacement({ x: 1000, y: 1000 });
  api.updateLinePlacement({ x: 1080, y: 1000 });
  assert.strictEqual(mode.drag.points.length, 3);
  api.finishLinePlacement();
  assert.strictEqual(sent.length, 1);
  assert.strictEqual(sent[0].c.t, 'buildMany');
  assert.strictEqual(sent[0].c.buildingType, 'road');
  assert.strictEqual(sent[0].c.points.length, 3);
  assert.deepStrictEqual(sent[0].c.ids, [1]);
  assert.strictEqual(cancelled, 0, 'Baumodus wurde nach der Strecke beendet');
  assert.strictEqual(mode.drag, null, 'Abgeschlossene Ziehbewegung wurde nicht zurückgesetzt');
  api.beginLinePlacement({ x: 1200, y: 1000 });
  api.updateLinePlacement({ x: 1240, y: 1000 });
  api.finishLinePlacement();
  assert.strictEqual(sent.length, 2, 'Nächste Strecke konnte nicht direkt gebaut werden');
  assert.strictEqual(sent[1].c.points.length, 2);
  assert.strictEqual(cancelled, 0);
  assert.strictEqual(errors.length, 0);
  console.log('  ok - Drag-Strecken bleiben aktiv und senden geprüfte buildMany-Gesamtaufträge');
} catch (e) {
  failed = true;
  console.error('  FAIL - Drag-Strecke: ' + e.message);
}

try {
  const start = jsSource.indexOf('function addRepairButton');
  const end = jsSource.indexOf('function addDemolishButton');
  const factory = new Function('document', 'send', 'sound', jsSource.slice(start, end) + '\nreturn addRepairButton;');
  const sent = [];
  let button = null;
  const addRepairButton = factory({ createElement: () => ({}) }, (msg) => sent.push(msg), { click() {} });
  addRepairButton({ appendChild: (btn) => { button = btn; } }, { id: 7, complete: true, hp: 50, maxHp: 100 });
  assert(button && button.innerHTML.includes('Reparieren'), 'Reparatur-Button fehlt');
  button.onclick();
  assert.strictEqual(sent[0].c.t, 'repair');
  assert.strictEqual(sent[0].c.buildingId, 7);
  assert.deepStrictEqual(sent[0].c.ids, []);
  console.log('  ok - Reparatur-Button sendet Reparatur für das ausgewählte Gebäude');
} catch (e) {
  failed = true;
  console.error('  FAIL - Reparatur-Button: ' + e.message);
}

try {
  const defsStart = jsSource.indexOf('const UNIT_DEFS');
  const defsEnd = jsSource.indexOf('const INTERP_DELAY');
  const start = jsSource.indexOf('function addBuildingUpgradeButton');
  const end = jsSource.indexOf('function addRepairButton');
  const factory = new Function('me', 'canAfford', 'costHtml', 'document', 'send', 'sound', jsSource.slice(defsStart, defsEnd) + jsSource.slice(start, end) + '\nreturn addBuildingUpgradeButton;');
  const sent = [];
  let button = null;
  const addBuildingUpgradeButton = factory(() => ({ stage: 3, alive: true }), () => true, () => '', { createElement: () => ({ dataset: {} }) }, (msg) => sent.push(msg), { ready() {} });
  addBuildingUpgradeButton({ appendChild: (btn) => { button = btn; } }, { id: 7, complete: true, upgraded: 0 }, { key: 'smithy' });
  assert(button && button.innerHTML.includes('Härterer Stahl'), 'Schmiede-Ausbau fehlt');
  button.onclick();
  assert.strictEqual(sent[0].c.t, 'upgradeBuilding');
  assert.strictEqual(sent[0].c.buildingId, 7);
  console.log('  ok - Gebäude-Ausbau sendet upgradeBuilding für das ausgewählte Gebäude');
} catch (e) {
  failed = true;
  console.error('  FAIL - Gebäude-Ausbau: ' + e.message);
}

try {
  const defsStart = jsSource.indexOf('const UNIT_DEFS');
  const defsEnd = jsSource.indexOf('const INTERP_DELAY');
  const start = jsSource.indexOf('function showBuildMenu');
  const end = jsSource.indexOf('function addBuildMenuButton');
  const factory = new Function(
    'overlayEl',
    'anyVillagerSelected',
    'me',
    'canAfford',
    'costHtml',
    'document',
    'startPlacement',
    'sound',
    'showError',
    'recentBuildTypes',
    jsSource.slice(defsStart, defsEnd) + jsSource.slice(start, end) + '\nreturn showBuildMenu;'
  );
  const overlay = { classList: { add() {}, remove() {} }, innerHTML: '', querySelectorAll: () => [] };
  const showBuildMenu = factory(
    overlay,
    () => true,
    () => ({ stage: 3, alive: true }),
    () => true,
    () => '',
    { getElementById: () => ({}) },
    () => {},
    { click() {} },
    () => {},
    [23, 8]
  );
  showBuildMenu();
  assert.strictEqual((overlay.innerHTML.match(/data-build=/g) || []).length, 26);
  assert(overlay.innerHTML.indexOf('data-build="23"') < overlay.innerHTML.indexOf('data-build="8"'), 'Zuletzt verwendete Gebäude stehen nicht vorn');
  assert(overlay.innerHTML.indexOf('data-build="23"') < overlay.innerHTML.indexOf('data-build="1"'), 'Obstbaum wurde nicht als zuletzt verwendet nach vorn sortiert');
  for (const name of ['Kaserne', 'Mauer', 'Weg', 'Tor', 'Stall', 'Bogenschützenhalle', 'Werkstatt', 'Silo', 'Turm', 'Feld', 'Windmühle', 'Haus', 'Brunnen', 'Bienenstock', 'Aussichtsturm', 'Dorfplatz', 'Schmiede', 'Sägewerk', 'Mine', 'Schafweide', 'Gemüsebeet', 'Blumenbeet', 'Obstbaum', 'Hecke', 'Blumenbogen', 'Denkmal']) {
    assert(overlay.innerHTML.includes(name), 'Gebäude fehlt im Menü: ' + name);
  }
  assert(overlay.innerHTML.includes('automatische Pfeilabwehr'), 'Turm-Funktion fehlt im Baumenü');
  assert(overlay.innerHTML.includes('dauerhafte Nahrung'), 'Feld-Funktion fehlt im Baumenü');
  assert(overlay.innerHTML.includes('+50 % Feld-Ernte'), 'Windmühlen-Funktion fehlt im Baumenü');
  assert(overlay.innerHTML.includes('+5 Einheitenlimit'), 'Haus-Funktion fehlt im Baumenü');
  assert(overlay.innerHTML.includes('erneuerbare Äpfel'), 'Obstbaum-Funktion fehlt im Baumenü');
  console.log('  ok - Gebäude-Menü enthält alle 26 Bauoptionen und sortiert zuletzt Verwendetes nach vorn');
} catch (e) {
  failed = true;
  console.error('  FAIL - Gebäude-Menü: ' + e.message);
}

try {
  const defsStart = jsSource.indexOf('const UNIT_DEFS');
  const defsEnd = jsSource.indexOf('const INTERP_DELAY');
  const start = jsSource.indexOf('function placementValid');
  const end = jsSource.indexOf('function tryPlaceAt');
  const factory = new Function('curSnap', jsSource.slice(defsStart, defsEnd) + jsSource.slice(start, end) + '\nreturn placementValid;');
  const snap = {
    mapSize: 2800,
    buildings: new Map([[1, { type: 2, x: 1400, y: 1400 }]]),
    resources: new Map(),
  };
  const placementValid = factory(snap);
  assert.strictEqual(placementValid(1440, 1400, 5), true, 'bündiges Tor wurde clientseitig abgelehnt');
  assert.strictEqual(placementValid(1430, 1400, 5), false, 'überlappendes Tor wurde clientseitig akzeptiert');
  console.log('  ok - Tor kann clientseitig bündig an eine Mauer gesetzt werden');
} catch (e) {
  failed = true;
  console.error('  FAIL - Bündige Tor-Platzierung: ' + e.message);
}

try {
  const defsStart = jsSource.indexOf('const UNIT_DEFS');
  const defsEnd = jsSource.indexOf('const INTERP_DELAY');
  const start = jsSource.indexOf('function placementValid');
  const end = jsSource.indexOf('function tryPlaceAt');
  const factory = new Function('curSnap', jsSource.slice(defsStart, defsEnd) + jsSource.slice(start, end) + '\nreturn { placementValid, snapPlacementPoint, placementFootprint, buildingGridSize };');
  const empty = { mapSize: 2800, buildings: new Map(), resources: new Map() };
  const api = factory(empty);
  assert.deepStrictEqual(api.snapPlacementPoint({ x: 1000, y: 1000 }, 10, true), { x: 1020, y: 1020 });
  assert.deepStrictEqual(api.snapPlacementPoint({ x: 1000, y: 1000 }, 11, true), { x: 1000, y: 1000 });
  assert.deepStrictEqual(api.placementFootprint(10, true), { w: 80, h: 80 });
  assert.deepStrictEqual(api.placementFootprint(20, true), { w: 120, h: 120 });
  assert.strictEqual(api.placementValid(1020, 1020, 10, false, true), true);
  assert.strictEqual(api.placementValid(1000, 1020, 10, false, true), false, 'Fehlausrichtung wurde clientseitig akzeptiert');
  assert.deepStrictEqual(api.snapPlacementPoint({ x: 1000, y: 1000 }, 10, false), { x: 1020, y: 1020 });
  assert.deepStrictEqual(api.placementFootprint(10, false), { w: 80, h: 80 });
  assert.strictEqual(api.placementValid(1020, 1020, 10, false, false), true, 'Rasterpflicht hängt noch am alten grid-Flag');
  assert.strictEqual(api.placementValid(1000, 1000, 10, false, false), false, 'Freiraum-Modus ist noch aktiv');
  const occupied = factory({ mapSize: 2800, buildings: new Map([[1, { type: 10, x: 1020, y: 1020, gridSize: 2 }]]), resources: new Map() });
  assert.strictEqual(occupied.placementValid(1100, 1020, 10, false, true), true, 'Bündige Raster-Nachbarschaft wurde abgelehnt');
  assert.strictEqual(occupied.placementValid(1060, 1020, 10, false, true), false, 'Raster-Überlappung wurde akzeptiert');
  const orchard = factory({
    mapSize: 2800,
    buildings: new Map([[1, { type: 23, x: 1000, y: 1000, gridSize: 1 }]]),
    resources: new Map([[1, { id: 1, type: 7, x: 1000, y: 1000 }]]),
  });
  assert.strictEqual(orchard.placementValid(1040, 1000, 23, false, true), true, 'Obstbaum-Nachbar wurde durch den verknüpften Apfelvorrat blockiert');
  assert.strictEqual(orchard.placementValid(1000, 1000, 23, false, true), false, 'Obstbaum-Überlappung wurde akzeptiert');
  console.log('  ok - Client-Raster mit 40er-Snap, gemischten Footprints und bündiger Nachbarschaft auch bei Obstbäumen');
} catch (e) {
  failed = true;
  console.error('  FAIL - Client-Bauraster: ' + e.message);
}

try {
  const defsStart = jsSource.indexOf('const UNIT_DEFS');
  const defsEnd = jsSource.indexOf('const INTERP_DELAY');
  const defs = jsSource.slice(defsStart, defsEnd);
  const game = Game.createGame({ ...CONFIG, mapSize: 2800, fogEnabled: false });
  const join = Game.joinGame(game, 'P1');
  const player = join.player;
  game.phase = 'playing';
  player.stage = 5;
  for (const key of ['wood', 'food', 'gold', 'stone', 'iron']) player[key] = 10000;
  const builder = Game.createUnit(game, player.id, 'villager', 900.25, 900.25);
  const building = Game.createBuilding(game, player.id, 'house', 500.25, 500.25, true, 2);
  const resourceDef = CONFIG.resourceTypes.tree;
  const resource = { id: game.nextId++, type: 'tree', x: 1079.6, y: 1020, radius: resourceDef.radius, amount: 240, maxAmount: 240, yields: 'wood' };
  game.resources.set(resource.id, resource);
  const raw = Game.buildSnapshot(game, player.id);
  assert.strictEqual(raw.units.find((u) => u[0] === builder.id)[3], 900.25, 'Einheitenpositionen werden noch gerundet');
  assert.strictEqual(raw.buildings.find((b) => b[0] === building.id)[3], 500.25, 'Gebäudepositionen werden noch gerundet');
  assert.strictEqual(raw.resources.find((r) => r[0] === resource.id)[2], 1079.6, 'Ressourcenpositionen werden noch gerundet');
  const decodeSnapshot = new Function(defs + jsSource.slice(jsSource.indexOf('function decodeSnapshot'), jsSource.indexOf('function onState')) + '\nreturn decodeSnapshot;')();
  const snap = decodeSnapshot(raw);
  const placementValid = new Function('curSnap', defs + jsSource.slice(jsSource.indexOf('function placementValid'), jsSource.indexOf('function tryPlaceAt')) + '\nreturn placementValid;')(snap);
  assert.strictEqual(placementValid(1020, 1020, 10, false, true), false, 'Client zeigt den rundungsbedingt blockierten Platz grün');
  const error = Game.handleCommand(game, player.id, { t: 'build', ids: [builder.id], buildingType: 'house', x: 1020, y: 1020, grid: true });
  assert(error && error.includes('Ressourcen'), 'Server und Client bewerten denselben Platz unterschiedlich: ' + error);
  console.log('  ok - Exakte Snapshot-Koordinaten verhindern Grün/rot-Abweichungen zwischen Client und Server');
} catch (e) {
  failed = true;
  console.error('  FAIL - Client/Server-Platzübereinstimmung: ' + e.message);
}

try {
  const defsStart = jsSource.indexOf('const UNIT_DEFS');
  const defsEnd = jsSource.indexOf('const INTERP_DELAY');
  const start = jsSource.indexOf('function tryPlaceAt');
  const end = jsSource.indexOf('function toggleMute');
  const sent = [];
  const scope = {
    placementMode: { type: 10, drag: null, grid: true },
    selectedUnits: new Set([1]),
    curSnap: { units: new Map([[1, { id: 1, type: 0, owner: 1 }]]) },
    myId: 1,
    isLineBuildType: () => false,
    placementValid: () => true,
    showError: (message) => { throw new Error(message); },
    cancelPlacement() {},
    send: (message) => sent.push(message),
    sound: { place() {} },
  };
  const factory = new Function('scope', `with (scope) { ${jsSource.slice(defsStart, defsEnd) + jsSource.slice(start, end)}; return tryPlaceAt; }`);
  const tryPlaceAt = factory(scope);
  tryPlaceAt({ x: 1000, y: 1000 });
  assert.strictEqual(sent.length, 1);
  assert.strictEqual(sent[0].c.t, 'build');
  assert.strictEqual(sent[0].c.x, 1020);
  assert.strictEqual(sent[0].c.y, 1020);
  assert.strictEqual(sent[0].c.grid, true);
  scope.placementMode = { type: 10, drag: null, grid: false };
  tryPlaceAt({ x: 1003, y: 1003 });
  assert.strictEqual(sent.length, 2);
  assert.strictEqual(sent[1].c.x, 1020);
  assert.strictEqual(sent[1].c.y, 1020);
  assert.strictEqual(sent[1].c.grid, true);
  console.log('  ok - Client sendet immer eingerastete Raster-Bauaufträge, auch bei altem grid=false');
} catch (e) {
  failed = true;
  console.error('  FAIL - Client-Bauauftrag: ' + e.message);
}

try {
  const defsStart = jsSource.indexOf('const UNIT_DEFS');
  const defsEnd = jsSource.indexOf('const INTERP_DELAY');
  const start = jsSource.indexOf('function placementValid');
  const end = jsSource.indexOf('function tryPlaceAt');
  const factory = new Function('curSnap', jsSource.slice(defsStart, defsEnd) + jsSource.slice(start, end) + '\nreturn placementValid;');
  const placementValid = factory({
    mapSize: 2800,
    buildings: new Map(),
    resources: new Map([
      [1, { type: 1, x: 1000, y: 1000 }],
      [2, { type: 5, x: 1200, y: 1000 }],
    ]),
  });
  assert.strictEqual(placementValid(1000, 1000, 11), false, 'Beerenbusch blockiert normalerweise');
  assert.strictEqual(placementValid(1000, 1000, 11, true), true, 'Beerenbusch wurde nicht für die Streckenräumung freigegeben');
  assert.strictEqual(placementValid(1200, 1000, 11, true), false, 'Dichter Wald wurde fälschlich abgeräumt');
  console.log('  ok - Streckenbau räumt nur kleine Bäume/Büsche und lässt dichten Wald blockieren');
} catch (e) {
  failed = true;
  console.error('  FAIL - Strecken-Räumung: ' + e.message);
}

try {
  const start = jsSource.indexOf('function screenToWorld');
  const end = jsSource.indexOf('function centerOnBase');
  const factory = new Function('camera', 'viewW', 'viewH', 'curSnap', jsSource.slice(start, end) + '\nreturn { screenToWorld, zoomAt };');
  const camera = { x: 1000, y: 1000, zoom: 1 };
  const api = factory(camera, 800, 600, { mapSize: 4200 });
  const before = api.screenToWorld(400, 300);
  api.zoomAt(400, 300, 1.5);
  const after = api.screenToWorld(400, 300);
  assert.strictEqual(camera.zoom, 1.5);
  assert(Math.abs(before.x - after.x) < 0.0001 && Math.abs(before.y - after.y) < 0.0001, 'Zoom verschiebt den Weltpunkt unter dem Cursor');
  console.log('  ok - Zoom hält den Weltpunkt unter dem Cursor und kann während der Streckenvorschau neu rechnen');
} catch (e) {
  failed = true;
  console.error('  FAIL - Zoom: ' + e.message);
}

try {
  const helperStart = jsSource.indexOf('function touchPointers');
  const eventsStart = jsSource.indexOf("canvas.addEventListener('pointerdown'");
  const eventsEnd = jsSource.indexOf("canvas.addEventListener('contextmenu'");
  const handlers = { canvas: {}, window: {} };
  const scope = {
    canvas: { addEventListener: (type, fn) => { handlers.canvas[type] = fn; } },
    window: { addEventListener: (type, fn) => { handlers.window[type] = fn; } },
    gameScreen: 'playing',
    requestWakeLock() {},
    pointers: new Map(),
    mousePos: null,
    placementMode: { type: 11, drag: null },
    deployMode: null,
    isLineBuildType: (type) => type === 11,
    screenToWorld: (sx, sy) => ({ x: (sx - scope.viewW / 2) / scope.camera.zoom + scope.camera.x, y: (sy - scope.viewH / 2) / scope.camera.zoom + scope.camera.y }),
    camera: { x: 1000, y: 1000, zoom: 1 },
    viewW: 800,
    viewH: 600,
    pinchGesture: null,
    selectionDrag: null,
    mouseDownInfo: null,
    middleDrag: null,
    commandMode: false,
    barrageMode: false,
    formationMode: null,
    finishCount: 0,
    beginCount: 0,
    updateCount: 0,
    clampCamera() {},
    zoomAt(sx, sy, factor) { scope.camera.zoom *= factor; },
    setCommandMode() {},
    setBarrageMode() {},
    issueRightClick() {},
    tryDeployAt() {},
    tryPlaceAt() {},
    boxSelect() {},
    clickSelect() {},
    fireLongPress() {},
  };
  scope.beginLinePlacement = (w) => {
    scope.beginCount++;
    scope.placementMode.drag = { start: w, points: [w], pointerId: null };
  };
  scope.updateLinePlacement = (w) => {
    scope.updateCount++;
    scope.placementMode.drag.points = [scope.placementMode.drag.start, w];
  };
  scope.finishLinePlacement = () => {
    scope.finishCount++;
    scope.placementMode.drag = null;
  };
  const factory = new Function('scope', `with (scope) { ${jsSource.slice(helperStart, eventsStart) + jsSource.slice(eventsStart, eventsEnd)} }`);
  factory(scope);
  const event = (id, x, type = 'pointerdown') => ({ pointerId: id, pointerType: 'touch', button: 0, clientX: x, clientY: 300, preventDefault() {} });
  handlers.canvas.pointerdown(event(1, 400));
  const drag = scope.placementMode.drag;
  assert(drag && drag.pointerId === 1, 'Erster Finger startet die Strecke nicht');
  handlers.canvas.pointerdown(event(2, 500));
  assert(scope.pinchGesture, 'Zweiter Finger startet keinen Zoom');
  handlers.window.pointermove(event(2, 600, 'pointermove'));
  assert(scope.camera.zoom > 1.9, 'Zwei-Finger-Zoom verändert den Maßstab nicht');
  assert(scope.placementMode.drag === drag && drag.points.length === 1, 'Zoom verwirft die begonnene Strecke');
  handlers.window.pointerup(event(1, 400, 'pointerup'));
  handlers.window.pointerup(event(2, 600, 'pointerup'));
  assert(scope.finishCount === 0 && scope.placementMode.drag === drag, 'Zoom sendet oder verwirft die Strecke vorzeitig');
  handlers.canvas.pointerdown(event(3, 400));
  assert(scope.placementMode.drag === drag && drag.pointerId === 3 && scope.beginCount === 1, 'Strecke konnte nach dem Zoom nicht fortgesetzt werden');
  handlers.window.pointermove(event(3, 440, 'pointermove'));
  assert(scope.updateCount === 1, 'Fortsetzen aktualisiert die Streckenvorschau nicht');
  handlers.window.pointerup(event(3, 440, 'pointerup'));
  assert(scope.finishCount === 1 && scope.placementMode.drag === null, 'Fortgesetzte Strecke wurde nicht gesendet');
  console.log('  ok - Touch-Zoom erhält die Strecke und lässt sie danach fortsetzen und senden');
} catch (e) {
  failed = true;
  console.error('  FAIL - Touch-Streckenzoom: ' + e.message);
}

try {
  const defsStart = jsSource.indexOf('const UNIT_DEFS');
  const defsEnd = jsSource.indexOf('const INTERP_DELAY');
  const start = jsSource.indexOf('function unitUpgradeLevel');
  const end = jsSource.indexOf('function addUnitUpgradeButtons');
  const factory = new Function('me', 'canAfford', 'costHtml', 'document', 'send', 'sound', jsSource.slice(defsStart, defsEnd) + jsSource.slice(start, end) + '\nreturn addUnitUpgradeButton;');
  const sent = [];
  let button = null;
  const addUnitUpgradeButton = factory(
    () => ({ stage: 5, alive: true, gold: 1000 }),
    () => true,
    (cost) => JSON.stringify(cost),
    { createElement: () => ({}) },
    (msg) => sent.push(msg),
    { coin() {} }
  );
  addUnitUpgradeButton({ appendChild: (btn) => { button = btn; } }, [{ id: 9, type: 4, owner: 1, armorLevel: 0, damageLevel: 0 }], 'damage');
  assert(button.innerHTML.includes('Feuerbälle'), 'Katapult-spezifischer Upgrade-Name fehlt');
  assert(button.innerHTML.includes('{"gold":56}'), 'Falscher Feuerball-Preis: ' + button.innerHTML);
  button.onclick();
  assert.strictEqual(sent[0].c.t, 'unitUpgrade');
  assert.strictEqual(sent[0].c.track, 'damage');
  assert.deepStrictEqual(sent[0].c.ids, [9]);
  console.log('  ok - Einzelupgrade-Button zeigt Feuerbälle und korrekte Goldkosten');
} catch (e) {
  failed = true;
  console.error('  FAIL - Einzelupgrade-Button: ' + e.message);
}

try {
  const start = jsSource.indexOf('function addStopButton');
  const end = jsSource.indexOf('function addDemolishButton');
  const factory = new Function('document', 'selectedUnits', 'send', 'setBarrageMode', 'setFormationMode', 'sound', jsSource.slice(start, end) + '\nreturn addStopButton;');
  const sent = [];
  let button = null;
  const addStopButton = factory(
    { createElement: () => ({}) },
    new Set([1]),
    (msg) => sent.push(msg),
    () => {},
    () => {},
    { click() {} }
  );
  addStopButton({ appendChild: (btn) => { button = btn; } }, [{ type: 4 }]);
  button.onclick();
  assert.strictEqual(sent.length, 1);
  assert.strictEqual(sent[0].c.t, 'stop');
  assert.deepStrictEqual(sent[0].c.ids, [1]);
  console.log('  ok - ⏹-Button sendet den Stop-Befehl');
} catch (e) {
  failed = true;
  console.error('  FAIL - Stop-Button: ' + e.message);
}

try {
  const start = jsSource.indexOf('function showError');
  const end = jsSource.indexOf('function showBanner');
  const joinButton = { disabled: true, textContent: 'Beitritt läuft …' };
  const overlayMsg = { textContent: '' };
  const factory = new Function('document', 'addFeedItem', 'gameScreen', 'connected', jsSource.slice(start, end) + '\nreturn showError;');
  const showError = factory(
    { getElementById: (id) => (id === 'btnJoin' ? joinButton : id === 'overlayMsg' ? overlayMsg : null) },
    () => {},
    'join',
    true
  );
  showError('Kein freier Startplatz');
  assert.strictEqual(overlayMsg.textContent, 'Kein freier Startplatz');
  assert.strictEqual(joinButton.disabled, false, 'Join-Button bleibt nach einem Fehler deaktiviert');
  assert.strictEqual(joinButton.textContent, 'Mitspielen');
  console.log('  ok - Join-Fehler zeigen die Meldung und geben den Button wieder frei');
} catch (e) {
  failed = true;
  console.error('  FAIL - Join-Fehlerbehandlung: ' + e.message);
}

try {
  const defsStart = jsSource.indexOf('const UNIT_DEFS');
  const defsEnd = jsSource.indexOf('const INTERP_DELAY');
  const start = jsSource.indexOf('function tryPlaceAt');
  const end = jsSource.indexOf('function toggleMute');
  const sent = [];
  const scope = {
    placementMode: { type: 23, drag: null, grid: true },
    selectedUnits: new Set([1]),
    curSnap: { units: new Map([[1, { id: 1, type: 0, owner: 1 }]]) },
    myId: 1,
    cancelled: 0,
    isLineBuildType: () => false,
    placementValid: () => true,
    anyVillagerSelected: () => true,
    canAfford: () => false,
    showError: (message) => { throw new Error(message); },
    cancelPlacement() { scope.cancelled++; scope.placementMode = null; },
    send: (message) => sent.push(message),
    sound: { place() {} },
  };
  const factory = new Function('scope', `with (scope) { ${jsSource.slice(defsStart, defsEnd) + jsSource.slice(start, end)}; return tryPlaceAt; }`);
  const tryPlaceAt = factory(scope);
  tryPlaceAt({ x: 1000, y: 1000 });
  assert.strictEqual(sent.length, 1);
  assert.strictEqual(scope.cancelled, 0, 'Wiederholbarer Baumodus wurde trotz fehlender Ressourcen beendet');
  assert.strictEqual(scope.placementMode.type, 23);
  scope.placementMode = { type: 10, drag: null, grid: true };
  tryPlaceAt({ x: 1020, y: 1020 });
  assert.strictEqual(scope.cancelled, 1, 'Großes Haus bleibt fälschlich im Wiederholmodus');
  const toggleStart = jsSource.indexOf('function startPlacement');
  const toggleEnd = jsSource.indexOf('function isLineBuildType');
  const toggleScope = { placementMode: { type: 23 }, cancelled: 0, cancelPlacement() { toggleScope.cancelled++; toggleScope.placementMode = null; } };
  const startPlacement = new Function('scope', `with (scope) { ${jsSource.slice(toggleStart, toggleEnd)}; return startPlacement; }`)(toggleScope);
  startPlacement(23);
  assert.strictEqual(toggleScope.cancelled, 1, 'Erneuter Bau-Befehl beendet den Baumodus nicht');
  const lineStart = jsSource.indexOf('function isLineBuildType');
  const lineEnd = jsSource.indexOf('function lineBuildPoints');
  const isLineBuildType = new Function(jsSource.slice(lineStart, lineEnd) + '\nreturn isLineBuildType;')();
  assert(isLineBuildType(25) && isLineBuildType(26) && !isLineBuildType(23), 'Hecke/Blumenbogen sind keine Verbinder-Strecken');
  console.log('  ok - Baumodus wiederholt kleine Bauten, endet per Befehl und verbindet Hecken/Blumenbögen');
} catch (e) {
  failed = true;
  console.error('  FAIL - Wiederhol-Baumodus: ' + e.message);
}

try {
  const defsStart = jsSource.indexOf('const UNIT_DEFS');
  const defsEnd = jsSource.indexOf('const INTERP_DELAY');
  const start = jsSource.indexOf('function unitUpgradeLevel');
  const end = jsSource.indexOf('function addFormationButtons');
  const sent = [];
  const factory = new Function('me', 'myId', 'canAfford', 'costHtml', 'document', 'send', 'sound', jsSource.slice(defsStart, defsEnd) + jsSource.slice(start, end) + '\nreturn addUnitUpgradeButtons;');
  const addUnitUpgradeButtons = factory(() => ({ stage: 3, alive: true }), 1, () => true, (cost) => JSON.stringify(cost), { createElement: () => ({ dataset: {} }) }, (msg) => sent.push(msg), { coin() {} });
  const buttons = [];
  addUnitUpgradeButtons({ appendChild: (btn) => buttons.push(btn) }, [{ id: 1, type: 1, owner: 1 }, { id: 2, type: 2, owner: 1 }]);
  const shield = buttons.find((btn) => btn.dataset.unitUpgrade === 'shield');
  assert(shield, 'Schild-Button fehlt');
  assert(shield.innerHTML.includes('{"gold":30}'), 'Schildkosten werden nicht pro berechtigter Einheit angezeigt');
  shield.onclick();
  assert.strictEqual(sent[0].c.track, 'shield');
  assert.deepStrictEqual(sent[0].c.ids, [1], 'Bogenschütze wurde unberechtigt mitgekauft');
  console.log('  ok - Schild-Button kostet 30 Gold und kauft nur für Schwertkämpfer/Lanzenträger');
} catch (e) {
  failed = true;
  console.error('  FAIL - Schild-Button: ' + e.message);
}

try {
  const start = jsSource.indexOf('function addModeButtons');
  const end = jsSource.indexOf('function updateButtons');
  const sent = [];
  const player = { alive: true, gatePolicy: 'closed' };
  const snap = { friendly: true, friendlyMode: true, attackMode: false, fogLifted: false, modeVote: null };
  const factory = new Function('me', 'curSnap', 'myId', 'document', 'send', 'sound', jsSource.slice(start, end) + '\nreturn addModeButtons;');
  const addModeButtons = factory(() => player, snap, 2, { createElement: () => ({ dataset: {} }) }, (msg) => sent.push(msg), { click() {} });
  const buttons = [];
  const bar = { appendChild: (btn) => buttons.push(btn) };
  addModeButtons(bar);
  const gate = buttons.find((btn) => btn.dataset.gatePolicy);
  const attack = buttons.find((btn) => btn.dataset.modeAction === 'attack');
  assert(gate && attack && buttons.some((btn) => btn.dataset.modeAction === 'fogLift'), 'Tor-/Nebel-/Angriffs-Buttons fehlen');
  gate.onclick();
  attack.onclick();
  assert.strictEqual(sent[0].c.t, 'gatePolicy');
  assert.strictEqual(sent[0].c.policy, 'open');
  assert.strictEqual(sent[1].c.t, 'modeVote');
  assert.strictEqual(sent[1].c.action, 'attack');
  snap.modeVote = { action: 'attack', yes: [1], no: [], required: [1, 2] };
  buttons.length = 0;
  addModeButtons(bar);
  const no = buttons.find((btn) => btn.dataset.approve === 'no');
  assert(no, 'Nein-Stimme fehlt in der laufenden Abstimmung');
  no.onclick();
  assert.strictEqual(sent[2].c.action, 'attack');
  assert.strictEqual(sent[2].c.approve, false);
  player.gatePolicy = 'open';
  gate.onclick();
  assert.strictEqual(sent[3].c.policy, 'closed', 'Tor-Button schließt ein geöffnetes Tor nicht wieder');
  console.log('  ok - Tor-Richtlinie und Modus-Abstimmungen senden die richtigen Befehle');
} catch (e) {
  failed = true;
  console.error('  FAIL - Modus-/Tor-Buttons: ' + e.message);
}

try {
  const start = jsSource.indexOf('function issueRightClick');
  const end = jsSource.indexOf('function anyVillagerSelected');
  const sent = [];
  const treasure = { id: 30, kind: 'resource', x: 1000, y: 1000 };
  const scope = {
    curSnap: { units: new Map([[1, { id: 1, owner: 1, type: 1, x: 1020, y: 1000 }]]), treasures: new Map([[30, treasure]]) },
    gameScreen: 'playing',
    me: () => ({ alive: true }),
    selectedUnits: new Set([1]),
    selectedBuilding: null,
    deployMode: null,
    myId: 1,
    hitTest: () => ({ kind: 'treasure', entity: treasure }),
    send: (msg) => sent.push(msg),
    pingAt() {},
    sound: { ready() {} },
  };
  const issueRightClick = new Function('scope', `with (scope) { ${jsSource.slice(start, end)}; return issueRightClick; }`)(scope);
  issueRightClick({ x: 1000, y: 1000 });
  assert.strictEqual(sent[0].c.t, 'collectTreasure');
  assert.strictEqual(sent[0].c.treasureId, 30);
  assert.deepStrictEqual(sent[0].c.ids, [1]);
  console.log('  ok - Rechtsklick auf einen entdeckten Schatz sendet collectTreasure');
} catch (e) {
  failed = true;
  console.error('  FAIL - Schatz-Bedienung: ' + e.message);
}

try {
  const finiteCtx = () => new Proxy({}, {
    get(target, property) {
      if (property in target) return target[property];
      return (...args) => {
        for (const arg of args) if (typeof arg === 'number') assert(Number.isFinite(arg), 'Ungültige Canvas-Koordinate');
      };
    },
  });
  const treasureStart = jsSource.indexOf('function drawTreasures');
  const treasureEnd = jsSource.indexOf('function drawResources');
  const drawTreasures = new Function('ctx', jsSource.slice(treasureStart, treasureEnd) + '\nreturn drawTreasures;')(finiteCtx());
  drawTreasures({ treasures: new Map([[1, { id: 1, kind: 'resource', x: 1000, y: 1000 }], [2, { id: 2, kind: 'decoration', x: 1100, y: 1100 }]]) }, 5000);
  const gardenStart = jsSource.indexOf('function gardenDirections');
  const gardenEnd = jsSource.indexOf('function drawWall');
  const drawGardenConnector = new Function('ctx', 'nodeRand', jsSource.slice(gardenStart, gardenEnd) + '\nreturn drawGardenConnector;')(finiteCtx(), () => 0.5);
  const hedge = { id: 1, type: 25, x: 1000, y: 1000, progress: -1 };
  const arch = { id: 2, type: 26, x: 1040, y: 1000, progress: -1 };
  const view = { buildings: new Map([[1, hedge], [2, arch]]) };
  drawGardenConnector(hedge, { w: 40, h: 40 }, '#ffffff', view);
  drawGardenConnector(arch, { w: 40, h: 40 }, '#ffffff', view);
  console.log('  ok - Schatztruhen sowie Hecken-/Blumenbogen-Verbinder zeichnen endliche Koordinaten');
} catch (e) {
  failed = true;
  console.error('  FAIL - Neue Grafik: ' + e.message);
}

for (const id of ['id="game"', 'id="overlay"', 'id="topbar"', 'id="bottombar"', 'id="minimap"', 'id="commands"', 'id="selinfo"', 'id="feed"', 'id="banner"', 'id="resIron"', 'id="resUnits"', 'id="btnAddSelect"', 'id="btnCommandMode"', 'id="btnVillagerRally"', 'id="btnEndGame"', 'id="btnWakeLock"']) {
  if (!html.includes(id)) {
    failed = true;
    console.error('  FAIL - HTML-Element fehlt: ' + id);
  }
}
if (!failed) console.log('  ok - HTML-Grundgerüst vollständig');

if (!html.includes('@media (max-width: 1100px), (pointer: coarse)') || !html.includes('grid-template-columns: repeat(auto-fit, minmax(120px, 1fr))')) {
  failed = true;
  console.error('  FAIL - mobiles Command-Raster fehlt');
} else {
  console.log('  ok - Touch-Layout für iPhone und iPad vorhanden');
}

for (const feature of ['navigator.wakeLock', 'captureStream', 'createOscillator', 'function showBuildMenu', 'id="buildMenuGrid"', 'id="btnSoloStart"', 'function drawFlag', 'function drawWheel', 'function addAdvanceButton', 'function addDemolishButton', "key: 'ram'", "key: 'silo'", "key: 'horseArcher'", "key: 'spearman'", 'addTrainButton(bar, b, 6', 'addTrainButton(bar, b, 7', 'u.type === 3 || u.type === 6', 'function addUnitUpgradeButton', 'function addBaseDevelopmentButtons', 'function addFormationButtons', 'function drawBombardTargets', 'f.kind === 5', 'golden', "key: 'tower'", 'function drawTower', 'addBuildButton(bar, 7', 'def.attackRange', 'SPECIALIZATION_DEFS', "t: 'specialize'", 'dataset.specialization', 'data-alliance-invite', 'btnAllianceAccept', 'btnAllianceLeave', 'isFriendlyOwner', 'data-modifier', "t: 'modifier'", 'modifierName', "key: 'ninja'", 'function startNinjaPlacement', 'function drawNinja', "key: 'field'", "key: 'windmill'", "key: 'house'", 'function drawField', 'function drawWindmill', 'addBuildButton(bar, 8', 'addBuildButton(bar, 9', 'addBuildButton(bar, 10', 'BUILD_HOTKEYS', 'unitCap', "key: 'road'", "key: 'well'", "key: 'apiary'", "key: 'watchtower'", "key: 'plaza'", "key: 'smithy'", "key: 'sawmill'", "key: 'mine'", "key: 'monument'", "key: 'pasture'", "key: 'vegetablebed'", "key: 'flowerbed'", "key: 'appletree'", 'function drawAppleTree', "resourceType: 'apples'", 'function drawHouseDetails', 'function drawWell', 'function drawWall', 'function drawBuildGrid', 'function drawBuildingGround', 'function buildingGroundRect', 'function drawRoad', 'function drawPasture', 'function drawApiary', 'function drawPlaza', 'function drawVegetableBed', 'function drawFlowerBed', 'function drawVillageBuilding', 'BUILDING_GRID_SIZES', '40er-Bauraster', 'immer aktiv', 'arr.find((p) => p.connected)', "t: 'buildMany'", "t: 'repair'", 'function addRepairButton', 'function lineBuildPoints', 'f.kind === 7', 'BUILDING_UPGRADE_DEFS', "t: 'upgradeBuilding'", 'function addBuildingUpgradeButton', 'function beginPinchGesture', 'lineDrag.pointerId', 'id="btnFriendlyMode"', "t: 'friendly'", 'curSnap.friendly', 'showLineReadyHint', 'Die Welt wird automatisch gespeichert.', 'miniaoe-name', 'denselben Namen', 'längerer Pause', 'NEUE WELT starten?', 'Neue Mitspieler können auch während der Partie beitreten.', 'Beitritt läuft …']) {
  if (!jsSource.includes(feature)) {
    failed = true;
    console.error('  FAIL - Client-Funktion fehlt: ' + feature);
  }
}
for (const removed of ['btnGridPlacement', 'miniaoe-grid-placement', 'toggleGridPlacement']) {
  if (jsSource.includes(removed)) {
    failed = true;
    console.error('  FAIL - Alter Freiraum-Schalter ist noch vorhanden: ' + removed);
  }
}
if (!failed) console.log('  ok - Wake Lock/Fallback, Gebäude, Bauraster, Zivilisation, Bündnisse, Spielstand- und Late-Join-Hinweise sind verdrahtet');

const externals = html.match(/(src|href)\s*=\s*"https?:\/\/[^"]+"/g);
if (externals) {
  failed = true;
  console.error('  FAIL - externe Ressourcen gefunden (Client muss offline laufen): ' + externals.join(', '));
} else {
  console.log('  ok - keine externen Ressourcen (Single-File, offline-fähig)');
}

if (failed) process.exit(1);
console.log('Client-Check bestanden');
