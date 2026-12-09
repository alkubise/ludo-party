/*
 * Ludo Echo — replay spine shared by server and browser.
 *
 * A replay is a sealed, deterministic record of a finished game. The server
 * owns every dice roll and every move; this module only gives both sides the
 * same canonical hashing / PRNG so a recording can be verified without trust.
 *
 * Classic games keep crypto.randomInt. Echo games use the seeded PRNG below,
 * with the seed hash committed at game start and the seed revealed at the end.
 */
(function (root, factory) {
  // Node has the rules module on disk; the browser loads it before echo.js.
  var rules = typeof module === 'object' && module.exports ? require('./ludo') : root && root.Ludo;
  var api = factory(rules);
  if (typeof module === 'object' && module.exports) module.exports = api;
  else if (root) root.Echo = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function (L) {
  'use strict';

  var VERSION = 2; // v2: house-rule set matches the published Echo roadmap
  var COLORS = ['red', 'green', 'yellow', 'blue'];
  var RULES = [
    { id: 'star-step', label: 'ruleStarStep', hint: 'ruleStarStepHint' },
    { id: 'capture-base', label: 'ruleCaptureBase', hint: 'ruleCaptureBaseHint' },
    { id: 'no-first-six', label: 'ruleNoFirstSix', hint: 'ruleNoFirstSixHint' },
    { id: 'safe-turn', label: 'ruleSafeTurn', hint: 'ruleSafeTurnHint' }
  ];

  /* Stable stringification: key order must never change a checksum. */
  function canonical(value) {
    if (value === null || value === undefined) return 'null';
    if (Array.isArray(value)) return '[' + value.map(canonical).join(',') + ']';
    if (typeof value === 'object') {
      return '{' + Object.keys(value).sort().map(function (k) {
        return JSON.stringify(k) + ':' + canonical(value[k]);
      }).join(',') + '}';
    }
    var s = JSON.stringify(value);
    return s === undefined ? 'null' : s;
  }

  /* Small deterministic checksum for tamper detection (not a secret). */
  function hash32(input) {
    var s = String(input), h = 0x811c9dc5;
    for (var i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 0x01000193) >>> 0;
    }
    return ('00000000' + h.toString(16)).slice(-8);
  }

  function checksum(value) { return hash32(canonical(value)); }

  function seedHash(seed, meta) {
    return hash32(canonical({ v: VERSION, seed: String(seed), meta: meta || null }));
  }

  function xmur3(str) {
    var h = 1779033703 ^ str.length;
    for (var i = 0; i < str.length; i++) {
      h = Math.imul(h ^ str.charCodeAt(i), 3432918353);
      h = (h << 13) | (h >>> 19);
    }
    return function () {
      h = Math.imul(h ^ (h >>> 16), 2246822507);
      h = Math.imul(h ^ (h >>> 13), 3266489909);
      return (h ^= h >>> 16) >>> 0;
    };
  }

  function mulberry32(a) {
    return function () {
      a |= 0;
      a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /* Deterministic die sequence for echo / daily / weekly runs. */
  function rng(seed, stream) {
    var next = mulberry32(xmur3(String(seed) + '|' + (stream || 'dice'))());
    return {
      next: next,
      int: function (max) { return Math.floor(next() * max); },
      die: function () { return 1 + Math.floor(next() * 6); }
    };
  }

  function diceFromSeed(seed, count, stream) {
    var r = rng(seed, stream || 'dice'), out = [];
    for (var i = 0; i < count; i++) out.push(r.die());
    return out;
  }

  function base(meta) {
    return {
      v: VERSION,
      mode: 'classic',
      meta: meta || {},
      seedHash: null,
      seed: null,
      rules: [],
      ruleVersion: VERSION,
      winner: null,
      players: [],
      actions: [],
      checksum: null
    };
  }

  /* Called once when the game ends, after the server reveals the seed. */
  function seal(replay) {
    if (!replay || replay.v !== VERSION) return replay;
    replay.checksum = checksum({
      v: replay.v, mode: replay.mode, meta: replay.meta,
      seedHash: replay.seedHash, seed: replay.seed,
      rules: replay.rules, ruleVersion: replay.ruleVersion,
      winner: replay.winner, players: replay.players, actions: replay.actions
    });
    return replay;
  }

  /* Cheap structural + checksum check. Server also recomputes authoritative
     legality from actions before accepting a replay into a leaderboard. */
  function valid(replay) {
    if (!replay || replay.v !== VERSION) return false;
    if (!Array.isArray(replay.actions) || !Array.isArray(replay.players)) return false;
    if (!Array.isArray(replay.rules) || replay.ruleVersion !== VERSION) return false;
    if (typeof replay.checksum !== 'string') return false;
    var expected = checksum({
      v: replay.v, mode: replay.mode, meta: replay.meta,
      seedHash: replay.seedHash, seed: replay.seed,
      rules: replay.rules, ruleVersion: replay.ruleVersion,
      winner: replay.winner, players: replay.players, actions: replay.actions
    });
    return expected === replay.checksum;
  }

  /* For echo / daily / weekly modes the recorded dice must equal the seeded
     sequence exactly, and every recorded move must follow the sealed rules. */
  function verifySeed(replay) {
    if (!valid(replay)) return false;
    if (replay.mode === 'classic') return true;
    return verifyDice(replay) && verifyLegality(replay);
  }

  function verifyDice(replay) {
    if (!replay.seed || !replay.seedHash) return false;
    if (seedHash(replay.seed, replay.meta) !== replay.seedHash) return false;
    // Every die is recorded, including triple-six and no-move turns; both still
    // consume the seeded stream even though no token moves.
    var rolls = replay.actions.filter(function (a) {
      return a && (a.type === 'roll' || a.type === 'triple' || a.type === 'nomove');
    });
    if (!rolls.length) return false;
    var expected = diceFromSeed(replay.seed, rolls.length, replay.meta && replay.meta.stream);
    return rolls.every(function (a, i) { return dieOf(a) === expected[i]; });
  }

  /* Rebuild every pawn from the sealed actions. A resealed replay with an
     impossible move, capture or winner still fails: the checksum proves only
     that the bytes did not change, this proves the game itself happened. */
  function verifyLegality(replay) {
    if (!L || !valid(replay)) return false;
    var tokens = {}, flags = {}, turn = replay.players[0] && replay.players[0].c;
    var rules = replay.rules || [];
    replay.players.forEach(function (p) {
      tokens[p.c] = [-1, -1, -1, -1];
      flags[p.c] = { sixes: 0, starUsed: false, safeTurnUsed: false, firstRolls: 0 };
    });
    var pending = null, winners = 0, consecutive = 0, lastWinner = null;
    function nextTurn(color) {
      var i = -1;
      replay.players.forEach(function (p, n) { if (p.c === color) i = n; });
      for (var k = 1; k <= replay.players.length; k++) {
        var c = replay.players[(i + k) % replay.players.length].c;
        if (tokens[c]) return c;
      }
      return color;
    }

    var bad = null;
    replay.actions.forEach(function (a, index) {
      function fail(why) {
        if (!bad) bad = '#' + index + ' ' + (a && a.type) + ': ' + why;
        winners = -1;
      }
      if (!a || turn == null || !tokens[turn]) return fail('no active turn');
      var color = a.color != null ? a.color : a.c;
      if (color != null && !tokens[color]) return fail('unknown player');
      switch (a.type) {
        case 'start':
          if (index !== 0) fail('start is not first');
          if (color) turn = color;
          break;
        case 'turn':
          turn = color || turn;
          consecutive = 0;
          pending = null;
          break;
        case 'roll':
        case 'triple':
        case 'nomove':
          if (color !== turn) { fail('roll out of turn'); break; }
          var die = dieOf(a);
          if (!(die >= 1 && die <= 6)) { fail('bad die'); break; }
          var moves = L.legalMoves(tokens[color], die);
          flags[color].firstRolls++;
          flags[color].sixes++;
          consecutive = die === 6 ? consecutive + 1 : 0;
          if (a.type === 'nomove' && moves.length) fail('nomove had legal moves');
          if (a.type === 'roll' && !moves.length) fail('roll had no legal moves');
          if (a.type === 'triple' && !(die === 6 && consecutive >= 3)) fail('premature triple');
          pending = { color: color, die: die };
          break;
        case 'move':
        case 'capture':
        case 'finish':
        case 'win':
          var token = a.i != null ? a.i : a.token;
          if (!pending || color !== pending.color || !Number.isInteger(token) ||
              token < 0 || token > 3 || L.legalMoves(tokens[color], pending.die).indexOf(token) < 0) {
            fail('illegal token'); break;
          }
          var from = tokens[color][token];
          var plan = movePlan({
            mode: replay.mode, rules: rules, from: from, roll: pending.die,
            starUsed: flags[color].starUsed
          });
          var to = a.to === 'home' ? L.FINISH : a.to;
          if (to !== plan.to) { fail('wrong destination'); break; }
          var targets = L.captureTargets(replayTargetPlayers(tokens), color, to);
          var got = (a.captures || []).map(capOf).filter(Boolean);
          var keyOf = function (c) { return c.c + ':' + c.i + ':' + c.from; };
          var want = targets.map(capOf).map(keyOf).sort(), have = got.map(keyOf).sort();
          if (want.length !== have.length || want.some(function (v, i) { return v !== have[i]; })) {
            fail('capture mismatch'); break;
          }
          var bonus = bonusPlan({
            mode: replay.mode, rules: rules, color: color, roll: pending.die, to: to,
            sixes: flags[color].sixes, safeTurnUsed: flags[color].safeTurnUsed
          });
          got.forEach(function (c) { tokens[c.c][c.i] = -1; });
          tokens[color][token] = to;
          flags[color].starUsed = plan.starUsed;
          flags[color].safeTurnUsed = bonus.safeTurnUsed;
          if (a.type === 'win') {
            if (index !== replay.actions.length - 1 || to !== L.FINISH ||
                tokens[color].some(function (p) { return p !== L.FINISH; })) fail('false winner');
            else { winners++; lastWinner = color; }
          }
          if (!a.bonus) { consecutive = 0; turn = nextTurn(color); }
          pending = null;
          break;
        default:
          break;
      }
    });
    return winners === 0 || (winners === 1 && replay.winner === lastWinner);
  }

  function replayTargetPlayers(tokens) {
    var out = {};
    Object.keys(tokens).forEach(function (c) { out[c] = { tokens: tokens[c], left: false }; });
    return out;
  }

  /* setAction uses {dice}, browser tests use {value}; accept both. */
  function dieOf(a) { return a && a.dice != null ? a.dice : a && a.value; }

  function capOf(cp) {
    if (!cp) return null;
    if (cp.c != null && cp.i != null) return { c: cp.c, i: cp.i, to: cp.to == null ? -1 : cp.to };
    if (cp.color != null && cp.token != null) return { c: cp.color, i: cp.token, to: cp.to == null ? -1 : cp.to };
    return null;
  }

  /* House-rule effects live here so the server that applies them and the
     verifier that replays them can never disagree. Classic rooms ignore them. */
  function movePlan(ctx) {
    var from = ctx.from, roll = ctx.roll, rules = ctx.rules || [];
    var rawTo = from + roll;
    var lap = ctx.mode === 'echo' && L && from >= 0 && from <= L.LAST_TRACK &&
      rawTo > L.LAST_TRACK;
    var starUsed = !!ctx.starUsed;
    if (lap) starUsed = false; // the centre star is available once per lap
    var effRoll = roll;
    if (ctx.mode === 'echo' && rules.indexOf('star-step') >= 0 && !starUsed && rawTo === 8) {
      effRoll = roll + 1;
      starUsed = true;
    }
    return {
      effRoll: effRoll,
      to: from === -1 ? 0 : from + effRoll,
      starUsed: starUsed,
      lap: !!lap
    };
  }

  function bonusPlan(ctx) {
    var rules = ctx.rules || [], echo = ctx.mode === 'echo';
    var firstSixBlocked = echo && rules.indexOf('no-first-six') >= 0 &&
      ctx.roll === 6 && ctx.sixes === 1;
    var safeLanding = echo && L && rules.indexOf('safe-turn') >= 0 &&
      ctx.to >= 0 && ctx.to <= L.LAST_TRACK && L.SAFE.has(L.trackIndex(ctx.color, ctx.to));
    // A safe cell pays once per match, not once per lap.
    var safeBonus = !!safeLanding && !ctx.safeTurnUsed;
    return {
      firstSixBlocked: !!firstSixBlocked,
      safeBonus: safeBonus,
      safeTurnUsed: !!ctx.safeTurnUsed || safeBonus
    };
  }

  /* Score used only by the Echo boards; never fed back into gameplay. */
  function score(replay, color) {
    if (!valid(replay)) return 0;
    var n = 0, hits = 0;
    replay.actions.forEach(function (a) {
      if (!a || a.color !== color) return;
      if (a.type === 'move' || a.type === 'capture' || a.type === 'finish' || a.type === 'win') n++;
      hits += (a.captures || []).length;
    });
    return n + hits * 2;
  }

  /* League order uses both progress and speed. A faster verified run earns a
     bonus; slower runs never lose their progress score. */
  function leagueScore(replay, color) {
    if (!valid(replay)) return 0;
    var h = highlight(replay, color);
    var speed = Math.max(0, 600 - Math.round((h && h.duration ? h.duration : 0) / 1000));
    return score(replay, color) * 1000 + speed;
  }

  /* Automatic room identity, derived only from sealed events. Never a gate:
     frames are already free from level 1; a title just names the memory. */
  function roomTitle(replay) {
    if (!valid(replay)) return null;
    var best = 0, total = 0;
    replay.actions.forEach(function (a) {
      var n = (a && a.captures) ? a.captures.length : 0;
      total += n;
      if (n > best) best = n;
    });
    if (best >= 3 || total >= 3) return 'triple';
    if (best >= 2 || total >= 2) return 'swing';
    return null;
  }

  /* One-line Arabic/English story card data, derived from sealed actions. */
  function highlight(replay, color) {
    if (!valid(replay)) return null;
    var best = null, captures = 0, first = null, last = null, swings = 0, rollNo = 0, swing = 0;
    replay.actions.forEach(function (a) {
      if (!a) return;
      if (!first) first = a;
      last = a;
      if (a.type === 'roll' || a.type === 'triple' || a.type === 'nomove') rollNo++;
      if (a.color !== color) return;
      var got = (a.captures || []).length;
      if (got) {
        captures += got;
        if (!best || got > best.n) { best = { type: 'capture', n: got, t: a.t, dice: dieOf(a) }; swing = rollNo; }
      }
      if (a.type === 'win' && (!best || best.type !== 'capture')) best = { type: 'win', n: 4, t: a.t, dice: dieOf(a) };
      if (a.type === 'roll' && dieOf(a) === 6) swings++;
    });
    if (best && first && best.t && first.t) best.at = Math.max(0, best.t - first.t);
    return {
      color: color,
      captures: captures,
      sixes: swings,
      swing: swing,
      actions: replay.actions.length,
      moment: best,
      duration: first && last && last.t && first.t ? last.t - first.t : 0,
      checksum: replay.checksum
    };
  }

  function seconds(ms) { return Math.max(0, Math.round((ms || 0) / 1000)); }

  /* Stable weekly key: everyone in the same ISO week runs the same dice. */
  function weekKey(date) {
    var d = date ? new Date(date) : new Date();
    var day = (d.getUTCDay() + 6) % 7; // Monday = 0
    d = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() - day));
    return 'week-' + d.toISOString().slice(0, 10);
  }

  function dayKey(date) {
    var d = date ? new Date(date) : new Date();
    return 'daily-' + d.toISOString().slice(0, 10);
  }

  function prevDayKey(date) {
    var d;
    if (typeof date === 'string' && /^daily-\d{4}-\d{2}-\d{2}$/.test(date)) {
      d = new Date(date.slice(6) + 'T00:00:00Z'); // accept a day key from the metrics map
    } else {
      d = date ? new Date(date) : new Date();
    }
    return dayKey(new Date(d.getTime() - 86400000));
  }

  /* Rebuild the token picture at any point in a replay. Purely visual. */
  function frameAt(replay, index) {
    if (!valid(replay)) return null;
    var snap = {};
    replay.players.forEach(function (p) {
      for (var i = 0; i < 4; i++) snap[p.c + i] = -1;
    });
    var upto = Math.max(0, Math.min(index, replay.actions.length - 1));
    for (var k = 0; k <= upto; k++) {
      var a = replay.actions[k];
      if (!a || ['move', 'capture', 'finish', 'win'].indexOf(a.type) < 0) continue;
      var c = a.c != null ? a.c : a.color, i = a.i != null ? a.i : a.token;
      if (c == null || i == null) continue;
      snap[c + i] = a.to === 'home' ? L.FINISH : a.to;
      (a.captures || []).forEach(function (raw) {
        var cp = capOf(raw);
        if (cp) snap[cp.c + cp.i] = cp.to;
      });
    }
    return { index: upto, snap: snap, action: replay.actions[upto] || null };
  }

  function ruleOf(id) {
    for (var i = 0; i < RULES.length; i++) if (RULES[i].id === id) return RULES[i];
    return null;
  }

  function cleanRules(list) {
    if (!Array.isArray(list)) return [];
    var out = [];
    list.forEach(function (id) { if (ruleOf(id) && out.indexOf(id) < 0 && out.length < 2) out.push(id); });
    return out;
  }

  return {
    VERSION: VERSION,
    COLORS: COLORS,
    RULES: RULES,
    ruleOf: ruleOf,
    cleanRules: cleanRules,
    canonical: canonical,
    hash32: hash32,
    checksum: checksum,
    seedHash: seedHash,
    rng: rng,
    diceFromSeed: diceFromSeed,
    base: base,
    seal: seal,
    valid: valid,
    verifySeed: verifySeed,
    verifyDice: verifyDice,
    verifyLegality: verifyLegality,
    movePlan: movePlan,
    bonusPlan: bonusPlan,
    frameAt: frameAt,
    dieOf: dieOf,
    capOf: capOf,
    score: score,
    leagueScore: leagueScore,
    roomTitle: roomTitle,
    highlight: highlight,
    seconds: seconds,
    weekKey: weekKey,
    dayKey: dayKey,
    prevDayKey: prevDayKey
  };
});
