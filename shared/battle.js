/*
 * Ludo Party – shared Battle Arena pure game rules (Slice A).
 *
 * Pure logic only: no sockets, no DOM, no server. Loaded by Node (require)
 * and by the browser (<script>), so client and server agree on rules.
 *
 * Depends on shared/ludo.js (geometry + Ludo move helpers).
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    const L = require('./ludo');
    module.exports = factory(L);
  } else {
    root.Battle = factory(root.Ludo);
  }
})(typeof self !== 'undefined' ? self : this, function (L) {
  'use strict';

  const COLORS = L.COLORS;
  const INV_MAX = 3;
  const RES_CAP = { metal: 6, energy: 6 };
  const CRAFT_COST = { shield: { energy: 2 }, sword: { metal: 2 }, barrier: { metal: 3 } };
  const BARRIER_HP = 2;
  const BARRIER_ROUNDS = 2;
  const RESOURCE_RESPAWN_ROUNDS = 2;
  const ATTACK_RANGE = 3;
  const WEAPONS = ['sword', 'bow', 'shield', 'bomb'];
  const RESOURCES = ['metal', 'energy'];
  const STARTING_RESOURCES = { metal: 0, energy: 0 };
  const MAX_HEALTH = 100;

  // ---------- Power-ups (Map 2) ----------
  // Pickup cells on the shared track. They avoid every safe cell (starts and
  // star cells), so a pickup never hides the safe marker.
  const POWER_KINDS = ['shield', 'freeze', 'swap', 'magnet', 'steal', 'teleport', 'lightning', 'bomb'];
  const POWER_CELLS = [
    { node: 5, type: 'shield' },
    { node: 18, type: 'shield' }, { node: 31, type: 'shield' }, { node: 44, type: 'shield' }
  ];
  const MYSTERY_CELLS = [11, 24, 37, 50];
  const POWER_RESPAWN_ROUNDS = 3;
  const BOMB_LIFETIME_ROUNDS = 4;
  const BOMB_RANGE = 6;
  const MAGNET_RANGE = 8;
  const TELEPORT_RANGE = 6;
  const MAGNET_PULL = 4;
  const FREEZE_TURNS = 1;

  // Old resource cells, kept so the old events still work until they go away.
  const RESOURCE_CELLS = [5, 18, 31, 44];
  const CRATE_CELLS = [8, 21, 34, 47];
  const RESOURCE_CELL_TYPE = {};
  RESOURCE_CELLS.forEach(function (idx, i) { RESOURCE_CELL_TYPE[idx] = (i % 2 === 0) ? 'metal' : 'energy'; });

  // ---------- Graph over the board ----------
  const GRAPH = (function buildGraph() {
    const adj = {};
    function add(a, b) { (adj[a] = adj[a] || []).push(b); (adj[b] = adj[b] || []).push(a); }
    for (let i = 0; i < 52; i++) add(i, (i + 1) % 52);
    COLORS.forEach(function (c) {
      const entry = (L.START[c] + 50) % 52;
      add(entry, 'L:' + c + ':0');
      for (let i = 0; i < 4; i++) add('L:' + c + ':' + i, 'L:' + c + ':' + (i + 1));
      add('L:' + c + ':4', 'F:' + c);
    });
    return adj;
  })();

  function neighbors(n) { return GRAPH[n] || []; }

  function bfs(start, goal, blocked) {
    if (start === goal) return 0;
    const seen = new Set([start]);
    const q = [[start, 0]];
    while (q.length) {
      const cur = q.shift();
      for (const nb of neighbors(cur[0])) {
        if (blocked && blocked.has(nb)) continue;
        if (nb === goal) return cur[1] + 1;
        if (!seen.has(nb)) { seen.add(nb); q.push([nb, cur[1] + 1]); }
      }
    }
    return Infinity;
  }

  function shortestPath(start, goal, blocked) {
    // returns array of node ids from start to goal (inclusive) or null
    if (start === goal) return [start];
    const prev = {}; const seen = new Set([start]); const q = [start];
    while (q.length) {
      const cur = q.shift();
      for (const nb of neighbors(cur)) {
        if (blocked && blocked.has(nb)) continue;
        if (seen.has(nb)) continue;
        seen.add(nb); prev[nb] = cur; q.push(nb);
        if (nb === goal) {
          const path = [goal]; let p = goal;
          while (prev[p] !== undefined) { p = prev[p]; path.unshift(p); if (p === start) break; }
          return path;
        }
      }
    }
    return null;
  }

  function tokenNode(color, pos) {
    if (pos === -1) return null;
    if (pos <= L.LAST_TRACK) return L.trackIndex(color, pos);
    if (pos < L.FINISH) return 'L:' + color + ':' + (pos - L.LANE_FIRST);
    return 'F:' + color;
  }

  function isSafeTrack(idx) { return L.SAFE.has(idx); }

  // ---------- State ----------
  function newGame(players) {
    const colors = Array.isArray(players) ? players.slice() : COLORS.slice(0, players);
    const state = {
      players: colors,
      turnIndex: 0,
      turnPhase: 'roll',
      dice: null,
      sixes: 0,
      round: 1,
      pieces: {},
      resources: {},
      inventory: {},
      shields: {},
      barriers: [],
      resourceCells: {},
      crateCells: {},
      powerCells: {},
      bombs: [],
      lastPowerup: {},
      frozen: {}, thaw: {},
      lastMove: null,
      captures: {},
      turnActionUsed: false,
      bonusMove: false,
      winner: null,
      version: 1,
      opLog: []
    };
    colors.forEach(function (c) {
      state.pieces[c] = [-1, -1, -1, -1];
      state.resources[c] = { metal: STARTING_RESOURCES.metal, energy: STARTING_RESOURCES.energy };
      state.inventory[c] = [];
      state.shields[c] = {};
      state.frozen[c] = {};
      state.lastPowerup[c] = null;
    });
    POWER_CELLS.forEach(function (cell) { state.powerCells[cell.node] = { type: cell.type, available: true, respawnIn: 0 }; });
    MYSTERY_CELLS.forEach(function (node) { state.powerCells[node] = { type: 'random', available: true, respawnIn: 0 }; });
    RESOURCE_CELLS.forEach(function (idx) { state.resourceCells[idx] = { available: true, respawnIn: 0, type: RESOURCE_CELL_TYPE[idx] }; });
    CRATE_CELLS.forEach(function (idx) { state.crateCells[idx] = { available: true, respawnIn: 0 }; });
    return state;
  }

  function clone(state) { return JSON.parse(JSON.stringify(state)); }

  function currentColor(state) { return state.players[state.turnIndex]; }

  function isOpProcessed(state, opId) {
    return !!opId && state.opLog.indexOf(opId) >= 0;
  }

  function markOp(state, opId) {
    if (opId && state.opLog.indexOf(opId) < 0) state.opLog.push(opId);
  }

  function bump(state) { state.version = (state.version || 0) + 1; }

  function isFrozen(state, color, pieceIndex) {
    return !!(state.frozen && state.frozen[color] && state.frozen[color][pieceIndex] > 0);
  }

  function legalPieces(state, color) {
    return L.legalMoves(state.pieces[color], state.dice == null ? 0 : state.dice).filter(function (i) {
      // A frozen piece waits one full turn of its owner.
      return !isFrozen(state, color, i);
    });
  }

  // ---------- Turn ----------
  function rollDice(state, color, roll, opId) {
    if (isOpProcessed(state, opId)) return { ok: true, duplicate: true, state: state };
    if (color !== currentColor(state)) return { ok: false, error: 'NOT_YOUR_TURN', state: state };
    if (state.turnPhase !== 'roll') return { ok: false, error: 'BAD_PHASE', state: state };
    if (typeof roll !== 'number' || roll < 1 || roll > 6) return { ok: false, error: 'BAD_ROLL', state: state };
    if (state.winner) return { ok: false, error: 'GAME_OVER', state: state };
    // Three sixes in a row forfeit the turn, like Classic.
    state.event = {type:'roll',color,roll};
    state.sixes = !state.memory && roll === 6 ? (state.sixes || 0) + 1 : 0;
    if (state.sixes >= 3) {
      state.sixes = 0;
      state.dice = null;
      advanceTurn(state);
      markOp(state, opId); bump(state);
      return { ok: true, state: state, roll: roll, passed: true, triple: true };
    }
    state.dice = roll;
    state.turnPhase = 'move';
    // Nothing can move, so the turn passes at once. There is no End turn button.
    if (legalPieces(state, color).length === 0) {
      state.dice = null;
      advanceTurn(state);
    }
    markOp(state, opId); bump(state);
    return { ok: true, state: state, roll: roll, passed: state.turnPhase === 'roll' };
  }

  function movePiece(state, color, pieceIndex, opId) {
    if (isOpProcessed(state, opId)) return { ok: true, duplicate: true, state: state };
    if (color !== currentColor(state)) return { ok: false, error: 'NOT_YOUR_TURN', state: state };
    if (state.turnPhase !== 'move') return { ok: false, error: 'BAD_PHASE', state: state };
    if (state.dice == null) return { ok: false, error: 'NO_DICE', state: state };
    const lp = legalPieces(state, color);
    if (lp.indexOf(pieceIndex) < 0) return { ok: false, error: 'ILLEGAL_MOVE', state: state };

    // Build proxy players for Ludo moveToken
    const players = {};
    state.players.forEach(function (c) { players[c] = { tokens: state.pieces[c].slice(), left: false }; });
    const {steps,boost,trap}=stride(state,color,pieceIndex);
    const origin=state.pieces[color][pieceIndex];
    const res = steps===0?{from:origin,to:origin,captured:[],finished:false}:L.moveToken(players, color, pieceIndex, steps);
    if(trap&&trap.kind!=='wall')state.war.traps.splice(state.war.traps.indexOf(trap),1);
    if(state.war)state.war.dash=null;
    // sync back
    state.players.forEach(function (c) { state.pieces[c] = players[c].tokens.slice(); });

    const to = res.to;
    const node = (to >= 0 && to <= L.LAST_TRACK) ? L.trackIndex(color, to) : null;

    // A shield holds its piece on the cell: the shield is spent, the piece stays.
    const held = [];
    if (res.captured.length) {
      res.captured.slice().forEach(function (v) {
        const sh = state.shields[v.color] && state.shields[v.color][v.token];
        if (!sh) return;
        delete state.shields[v.color][v.token];
        state.pieces[v.color][v.token] = v.from;
        held.push({ color: v.color, token: v.token, from: v.from });
        res.captured.splice(res.captured.indexOf(v), 1);
      });
    }

    // A bomb waits on a track cell. The first enemy piece that stops on it
    // goes back to its base, and the bomb is used up. A shield stops this too.
    let bombHit = false;
    let bombBlocked = false;
    if (node != null) {
      const bi = state.bombs.findIndex(function (b) { return b.node === node && b.owner !== color; });
      if (bi >= 0) {
        state.bombs.splice(bi, 1);
        if (state.shields[color][pieceIndex]) {
          delete state.shields[color][pieceIndex];
          bombBlocked = true;
        } else {
          state.pieces[color][pieceIndex] = -1;
          bombHit = true;
        }
      }
    }

    // Collect crossed chests in travel order. Never consume a chest when full.
    const pickups=[];
    for(let step=Math.max(0,res.from+1);step<=Math.min(to,L.LAST_TRACK);step++){
      if(bombHit && step===to)break;
      const cell=L.trackIndex(color,step);
      if(state.powerCells[cell]?.available && state.inventory[color].length<INV_MAX){
        const kind=takeChest(state,cell);
        state.inventory[color].push(kind);
        pickups.push({node:cell,kind,step});
      }
    }
    const picked=pickups[0]?.kind||null;
    state.captures[color]=(state.captures[color]||0)+res.captured.length;
    for(const v of res.captured){
      if(state.war)state.war.hp[v.color][v.token]=100;
      if(isFrozen(state,v.color,v.token))state.thaw[v.color]=true;
      delete state.frozen[v.color][v.token];
    }
    if(to>L.LAST_TRACK)delete state.shields[color][pieceIndex];

    if(state.war&&res.captured.length)state.war.energy[color]=Math.min(5,state.war.energy[color]+1);
    const injury=trap?.kind==="trap"?damage(state,color,pieceIndex,50,trap.owner):null;
    const rolled = state.dice;
    const won = checkWinner(state);

    const extraRoll = !won && ((!state.memory && rolled === 6) || res.captured.length > 0 || res.finished);
    state.lastMove = { color: color, piece: pieceIndex, from: res.from, to: state.pieces[color][pieceIndex], captured: res.captured, picked: picked, bomb: bombHit };
    state.event={type:'move',boost,...injury,trapped:!!trap,...state.lastMove,landed:to,held,bombBlocked,pickups};
    state.dice = null;
    if (won) {
      state.turnPhase = 'end';
      state.bonusMove = false;
    } else if (extraRoll) {
      state.bonusMove = false;
      state.turnPhase = 'roll';
    } else {
      // Like Classic: the turn passes on its own after the move.
      advanceTurn(state);
    }
    markOp(state, opId); bump(state);
    return { ok: true, state: state, from: res.from, to: res.to, captured: res.captured, held: held, finished: res.finished, picked: picked, bomb: bombHit, bombBlocked: bombBlocked, extraRoll: extraRoll, winner: !!won };
  }

  function collectResource(state, color, pieceIndex, opId) {
    if (isOpProcessed(state, opId)) return { ok: true, duplicate: true, state: state };
    if (color !== currentColor(state)) return { ok: false, error: 'NOT_YOUR_TURN', state: state };
    if (state.turnPhase !== 'collect') return { ok: false, error: 'BAD_PHASE', state: state };
    const pos = state.pieces[color][pieceIndex];
    if (pos < 0 || pos > L.LAST_TRACK) return { ok: false, error: 'NOT_ON_TRACK', state: state };
    const node = L.trackIndex(color, pos);
    const cell = state.resourceCells[node];
    if (!cell || !cell.available) return { ok: false, error: 'NO_RESOURCE', state: state };
    const type = cell.type;
    if (state.resources[color][type] >= RES_CAP[type]) return { ok: false, error: 'CAP_REACHED', state: state };
    state.resources[color][type] = Math.min(RES_CAP[type], state.resources[color][type] + 1);
    cell.available = false;
    cell.respawnIn = RESOURCE_RESPAWN_ROUNDS;
    state.turnPhase = 'tactical';
    markOp(state, opId); bump(state);
    return { ok: true, state: state, resource: type };
  }

  function openCrate(state, color, pieceIndex, reward, opId) {
    if (isOpProcessed(state, opId)) return { ok: true, duplicate: true, state: state };
    if (color !== currentColor(state)) return { ok: false, error: 'NOT_YOUR_TURN', state: state };
    if (state.turnPhase !== 'collect') return { ok: false, error: 'BAD_PHASE', state: state };
    const pos = state.pieces[color][pieceIndex];
    if (pos < 0 || pos > L.LAST_TRACK) return { ok: false, error: 'NOT_ON_TRACK', state: state };
    const node = L.trackIndex(color, pos);
    const cell = state.crateCells[node];
    if (!cell || !cell.available) return { ok: false, error: 'NO_CRATE', state: state };
    // apply reward (server decides); reward = {metal?,energy?,item?}
    const r = reward || {};
    if (r.metal) state.resources[color].metal = Math.min(RES_CAP.metal, state.resources[color].metal + r.metal);
    if (r.energy) state.resources[color].energy = Math.min(RES_CAP.energy, state.resources[color].energy + r.energy);
    if (r.item) {
      if (state.inventory[color].length >= INV_MAX) return { ok: false, error: 'INV_FULL', state: state };
      state.inventory[color].push(r.item);
    }
    cell.available = false;
    cell.respawnIn = RESOURCE_RESPAWN_ROUNDS;
    state.turnPhase = 'tactical';
    markOp(state, opId); bump(state);
    return { ok: true, state: state };
  }

  function skipCollect(state, color, opId) {
    if (color !== currentColor(state)) return { ok: false, error: 'NOT_YOUR_TURN', state: state };
    if (state.turnPhase !== 'collect') return { ok: false, error: 'BAD_PHASE', state: state };
    state.turnPhase = 'tactical';
    markOp(state, opId); bump(state);
    return { ok: true, state: state };
  }

  function craftItem(state, color, item, opId) {
    if (isOpProcessed(state, opId)) return { ok: true, duplicate: true, state: state };
    if (color !== currentColor(state)) return { ok: false, error: 'NOT_YOUR_TURN', state: state };
    if (state.turnPhase !== 'tactical') return { ok: false, error: 'BAD_PHASE', state: state };
    if (state.turnActionUsed) return { ok: false, error: 'ACTION_USED', state: state };
    if (state.winner) return { ok: false, error: 'GAME_OVER', state: state };
    const cost = CRAFT_COST[item];
    if (!cost) return { ok: false, error: 'UNKNOWN_ITEM', state: state };
    if (state.inventory[color].length >= INV_MAX) return { ok: false, error: 'INV_FULL', state: state };
    for (const res in cost) {
      if (state.resources[color][res] < cost[res]) return { ok: false, error: 'INSUFFICIENT_' + res.toUpperCase(), state: state };
    }
    for (const res in cost) state.resources[color][res] -= cost[res];
    state.inventory[color].push(item);
    state.turnActionUsed = true;
    markOp(state, opId); bump(state);
    return { ok: true, state: state };
  }

  function useShield(state, color, pieceIndex, opId) {
    if (isOpProcessed(state, opId)) return { ok: true, duplicate: true, state: state };
    if (color !== currentColor(state)) return { ok: false, error: 'NOT_YOUR_TURN', state: state };
    if (state.turnPhase !== 'tactical') return { ok: false, error: 'BAD_PHASE', state: state };
    if (state.turnActionUsed) return { ok: false, error: 'ACTION_USED', state: state };
    const idx = state.inventory[color].indexOf('shield');
    if (idx < 0) return { ok: false, error: 'NO_SHIELD', state: state };
    if (!Number.isInteger(pieceIndex) || pieceIndex < 0 || pieceIndex > 3) return { ok: false, error: 'BAD_PIECE', state: state };
    if (state.pieces[color][pieceIndex] === L.FINISH) return { ok: false, error: 'ALREADY_FINISHED', state: state };
    if (state.pieces[color][pieceIndex] === -1) return { ok: false, error: 'IN_BASE', state: state };
    state.inventory[color].splice(idx, 1);
    state.shields[color][pieceIndex] = true;
    state.turnActionUsed = true;
    markOp(state, opId); bump(state);
    return { ok: true, state: state };
  }

  function advanceTurn(state) {
    const color = currentColor(state);
    // A freeze ends after the frozen owner has spent one turn.
    delete state.thaw[color];
    if(!state.turnActionUsed) state.lastPowerup[color]=null;
    const fr = state.frozen && state.frozen[color];
    if (fr) {
      Object.keys(fr).forEach(function (k) {
        fr[k] = fr[k] - 1;
        if (fr[k] <= 0) { delete fr[k]; state.thaw[color]=true; }
      });
    }
    const n = state.players.length;
    const prevIndex = state.turnIndex;
    state.turnIndex = (state.turnIndex + 1) % n;
    if(state.war){
      const next=currentColor(state),w=state.war;
      w.dash=null;
      w.traps=w.traps.filter(t=>t.owner!==next);
      state.shields[next]={};
      w.energy[next]=Math.min(5,w.energy[next]+(state.round===1&&state.turnIndex!==0?0:1));
    }
    const wrapped = state.turnIndex <= prevIndex;
    if (wrapped) {
      state.round += 1;
      // respawn resources/crates
      Object.keys(state.resourceCells).forEach(function (k) {
        const c = state.resourceCells[k];
        if (!c.available && c.respawnIn > 0) { c.respawnIn -= 1; if (c.respawnIn <= 0) c.available = true; }
      });
      Object.keys(state.crateCells).forEach(function (k) {
        const c = state.crateCells[k];
        if (!c.available && c.respawnIn > 0) { c.respawnIn -= 1; if (c.respawnIn <= 0) c.available = true; }
      });
      // barriers expiry
      state.barriers = state.barriers.filter(function (b) {
        if (b.expiresRound <= state.round) return false;
        return true;
      });
      // power-up cells come back
      Object.keys(state.powerCells || {}).forEach(function (k) {
        const c = state.powerCells[k];
        if (!c.available && c.respawnIn > 0) { c.respawnIn -= 1; if (c.respawnIn <= 0) c.available = true; }
      });
      // bombs expire
      state.bombs = (state.bombs || []).filter(function (b) { return b.expiresRound > state.round; });
    }
    state.dice = null;
    state.turnPhase = 'roll';
    state.turnActionUsed = false;
    state.bonusMove = false;
    state.sixes = 0;
    checkWinner(state);
    return state;
  }

  function endTurn(state, color, opId) {
    if (isOpProcessed(state, opId)) return { ok: true, duplicate: true, state: state };
    if (color !== currentColor(state)) return { ok: false, error: 'NOT_YOUR_TURN', state: state };
    if (state.winner) return { ok: false, error: 'GAME_OVER', state: state };
    advanceTurn(state);
    markOp(state, opId); bump(state);
    return { ok: true, state: state };
  }

  function checkWinner(state) {
    for (const c of state.players) {
      if (state.pieces[c].every(function (p) { return p === L.FINISH; })) {
        state.winner = c;
        return c;
      }
    }
    return null;
  }

  // ---------- Attack ----------
  function attack(state, attackerColor, attackerPiece, targetColor, targetPiece, opId) {
    if (isOpProcessed(state, opId)) return { ok: true, duplicate: true, state: state };
    if (attackerColor !== currentColor(state)) return { ok: false, error: 'NOT_YOUR_TURN', state: state };
    if (state.turnPhase !== 'tactical') return { ok: false, error: 'BAD_PHASE', state: state };
    if (state.turnActionUsed) return { ok: false, error: 'ACTION_USED', state: state };
    if (attackerColor === targetColor) return { ok: false, error: 'SAME_PLAYER', state: state };
    if (state.players.indexOf(targetColor) < 0) return { ok: false, error: 'UNKNOWN_TARGET_PLAYER', state: state };
    if (attackerPiece < 0 || attackerPiece > 3 || targetPiece < 0 || targetPiece > 3) return { ok: false, error: 'BAD_PIECE', state: state };
    const idx = state.inventory[attackerColor].indexOf('sword');
    if (idx < 0) return { ok: false, error: 'NO_SWORD', state: state };
    const aPos = state.pieces[attackerColor][attackerPiece];
    const tPos = state.pieces[targetColor][targetPiece];
    if (aPos === -1 || aPos === L.FINISH) return { ok: false, error: 'ATTACKER_NOT_ON_BOARD', state: state };
    if (tPos === -1 || tPos === L.FINISH) return { ok: false, error: 'TARGET_NOT_ATTACKABLE', state: state };
    const aNode = tokenNode(attackerColor, aPos);
    const tNode = tokenNode(targetColor, tPos);
    if (aNode == null || tNode == null) return { ok: false, error: 'BAD_NODE', state: state };
    // safe cell protection
    if (typeof tNode === 'number' && isSafeTrack(tNode)) return { ok: false, error: 'TARGET_SAFE', state: state };
    // range
    const dist = bfs(aNode, tNode, new Set(state.barriers.map(function (b) { return b.node; })));
    // barriers block path: if a barrier lies on shortest path, block. Use path check.
    const blockedNodes = new Set(state.barriers.map(function (b) { return b.node; }));
    const path = shortestPath(aNode, tNode, blockedNodes);
    if (!path || path.length - 1 > ATTACK_RANGE || path.length - 1 < 1) return { ok: false, error: 'OUT_OF_RANGE', state: state };
    // also ensure no barrier on path (already handled by blocked set in shortestPath; if path exists avoiding barriers, ok)
    // execute
    state.inventory[attackerColor].splice(idx, 1);
    let shieldConsumed = false;
    if (state.shields[targetColor][targetPiece]) {
      delete state.shields[targetColor][targetPiece];
      shieldConsumed = true;
    } else {
      state.pieces[targetColor][targetPiece] = -1;
    }
    state.turnActionUsed = true;
    markOp(state, opId); bump(state);
    return { ok: true, state: state, shieldConsumed: shieldConsumed, targetReturned: !shieldConsumed };
  }

  function attackBarrier(state, attackerColor, attackerPiece, barrierId, opId) {
    if (isOpProcessed(state, opId)) return { ok: true, duplicate: true, state: state };
    if (attackerColor !== currentColor(state)) return { ok: false, error: 'NOT_YOUR_TURN', state: state };
    if (state.turnPhase !== 'tactical') return { ok: false, error: 'BAD_PHASE', state: state };
    if (state.turnActionUsed) return { ok: false, error: 'ACTION_USED', state: state };
    const idx = state.inventory[attackerColor].indexOf('sword');
    if (idx < 0) return { ok: false, error: 'NO_SWORD', state: state };
    const barrier = state.barriers.find(function (b) { return b.id === barrierId; });
    if (!barrier) return { ok: false, error: 'NO_BARRIER', state: state };
    if (barrier.owner === attackerColor) return { ok: false, error: 'OWN_BARRIER', state: state };
    const aPos = state.pieces[attackerColor][attackerPiece];
    if (aPos === -1 || aPos === L.FINISH) return { ok: false, error: 'ATTACKER_NOT_ON_BOARD', state: state };
    const aNode = tokenNode(attackerColor, aPos);
    const blockedNodes = new Set(state.barriers.filter(function (b) { return b.id !== barrierId; }).map(function (b) { return b.node; }));
    const path = shortestPath(aNode, barrier.node, blockedNodes);
    if (!path || path.length - 1 > ATTACK_RANGE || path.length - 1 < 1) return { ok: false, error: 'OUT_OF_RANGE', state: state };
    state.inventory[attackerColor].splice(idx, 1);
    barrier.hp -= 1;
    let destroyed = false;
    if (barrier.hp <= 0) {
      state.barriers = state.barriers.filter(function (b) { return b.id !== barrierId; });
      destroyed = true;
    }
    state.turnActionUsed = true;
    markOp(state, opId); bump(state);
    return { ok: true, state: state, destroyed: destroyed, hp: barrier.hp };
  }

  // ---------- Barriers ----------
  function barrierAllowedNode(state, nodeId) {
    // static: not safe, not start, not finish
    if (typeof nodeId !== 'number') {
      // lane node string: allow? barriers on lanes allowed but deadlock checked later
      return true;
    }
    if (isSafeTrack(nodeId)) return false;
    for (const c of COLORS) if (L.START[c] === nodeId) return false;
    return true;
  }

  function nodeOccupied(state, nodeId) {
    for (const c of state.players) {
      for (const p of state.pieces[c]) {
        const n = tokenNode(c, p);
        if (n === nodeId) return true;
      }
    }
    return false;
  }

  function hasPathToFinish(state, color, pieceIndex) {
    const pos = state.pieces[color][pieceIndex];
    if (pos === -1 || pos === L.FINISH) return true;
    const node = tokenNode(color, pos);
    const finish = 'F:' + color;
    const blocked = new Set(state.barriers.map(function (b) { return b.node; }));
    return shortestPath(node, finish, blocked) !== null;
  }

  function deadlockAfterPlace(state) {
    for (const c of state.players) {
      for (let i = 0; i < 4; i++) {
        if (state.pieces[c][i] === L.FINISH || state.pieces[c][i] === -1) continue;
        if (!hasPathToFinish(state, c, i)) return true;
      }
    }
    return false;
  }

  let _barrierSeq = 1;
  function placeBarrier(state, color, nodeId, opId) {
    if (isOpProcessed(state, opId)) return { ok: true, duplicate: true, state: state };
    if (color !== currentColor(state)) return { ok: false, error: 'NOT_YOUR_TURN', state: state };
    if (state.turnPhase !== 'tactical') return { ok: false, error: 'BAD_PHASE', state: state };
    if (state.turnActionUsed) return { ok: false, error: 'ACTION_USED', state: state };
    const idx = state.inventory[color].indexOf('barrier');
    if (idx < 0) return { ok: false, error: 'NO_BARRIER_ITEM', state: state };
    if (state.barriers.some(function (b) { return b.owner === color; })) return { ok: false, error: 'BARRIER_EXISTS', state: state };
    if (!barrierAllowedNode(state, nodeId)) return { ok: false, error: 'BAD_CELL', state: state };
    if (nodeOccupied(state, nodeId)) return { ok: false, error: 'CELL_OCCUPIED', state: state };
    if (state.barriers.some(function (b) { return b.node === nodeId; })) return { ok: false, error: 'CELL_OCCUPIED', state: state };
    // tentative place
    const barrier = { id: 'b' + (_barrierSeq++), owner: color, node: nodeId, hp: BARRIER_HP, expiresRound: state.round + BARRIER_ROUNDS };
    state.barriers.push(barrier);
    if (deadlockAfterPlace(state)) {
      state.barriers = state.barriers.filter(function (b) { return b.id !== barrier.id; });
      return { ok: false, error: 'DEADLOCK', state: state };
    }
    state.inventory[color].splice(idx, 1);
    state.turnActionUsed = true;
    markOp(state, opId); bump(state);
    return { ok: true, state: state, barrierId: barrier.id };
  }

  function endTactical(state, color, opId) {
    // allow ending turn without action: just call endTurn
    return endTurn(state, color, opId);
  }

  // ---------- Bot helpers (Phase 3) ----------
  function botChooseMove(state, color, difficulty) {
    const legal = legalPieces(state, color);
    if (!legal || legal.length === 0) return null;
    if (difficulty === 'easy') return legal[Math.floor(Math.random() * legal.length)];
    if(state.war){
      // Resolve each legal move on a copy so walls, dash and shields use live rules.
      let score=-Infinity, choice=legal[0];
      for(const i of legal){
        const trial=clone({...state,opLog:[]});
        if(!movePiece(trial,color,i).ok)continue;
        const e=trial.event, node=field(trial,color,i);
        let value=(e.defeated?-80:e.damage?-15:0)+e.to-e.from+e.to/16+e.captured.length*45+e.held.length*4;
        if(e.to===L.FINISH)value+=150;
        if(e.to===e.from)value-=30;
        if(e.from===-1)value+=6;
        if(difficulty==='hard'){
          if(node===null||L.SAFE.has(node))value+=7;
          else if(!trial.shields[color][i])value-=exposure(trial,color,node)*2;
          for(const v of e.captured)value+=v.from/3;
        }
        if(value>score){score=value;choice=i}
      }
      return choice;
    }
    // prefer piece closest to finish
    let best = legal[0], bestPos = -999;
    for (const i of legal) {
      const pos = state.pieces[color][i];
      if (pos > bestPos) { bestPos = pos; best = i; }
    }
    // bring out a base piece on a 6 if none on track
    if (state.dice === 6) {
      const basePieces = legal.filter((i) => state.pieces[color][i] === -1);
      const onTrack = legal.filter((i) => state.pieces[color][i] >= 0);
      if (basePieces.length && onTrack.length === 0) return basePieces[0];
    }
    if (difficulty === 'hard') {
      // prefer finishing move if possible
      for (const i of legal) {
        const sim = clone(state);
        const players = {};
        state.players.forEach(function (c) { players[c] = { tokens: sim.pieces[c].slice(), left: false }; });
        try { L.moveToken(players, color, i, state.dice); if (players[color].tokens[i] === L.FINISH) return i; } catch (e) {}
      }
    }
    return best;
  }

  function botChooseCollect(state, color, difficulty, hasResource, hasCrate) {
    if (difficulty === 'easy') return (Math.random() < 0.5) ? 'collect' : 'skip';
    // always collect/open if available
    if (hasResource) return 'collect';
    if (hasCrate) return 'crate';
    return 'skip';
  }

  function botChooseTactical(state, color, difficulty) {
    if (state.turnActionUsed) return null;
    const inv = state.inventory[color] || [];
    // shield: use on a piece on track if no shield already
    const hasShield = inv.indexOf('shield') >= 0;
    if (hasShield) {
      for (let i = 0; i < 4; i++) {
        if (state.pieces[color][i] >= 0 && state.pieces[color][i] !== L.FINISH && !state.shields[color][i]) {
          if (difficulty !== 'easy' || Math.random() < 0.7) return { type: 'shield', piece: i };
        }
      }
    }
    // attack: if sword available and enemy in range
    const hasSword = inv.indexOf('sword') >= 0;
    if (hasSword && difficulty !== 'easy') {
      for (let ai = 0; ai < 4; ai++) {
        const aPos = state.pieces[color][ai];
        if (aPos === -1 || aPos === L.FINISH) continue;
        for (const tc of state.players) {
          if (tc === color) continue;
          for (let ti = 0; ti < 4; ti++) {
            const tPos = state.pieces[tc][ti];
            if (tPos === -1 || tPos === L.FINISH) continue;
            const tNode = tokenNode(tc, tPos);
            if (typeof tNode === 'number' && isSafeTrack(tNode)) continue;
            const aNode = tokenNode(color, aPos);
            const blocked = new Set(state.barriers.map(function (b) { return b.node; }));
            const path = shortestPath(aNode, tNode, blocked);
            if (path && path.length - 1 <= ATTACK_RANGE && path.length - 1 >= 1) {
              return { type: 'attack', attackerPiece: ai, targetColor: tc, targetPiece: ti };
            }
          }
        }
      }
    }
    // craft: if resources enough
    if (difficulty !== 'easy') {
      // shield
      if (state.resources[color].energy >= CRAFT_COST.shield.energy && inv.length < INV_MAX && inv.indexOf('shield') < 0) {
        return { type: 'craft', item: 'shield' };
      }
      if (state.resources[color].metal >= CRAFT_COST.sword.metal && inv.length < INV_MAX && inv.indexOf('sword') < 0) {
        return { type: 'craft', item: 'sword' };
      }
      if (state.resources[color].metal >= CRAFT_COST.barrier.metal && inv.length < INV_MAX && inv.indexOf('barrier') < 0 && !state.barriers.some(function (b) { return b.owner === color; })) {
        return { type: 'craft', item: 'barrier' };
      }
    }
    // place barrier: if has barrier item and no own barrier
    if (inv.indexOf('barrier') >= 0 && !state.barriers.some(function (b) { return b.owner === color; })) {
      // find a node on current piece path? use first piece on track
      for (let i = 0; i < 4; i++) {
        const pos = state.pieces[color][i];
        if (pos >= 0 && pos <= L.LAST_TRACK) {
          const node = L.trackIndex(color, pos);
          if (barrierAllowedNode(state, node) && !nodeOccupied(state, node)) {
            return { type: 'placeBarrier', node: node };
          }
        }
      }
    }
    return null;
  }

  // ---------- Power-ups ----------
  function onTrack(pos) { return pos >= 0 && pos <= L.LAST_TRACK; }

  function ownPieceOnTrack(state, color, pieceIndex) {
    if (!Number.isInteger(pieceIndex) || pieceIndex < 0 || pieceIndex > 3) return null;
    const pos = state.pieces[color][pieceIndex];
    return onTrack(pos) ? pos : null;
  }

  function enemyPieceOnTrack(state, color, targetColor, targetPiece) {
    if (targetColor === color) return null;
    if (state.players.indexOf(targetColor) < 0) return null;
    if (!Number.isInteger(targetPiece) || targetPiece < 0 || targetPiece > 3) return null;
    const pos = state.pieces[targetColor][targetPiece];
    return onTrack(pos) ? pos : null;
  }

  function takeChest(state,node) {
    const cell=state.powerCells[node];
    cell.available=false;
    cell.respawnIn=POWER_RESPAWN_ROUNDS;
    return cell.type==='random'?POWER_KINDS[Math.floor(Math.random()*POWER_KINDS.length)]:cell.type;
  }

  const costs=Object.freeze({bow:2,shield:2,trap:1,dash:2,sword:3,spear:4,heal:2,wall:2,horn:0});
  function loadout(input){
    if(Array.isArray(input))input=input.map(k=>k==='fire'?'spear':k);
    return Array.isArray(input)&&input.length===3&&new Set(input).size===3&&
      input.every(k=>typeof k==='string'&&Object.hasOwn(costs,k))?input.slice():['bow','shield','trap'];
  }
  function equipWar(g,seats={}){
    g.war={hp:{},energy:{},traps:[],dash:null};
    g.powerCells={};g.resourceCells={};g.crateCells={};
    for(const c of g.players){
      g.war.hp[c]=g.pieces[c].map(()=>100);
      g.war.energy[c]=2;
      const seat=seats[c];
      const bots={easy:['trap','shield','dash'],normal:['bow','wall','shield'],hard:['sword','spear','heal']};
      g.inventory[c]=loadout(seat?.isBot?bots[seat.difficulty]:seat?.kit);
    }
  }
  function field(g,c,i){
    const p=g.pieces[c][i];
    return p>=0&&p<=L.LAST_TRACK?L.trackIndex(c,p):null;
  }
  // HP belongs to the seat and pawn index, independent of board coordinates.
  function damage(g,c,i,amount,attacker){
    const w=g.war,remaining=Math.max(0,w.hp[c][i]-amount);
    w.hp[c][i]=remaining||100;
    if(!remaining){
      g.pieces[c][i]=-1;
      delete g.shields[c][i];
      g.captures[attacker]=(g.captures[attacker]||0)+1;
      w.energy[attacker]=Math.min(5,w.energy[attacker]+1);
    }
    return {damage:amount,remaining,defeated:remaining===0};
  }
  function warChoices(g,c,kind){
    const out=[],w=g.war;
    if(!g.inventory[c]?.includes(kind)||!Object.hasOwn(costs,kind)||g.winner||currentColor(g)!==c||g.turnPhase!=='roll'||g.turnActionUsed||w.energy[c]<costs[kind])return out;
    if(kind==='horn')return w.energy[c]<5?[{kind}]:[];
    const occupied=new Set();
    for(const team of g.players)g.pieces[team].forEach((_,j)=>occupied.add(field(g,team,j)));
    g.pieces[c].forEach((pos,piece)=>{
      const src=field(g,c,piece);
      if(src===null)return;
      if(kind==='heal'&&w.hp[c][piece]<100)out.push({kind,piece});
      if(kind==='shield'&&!g.shields[c][piece])out.push({kind,piece});
      if(kind==='dash'&&pos+3<=L.FINISH)out.push({kind,piece});
      if(['bow','spear','sword'].includes(kind))for(const targetColor of g.players){
        if(c===targetColor)continue;
        g.pieces[targetColor].forEach((p,targetPiece)=>{
          const node=field(g,targetColor,targetPiece);
          if(node===null||L.SAFE.has(node))return;
          const distance=(node-src+L.TRACK_LEN)%L.TRACK_LEN;
          if(kind==='sword'){
            if(distance!==1&&distance!==L.TRACK_LEN-1)return;
          }else if(distance<1||distance>6)return;
          out.push({kind,piece,targetColor,targetPiece});
        });
      }
      if(kind==='trap'||kind==='wall')for(let d=1;d<=4&&pos+d<=L.LAST_TRACK;d++){
        const node=L.trackIndex(c,pos+d);
        if(!L.SAFE.has(node)&&!occupied.has(node)&&!w.traps.some(t=>t.node===node))out.push({kind,piece,node});
      }
    });
    return out;
  }
  function warAction(g,c,kind,target,id){
    const t=warChoices(g,c,kind).find(o=>Object.keys(o).every(k=>k==='kind'||o[k]===target?.[k]));
    if(!t)return {ok:false,error:'BAD_TARGET'};
    const w=g.war;
    w.energy[c]-=costs[kind];
    if(['bow','spear','sword'].includes(kind)){
      const {targetColor:v,targetPiece:i}=t;
      if(g.shields[v][i]){
        delete g.shields[v][i];
        t.blocked=true;
      }
      if(!t.blocked){
        t.from=g.pieces[v][i];
        Object.assign(t,damage(g,v,i,kind==='bow'?50:100,c));
        t.to=g.pieces[v][i];
      }
    }
    if(kind==='heal'){
      w.hp[c][t.piece]=100;
      t.healed=50;
    }
    if(kind==='shield')g.shields[c][t.piece]=true;
    if(kind==='trap'||kind==='wall')w.traps.push({owner:c,node:t.node,kind});
    if(kind==='dash')w.dash=t.piece;
    if(kind==='horn')w.energy[c]=Math.min(5,w.energy[c]+2);
    g.event={...t,type:'power',color:c};
    g.turnActionUsed=true;
    if(kind==='horn')advanceTurn(g);
    markOp(g,id);bump(g);
    return {ok:true,state:g,action:g.event};
  }
  function stride(g,c,i){
    const w=g.war,from=g.pieces[c][i];
    let steps=g.dice,boost=false,trap=null;
    if(w&&from>=0){
      if(w.dash===i&&from+steps+2<=L.FINISH){steps+=2;boost=true}
      for(let d=1;d<=steps&&from+d<=L.LAST_TRACK;d++){
        trap=w.traps.find(t=>t.owner!==c&&t.node===L.trackIndex(c,from+d));
        if(trap){steps=trap.kind==='wall'?d-1:d;break}
      }
    }
    return {steps,boost,trap};
  }

  function usePowerup(state, color, kind, target, opId) {
    if (isOpProcessed(state, opId)) return { ok: true, duplicate: true, state: state };
    if (color !== currentColor(state)) return { ok: false, error: 'NOT_YOUR_TURN', state: state };
    if (state.winner) return { ok: false, error: 'GAME_OVER', state: state };
    if (state.turnPhase === 'end') return { ok: false, error: 'BAD_PHASE', state: state };
    if (state.turnActionUsed) return { ok: false, error: 'ACTION_USED', state: state };
    if(state.war)return warAction(state,color,kind,target,opId);
    const idx = state.inventory[color].indexOf(kind);
    if (idx < 0) return { ok: false, error: 'NO_POWERUP', state: state };
    if (state.lastPowerup && state.lastPowerup[color] === kind) return { ok: false, error: 'COOLDOWN', state: state };
    target = target || {};
    const t = { kind, color, type:'power' };
    if(target.piece!=null&&!Number.isInteger(target.piece))return {ok:false,error:'BAD_PIECE',state};
    if(target.piece!=null && isFrozen(state,color,target.piece))return {ok:false,error:'FROZEN',state};

    if (kind === 'shield') {
      const pos = ownPieceOnTrack(state, color, target.piece);
      if (pos == null) return { ok: false, error: 'BAD_PIECE', state: state };
      if (state.shields[color][target.piece]) return { ok: false, error: 'ALREADY_SHIELDED', state: state };
      state.shields[color][target.piece] = true;
      t.piece = target.piece;
    } else if (kind === 'freeze') {
      const pos = enemyPieceOnTrack(state, color, target.targetColor, target.targetPiece);
      if (pos == null) return { ok: false, error: 'BAD_TARGET', state: state };
      if(state.thaw[target.targetColor] || Object.keys(state.frozen[target.targetColor]).length)
        return {ok:false,error:'IMMUNE',state};
      state.frozen[target.targetColor][target.targetPiece] = FREEZE_TURNS;
      t.targetColor = target.targetColor; t.targetPiece = target.targetPiece;
    } else if (kind === 'swap') {
      const mine = ownPieceOnTrack(state, color, target.piece);
      const theirs = enemyPieceOnTrack(state, color, target.targetColor, target.targetPiece);
      if (mine == null || theirs == null) return { ok: false, error: 'BAD_TARGET', state: state };
      // Swapping onto or off a safe cell would break the safe-cell rule.
      if (isSafeTrack(L.trackIndex(color, mine)) || isSafeTrack(L.trackIndex(target.targetColor, theirs))) {
        return { ok: false, error: 'TARGET_SAFE', state: state };
      }
      // Positions are steps from each player's own start, so swap absolute
      // cells, not step counts. Otherwise both pieces land on wrong cells.
      const mineCell = L.trackIndex(color, mine);
      const theirsCell = L.trackIndex(target.targetColor, theirs);
      const newMine = (theirsCell - L.START[color] + L.TRACK_LEN) % L.TRACK_LEN;
      const newTheirs = (mineCell - L.START[target.targetColor] + L.TRACK_LEN) % L.TRACK_LEN;
      if (newMine > L.LAST_TRACK || newTheirs > L.LAST_TRACK) return { ok: false, error: 'BAD_TARGET', state: state };
      if(isFrozen(state,target.targetColor,target.targetPiece))return {ok:false,error:'FROZEN',state};
      state.pieces[color][target.piece] = newMine;
      state.pieces[target.targetColor][target.targetPiece] = newTheirs;
      t.piece = target.piece; t.targetColor = target.targetColor; t.targetPiece = target.targetPiece;
    } else if (kind === 'teleport') {
      const mine = ownPieceOnTrack(state, color, target.piece);
      if (mine == null) return { ok: false, error: 'BAD_PIECE', state: state };
      // Move the piece to the next safe cell (star) ahead, up to TELEPORT_RANGE.
      let newStep = mine;
      for (let k = 1; k <= TELEPORT_RANGE; k++) {
        const p = mine + k;
        if (p > L.LAST_TRACK) break;
        const cell = L.trackIndex(color, p);
        if (isSafeTrack(cell)) { newStep = p; break; }
      }
      if (newStep === mine) return { ok: false, error: 'NO_SAFE_CELL', state: state };
      state.pieces[color][target.piece] = newStep;
      t.piece = target.piece; t.from = mine; t.to = newStep;
    } else if (kind==='lightning'||kind==='steal'){
      const enemy=target.targetColor, i=target.targetPiece;
      const pos=enemyPieceOnTrack(state,color,enemy,i);
      if(pos==null)return {ok:false,error:'BAD_TARGET',state};
      const node=L.trackIndex(enemy,pos);
      const source=state.pieces[color].findIndex((p,j)=>onTrack(p)&&!isFrozen(state,color,j)&&
        (kind==='lightning'||(node-L.trackIndex(color,p)+52)%52<=ATTACK_RANGE));
      if(source<0)return {ok:false,error:'OUT_OF_RANGE',state};
      if(kind==='lightning'){
        if(!state.shields[enemy][i])return {ok:false,error:'NO_SHIELD',state};
        delete state.shields[enemy][i];
      }else{
        if(isSafeTrack(node)||!state.inventory[enemy].length)return {ok:false,error:'BAD_TARGET',state};
        t.reward=state.inventory[enemy].pop();
      }
      Object.assign(t,{piece:source,targetColor:enemy,targetPiece:i});
    } else if(kind==='magnet'||kind==='bomb'){
      const pos=ownPieceOnTrack(state,color,target.piece);
      const node=target.node;
      if(pos==null||!Number.isInteger(node)||node<0||node>=52)return {ok:false,error:'BAD_TARGET',state};
      const distance=(node-L.trackIndex(color,pos)+52)%52;
      if(!distance||distance>(kind==='bomb'?BOMB_RANGE:MAGNET_RANGE)||pos+distance>L.LAST_TRACK)
        return {ok:false,error:'OUT_OF_RANGE',state};
      if(kind==='magnet'){
        if(!state.powerCells[node]?.available)return {ok:false,error:'BAD_TARGET',state};
        t.reward=takeChest(state,node);
      }else{
        if(isSafeTrack(node)||nodeOccupied(state,node)||state.powerCells[node]||state.bombs.some(b=>b.node===node))
          return {ok:false,error:'BAD_TARGET',state};
        state.bombs.push({node,owner:color,expiresRound:state.round+BOMB_LIFETIME_ROUNDS});
      }
      Object.assign(t,{piece:target.piece,node});
    } else {
      return { ok: false, error: 'UNKNOWN_POWERUP', state: state };
    }

    state.inventory[color].splice(idx, 1);
    if(t.reward)state.inventory[color].push(t.reward);
    state.event=t;
    state.turnActionUsed = true;
    if (!state.lastPowerup) state.lastPowerup = {};
    state.lastPowerup[color] = kind;
    markOp(state, opId); bump(state);
    return { ok: true, state: state, action: t };
  }

  // Nearest free cell in front of a piece, used by the bot to place a bomb.
  // Human highlights and bot choices use the same validation as socket requests.
  function powerChoices(state,color,kind) {
    if(state.war)return warChoices(state,color,kind);
    const choices=[];
    if(state.winner||state.turnActionUsed||currentColor(state)!==color||!state.inventory[color].includes(kind))return choices;
    function offer(target){
      const trial=clone({...state,opLog:[],resourceCells:{},crateCells:{}});
      if(usePowerup(trial,color,kind,target).ok)choices.push({kind,...target});
    }
    for(let piece=0;piece<4;piece++){
      const pos=ownPieceOnTrack(state,color,piece);
      if(kind==='shield'||kind==='teleport'){if(pos!=null)offer({piece});continue;}
      if(kind==='bomb'||kind==='magnet'){
        if(pos!=null)for(let k=1;k<=(kind==='bomb'?BOMB_RANGE:MAGNET_RANGE);k++)
          offer({piece,node:L.trackIndex(color,pos+k)});
        continue;
      }
      if(kind==='swap' ? pos==null : piece!==0)continue;
      for(const targetColor of state.players)for(let targetPiece=0;targetPiece<4;targetPiece++){
        if(enemyPieceOnTrack(state,color,targetColor,targetPiece)==null)continue;
        offer(kind==='swap'?{piece,targetColor,targetPiece}:{targetColor,targetPiece});
      }
    }
    return choices;
  }

  // Visible opponents within six forward steps, excluding routes into home.
  function exposure(g,c,node){
    let risk=0;
    for(const team of g.players)if(team!==c)g.pieces[team].forEach((pos,j)=>{
      const src=field(g,team,j);
      if(src===null)return;
      const d=(node-src+L.TRACK_LEN)%L.TRACK_LEN;
      if(d>0&&d<=6&&pos+d<=L.LAST_TRACK)risk+=7-d;
    });
    return risk;
  }
  function tacticalPower(g,c,difficulty){
    let best=null, high=0;
    for(const kind of g.inventory[c])for(const t of warChoices(g,c,kind)){
      let score=0;
      if(t.targetColor){
        const v=t.targetColor,i=t.targetPiece;
        const protectedPiece=g.shields[v][i];
        score=(kind==='sword'?70:35)+g.pieces[v][i]/2;
        // A single action cannot break a guard and follow up this turn.
        if(protectedPiece)score=0;
        else if(kind==='bow'&&g.war.hp[v][i]===50)score+=48;
        else if(kind==='spear')score+=30;
      }else if(kind==='heal'){
        score=38+g.pieces[c][t.piece]/2;
      }else if(kind==='shield'){
        const node=field(g,c,t.piece);
        const danger=exposure(g,c,node);
        if(!L.SAFE.has(node)&&danger){
          score=12+g.pieces[c][t.piece]/3+Math.min(24,danger*3);
        }
      }else if(kind==='wall'||kind==='trap'){
        score=exposure(g,c,t.node)*3;
      }else if(kind==='dash'&&(difficulty!=='hard'||g.war.energy[c]>=4)){
        score=5+g.pieces[c][t.piece]/12;
      }
      if(score>high){best=t;high=score}
    }
    return best;
  }
  function botChoosePowerup(state,color,difficulty){
    if(state.war){
      if(difficulty!=='easy')return tacticalPower(state,color,difficulty);
      const order=['shield','trap','bow','dash'];
      for(const k of order){
        const choices=warChoices(state,color,k);
        if(choices.length)return choices[0];
      }
      return null;
    }
    for(const kind of state.inventory[color]){
      const options=powerChoices(state,color,kind);
      if(options.length)return options[difficulty==='hard'&&kind==='bomb'?Math.min(2,options.length-1):0];
    }
    return null;
  }

  function snapshot(state) { return clone(state); }

  return {
    COLORS: COLORS,
    INV_MAX: INV_MAX,
    RES_CAP: RES_CAP,
    CRAFT_COST: CRAFT_COST,
    BARRIER_HP: BARRIER_HP,
    BARRIER_ROUNDS: BARRIER_ROUNDS,
    RESOURCE_RESPAWN_ROUNDS: RESOURCE_RESPAWN_ROUNDS,
    ATTACK_RANGE: ATTACK_RANGE,
    WEAPONS: WEAPONS,
    RESOURCES: RESOURCES,
    STARTING_RESOURCES: STARTING_RESOURCES,
    MAX_HEALTH: MAX_HEALTH,
    powerChoices, POWER_KINDS, equipWar, loadout, costs, stride,
    POWER_CELLS: POWER_CELLS,
    MYSTERY_CELLS: MYSTERY_CELLS,
    POWER_RESPAWN_ROUNDS: POWER_RESPAWN_ROUNDS,
    BOMB_LIFETIME_ROUNDS: BOMB_LIFETIME_ROUNDS,
    BOMB_RANGE: BOMB_RANGE,
    MAGNET_RANGE: MAGNET_RANGE,
    MAGNET_PULL: MAGNET_PULL,
    FREEZE_TURNS: FREEZE_TURNS,
    TELEPORT_RANGE: TELEPORT_RANGE,
    RESOURCE_CELLS: RESOURCE_CELLS,
    CRATE_CELLS: CRATE_CELLS,
    RESOURCE_CELL_TYPE: RESOURCE_CELL_TYPE,
    GRAPH: GRAPH,
    newGame: newGame,
    clone: clone,
    currentColor: currentColor,
    legalPieces: legalPieces,
    tokenNode: tokenNode,
    bfs: bfs,
    shortestPath: shortestPath,
    rollDice: rollDice,
    movePiece: movePiece,
    collectResource: collectResource,
    openCrate: openCrate,
    skipCollect: skipCollect,
    craftItem: craftItem,
    useShield: useShield,
    usePowerup: usePowerup,
    botChoosePowerup: botChoosePowerup,
    isFrozen: isFrozen,
    attack: attack,
    attackBarrier: attackBarrier,
    placeBarrier: placeBarrier,
    advanceTurn: advanceTurn,
    endTurn: endTurn,
    checkWinner: checkWinner,
    snapshot: snapshot,
    botChooseMove: botChooseMove,
    botChooseCollect: botChooseCollect,
    botChooseTactical: botChooseTactical
  };
});