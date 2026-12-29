import * as T from '/vendor/three.module.js';
import { walk, mountedDuel, quickClash } from './cavalry-motion.js?v=8.17.0&ride=2&stable=1';
import { acquireMount } from './stable-models.js?stable=2';

const V = T.Vector3;
const unit = q => T.MathUtils.clamp(q, 0, 1);
const colors = window.LudoPalette.numeric('jewel', 'main');
const aliases = {
  Idle: 'Ride_Idle', Walk: 'Walk', Run: 'Ride_Gallop', Guard: 'Shield_Block',
  Attack: 'Sword_Attack', Hit: 'Shield_Block', Victory: 'Rear'
};

export async function attachMount(owner, pawn, poses, id) {
  let asset;
  try { asset = await acquireMount(id, true); }
  catch {
    // A switch between pages or networks can interrupt the first request.
    await new Promise(resolve => setTimeout(resolve, 700));
    if (owner.disposed || owner.tokens[pawn.c + pawn.i] !== pawn || pawn.royal) return;
    asset = await acquireMount(id, true);
  }
  if (owner.disposed || owner.tokens[pawn.c + pawn.i] !== pawn || pawn.royal) {
    asset.dispose();
    return;
  }
  const { model, sample, duration, lengths } = asset;
  const node = name => model.getObjectByName(name);
  const sword = node('Sword'), shield = node('Shield');
  const reduced = !!window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
  const hooves = ['Hind_Hoof_L', 'Fore_Hoof_L', 'Hind_Hoof_R', 'Fore_Hoof_R'].map(s => node('Pony_' + s));
  // The rest height is 1.14 model units. Preserve the rider/pony transform.
  const scale = 1.15;
  model.scale.setScalar(scale);
  model.name = 'Crownix_' + id;
  const weapons = ['Arrow', 'Shield', 'Shield_Grip', 'Bow', 'Spear', 'Sword'].map(node);
  weapons.forEach(item => item.traverse(part => { if (part.isMesh) part.raycast = () => {}; }));

  // A team-colored marker remains readable even on a different colorway.
  const marker = new T.Mesh(new T.OctahedronGeometry(.054),
    new T.MeshBasicMaterial({ color: colors[pawn.c], toneMapped: false }));
  marker.scale.y = 1.45;
  marker.position.set(0, 1.43, 0);
  marker.raycast = () => {};
  const blade = sword.geometry.attributes.position;
  let top = 0, bottom = 0;
  for (let i = 1; i < blade.count; i++) {
    if (blade.getY(i) > blade.getY(top)) top = i;
    if (blade.getY(i) < blade.getY(bottom)) bottom = i;
  }
  const point = new V().fromBufferAttribute(blade, top);
  const hilt = new V().fromBufferAttribute(blade, bottom);
  const edge = h => sword.localToWorld(hilt.clone().lerp(point, unit(h / 1.083)));
  const boss = new T.Box3().setFromBufferAttribute(shield.geometry.attributes.position).getCenter(new V());
  const mark = () => shield.localToWorld(boss.clone());
  let lastStep = -1;
  function play(name, fraction, weight = 1) {
    model.rotation.set(0, 0, 0);
    sample(reduced ? 'Ride_Idle' : name, reduced ? 0 : fraction, weight);
    for (const part of weapons) part.visible = part.scale.x > .001;
  }
  function pose(name, q) {
    rig.locked = name !== 'Idle' && q < 1;
    play(aliases[name] || 'Ride_Idle', q);
  }
  const beats = new Map();
  if (poses) {
    for (const key of ['guard','block','brace','recoil','hurt','fall','stagger']) beats.set(poses[key], 'Guard');
    for (const key of ['ready','windup','strike','follow']) beats.set(poses[key], 'Attack');
    beats.set(poses.salute, 'Victory');
  }
  const rig = {
    walk, mountedDuel, quick: quickClash, reduced, locked: false, pose, edge,
    trial: id, asset,
    reset() { model.rotation.set(0, 0, 0); },
    duel(from, to, q) { pose(beats.get(to) || beats.get(from) || 'Idle', q); },
    idle(ms) {
      if (this.locked || reduced) return;
      play('Ride_Idle', (ms / 1000 / duration('Ride_Idle') + pawn.i / 4) % 1);
    },
    stride(distance, gait, weight, bank, land, reverse) {
      this.locked = true;
      const clip = gait === 'walk' ? 'Walk' : 'Ride_Gallop';
      const phase = distance / (lengths[clip] * scale * Math.abs(pawn.g.scale.z || 1));
      const time = T.MathUtils.euclideanModulo(reverse ? -phase : phase, 1);
      play(clip, time, weight);
      const step = Math.floor(phase * (clip === 'Walk' ? 4 : 32));
      if (land && step !== lastStep && weight > .35) {
        const foot = hooves.map(o => o.getWorldPosition(new V())).sort((a,b) => a.y - b.y)[0];
        land(foot);
      }
      lastStep = step;
    },
    rear(q) { this.locked = true; play('Rear', q); },
    strike(q) { this.locked = true; play('Sword_Attack', .49 * q); },
    recover(q) { play('Sword_Attack', .49 + .51 * q); },
    block(q) { this.locked = true; play('Shield_Block', q * .5); },
    recoil(q, heavy) { if (!reduced) model.rotation.x = -(heavy ? .11 : .045) * Math.sin(Math.PI*q); },
    fall(q) { this.locked = true; play('Ride_Idle', 0); if (!reduced) model.rotation.z = -1.3 * q * q; },
    aim(world, mix) {
      // Turn the entire unit a little towards contact. Never bend armor/bones.
      if (reduced) return;
      const local = pawn.g.worldToLocal(world.clone());
      model.rotation.y = T.MathUtils.clamp(Math.atan2(local.x,local.z), -.36, .36) * mix;
    },
    tip: () => edge(1.083),
    target: () => mark(),
    impact: blocked => blocked ? mark() : node('Knight_Chest').getWorldPosition(new V()),
    contact(target) {
      const hit = new T.Line3(edge(.20), this.tip()).closestPointToPoint(target,true,new V());
      return hit.distanceTo(target) < .16 ? hit : null;
    },
    play,
    finish() { lastStep = -1; this.locked = false; play('Ride_Idle', 0); },
    dispose() {
      asset.dispose();
      marker.removeFromParent();
      marker.material.dispose();
      marker.geometry.dispose();
      if (pawn.royal === rig) pawn.royal = null;
    }
  };
  rig.finish();
  pawn.g.userData.cavalry.horse.traverse(o => {
    if (o.isMesh && !o.userData.keepFlag) { o.visible = false; o.raycast = () => {}; }
  });
  pawn.g.add(model, marker);
  pawn.royal = rig;
  owner.dirty = true;
}
