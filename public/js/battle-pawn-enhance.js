/* Battle Arena 3D pawn visual enhancement (Slice E) - new file.
   Post-processes materials of pawn meshes already created by pawns3d-battle.js.
   Does not change geometry, movement, or game logic. */
(function (global) {
  'use strict';
  const reduced = global.matchMedia && global.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function upgradeMaterial(m) {
    if (!m || !m.isMaterial) return;
    if (m.metalness !== undefined) m.metalness = Math.min(1, (m.metalness || 0) + 0.15);
    if (m.roughness !== undefined) m.roughness = Math.max(0.15, (m.roughness || 0.5) - 0.12);
    if (m.envMapIntensity !== undefined) m.envMapIntensity = (m.envMapIntensity || 1) * 1.1;
    m.needsUpdate = true;
  }

  function upgradeObject(obj) {
    if (!obj) return;
    obj.traverse((child) => {
      if (child.isMesh && child.material) {
        if (Array.isArray(child.material)) child.material.forEach(upgradeMaterial);
        else upgradeMaterial(child.material);
      }
    });
  }

  function tryEnhance() {
    // Look for battle board instances exposed globally (if any)
    const boards = [];
    if (global.__battleBoards) boards.push(...global.__battleBoards);
    boards.forEach((b) => { if (b && b.p3d && b.p3d.scene) upgradeObject(b.p3d.scene); });
  }

  // Poll for a short time; harmless if nothing found.
  let tries = 0;
  const timer = setInterval(() => {
    tryEnhance();
    if (++tries > 40) clearInterval(timer);
  }, 250);

  global.BattlePawnEnhance = { upgradeObject, tryEnhance };
})(typeof window !== 'undefined' ? window : global);
