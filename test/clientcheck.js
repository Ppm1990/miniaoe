'use strict';

const fs = require('fs');
const path = require('path');
const assert = require('assert');
const { execFileSync } = require('child_process');
const CONFIG = require('../server/config');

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
  const defs = new Function(jsSource.slice(start, end) + '\nreturn { UNIT_DEFS, BUILDING_DEFS, RES_DEFS, BUILD_HOTKEYS, AGE_DEFS, UPGRADE_DEFS, SPECIALIZATION_DEFS, UNIT_UPGRADE_DEFS };')();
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
    assert.strictEqual(!!client.foodField, !!def.foodField, 'Feld-Funktion unterscheidet sich: ' + key);
    assert.strictEqual(client.fieldRange || 0, def.fieldRange || 0, 'Windmühlen-Umkreis unterscheidet sich: ' + key);
    assert.strictEqual(client.fieldBonus || 0, def.fieldBonus || 0, 'Windmühlen-Bonus unterscheidet sich: ' + key);
    assert.strictEqual(client.unitCapBonus || 0, def.unitCapBonus || 0, 'Gebäude-Limit unterscheidet sich: ' + key);
    assert.strictEqual(client.auraRange || 0, def.auraRange || 0, 'Aura-Radius unterscheidet sich: ' + key);
    assert.strictEqual(client.healPerSecond || 0, def.healPerSecond || 0, 'Heilung unterscheidet sich: ' + key);
    assert.strictEqual(client.passiveRate || 0, def.passiveRate || 0, 'Passiver Ertrag unterscheidet sich: ' + key);
    assert.strictEqual(client.passiveResource || null, def.passiveResource || null, 'Passive Ressource unterscheidet sich: ' + key);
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
  for (const [key, def] of Object.entries(CONFIG.resourceTypes)) {
    const client = Object.values(defs.RES_DEFS).find((d) => d.key === key);
    assert(client, 'Client-Ressource fehlt: ' + key);
    assert.strictEqual(client.radius, def.radius, 'Ressourcenradius unterscheidet sich: ' + key);
    assert.strictEqual(!!client.renewable, !!def.renewable, 'Erneuerbarkeit unterscheidet sich: ' + key);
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
      mapSize: 2800,
      winner: null,
      endReason: '🏁 Testende',
      players: [
        { id: 1, name: 'A', color: '#ffffff', wood: 5, food: 6, gold: 7, stone: 8, iron: 9, stage: 2, specialization: 'defense', specializationLevel: 2, allianceId: 2, allianceName: 'B', alive: true, connected: true, upgrades: { tools: false, armor: false, weapons: true } },
        { id: 2, name: 'B', color: '#000000', allianceId: 1, allianceName: 'A', alive: true, connected: true },
      ],
      units: [[1, 1, 0, 100, 100, 50, -1, 0, 0, 50, 0, 0], [2, 1, 5, 140, 140, 220, -1, 0, 0, 220, 3, 2], [3, 1, 6, 160, 160, 90, -1, 0, 0, 90, 0, 0], [4, 1, 7, 180, 180, 80, -1, 0, 0, 80, 0, 0], [5, 1, 4, 200, 200, 150, -1, 0, 0, 150, 0, 2], [6, 1, 8, 220, 220, 70, -1, 0, 0, 70, 0, 0, 1]],
      bombards: [[5, 500, 600, 55]],
      buildings: [
        [10, 1, 0, 400, 400, 1500, 1500, -1, [], null],
        [11, 1, 1, 500, 500, 175, 700, 40, [[1, 50]], null],
        [12, 1, 2, 600, 600, 350, 350, -1, [], null],
        [13, 1, 6, 700, 700, 500, 500, -1, [], null],
        [14, 1, 7, 800, 800, 650, 650, -1, [], null],
      ],
      resources: [[20, 0, 300, 300, 120, 120], [21, 3, 350, 350, 150, 150], [22, 4, 400, 400, 180, 180], [23, 5, 450, 450, 300, 300]],
      fog: { cell: 70, cols: 2, rows: 2, data: [2, 1, 0, 2] },
    };
    const snap = decodeSnapshot(sample);
    const done = snap.buildings.get(10);
    const site = snap.buildings.get(11);
    if (done.complete !== true) {
      throw new Error('fertiges Gebaeude muss complete=true haben (Regression: Ausbilden-Buttons waren dauerhaft deaktiviert)');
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
    if (snap.units.get(2).maxHp !== 220 || snap.units.get(2).armorLevel !== 3 || snap.units.get(2).damageLevel !== 2) {
      throw new Error('Einzelupgrade-Dekodierung fehlerhaft');
    }
    if (snap.units.get(5).damageLevel !== 2 || !snap.bombards.get(5) || snap.bombards.get(5).x !== 500 || snap.bombards.get(5).radius !== 55) {
      throw new Error('Beschusskreis-Dekodierung fehlerhaft');
    }
    console.log('  ok - Snapshot-Dekodierung: Gebäude, Einheiten, Stufen und Nebel korrekt');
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
    jsSource.slice(start, end) + '\nreturn issueRightClick;'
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
  const factory = new Function('curSnap', 'gameScreen', 'me', 'selectedUnits', 'selectedBuilding', 'hitTest', 'formationMode', 'setFormationMode', 'barrageMode', 'setBarrageMode', 'send', 'pingAt', 'sound', 'myId', 'deployMode', jsSource.slice(start, end) + '\nreturn issueRightClick;');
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
  const factory = new Function('curSnap', 'gameScreen', 'me', 'selectedUnits', 'selectedBuilding', 'hitTest', 'formationMode', 'setFormationMode', 'barrageMode', 'setBarrageMode', 'send', 'pingAt', 'sound', 'myId', 'deployMode', jsSource.slice(start, end) + '\nreturn issueRightClick;');
  const sent = [];
  const field = { id: 99, owner: 1, type: 8, complete: true, progress: -1 };
  const issue = factory(
    { units: new Map([[1, { id: 1, owner: 1, type: 0 }], [2, { id: 2, owner: 1, type: 1 }]]), buildings: new Map() },
    'playing',
    () => ({ alive: true }),
    new Set([1, 2]),
    null,
    () => ({ kind: 'building', entity: field }),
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
  console.log('  ok - Rechtsklick auf ein Feld schickt nur Dorfbewohner zur Ernte');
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
  assert.strictEqual(cancelled, 1);
  assert.strictEqual(errors.length, 0);
  console.log('  ok - Drag-Strecke sendet einen geprüften buildMany-Gesamtauftrag');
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
    () => {}
  );
  showBuildMenu();
  assert.strictEqual((overlay.innerHTML.match(/data-build=/g) || []).length, 20);
  for (const name of ['Kaserne', 'Mauer', 'Weg', 'Tor', 'Stall', 'Werkstatt', 'Silo', 'Turm', 'Feld', 'Windmühle', 'Haus', 'Brunnen', 'Bienenstock', 'Aussichtsturm', 'Dorfplatz', 'Schmiede', 'Sägewerk', 'Mine', 'Schafweide', 'Denkmal']) {
    assert(overlay.innerHTML.includes(name), 'Gebäude fehlt im Menü: ' + name);
  }
  assert(overlay.innerHTML.includes('automatische Pfeilabwehr'), 'Turm-Funktion fehlt im Baumenü');
  assert(overlay.innerHTML.includes('dauerhafte Nahrung'), 'Feld-Funktion fehlt im Baumenü');
  assert(overlay.innerHTML.includes('+50 % Feld-Ernte'), 'Windmühlen-Funktion fehlt im Baumenü');
  assert(overlay.innerHTML.includes('+5 Einheitenlimit'), 'Haus-Funktion fehlt im Baumenü');
  console.log('  ok - Gebäude-Menü enthält alle zwanzig Bauoptionen inklusive Funktionsgebäude und Denkmal');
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

for (const feature of ['navigator.wakeLock', 'captureStream', 'createOscillator', 'function showBuildMenu', 'id="buildMenuGrid"', 'id="btnSoloStart"', 'function drawFlag', 'function drawWheel', 'function addAdvanceButton', 'function addDemolishButton', "key: 'ram'", "key: 'silo'", "key: 'horseArcher'", "key: 'spearman'", 'addTrainButton(bar, b, 6', 'addTrainButton(bar, b, 7', 'u.type === 3 || u.type === 6', 'function addUnitUpgradeButton', 'function addBaseDevelopmentButtons', 'function addFormationButtons', 'function drawBombardTargets', 'f.kind === 5', 'golden', "key: 'tower'", 'function drawTower', 'addBuildButton(bar, 7', 'def.attackRange', 'SPECIALIZATION_DEFS', "t: 'specialize'", 'dataset.specialization', 'data-alliance-invite', 'btnAllianceAccept', 'btnAllianceLeave', 'isFriendlyOwner', 'data-modifier', "t: 'modifier'", 'modifierName', "key: 'ninja'", 'function startNinjaPlacement', 'function drawNinja', "key: 'field'", "key: 'windmill'", "key: 'house'", 'function drawField', 'function drawWindmill', 'addBuildButton(bar, 8', 'addBuildButton(bar, 9', 'addBuildButton(bar, 10', 'BUILD_HOTKEYS', 'unitCap', "key: 'road'", "key: 'well'", "key: 'apiary'", "key: 'watchtower'", "key: 'plaza'", "key: 'smithy'", "key: 'sawmill'", "key: 'mine'", "key: 'monument'", "key: 'pasture'", 'function drawVillageBuilding', "t: 'buildMany'", "t: 'repair'", 'function addRepairButton', 'function lineBuildPoints', 'f.kind === 7']) {
  if (!jsSource.includes(feature)) {
    failed = true;
    console.error('  FAIL - Client-Funktion fehlt: ' + feature);
  }
}
if (!failed) console.log('  ok - Wake Lock/Fallback, zwanzig Gebäude, Ninja, Zivilisation, Spielstil-Pop-ups, Bündnisse, Grafiken, Stufen, Silo und Abriss sind verdrahtet');

const externals = html.match(/(src|href)\s*=\s*"https?:\/\/[^"]+"/g);
if (externals) {
  failed = true;
  console.error('  FAIL - externe Ressourcen gefunden (Client muss offline laufen): ' + externals.join(', '));
} else {
  console.log('  ok - keine externen Ressourcen (Single-File, offline-fähig)');
}

if (failed) process.exit(1);
console.log('Client-Check bestanden');
