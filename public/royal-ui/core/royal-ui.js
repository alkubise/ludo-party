/*
 * Royal UI Engine — passive state bridge.
 *
 * Reads the engine's real channels (`room:state`, `battle:state`) through a
 * read-only wrapper installed before the game scripts load. It never emits a
 * game command, never moves a token, never rolls a die and never decides a
 * turn. The UI only consumes the normalised snapshot and the UI-layer events
 * dispatched below.
 */
(function () {
  'use strict';

  var VERSION = '8.14.61';
  var UI_EVENTS = {
    state: 'royalui:state',
    phase: 'royalui:phase',
    turn: 'royalui:turn',
    dice: 'royalui:dice'
  };

  var mode = 'classic';
  if (document.body && document.body.classList && document.body.classList.contains('ludo-classic')) {
    mode = 'classic';
  } else if (/battle\.html(?:[?#]|$)/.test(location.pathname + location.search + location.hash)) {
    mode = 'battle';
  }

  var state = {
    mode: mode,
    phase: 'waiting',
    currentPlayer: null,
    diceValue: null,
    players: [],
    connection: 'connecting',
    roomCode: null,
    winner: null,
    turnMs: null,
    deadline: null,
    legal: []
  };

  var subscribers = [];

  function copy() {
    return {
      mode: state.mode,
      phase: state.phase,
      currentPlayer: state.currentPlayer,
      diceValue: state.diceValue,
      players: state.players.map(function (p) {
        return {
          color: p.color, name: p.name, avatar: p.avatar, connected: p.connected,
          active: p.active, ready: p.ready, bot: p.bot, left: p.left,
          tokens: (p.tokens || []).slice(), done: p.done, skin: p.skin
        };
      }),
      connection: state.connection,
      roomCode: state.roomCode,
      winner: state.winner,
      turnMs: state.turnMs,
      deadline: state.deadline,
      legal: state.legal.slice()
    };
  }

  function emit(name, detail) {
    try {
      document.dispatchEvent(new CustomEvent(name, { detail: detail }));
    } catch (e) {
      // CustomEvent is unavailable only in very old browsers; the public API
      // still works without DOM events.
    }
    subscribers.forEach(function (fn) {
      try { fn(name, detail); } catch (err) { /* one bad listener cannot stop the UI */ }
    });
  }

  function mapClassicPhase(phase) {
    if (phase === 'playing') return 'playing';
    if (phase === 'ended') return 'ended';
    if (phase === 'lobby') return 'waiting';
    return phase || 'waiting';
  }

  function mapBattlePhase(turnPhase) {
    if (turnPhase === 'roll') return 'rolling';
    if (turnPhase === 'move') return 'moving';
    if (turnPhase === 'collect' || turnPhase === 'tactical') return 'collecting';
    if (turnPhase === 'end') return 'ended';
    return turnPhase || 'waiting';
  }

  function normaliseClassic(st) {
    if (!st) return null;
    var scene = (window.BoardAdapter && typeof window.BoardAdapter.scene === 'function')
      ? window.BoardAdapter.scene(st, { theme: st.boardTheme || 'classic' })
      : null;
    var sceneByColor = {};
    if (scene && scene.players) {
      scene.players.forEach(function (p) { sceneByColor[p.color] = p; });
    }
    var players = (st.players || []).filter(function (p) { return !!p; }).map(function (p) {
      var fromScene = sceneByColor[p.color] || {};
      return {
        color: p.color,
        name: p.name,
        avatar: p.avatar,
        connected: p.connected !== false,
        active: !!(fromScene.active || (st.phase === 'playing' && st.turn === p.color && !p.left)),
        ready: !!p.ready,
        bot: !!p.bot,
        left: !!p.left,
        tokens: fromScene.tokens || (p.tokens || []).slice(),
        done: p.done || 0,
        skin: fromScene.skin || null
      };
    });
    var dice = scene ? scene.dice : st.dice;
    return {
      mode: 'classic',
      phase: mapClassicPhase(st.phase),
      currentPlayer: scene ? scene.turn : (st.phase === 'playing' ? st.turn : null),
      diceValue: (dice === undefined || dice === null) ? null : dice,
      players: players,
      roomCode: st.code || null,
      winner: st.winner || null,
      turnMs: (st.turnMs === undefined ? null : st.turnMs),
      deadline: st.deadline || null,
      legal: (scene && scene.legal && scene.legal.list) ? scene.legal.list.slice() : []
    };
  }

  function normaliseBattle(st) {
    if (!st) return null;
    var g = st.game || {};
    var current = null;
    if (window.Battle && typeof window.Battle.currentColor === 'function' && g.players) {
      current = window.Battle.currentColor(g);
    } else if (g.players && g.turnIndex !== undefined) {
      current = g.players[g.turnIndex] || null;
    }
    var players = (st.players || []).filter(function (p) { return !!p; }).map(function (p) {
      return {
        color: p.color,
        name: p.name,
        avatar: p.avatar,
        connected: p.connected !== false,
        active: !!current && current === p.color,
        ready: !!p.ready,
        bot: !!p.bot,
        left: !!p.left,
        tokens: (g.pieces && g.pieces[p.color]) ? g.pieces[p.color].slice() : [],
        done: 0,
        skin: p.skin || null
      };
    });
    var ended = !!(g.winner || st.winner);
    var phase = !st.started ? 'waiting' : (ended ? 'ended' : mapBattlePhase(g.turnPhase));
    var dice = (g.dice === undefined ? null : g.dice);
    return {
      mode: 'battle',
      phase: phase,
      currentPlayer: (st.started && !ended) ? current : null,
      diceValue: (dice === undefined || dice === null) ? null : dice,
      players: players,
      roomCode: st.code || null,
      winner: g.winner || st.winner || null,
      turnMs: null,
      deadline: null,
      legal: []
    };
  }

  function paintDom(next) {
    var roots = [];
    if (document.body) roots.push(document.body);
    var app = document.getElementById('app');
    if (app) roots.push(app);
    roots.forEach(function (root) {
      if (root.dataset.ruMode !== next.mode) root.dataset.ruMode = next.mode;
      if (root.dataset.ruPhase !== next.phase) root.dataset.ruPhase = next.phase;
      if (root.dataset.ruTurn !== (next.currentPlayer || '')) root.dataset.ruTurn = next.currentPlayer || '';
      if (root.dataset.ruConnection !== next.connection) root.dataset.ruConnection = next.connection;
    });
    // Visual-only markers. The engine's own classes are left untouched.
    var cards = document.querySelectorAll('.chip[data-color], .slot[data-color]');
    Array.prototype.forEach.call(cards, function (card) {
      var on = !!next.currentPlayer && card.getAttribute('data-color') === next.currentPlayer;
      if (on) card.setAttribute('data-ru-active', 'true');
      else card.removeAttribute('data-ru-active');
    });
  }

  function ingest(sourceMode, st) {
    var next = sourceMode === 'battle' ? normaliseBattle(st) : normaliseClassic(st);
    if (!next) return state;
    next.mode = sourceMode === 'battle' ? 'battle' : 'classic';
    next.connection = state.connection;

    var prev = copy();
    state.mode = next.mode;
    state.phase = next.phase;
    state.currentPlayer = next.currentPlayer;
    state.diceValue = next.diceValue;
    state.players = next.players;
    state.roomCode = next.roomCode;
    state.winner = next.winner;
    state.turnMs = next.turnMs;
    state.deadline = next.deadline;
    state.legal = next.legal;

    paintDom(state);
    var snapshot = copy();
    emit(UI_EVENTS.state, snapshot);
    if (prev.phase !== snapshot.phase) emit(UI_EVENTS.phase, snapshot);
    if (prev.currentPlayer !== snapshot.currentPlayer) emit(UI_EVENTS.turn, snapshot);
    if (prev.diceValue !== snapshot.diceValue) emit(UI_EVENTS.dice, snapshot);
    return snapshot;
  }

  function setConnection(value) {
    if (state.connection === value) return;
    state.connection = value;
    paintDom(state);
    emit(UI_EVENTS.state, copy());
  }

  function subscribe(fn) {
    if (typeof fn !== 'function') return function () {};
    subscribers.push(fn);
    return function () {
      var i = subscribers.indexOf(fn);
      if (i >= 0) subscribers.splice(i, 1);
    };
  }

  /* Read-only socket tap. Installed before app.js / battle-ui.js run. */
  function patchIo() {
    var original = window.io;
    if (typeof original !== 'function' || original.__royalWrapped) return;
    function wrapped() {
      var socket = original.apply(this, arguments);
      if (socket && typeof socket.on === 'function') {
        socket.on('connect', function () { setConnection('connected'); });
        socket.on('disconnect', function () { setConnection('disconnected'); });
        socket.on('connect_error', function () { setConnection('connecting'); });
        socket.on('room:state', function (st) { ingest('classic', st); });
        socket.on('battle:state', function (st) { ingest('battle', st); });
      }
      return socket;
    }
    wrapped.__royalWrapped = true;
    window.io = wrapped;
  }

  var api = {
    version: VERSION,
    mode: mode,
    events: UI_EVENTS,
    getState: copy,
    subscribe: subscribe,
    ingest: ingest,
    setConnection: setConnection,
    normaliseClassic: normaliseClassic,
    normaliseBattle: normaliseBattle
  };

  window.RoyalUI = api;
  patchIo();
}());
