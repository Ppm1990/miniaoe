'use strict';

const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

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
const fnStart = jsSource.indexOf('function decodeSnapshot');
const fnEnd = jsSource.indexOf('function onState');
if (fnStart < 0 || fnEnd < 0) {
  failed = true;
  console.error('  FAIL - decodeSnapshot im Client nicht auffindbar');
} else {
  try {
    const decodeSnapshot = new Function(jsSource.slice(fnStart, fnEnd) + '\nreturn decodeSnapshot;')();
    const sample = {
      tick: 1,
      phase: 'playing',
      mapSize: 2800,
      winner: null,
      players: [{ id: 1, name: 'A', color: '#ffffff', wood: 5, food: 6, gold: 7, stone: 8, alive: true, connected: true }],
      units: [[1, 1, 0, 100, 100, 50, -1, 0, 0]],
      buildings: [
        [10, 1, 0, 400, 400, 1500, 1500, -1, [], null],
        [11, 1, 1, 500, 500, 175, 700, 40, [[1, 50]], null],
        [12, 1, 2, 600, 600, 350, 350, -1, [], null],
      ],
      resources: [[20, 0, 300, 300, 120, 120], [21, 3, 350, 350, 150, 150]],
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
    if (snap.buildings.get(12).complete !== true) {
      throw new Error('Mauer-Dekodierung fehlerhaft');
    }
    if (snap.resources.get(21).type !== 3 || snap.players.get(1).stone !== 8) {
      throw new Error('Stein-Dekodierung fehlerhaft');
    }
    console.log('  ok - Snapshot-Dekodierung: complete-Flag korrekt (Ausbilden-Buttons werden freigeschaltet)');
  } catch (e) {
    failed = true;
    console.error('  FAIL - Snapshot-Dekodierung: ' + e.message);
  }
}

for (const id of ['id="game"', 'id="overlay"', 'id="topbar"', 'id="bottombar"', 'id="minimap"', 'id="commands"', 'id="selinfo"', 'id="feed"', 'id="banner"']) {
  if (!html.includes(id)) {
    failed = true;
    console.error('  FAIL - HTML-Element fehlt: ' + id);
  }
}
if (!failed) console.log('  ok - HTML-Grundgerüst vollständig');

const externals = html.match(/(src|href)\s*=\s*"https?:\/\/[^"]+"/g);
if (externals) {
  failed = true;
  console.error('  FAIL - externe Ressourcen gefunden (Client muss offline laufen): ' + externals.join(', '));
} else {
  console.log('  ok - keine externen Ressourcen (Single-File, offline-fähig)');
}

if (failed) process.exit(1);
console.log('Client-Check bestanden');
