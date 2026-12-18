/* Battle Arena — independent load path for the map.
 *
 * Classic map files stay untouched:
 *   board.js, board-art.js, pawns3d.js, board3d.js
 * This loader injects the Battle clones and exposes them on window.BattleMap:
 *   board-battle.js, board-art-battle.js, pawns3d-battle.js, board3d-battle.js
 *
 * Each clone owns its own constructor, palette object and module graph, so no
 * mutable state is shared with Classic. The shared modules (Ludo rules, colour
 * definitions, catalog, adapter) are pure data and are read-only.
 *
 * Usage (from any page, Classic stays as it is):
 *   <script src="/js/battle-map.js"></script>
 *   const map = await window.BattleMap.load();
 *   const board = new map.Board(svg, skins, { theme: 'classic' }); // 2D + pawns
 *   // or: new map.Board3D(host, skins, { theme, cameraMap })     // full 3D table
 */
(function () {
  'use strict';
  if (window.BattleMap && window.BattleMap.load) return;

  var V = '8.14.56';
  var ready = null;

  function script(src) {
    return new Promise(function (resolve, reject) {
      var s = document.createElement('script');
      s.src = src;
      s.async = false;
      s.onload = function () { resolve(); };
      s.onerror = function () { reject(new Error('battle-map: failed to load ' + src)); };
      document.head.appendChild(s);
    });
  }

  function need(globalName, src) {
    return window[globalName] ? Promise.resolve() : script(src);
  }

  function load() {
    if (ready) return ready;
    ready = Promise.resolve()
      .then(function () { return need('Ludo', '/shared/ludo.js?v=' + V); })
      .then(function () { return need('Battle', '/shared/battle.js?v=' + V); })
      .then(function () { return need('BattleAudio', '/js/battle-audio.js?v=' + V); })
      .then(function () { return need('Catalog', '/shared/catalog.js?v=' + V); })
      .then(function () { return need('LudoPalette', '/js/palette.js?v=' + V); })
      .then(function () { return need('BoardAdapter', '/js/board-adapter.js?v=' + V); })
      .then(function () { return need('BoardBattle', '/js/board-battle.js?v=' + V); })
      .then(function () { return need('LumenArtBattle', '/js/board-art-battle.js?v=' + V); })
      .then(function () { return import('/js/pawns3d-battle.js?v=' + V); })
      .then(function (pawns) {
        return import('/js/board3d-battle.js?v=' + V).then(function (b3d) {
          var mods = {
            ready: true,
            Board: window.BoardBattle,
            Pawns3D: pawns.Pawns3D,
            Board3D: b3d.Board3D || b3d.default,
            board3d: b3d
          };
          window.BattleMap = mods;
          return mods;
        });
      })
      .catch(function (err) {
        ready = null; // let a later call retry
        throw err;
      });
    return ready;
  }

  window.BattleMap = { ready: false, load: load };
})();
