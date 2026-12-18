/* Battle Arena FX controller - power-up aware. */
(function (global) {
  'use strict';

  function onState(prev, next) {
    if (!next || !next.game) return next;
    const A = global.BattleAnnouncer;
    const C = global.BattleCine;
    const S = global.BattleSfx;
    const g = next.game;
    const pg = prev && prev.game;

    if (!pg && g) {
      if (A) A.announce('battleStart');
      if (S) S.play('battleStart');
      if (C) C.shake(1);
    }

    if (pg && g.dice !== null && pg.dice === null) {
      if (A) A.announce('dice', g.dice);
      if (S) S.play('dice');
    }

    if (pg) {
      // Pickups and uses, detected through inventory deltas.
      if (g.inventory && pg.inventory) {
        Object.keys(g.inventory).forEach(function (c) {
          const a = g.inventory[c] || [];
          const b = pg.inventory[c] || [];
          if (a.length > b.length) {
            const newItem = a[a.length - 1];
            if (A) A.announce('powerupCollect', newItem);
            if (S) S.play('powerupCollect');
            if (C) C.powerupCollect();
          }
          if (a.length < b.length) {
            // Which item disappeared?
            const counts = {};
            b.forEach(function (x) { counts[x] = (counts[x] || 0) + 1; });
            a.forEach(function (x) { counts[x] = (counts[x] || 0) - 1; });
            let removed = null;
            Object.keys(counts).forEach(function (k) { if (counts[k] > 0) removed = k; });
            if (removed === 'swap') {
              if (A) A.announce('swap'); if (S) S.play('swap'); if (C) C.swapFx();
                        } else if (removed === 'teleport') {
               if (A && A.announce) A.announce('teleport'); if (S && S.play) S.play('teleport'); if (C && C.teleportFx) C.teleportFx();
            } else if (removed === 'steal') {
               if (A && A.announce) A.announce('steal'); if (S && S.play) S.play('steal'); if (C && C.captureFx) C.captureFx();
            } else if (removed === 'magnet') {
              if (A) A.announce('magnet'); if (S) S.play('magnet'); if (C) C.magnetPull();
            }
          }
        });
      }

      // Bombs.
      const nb = (g.bombs || []).length;
      const pb = (pg.bombs || []).length;
      if (nb > pb) {
        if (A) A.announce('bombPlace'); if (S) S.play('bombPlace');
      } else if (nb < pb) {
        if (A) A.announce('bombExplode'); if (S) S.play('bombExplode'); if (C) C.bombExplode();
      }

      // Shield activated.
      if (g.shields && pg.shields) {
        Object.keys(g.shields).forEach(function (c) {
          const a = Object.keys(g.shields[c] || {}).length;
          const b = Object.keys(pg.shields[c] || {}).length;
          if (a > b) { if (A) A.announce('shield'); if (S) S.play('shield'); if (C) C.shieldPop(); }
        });
      }

      // Freeze applied.
      if (g.frozen && pg.frozen) {
        Object.keys(g.frozen).forEach(function (c) {
          const a = g.frozen[c] || {};
          const b = pg.frozen[c] || {};
          Object.keys(a).forEach(function (i) {
            if ((a[i] || 0) > (b[i] || 0)) {
              if (A) A.announce('freeze'); if (S) S.play('freeze'); if (C) C.freezeFx();
            }
          });
        });
      }

      // Capture: a piece returned to the yard.
      if (g.pieces && pg.pieces) {
        Object.keys(g.pieces).forEach(function (c) {
          (g.pieces[c] || []).forEach(function (p, i) {
            const prevP = (pg.pieces[c] || [])[i];
            if (prevP !== undefined && prevP >= 0 && p === -1) {
              if (A) A.announce('capture'); if (S) S.play('capture');
            }
          });
        });
      }

      // Victory.
      if (!pg.winner && g.winner) {
        if (A) A.announce('victory', g.winner);
        if (S) S.play('victory');
        if (C) { C.shake(3); C.flash(); C.slowMo(600); }
      }
    }

    return next;
  }

  global.BattleFXController = {
    onState: onState,
    setMyColor: function (c) { global.BattleFXController.myColor = c; },
    myColor: null
  };
})(typeof window !== 'undefined' ? window : global);