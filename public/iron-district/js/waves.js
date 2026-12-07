// Wave director: composition, difficulty curve and announcements.
//
// Each wave is a small, explicit plan instead of a formula, so the pacing can be
// authored: runners arrive first, armour appears once the player has a shotgun,
// snipers show up when the map has open sightlines, and an elite anchors every
// fourth wave.

export const RECOVERY_TIME = 5.5;

const PLANS = [
  { name: 'FIRST CONTACT', groups: [['rifleman', 3]] },
  { name: 'STREET SWEEP', groups: [['rifleman', 3], ['runner', 1]] },
  { name: 'ARMOUR ON THE BLOCK', groups: [['rifleman', 3], ['heavy', 1]] },
  { name: 'ELITE ESCORT', groups: [['rifleman', 2], ['runner', 2], ['elite', 1]] },
  { name: 'OVERWATCH', groups: [['rifleman', 2], ['sniper', 1], ['runner', 2]] },
  { name: 'COMBINED ARMS', groups: [['rifleman', 2], ['heavy', 1], ['sniper', 1], ['runner', 1]] },
  { name: 'HARD CONTACT', groups: [['rifleman', 3], ['runner', 2], ['elite', 1]] },
  { name: 'FULL SPECTRUM', groups: [['rifleman', 2], ['heavy', 1], ['sniper', 1], ['elite', 1]] }
];

const TAIL = [
  ['rifleman', 'runner', 'heavy'],
  ['rifleman', 'runner', 'sniper'],
  ['rifleman', 'heavy', 'elite'],
  ['rifleman', 'runner', 'sniper', 'elite']
];

const TYPE_LABEL = {
  rifleman: 'RIFLEMAN',
  heavy: 'HEAVY',
  runner: 'RUNNER',
  sniper: 'SNIPER',
  elite: 'ELITE'
};

function plural(type, n) {
  const label = TYPE_LABEL[type] || type.toUpperCase();
  if (n === 1) return label;
  if (type === 'sniper') return 'SNIPERS';
  return label + 'S';
}

/** Build the plan for a 1-based wave number. */
export function planWave(wave) {
  const idx = wave - 1;
  let base;
  if (idx < PLANS.length) {
    base = PLANS[idx];
  } else {
    // Past the authored set, recycle the roster with a rising head count.
    const extra = Math.min(3, 1 + Math.floor((idx - PLANS.length) / 3));
    const roster = TAIL[idx % TAIL.length];
    const groups = roster.map((t, i) => [t, i < 2 ? 2 : (i === roster.length - 1 ? 1 : extra)]);
    base = {
      name: idx % 4 === 3 ? 'ELITE SURGE' : 'SUSTAINED PRESSURE',
      groups
    };
  }

  // Difficulty scales on health and accuracy, not on a wall of bodies.
  const healthScale = 1 + Math.min(0.85, 0.055 * idx);
  const accuracyScale = 1 + Math.min(0.5, 0.022 * idx);
  const speedScale = 1 + Math.min(0.22, 0.012 * idx);

  let total = 0;
  const groups = [];
  for (const [type, count] of base.groups) {
    groups.push({ type, count });
    total += count;
  }

  const summary = groups
    .map((g) => `${g.count} ${plural(g.type, g.count)}`)
    .join(' · ');

  return {
    wave,
    name: base.name,
    groups,
    total,
    summary,
    healthScale,
    accuracyScale,
    speedScale,
    elite: groups.some((g) => g.type === 'elite')
  };
}

export function waveBanner(plan) {
  return {
    title: `WAVE ${String(plan.wave).padStart(2, '0')}`,
    sub: `${plan.name} — ${plan.summary}`,
    elite: plan.elite
  };
}
