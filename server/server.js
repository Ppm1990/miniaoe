'use strict';

const http = require('http');
const fs = require('fs');
const path = require('path');
const { WSConnection, acceptKey } = require('./websocket');
const Game = require('./game');
const CONFIG = require('./config');
const Persistence = require('./persistence');

function createApp(options = {}) {
  const { saveFile = null, ...overrides } = options;
  const config = { ...CONFIG, ...overrides };
  if (overrides.persistentWorld === undefined) config.persistentWorld = Boolean(saveFile);
  const indexHtml = fs.readFileSync(path.join(__dirname, '..', 'public', 'index.html'));
  const game = Game.createGame(config);
  if (saveFile && Persistence.loadGame(game, saveFile)) {
    console.log(`Spielstand geladen: ${saveFile}`);
  }
  const clients = new Map();

  const server = http.createServer((req, res) => {
    const url = (req.url || '').split('?')[0];
    if (url === '/' || url === '/index.html') {
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-cache' });
      res.end(indexHtml);
    } else if (url === '/health') {
      res.writeHead(200, { 'Content-Type': 'text/plain' });
      res.end('ok');
    } else {
      res.writeHead(404, { 'Content-Type': 'text/plain' });
      res.end('not found');
    }
  });

  server.on('upgrade', (req, socket) => {
    const key = req.headers['sec-websocket-key'];
    const upgrade = String(req.headers.upgrade || '').toLowerCase();
    if (upgrade !== 'websocket' || !key) {
      socket.write('HTTP/1.1 400 Bad Request\r\n\r\n');
      socket.destroy();
      return;
    }
    socket.write(
      'HTTP/1.1 101 Switching Protocols\r\n' +
        'Upgrade: websocket\r\n' +
        'Connection: Upgrade\r\n' +
        'Sec-WebSocket-Accept: ' + acceptKey(key) + '\r\n\r\n'
    );
    socket.setNoDelay(true);
    const conn = new WSConnection(socket, {
      onMessage: (msg) => handleMessage(conn, msg),
      onClose: () => handleClose(conn),
    });
    clients.set(conn, null);
  });

  function send(conn, obj) {
    conn.send(JSON.stringify(obj));
  }

  function hostId() {
    const players = [...game.players.values()];
    const host = players.find((p) => p.connected) || players[0];
    return host ? host.id : null;
  }

  function lobbyState() {
    const players = [...game.players.values()];
    return {
      t: 'lobby',
      phase: game.phase,
      hostId: hostId(),
      minPlayers: config.minPlayers,
      maxPlayers: config.maxPlayers,
      canStart: game.phase === 'lobby' && players.length >= config.minPlayers,
      canSolo: game.phase === 'lobby' && players.length === 1,
      friendly: !!game.friendly,
      resourceModifiers: config.resourceModifiers,
      players: players.map((p) => ({
        id: p.id,
        name: p.name,
        color: p.color,
        connected: p.connected,
        alive: p.alive,
        modifier: p.modifier || 'normal',
        allianceId: p.allianceId || null,
        allianceInviteFrom: p.allianceInviteFrom || null,
        allianceRequestTo: p.allianceRequestTo || null,
      })),
    };
  }

  function broadcast(obj) {
    const s = JSON.stringify(obj);
    for (const [conn, pid] of clients) {
      if (pid != null) conn.send(s);
    }
  }

  function broadcastLobby() {
    broadcast(lobbyState());
  }

  function broadcastSnapshot() {
    for (const [conn, pid] of clients) {
      if (pid != null) conn.send(JSON.stringify(Game.buildSnapshot(game, pid)));
    }
    game.events = [];
    game.fx = [];
  }

  function handleMessage(conn, raw) {
    let msg;
    try {
      msg = JSON.parse(raw);
    } catch (e) {
      return;
    }
    if (!msg || typeof msg.t !== 'string') return;
    const playerId = clients.get(conn);
    try {
      if (msg.t === 'join') {
        if (playerId != null) return;
        const result = Game.joinGame(game, msg.name);
        if (result.error) {
          send(conn, { t: 'error', msg: result.error });
          return;
        }
        clients.set(conn, result.player.id);
        send(conn, { t: 'welcome', id: result.player.id });
        broadcastLobby();
        if (game.phase !== 'lobby') {
          conn.send(JSON.stringify(Game.buildSnapshot(game, result.player.id)));
        }
      } else if (msg.t === 'modifier') {
        if (playerId == null || playerId !== hostId() || game.phase !== 'lobby') return;
        const err = Game.setResourceModifier(game, Number(msg.playerId), msg.modifier);
        if (err) {
          send(conn, { t: 'error', msg: err });
          return;
        }
        broadcastLobby();
      } else if (msg.t === 'friendly') {
        if (playerId == null || playerId !== hostId() || game.phase !== 'lobby') return;
        const err = Game.setFriendlyMode(game, msg.friendly === true);
        if (err) {
          send(conn, { t: 'error', msg: err });
          return;
        }
        broadcastLobby();
      } else if (msg.t === 'alliance') {
        if (playerId == null || game.phase !== 'lobby') return;
        const err = Game.handleAllianceCommand(game, playerId, msg);
        if (err) {
          send(conn, { t: 'error', msg: err });
          return;
        }
        broadcastLobby();
      } else if (msg.t === 'start') {
        if (playerId == null || playerId !== hostId()) return;
        const err = Game.startGame(game, { solo: msg.solo === true });
        if (err) {
          send(conn, { t: 'error', msg: err });
          return;
        }
        broadcastSnapshot();
      } else if (msg.t === 'end') {
        if (playerId == null || playerId !== hostId() || game.phase !== 'playing') return;
        const err = Game.endGame(game, playerId);
        if (err) send(conn, { t: 'error', msg: err });
        broadcastSnapshot();
      } else if (msg.t === 'restart') {
        if (playerId == null || playerId !== hostId()) return;
        if (game.phase === 'lobby') return;
        Game.resetToLobby(game);
        broadcastLobby();
      } else if (msg.t === 'cmd') {
        if (playerId == null || game.phase !== 'playing') return;
        const err = Game.handleCommand(game, playerId, msg.c);
        if (err) send(conn, { t: 'error', msg: err });
      }
    } catch (e) {
      console.error('Fehler bei Nachrichtenauswertung:', e);
    }
  }

  function handleClose(conn) {
    const playerId = clients.get(conn);
    clients.delete(conn);
    if (playerId == null) return;
    Game.playerDisconnected(game, playerId);
    if (game.phase === 'lobby') broadcastLobby();
    else broadcastSnapshot();
  }

  const tickTimer = setInterval(() => {
    if (game.phase === 'playing') {
      Game.tick(game, config.tickMs / 1000);
      broadcastSnapshot();
    }
  }, config.tickMs);

  const heartbeatTimer = setInterval(() => {
    for (const [conn] of clients) {
      if (!conn.alive) {
        conn.socket.destroy();
        handleClose(conn);
      } else {
        conn.ping();
      }
    }
  }, config.heartbeatMs || 30000);

  function saveGame() {
    if (!saveFile) return;
    try {
      Persistence.saveGame(game, saveFile);
    } catch (e) {
      console.error('Spielstand konnte nicht gespeichert werden:', e.message);
    }
  }

  const saveTimer = saveFile ? setInterval(saveGame, config.saveIntervalMs) : null;

  function close() {
    clearInterval(tickTimer);
    clearInterval(heartbeatTimer);
    if (saveTimer) clearInterval(saveTimer);
    saveGame();
    for (const [conn] of clients) {
      try {
        conn.socket.destroy();
      } catch (e) {}
    }
    clients.clear();
    server.close();
  }

  return { server, game, close, save: saveGame };
}

if (require.main === module) {
  const dataDir = process.env.DATA_DIR || path.join(__dirname, '..', 'data');
  const saveFile = process.env.SAVE_FILE || path.join(dataDir, 'miniaoe-save.json');
  const app = createApp({ saveFile });
  app.server.listen(CONFIG.port, CONFIG.host, () => {
    console.log(`Mini-AoE Server läuft auf http://${CONFIG.host}:${CONFIG.port}`);
    console.log(`Spieler im gleichen WLAN öffnen: http://<IP-dieses-Rechners>:${CONFIG.port}`);
  });
  const shutdown = () => {
    app.close();
    process.exit(0);
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

module.exports = { createApp };
