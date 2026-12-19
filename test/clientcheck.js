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
