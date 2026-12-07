import * as THREE from '/vendor/three.module.js';
import { PALETTE, QUALITY, CONFIG } from './config.js';

export function createRenderer(canvas, qualityKey) {
  const q = QUALITY[qualityKey] || QUALITY.medium;
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: q.antialias,
    powerPreference: 'high-performance',
    stencil: false
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, q.pixelRatio));
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  renderer.shadowMap.enabled = q.shadows;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  return { renderer, quality: q };
}

export function createScene(qualityKey) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(PALETTE.sky);
  scene.fog = new THREE.Fog(PALETTE.fog, CONFIG.fog.near, CONFIG.fog.far);
  scene.userData.quality = QUALITY[qualityKey] || QUALITY.medium;
  return scene;
}

export function createLights(scene, qualityKey) {
  const q = QUALITY[qualityKey] || QUALITY.medium;

  const hemi = new THREE.HemisphereLight(0xd9e6ea, 0x6a6050, 1.0);
  hemi.position.set(0, 40, 0);
  scene.add(hemi);

  const sun = new THREE.DirectionalLight(0xffe6c2, 2.15);
  sun.position.set(28, 42, 18);
  sun.castShadow = q.shadows;
  if (q.shadows) {
    sun.shadow.mapSize.set(q.shadowMap, q.shadowMap);
    const cam = sun.shadow.camera;
    cam.left = -34; cam.right = 34; cam.top = 34; cam.bottom = -34;
    cam.near = 1; cam.far = 120;
    sun.shadow.bias = -0.0006;
    sun.shadow.normalBias = 0.035;
  }
  scene.add(sun);
  scene.add(sun.target);

  const bounce = new THREE.DirectionalLight(0x9fb6c4, 0.25);
  bounce.position.set(-24, 18, -20);
  scene.add(bounce);

  return { hemi, sun, bounce };
}

/** Keep the shadow frustum tight around the player for crisp, cheap shadows. */
export function followSun(sun, x, z) {
  sun.position.set(x + 26, 42, z + 17);
  sun.target.position.set(x, 0, z);
  sun.target.updateMatrixWorld();
}

export function resize(renderer, camera) {
  const w = window.innerWidth, h = window.innerHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}
