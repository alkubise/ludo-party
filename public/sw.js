/* Ludo Party – offline shell.
 * Navigation is always network-first (the game needs the server anyway), assets
 * are served from cache and refreshed in the background. Version = cache name,
 * so a new shell drops the old one on activate.
 */
'use strict';

var VERSION = '8.17.11';
var V = 'ludo-shell-throne-clock2-online1-' + VERSION;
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
  '/js/i18n.js' + A, '/js/sound.js' + A, '/js/ui.js' + A,
  '/js/palette.js' + A, '/js/characters.js' + A, '/js/board-adapter.js' + A, '/js/board.js' + A, '/js/echo.js' + A, '/js/board3d.js' + A, '/js/pawns3d.js' + A,
  '/assets/realms/throne.webp','/assets/realms/royal.webp','/assets/realms/seals.webp','/assets/realms/boards.webp' + A,
  '/js/citadel.js' + A,'/js/living-worlds.js' + A,'/assets/bg/citadel.webp',
  '/assets/gate/castle.webp','/assets/gate/title.webp','/assets/gate/play.webp','/assets/gate/rank.webp','/assets/gate/me.webp','/assets/gate/friends.webp','/assets/gate/store.webp',
  '/css/portal.css'+A,'/js/portal.js'+A,'/js/king.js'+A,
  '/js/matchmaking.js?v=8.17.11&online=1','/css/matchmaking.css?v=8.17.11&online=1','/js/memory.js?v=8.17.11&clock=2','/css/memory.css?v=8.17.11',
  '/js/player-card.js' + A, '/js/wallet.js' + A, '/js/progress.js' + A, '/js/app.js' + A + '&clock=2&online=1', '/js/menu.js' + A,
  '/vendor/three.module.js', '/vendor/three.core.js',
  '/socket.io/socket.io.js',
  // CC0 sound files (~300KB total). Music is not precached: it loads only
  // when the player turns music on.
  '/assets/audio/ui/click.ogg', '/assets/audio/ui/click-soft.ogg',
  '/assets/audio/ui/select.ogg', '/assets/audio/ui/confirm.ogg',
  '/assets/audio/ui/error.ogg', '/assets/audio/ui/tick.ogg',
  '/assets/audio/dice/shake-1.ogg', '/assets/audio/dice/shake-2.ogg',
  '/assets/audio/dice/throw-1.ogg', '/assets/audio/dice/throw-2.ogg',
  '/assets/audio/dice/throw-3.ogg',
  '/assets/audio/piece/lay-1.ogg', '/assets/audio/piece/lay-2.ogg',
  '/assets/audio/piece/lay-3.ogg',
  '/assets/audio/steel/clash-1.ogg', '/assets/audio/steel/clash-2.ogg',
  '/assets/audio/steel/clash-3.ogg', '/assets/audio/steel/clash-4.ogg',
  '/assets/audio/steel/strike-1.ogg', '/assets/audio/steel/strike-2.ogg',
  '/assets/audio/steel/strike-3.ogg', '/assets/audio/steel/strike-4.ogg'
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
