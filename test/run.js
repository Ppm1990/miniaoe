'use strict';

const { execFileSync } = require('child_process');
const path = require('path');

const suites = ['simtest.js', 'persistencetest.js', 'clientcheck.js', 'wakeclockcheck.js', 'wstest.js'];
let failed = false;

for (const s of suites) {
  console.log('\n== ' + s + ' ==');
  try {
    execFileSync(process.execPath, [path.join(__dirname, s)], { stdio: 'inherit' });
  } catch (e) {
    failed = true;
  }
}

if (failed) {
  console.error('\nMindestens eine Testsuite ist fehlgeschlagen.');
  process.exit(1);
}
console.log('\nAlle Tests bestanden.');
