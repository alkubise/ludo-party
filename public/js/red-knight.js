import {liveries,tint} from './liveries.js?v=8.17.0';
import { bindMotion } from './cavalry-motion.js?v=8.17.0&ride=2';
// One shared GLB, independent skeleton and clip times for every team and pawn.
// The board still owns movement, picking, combat timing, FX and the render loop.
import * as THREE from '/vendor/three.module.js';
import { GLTFLoader } from '/vendor/GLTFLoader-187.js';
import { clone } from '/vendor/SkeletonUtils-187.js';

let asset;
function load() {
  if (!asset) {
    asset = new GLTFLoader().loadAsync('/assets/models/royal-knight-red-v2.glb')
      .catch(error => { asset = null; throw error; });
  }
  return asset;
}

export async function attach(owner, pawn, poses) {
  const TEAM_STABLE_MOUNT = { red: 'original', blue: 'sapphire', green: 'lime', yellow: 'tangerine' };
  const trial = (owner.skins ?? owner.board?.skins)?.[pawn.c]?.trialMount || TEAM_STABLE_MOUNT[pawn.c] || 'original';
  pawn?.g?.userData?.cavalry?.horse?.traverse?.(o => { if (o.isMesh && !o.userData.keepFlag) { o.visible = false; o.raycast = () => {}; } });
  if (trial) {
    const active = () => !owner.disposed && owner.tokens[pawn.c + pawn.i] === pawn && !pawn.royal;
    // One message for the seat, even though all four pawns share the load.
    const notify = failed => {
      if (pawn.i === 0 && active()) window.CrownixStable?.status?.(failed);
    };
    const timer = pawn.i === 0 && setTimeout(() => notify(false), 1500);
    try {
      const { attachMount } = await import('./stable-rider.js?stable=2');
      return await attachMount(owner, pawn, poses, trial);
    } catch (error) {
      if (!active()) return;
      notify(true);
      console.warn('Stable mount unavailable. Restoring equipped knight.', error);
    } finally { if (timer) clearTimeout(timer); }
  }
  const gltf = await load();
  if (owner.disposed || owner.tokens[pawn.c + pawn.i] !== pawn || pawn.royal) return;

  const livery=owner.skins?.[pawn.c]?.livery;
  const model = clone(gltf.scene);
  if(livery==='dragon-horse'){
    try{
      const {dragonArmor}=await import('./dragon-horse.js');
      await dragonArmor(model);
    }catch{ /* Keep the original mount available during a network failure. */ }
    if(owner.disposed||owner.tokens[pawn.c+pawn.i]!==pawn||pawn.royal)return;
  }
  const sword = model.getObjectByName('Sword');
  const mixer = new THREE.AnimationMixer(model);
  const actions = new Map(gltf.animations.map(clip => [clip.name, mixer.clipAction(clip)]));
  if (!sword || !['Idle','Walk','Run','Attack','Guard','Hit','Victory'].every(k => actions.has(k))) return;
  const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const old = pawn.g.userData.cavalry.horse;
  const skeletons = new Set();
  const materials = new Set();
  const coat = old.children.find(o => o.isMesh)?.material;
  model.name = 'RoyalKnight' + pawn.c[0].toUpperCase() + pawn.c.slice(1);
  // +Z forward, hooves on the board, sword on the same side as the old FX.
  model.scale.set(-0.82, 0.82, 0.82);
  model.traverse(o => {
    if (!o.isSkinnedMesh) return;
    skeletons.add(o.skeleton);
    o.castShadow = pawn.cast ?? true;
    o.receiveShadow = true;
    if(typeof liveries[livery]?.[2]?.[o.material.name]==='number'){
      o.material=o.material.clone();
      tint(o.material,livery);
      materials.add(o.material);
    }
    if(livery==='dragon-horse'&&['Coat','Mane'].includes(o.material.name)){
      o.material=o.material.clone();
      o.material.color.setHex(o.material.name==='Coat'?0x382737:0x191521);
      materials.add(o.material);
    }
    if (o.material.name === 'Team' && coat?.color) {
      o.material = o.material.clone();
      o.material.color.copy(coat.color);
      o.material.metalness = coat.metalness;
      o.material.roughness = coat.roughness;
      materials.add(o.material);
    }
  });
  if (!skeletons.size) return;
  let riderKit;
  if(owner.skins?.[pawn.c]?.dragonRider){
    try{
      const {dragonRider}=await import('./dragon-rider.js');
      riderKit=await dragonRider(model);
    }catch{ /* Preserve the original rider if the optional asset is offline. */ }
    if(owner.disposed||owner.tokens[pawn.c+pawn.i]!==pawn||pawn.royal){
      riderKit?.dispose();
      materials.forEach(m=>m.dispose());skeletons.forEach(s=>s.dispose());return;
    }
  }

  let arms;
  const gear=owner.skins?.[pawn.c];
  if(gear?.dragonSword||gear?.dragonShield){
    try{
      const {dragonArms}=await import('./dragon-arms.js');
      arms=await dragonArms(model);
      arms.show(gear.dragonSword,gear.dragonShield);
    }catch{ /* A failed cosmetic load must not prevent play. */ }
    if(owner.disposed||owner.tokens[pawn.c+pawn.i]!==pawn||pawn.royal){
      arms?.dispose();riderKit?.dispose();
      materials.forEach(m=>m.dispose());skeletons.forEach(s=>s.dispose());return;
    }
  }
  // Sample clips at the game's existing tween progress. No extra RAF or timer.
  function sample(name, fraction) {
    const action = actions.get(name);
    action.play();
    action.paused = true;
    action.time = action.getClip().duration * THREE.MathUtils.clamp(fraction, 0, 1);
  }
  let resting = true;
  function pose(name, fraction) {
    motion.reset();
    resting = name === 'Idle' || fraction >= 1;
    mixer.stopAllAction();
    sample(reduced ? 'Idle' : name, reduced ? 0 : fraction);
    mixer.update(0);
  }
  const beats = new Map();
  if (poses) {
    for (const [key, name, fraction] of [
      ['windup','Attack',.245], ['strike','Attack',.51], ['follow','Attack',.63],
      ['guard','Guard',.32], ['block','Guard',.5], ['brace','Guard',.45],
      ['recoil','Hit',.25], ['hurt','Hit',.4], ['fall','Hit',.46],
      ['stagger','Hit',.33], ['salute','Victory',.38], ['ready','Attack',.08]
    ]) beats.set(poses[key], [name, fraction]);
  }
  const rest = ['Idle', 0];
  function duel(from, to, progress) {
    if (reduced) return;
    const [a, x] = beats.get(from) || rest;
    const [b, y] = beats.get(to) || rest;
    if (a === b) return pose(a, x + (y - x) * progress);
    resting = false;
    mixer.stopAllAction();
    sample(a, x);
    sample(b, y);
    actions.get(a).setEffectiveWeight(1 - progress);
    actions.get(b).setEffectiveWeight(progress);
    mixer.update(0);
    actions.get(a).setEffectiveWeight(1);
    actions.get(b).setEffectiveWeight(1);
  }
  const motion = bindMotion(model, pawn, pose);
  pose('Idle', 0);
  // Keep the original rig as anchors for flags, hoof dust and sword trails.
  // Replace its visual meshes only after the complete skeleton is ready.
  old.traverse(o => {
    if (o.isMesh && !o.userData.keepFlag) {
      o.visible = false;
      o.raycast = () => {};
    }
  });
  pawn.g.add(model);
  pawn.royal = {
    ...motion, pose, duel, reduced, locked: false,
    idle(ms) {
      if (resting && !reduced && !this.locked && (!this.lastIdle || ms-this.lastIdle>=48)) {
        this.lastIdle=ms;
        motion.breathe(ms);
      }
    },
    tip: () => sword.localToWorld(new THREE.Vector3(0, 1.083, 0)),
    dispose() {
      arms?.dispose();
      riderKit?.dispose();
      model.removeFromParent();
      mixer.stopAllAction();
      mixer.uncacheRoot(model);
      skeletons.forEach(s => s.dispose());
      materials.forEach(m => m.dispose());
      pawn.royal = null;
    }
  };
  owner.dirty = true;
}
