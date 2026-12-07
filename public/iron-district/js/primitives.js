import * as THREE from '/vendor/three.module.js';

const cache = new Map();

/** Cached Lambert materials — one material per colour, shared across the map. */
export function mat(color, opts) {
  const key = color + '|' + (opts ? JSON.stringify(opts) : '');
  let m = cache.get(key);
  if (!m) {
    m = new THREE.MeshLambertMaterial(Object.assign({ color }, opts || {}));
    cache.set(key, m);
  }
  return m;
}

export function uniqueMat(color, opts) {
  return new THREE.MeshLambertMaterial(Object.assign({ color }, opts || {}));
}

export function addBox(parent, x, y, z, w, h, d, material, opts = {}) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
  mesh.position.set(x, y, z);
  if (opts.rotY) mesh.rotation.y = opts.rotY;
  if (opts.rotX) mesh.rotation.x = opts.rotX;
  if (opts.rotZ) mesh.rotation.z = opts.rotZ;
  mesh.castShadow = opts.castShadow !== false;
  mesh.receiveShadow = opts.receiveShadow !== false;
  parent.add(mesh);
  return mesh;
}

export function addCyl(parent, x, y, z, radiusTop, radiusBottom, height, material, seg = 10, opts = {}) {
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radiusTop, radiusBottom, height, seg), material);
  mesh.position.set(x, y, z);
  mesh.castShadow = opts.castShadow !== false;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

export function addPlane(parent, x, y, z, w, d, material, opts = {}) {
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, d), material);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.set(x, y, z);
  mesh.receiveShadow = opts.receiveShadow !== false;
  mesh.renderOrder = opts.renderOrder || 0;
  parent.add(mesh);
  return mesh;
}

/**
 * Merge every static mesh in a group by material. A block of architecture is
 * hundreds of little boxes; merged per material it costs a handful of draw
 * calls, which is the difference between a phone dropping frames and holding
 * its budget. Geometry is baked into the group's local space so transforms and
 * the cutaway's per-material fading keep working.
 */
export function mergeGroup(root) {
  root.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(root.matrixWorld).invert();
  const buckets = new Map();
  const originals = [];

  root.traverse((o) => {
    if (!o.isMesh || o.isInstancedMesh) return;
    if (!o.geometry || !o.geometry.attributes || !o.geometry.attributes.position) return;
    if (o.userData.noMerge) return;
    const key = o.material.uuid + '|' + (o.castShadow ? 1 : 0);
    let b = buckets.get(key);
    if (!b) {
      b = { material: o.material, cast: o.castShadow, receive: o.receiveShadow, items: [] };
      buckets.set(key, b);
    }
    const m = new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld);
    b.items.push({ geometry: o.geometry, matrix: m });
    originals.push(o);
  });

  for (const b of buckets.values()) {
    const merged = mergeGeometries(b.items);
    if (!merged) continue;
    const mesh = new THREE.Mesh(merged, b.material);
    mesh.castShadow = b.cast;
    mesh.receiveShadow = b.receive;
    mesh.matrixAutoUpdate = false;
    root.add(mesh);
  }

  for (const o of originals) {
    if (o.parent) o.parent.remove(o);
    o.geometry.dispose();
  }
  return root;
}

function mergeGeometries(items) {
  if (!items.length) return null;
  let verts = 0;
  let indices = 0;
  for (const it of items) {
    verts += it.geometry.attributes.position.count;
    indices += it.geometry.index ? it.geometry.index.count : it.geometry.attributes.position.count;
  }
  if (verts === 0) return null;

  const positions = new Float32Array(verts * 3);
  const normals = new Float32Array(verts * 3);
  const uvs = new Float32Array(verts * 2);
  const index = new Uint32Array(indices);
  const normalMatrix = new THREE.Matrix3();
  const p = new THREE.Vector3();
  const n = new THREE.Vector3();
  let vo = 0, io = 0;

  for (const it of items) {
    const g = it.geometry;
    const pos = g.attributes.position;
    const nor = g.attributes.normal;
    const uv = g.attributes.uv;
    normalMatrix.getNormalMatrix(it.matrix);
    for (let i = 0; i < pos.count; i++) {
      p.fromBufferAttribute(pos, i).applyMatrix4(it.matrix);
      positions[(vo + i) * 3] = p.x;
      positions[(vo + i) * 3 + 1] = p.y;
      positions[(vo + i) * 3 + 2] = p.z;
      if (nor) {
        n.fromBufferAttribute(nor, i).applyMatrix3(normalMatrix).normalize();
        normals[(vo + i) * 3] = n.x;
        normals[(vo + i) * 3 + 1] = n.y;
        normals[(vo + i) * 3 + 2] = n.z;
      } else {
        normals[(vo + i) * 3 + 1] = 1;
      }
      if (uv) {
        uvs[(vo + i) * 2] = uv.getX(i);
        uvs[(vo + i) * 2 + 1] = uv.getY(i);
      }
    }
    if (g.index) {
      for (let i = 0; i < g.index.count; i++) index[io++] = g.index.getX(i) + vo;
    } else {
      for (let i = 0; i < pos.count; i++) index[io++] = i + vo;
    }
    vo += pos.count;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(new THREE.BufferAttribute(index, 1));
  geo.computeBoundingSphere();
  geo.computeBoundingBox();
  return geo;
}
