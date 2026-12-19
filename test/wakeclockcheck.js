'use strict';

const assert = require('assert');
const fs = require('fs');
const path = require('path');

const html = fs.readFileSync(path.join(__dirname, '..', 'public', 'index.html'), 'utf8');
const source = html.match(/<script>([\s\S]*?)<\/script>/)[1];

async function main() {
  const start = source.indexOf('async function startWakeFallback');
  const end = source.indexOf('function updateWakeLockButton', start);
  assert(start >= 0 && end > start, 'Fallback-Funktion nicht gefunden');
  const names = [
    'document',
    'window',
    'wakeFallbackActive',
    'wakeFallbackPending',
    'wakeLockEnabled',
    'connected',
    'gameScreen',
    'wakeFallbackStream',
    'wakeFallbackVideo',
    'wakeFallbackTimer',
    'wakeFallbackAudio',
    'wakeFallbackOscillator',
    'wakeFallbackVideoActive',
    'wakeLockWarningShown',
    'setInterval',
    'clearInterval',
    'addFeedItem',
    'updateWakeLockButton',
    'stopWakeFallback',
  ];
  const stream = { getTracks: () => [{ stop() {} }] };
  const video = {
    paused: true,
    style: {},
    srcObject: null,
    setAttribute() {},
    async play() { this.paused = false; },
    pause() { this.paused = true; },
  };
  const canvas = {
    width: 0,
    height: 0,
    getContext: () => ({ fillStyle: '', fillRect() {} }),
    captureStream: () => stream,
  };
  const documentMock = {
    body: { appendChild() {} },
    createElement: (tag) => tag === 'canvas' ? canvas : video,
  };
  const feed = [];
  const factory = new Function(
    ...names,
    source.slice(start, end) + '\nreturn startWakeFallback().then(() => ({ active: wakeFallbackActive, video: wakeFallbackVideoActive, pending: wakeFallbackPending }));'
  );
  const result = await factory(
    documentMock,
    {},
    false,
    false,
    true,
    true,
    'playing',
    null,
    null,
    null,
    null,
    null,
    false,
    false,
    () => 1,
    () => {},
    (msg) => feed.push(msg),
    () => {},
    () => {}
  );
  assert.strictEqual(result.active, true, 'Fallback wurde nicht aktiviert');
  assert.strictEqual(result.video, true, 'Video-Fallback wurde nicht aktiviert');
  assert.strictEqual(result.pending, false, 'Fallback blieb im Wartezustand');
  assert(feed.some((msg) => msg.includes('Fallback läuft')), 'Fallback-Statusmeldung fehlt');
  console.log('  ok - HTTP-Fallback startet Canvas-Video und meldet den aktiven Zustand');

  const statusStart = source.indexOf('function updateWakeLockButton');
  const statusEnd = source.indexOf('async function requestWakeLock', statusStart);
  const statusFactory = new Function(
    'document',
    'wakeLockEnabled',
    'wakeLock',
    'wakeFallbackActive',
    'wakeFallbackVideoActive',
    source.slice(statusStart, statusEnd) + '\nreturn updateWakeLockButton;'
  );
  const btn = { classList: { toggle: (name, active) => { btn.active = active; } }, textContent: '', title: '' };
  const updateStatus = statusFactory({ getElementById: () => btn }, true, null, true, true);
  updateStatus();
  assert.strictEqual(btn.textContent, '📹');
  assert.strictEqual(btn.active, true);
  console.log('  ok - Statusbutton zeigt 📹 statt nur einer nicht unterstützt-Meldung');
}

main().catch((e) => {
  console.error('  FAIL - Wake-Lock-Fallback: ' + e.message);
  process.exit(1);
});
