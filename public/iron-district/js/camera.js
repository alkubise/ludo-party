import * as THREE from '/vendor/three.module.js';
import { CONFIG, damp } from './config.js';

const tmp = new THREE.Vector3();
const lookTmp = new THREE.Vector3();

/**
 * 45–60° overhead tactical camera. It follows the soldier with a spring,
 * leads slightly toward the aim vector, and widens when the player is indoors.
 */
export class CameraRig {
  constructor(camera) {
    this.camera = camera;
    this.pos = new THREE.Vector3(0, CONFIG.camera.height, CONFIG.camera.back);
    this.look = new THREE.Vector3();
    this.shake = 0;
    this.offset = new THREE.Vector3(0, CONFIG.camera.height, CONFIG.camera.back);
    this.interior = 0;
    this.started = false;
  }

  setTarget(x, y, z) {
    this.pos.set(x, y + CONFIG.camera.height, z + CONFIG.camera.back);
    this.look.set(x, y + 1.1, z);
    this.camera.position.copy(this.pos);
    this.camera.lookAt(this.look);
    this.started = true;
  }

  addShake(amount) {
    this.shake = Math.min(0.5, this.shake + amount);
  }

  update(dt, target, aimLead, interior) {
    if (!this.started) this.setTarget(target.x, target.y, target.z);
    this.interior = damp(this.interior, interior ? 1 : 0, 4, dt);
    const height = CONFIG.camera.height + this.interior * 2.6;
    const back = CONFIG.camera.back + this.interior * 1.6;

    tmp.set(
      target.x + aimLead.x * 0.22,
      target.y + height,
      target.z + back + aimLead.z * 0.14
    );
    this.pos.x = damp(this.pos.x, tmp.x, 6.5, dt);
    this.pos.y = damp(this.pos.y, tmp.y, 5.0, dt);
    this.pos.z = damp(this.pos.z, tmp.z, 6.5, dt);

    lookTmp.set(
      target.x + aimLead.x * 0.4,
      target.y + 1.05,
      target.z + aimLead.z * 0.4
    );
    this.look.x = damp(this.look.x, lookTmp.x, 8, dt);
    this.look.y = damp(this.look.y, lookTmp.y, 7, dt);
    this.look.z = damp(this.look.z, lookTmp.z, 8, dt);

    this.shake *= Math.exp(-9 * dt);
    const s = this.shake;
    this.camera.position.set(
      this.pos.x + (Math.random() - 0.5) * s,
      this.pos.y + (Math.random() - 0.5) * s * 0.6,
      this.pos.z + (Math.random() - 0.5) * s
    );
    this.camera.lookAt(this.look);
  }
}
