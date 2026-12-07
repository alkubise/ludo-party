'use strict';

const assert = require('assert');
const E = require('../shared/echo');

/* checksum stability: key order must not matter */
assert.strictEqual(
  E.checksum({ b: 2, a: 1 }),
  E.checksum({ a: 1, b: 2 }),
  'canonical checksum ignores key order'
);

/* seeded dice are identical on server and browser */
const seq = E.diceFromSeed('daily-2026-11-30', 12, 'daily');
assert.strictEqual(seq.length, 12, 'daily seed yields the requested dice count');
assert(seq.every((v) => v >= 1 && v <= 6), 'seeded dice stay inside 1..6');
assert.deepStrictEqual(seq, E.diceFromSeed('daily-2026-11-30', 12, 'daily'), 'same seed replays identically');
assert.notDeepStrictEqual(seq, E.diceFromSeed('daily-2026-11-29', 12, 'daily'), 'different seed changes the run');

/* a sealed replay verifies dice and every move, and any tampering breaks it */
const meta = { room: 'ECHO', key: 'daily', stamp: '2026-11-30', stream: 'daily' };
const replay = E.base(meta);
replay.mode = 'echo';
replay.seed = 'daily-2026-11-30';
replay.seedHash = E.seedHash(replay.seed, meta);
replay.rules = ['star-step'];
replay.players = [
  { c: 'red', name: 'ليث', kind: 'human' },
  { c: 'green', name: 'صدى ليث', kind: 'ghost' }
];
replay.actions.push({ type: 'start', color: 'red', t: 0 });
let pos = -1, starUsed = false, clock = 1;
seq.slice(0, 6).forEach((value) => {
  replay.actions.push({ type: 'roll', color: 'red', dice: value, t: clock++ });
  const plan = E.movePlan({ mode: 'echo', rules: replay.rules, from: pos, roll: value, starUsed: starUsed });
  replay.actions.push({ type: 'move', color: 'red', token: 0, from: pos, to: plan.to, captures: [], bonus: true, t: clock++ });
  pos = plan.to;
  starUsed = plan.starUsed;
});
E.seal(replay);
assert.strictEqual(E.valid(replay), true, 'sealed replay validates');
assert.strictEqual(E.verifySeed(replay), true, 'seeded dice and legal moves verify');
assert.strictEqual(replay.ruleVersion, E.VERSION, 'the replay pins the rule version');

const tampered = JSON.parse(JSON.stringify(replay));
tampered.actions[2].to = 3;
assert.strictEqual(E.valid(tampered), false, 'changing a move breaks the seal');

const resealed = JSON.parse(JSON.stringify(replay));
resealed.actions[2].to = 3;
E.seal(resealed);
assert.strictEqual(E.valid(resealed), true, 'a forged replay can be resealed');
assert.strictEqual(E.verifySeed(resealed), false, 'an impossible move is rejected even when resealed');

const badSeed = JSON.parse(JSON.stringify(replay));
badSeed.actions[1].dice = seq[0] === 6 ? 1 : 6;
E.seal(badSeed);
assert.strictEqual(E.valid(badSeed), true, 'resealed replay is structurally valid');
assert.strictEqual(E.verifySeed(badSeed), false, 'a forged dice value fails seed verification');

const wrongVersion = JSON.parse(JSON.stringify(replay));
wrongVersion.ruleVersion = 1;
E.seal(wrongVersion);
assert.strictEqual(E.valid(wrongVersion), false, 'an old rule version cannot validate');

/* frameAt is a pure visual projection, never a rules engine */
const frame = E.frameAt(replay, replay.actions.length - 1);
assert.strictEqual(frame.snap.red0, pos, 'frame follows the last sealed move');
assert.strictEqual(frame.snap.green0, -1, 'unmoved tokens stay in base');

