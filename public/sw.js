/* Ludo Party – offline shell.
 * Navigation is always network-first (the game needs the server anyway), assets
 * are served from cache and refreshed in the background. Version = cache name,
 * so a new shell drops the old one on activate.
 */
'use strict';

var VERSION = '8.17.11';
var V = 'ludo-shell-throne-pass1-clock2-online1-audio1-ambient2-steel1-' + VERSION;
var A = '?v=' + VERSION; // must match the cache-busting suffix in index.html
// The boot screen stylesheet is versioned on its own so a loading-screen
// redesign reaches returning visitors without a full release bump.
var BOOT_CSS = '/css/boot.css?v=8.17.11';
// Precache the whole UI shell: an offline reload then looks identical to online.
var SHELL = [
  '/', '/manifest.webmanifest', '/assets/icons/app-192.png',
  '/css/style.css' + A, '/css/tokens.css' + A, '/css/ui.css' + A, BOOT_CSS,
  '/css/menu.css' + A, '/css/screens.css' + A, '/css/party.css' + A, '/css/reference.css' + A,
  '/css/tournament.css' + A, '/css/neon.css' + A,
  '/shared/ludo.js' + A, '/shared/catalog.js' + A, '/shared/echo.js' + A,
  '/js/i18n.js' + A + '&ambient=2', '/js/sound.js' + A + '&audio=1&ambient=2&steel=1', '/js/ui.js' + A,
  '/js/palette.js' + A, '/js/characters.js' + A, '/js/board-adapter.js' + A, '/js/board.js' + A, '/js/echo.js' + A, '/js/board3d.js' + A + '&ride=2', '/js/pawns3d.js' + A,
  '/assets/realms/throne.webp','/assets/realms/royal.webp','/assets/realms/seals.webp','/assets/realms/boards.webp' + A,
  '/js/citadel.js' + A,'/js/living-worlds.js' + A,'/assets/bg/citadel.webp',
  '/assets/gate/castle.webp','/assets/gate/title.webp','/assets/gate/play.webp','/assets/gate/rank.webp','/assets/gate/me.webp','/assets/gate/friends.webp','/assets/gate/store.webp',
  '/css/portal.css'+A,'/js/portal.js'+A,'/js/king.js'+A,
  '/js/matchmaking.js?v=8.17.11&online=1','/css/matchmaking.css?v=8.17.11&online=1','/js/memory.js?v=8.17.11&clock=2&audio=1','/css/memory.css?v=8.17.11',
  '/js/player-card.js' + A, '/js/wallet.js' + A, '/js/progress.js' + A, '/js/royal-pass.js','/css/royal-pass.css','/js/app.js' + A + '&pass=1&clock=2&online=1&audio=1&ambient=2', '/js/menu.js' + A,
  '/vendor/three.module.js', '/vendor/three.core.js',
  '/socket.io/socket.io.js',
  // Compressed Foley banks and optional instrumental score.
  '/assets/audio/realistic/ui.json?v=1', '/assets/audio/realistic/combat.json?v=3', '/assets/audio/realistic/ambience.json?v=2'
];

self.addEventListener('install', function (e) {
  e.waitUntil(
    caches.open(V)
      .then(function (c) { return c.addAll(SHELL); })
      .catch(function () { /* offline install must never block the app */ })
      .then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener('activate', function (e) {
  e.waitUntil(
    caches.keys()
      .then(function (keys) {
        return Promise.all(keys.map(function (k) { return k === V ? null : caches.delete(k); }));
      })
      .then(function () { return self.clients.claim(); })
  );
});

// The page asks for a new shell; a waiting worker must take over at once.
self.addEventListener('message', function (e) {
  if (e.data && e.data.type === 'SKIP_WAITING') self.skipWaiting();
});

self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET') return;
  var url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname === '/account-config') return;
  if (url.pathname.indexOf('/socket.io/') === 0) return; // realtime traffic is never cached

  if (req.mode === 'navigate') {
    e.respondWith(
      fetch(req)
        .then(function (res) {
          var copy = res.clone();
          caches.open(V).then(function (c) { c.put(req, copy); });
          return res;
        })
        .catch(function () {
          return caches.match(req).then(function (hit) { return hit || caches.match('/'); });
        })
    );
    return;
  }

  e.respondWith(
    caches.match(req).then(function (hit) {
      var net = fetch(req).then(function (res) {
        if (res && res.ok && res.type === 'basic') {
          var copy = res.clone();
          caches.open(V).then(function (c) { c.put(req, copy); });
        }
        return res;
      }).catch(function () { return hit; });
      return hit || net;
    })
  );
});
