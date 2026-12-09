'use strict';
// Stage 11: product features behind server-side flags.
// Implemented features ship ON; the flag is the kill switch.
//   LUDO_FLAG_<NAME>=0        turns one feature off
//   LUDO_FLAGS=a,b            explicit allow-list (everything else off, even defaults)
//   LUDO_FLAG_<NAME>=1        forces one feature on
const ALL = ['seasonalCards','seasonalFrames','weeklyTournaments','botDifficulty'];
const DEFAULT_ON = ['seasonalCards','seasonalFrames','weeklyTournaments','botDifficulty'];
function envFlag(name) {
  const v = process.env['LUDO_FLAG_' + name.toUpperCase()];
  if (v === '1' || v === 'true') return true;
  if (v === '0' || v === 'false') return false;
  const raw = process.env.LUDO_FLAGS;
  if (raw !== undefined) return raw.split(',').map((s) => s.trim()).filter(Boolean).indexOf(name) >= 0;
  return DEFAULT_ON.indexOf(name) >= 0;
}
const flags = {};
ALL.forEach((n) => { flags[n] = envFlag(n); });
function on(name) { return !!flags[name]; }
module.exports = { flags, on, ALL };