/* the four roadmap rules resolve in one shared helper, used by server + verifier */
const starFirst = E.movePlan({ mode: 'echo', rules: ['star-step'], from: 2, roll: 6, starUsed: false });
assert.strictEqual(starFirst.to, 9, 'centre star grants exactly one extra step');
assert.strictEqual(starFirst.starUsed, true, 'the star is now spent for this lap');
const starAgain = E.movePlan({ mode: 'echo', rules: ['star-step'], from: 2, roll: 6, starUsed: true });
assert.strictEqual(starAgain.to, 8, 'the star cannot fire twice in one lap');
const starLap = E.movePlan({ mode: 'echo', rules: ['star-step'], from: 48, roll: 6, starUsed: true });
assert.strictEqual(starLap.lap, true, 'entering the home lane completes the lap');
assert.strictEqual(starLap.starUsed, false, 'the star resets when the lap is completed');
assert.strictEqual(E.movePlan({ mode: 'classic', rules: ['star-step'], from: 2, roll: 6 }).to, 8,
  'classic rooms ignore every Echo rule');

const firstSix = E.bonusPlan({ mode: 'echo', rules: ['no-first-six'], roll: 6, to: 1, sixes: 1 });
assert.strictEqual(firstSix.firstSixBlocked, true, 'the first six gives no extra turn');
const laterSix = E.bonusPlan({ mode: 'echo', rules: ['no-first-six'], roll: 6, to: 1, sixes: 2 });
assert.strictEqual(laterSix.firstSixBlocked, false, 'later sixes still grant a turn');
const safeCell = E.bonusPlan({ mode: 'echo', rules: ['safe-turn'], color: 'red', roll: 4, to: 8, safeTurnUsed: false });
assert.strictEqual(safeCell.safeBonus, true, 'a safe landing grants one bonus turn');
const safeAgain = E.bonusPlan({ mode: 'echo', rules: ['safe-turn'], color: 'red', roll: 4, to: 8, safeTurnUsed: true });
assert.strictEqual(safeAgain.safeBonus, false, 'the safe bonus cannot repeat in the same match');
assert.strictEqual(E.bonusPlan({ mode: 'classic', rules: ['safe-turn'], color: 'red', roll: 4, to: 8 }).safeBonus, false,
  'classic rooms keep their original turn rules');

/* a prisoner goes back to its base, not into the home lane or a start cell */
const capture = E.base({ room: 'CAPTURE' });
capture.mode = 'echo';
capture.seed = 'day';
capture.seedHash = E.seedHash(capture.seed, capture.meta);
capture.players = [{ c: 'red', kind: 'human' }, { c: 'green', kind: 'ghost' }];
capture.actions = [
  { type: 'roll', color: 'red', dice: E.diceFromSeed('day', 1, 'dice')[0], t: 1 },
  { type: 'capture', color: 'red', token: 2, from: -1, to: 0, captures: [{ color: 'green', token: 1, from: 8, to: -1 }], t: 2 }
];
E.seal(capture);
assert.strictEqual(E.frameAt(capture, 1).snap.red2, 0, 'server-shaped moves project');
assert.strictEqual(E.frameAt(capture, 1).snap.green1, -1, 'capture-base returns the prisoner to -1');
assert(E.score(capture, 'red') > 0, 'a finished move scores for the league');
assert(E.highlight(capture, 'red').checksum === capture.checksum, 'story card carries the seal');
assert(E.leagueScore(capture, 'red') >= E.score(capture, 'red') * 1000, 'league score ranks steps and speed');
assert.strictEqual(E.roomTitle(capture), null, 'one capture is not enough for an auto title');

/* stable keys and automatic room names come only from sealed actions */
assert(/^week-\d{4}-\d{2}-\d{2}$/.test(E.weekKey('2026-11-29T12:00:00Z')), 'week key is stable');
assert.strictEqual(E.dayKey('2026-11-29T12:00:00Z'), 'daily-2026-11-29', 'day key is stable');
assert.strictEqual(E.prevDayKey('daily-2026-11-30'), 'daily-2026-11-29', 'previous day key is stable');
const triple = JSON.parse(JSON.stringify(capture));
triple.actions.push({ type: 'capture', color: 'red', token: 0, from: 0, to: 6,
  captures: [{ c: 'green', i: 0, from: 19 }], t: 3 });
triple.actions.push({ type: 'capture', color: 'red', token: 0, from: 6, to: 12,
  captures: [{ c: 'blue', i: 0, from: 32 }], t: 4 });
E.seal(triple);
assert.strictEqual(E.frameAt(triple, 3).snap.red0, 12, 'capture frames project the winning pawn');
assert.strictEqual(E.roomTitle(triple), 'triple', 'a triple capture names the room');

console.log('echo.test.js: all assertions passed');
