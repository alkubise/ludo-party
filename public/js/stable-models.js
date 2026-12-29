// Lossless glTF buffer views. Horse and rider manifests reference immutable
// shared binary pages so colors never require a second copy of the animations.
import * as T from '/vendor/three.module.js';
import { GLTFLoader } from '/vendor/GLTFLoader-187.js';
import { clone } from '/vendor/SkeletonUtils-187.js';

const base = '/assets/stable/v1/';
const manifests = new Map();
const leases = new Map();

async function readManifest(kind) {
  const response = await fetch(base + kind + '.json.gz.bin');
  if (!response.ok) throw Error('Stable catalog HTTP ' + response.status);
  const stream = response.body.pipeThrough(new DecompressionStream('gzip'));
  return new Response(stream).json();
}

async function load(kind, id) {
  if (!manifests.has(kind)) {
    manifests.set(kind, readManifest(kind).catch(error => {
      manifests.delete(kind);
      throw error;
    }));
  }
  const catalog = await manifests.get(kind);
  if (!Object.hasOwn(catalog, id)) throw Error('Unknown mount');
  // GLTFLoader annotates its input. Keep the cached catalog pristine.
  const doc = structuredClone(catalog[id]);
  const gltf = await new GLTFLoader().parseAsync(doc, base);
  const events = new Map(doc.animations.map(a => [a.name, a.extras?.time]));
  let complete = true;
  gltf.scene.traverse(o => {
    if (!o.isMesh) return;
    o.frustumCulled = false;
    o.castShadow = o.receiveShadow = true;
    if (['Pony_Body','Knight_Body_1','Sword','Shield','Bow_1','Spear'].includes(o.name) &&
        !(o.material.map && o.material.normalMap && o.material.roughnessMap)) complete = false;
  });
  if (!complete) {
    disposeTree(gltf.scene);
    throw Error('Incomplete mount textures');
  }
  return { ...gltf, events };
}

export function disposeTree(root) {
  const items = new Set();
  const sources = new Set();
  root.traverse(o => {
    if (o.skeleton) items.add(o.skeleton);
    if (o.geometry) items.add(o.geometry);
    for (const mat of [o.material].flat()) {
      if (!mat) continue;
      items.add(mat);
      for (const value of Object.values(mat)) {
        if (value?.isTexture) {
          items.add(value);
          sources.add(value.image);
        }
      }
    }
  });
  items.forEach(o => o.dispose());
  sources.forEach(source => source?.close?.());
}

// Share the pending decode as well as the finished geometry and textures.
// A short-lived preload holds a reference, never an extra animated clone.
async function retain(kind, id) {
  const key = kind + ':' + id;
  let entry = leases.get(key);
  if (!entry) {
    entry = { count: 0, pending: load(kind, id) };
    leases.set(key, entry);
  }
  entry.count++;
  let gltf;
  try { gltf = await entry.pending; }
  catch (err) {
    if (leases.get(key) === entry) leases.delete(key);
    throw err;
  }
  function release() {
    if (--entry.count === 0) {
      leases.delete(key);
      disposeTree(gltf.scene);
    }
  }
  return { gltf, release };
}

let prepared;
export function prepareRide(id) {
  if (prepared?.id === id) return;
  if (prepared) {
    clearTimeout(prepared.expire);
    prepared.release?.();
    prepared = null;
  }
  if (!id) return;
  const ticket = prepared = { id };
  ticket.expire = setTimeout(() => prepareRide(null), 45000);
  retain('ride', id).then(({release}) => {
    if (prepared === ticket) ticket.release = release;
    else release();
  }).catch(() => {
    // The board can request a fresh copy after an interrupted preload.
    if (prepared === ticket) prepareRide(null);
  });
}

// Independent bones and clocks. A load can outlive a previous board.
export async function acquireMount(id, mounted = false) {
  const { gltf, release } = await retain(mounted ? 'ride' : 'horse', id);
  if (mounted && prepared?.id === id) prepareRide(null);
  const model = clone(gltf.scene);
  // Keep all source tracks intact. The board owns displacement. Measure
  // cycle length from the exported root channel before removing its travel.
  const root = model.getObjectByName('Pony_Root');
  const lengths = {};
  for (const clip of gltf.animations) {
    const track = clip.tracks.find(t => t.name === 'Pony_Root.position');
    if (track) lengths[clip.name] = track.values.at(-1) - track.values[2];
  }
  const mixer = new T.AnimationMixer(model);
  const actions = new Map(gltf.animations.map(clip => [
    clip.name, mixer.clipAction(clip).setLoop(T.LoopOnce, 1)
  ]));
  let active, disposed = false;
  const duration = name => actions.get(name).getClip().duration;
  function sample(name, fraction, weight = 1) {
    if (disposed) return;
    const action = actions.get(name);
    const idle = actions.get(mounted ? 'Ride_Idle' : 'Idle');
    if (action !== active) {
      mixer.stopAllAction();
      active = action;
      action.play().paused = true;
    }
    const alpha = action === idle ? 1 : T.MathUtils.clamp(weight, 0, 1);
    action.setEffectiveWeight(alpha);
    action.time = T.MathUtils.clamp(fraction, 0, 1) * duration(name);
    if (action !== idle) {
      if (alpha < 1) {
        idle.play().paused = true;
        idle.time = 0;
        idle.setEffectiveWeight(1 - alpha);
      } else if (idle.isScheduled()) idle.stop();
    }
    mixer.update(0);
    if (lengths[name]) root.position.z = 0;
  }
  function dispose() {
    if (disposed) return;
    disposed = true;
    model.removeFromParent();
    mixer.stopAllAction();
    mixer.uncacheRoot(model);
    const rigs = new Set();
    model.traverse(o => { if (o.skeleton) rigs.add(o.skeleton); });
    rigs.forEach(r => r.dispose());
    release();
  }
  return { model, sample, duration, lengths, events: gltf.events, dispose };
}
