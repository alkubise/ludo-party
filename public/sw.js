/* Ludo Party – offline shell.
 * Navigation is always network-first (the game needs the server anyway), assets
 * are served from cache and refreshed in the background. Version = cache name,
 * so a new shell drops the old one on activate.
 */
'use strict';

var VERSION = '8.17.62';
var V = 'ludo-shell-throne-clock2-online1-audio1-ambient2-steel1-four-kingdoms-store3-p04-controls-p05e-' + VERSION;
/* CX_SW_NETWORK_FIRST_1111 */
V += '-fresh-code-1111-stable4-sky14-land-p02'; /* CX_LANDSCAPE_CACHE_V1 */
V += '-p05b-touch-p05c-mapfresh1-display3';
var A = '?v=' + VERSION; // must match the cache-busting suffix in index.html
// Precache the whole UI shell: an offline reload then looks identical to online.
var SHELL = [
  '/',
  '/manifest.webmanifest',
  '/assets/icons/app-192.png',
  '/css/stable.css?stable=4',
  '/js/stable-choice.js?stable=4',
  '/css/style.css' + A,
  '/css/tokens.css' + A,
  '/css/ui.css' + A,
  '/css/menu.css' + A,
  '/css/screens.css' + A,
  '/css/party.css' + A,
  '/css/reference.css' + A,
  '/css/tournament.css' + A,
  '/css/neon.css' + A,
  '/js/i18n.js' + A + '&ambient=2',
  '/js/sound.js' + A + '&audio=1&ambient=2&steel=1',
  '/js/ui.js' + A,
  '/js/palette.js' + A,
  '/js/characters.js' + A,
  '/js/board-adapter.js' + A,
  '/js/board.js' + A,
  '/js/echo.js' + A,
  '/js/board3d.js' + A + '&ride=2&island=1&ocean=light7-20261226-220535-863&stable=2',
  '/js/pawns3d.js' + A,
  '/assets/realms/throne.webp',
  '/assets/realms/royal.webp',
  '/assets/realms/seals.webp',
  '/assets/realms/boards.webp' + A,
  '/js/citadel.js' + A + '&island=ao-v66-20261226-210946&ocean=light7-20261226-220535-863',
  '/js/four-kingdoms.js' + A + '&island=ao-v66-20261226-210946',
  '/js/living-worlds.js' + A + '&dragon=1&ocean=light7-20261226-220535-863&sky=14',
  '/assets/bg/citadel.webp',
  '/assets/gate/castle.webp',
  '/assets/gate/title.webp',
  '/assets/gate/play.webp',
  '/assets/gate/rank.webp',
  '/assets/gate/me.webp',
  '/assets/gate/friends.webp',
  '/assets/gate/store.webp',
  '/css/portal.css' + A,
  '/js/portal.js' + A,
  '/js/king.js' + A + '&loading=20261226-094358',
  '/js/matchmaking.js' + A + '&online=1',
  '/css/matchmaking.css' + A + '&online=1',
  '/js/memory.js' + A + '&clock=2&audio=1&display=3',
  '/js/crownix-landscape-lock.js?cx=P122&v=3',
  '/js/render-mode-toggle.js?v=P18',
  '/css/memory.css' + A,
  '/js/player-card.js' + A,
  '/js/wallet.js' + A,
  '/js/progress.js' + A,
  '/js/app.js' + A + '-market2&clock=2&online=1&audio=1&ambient=2&type=20261226-095743&island=1&stable=2',
  '/js/menu.js' + A,
  '/js/sky-kingdom.js' + A,
  '/css/citadel.css' + A + '&ocean=light7-20261226-220535-863',
  '/vendor/three.module.js',
  '/vendor/three.core.js',
  '/socket.io/socket.io.js',
  '/assets/audio/realistic/ui.json?v=1',
  '/assets/audio/realistic/combat.json?v=3',
  '/assets/audio/realistic/ambience.json?v=2',
  '/shared/ludo.js' + A,
  '/shared/catalog.js' + A,
  '/shared/echo.js' + A
];

self.addEventListener('install', function (e) {
  e.waitUntil(
    caches.open(V)
      .then(function (c) { return c.addAll(SHELL.map(function(u){return new Request(u,{cache:'reload'});})); })
      .catch(function () { /* offline install must never block the app */ })
      .then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener('activate', function (e) {
  e.waitUntil(
    caches.keys()
      .then(function (keys) {
        return Promise.all(keys.map(function (k) { return k !== V && k.indexOf('ludo-shell-') === 0 ? caches.delete(k) : null; }));
      })
      .then(function () { return self.clients.claim(); })
  );
});

// The page asks for a new shell; a waiting worker must take over at once.
self.addEventListener('message', function (e) {
  if (e.data && e.data.type === 'SKIP_WAITING') self.skipWaiting();
});

self.addEventListener('fetch', function(e) {
  var req = e.request;

  if(req.method !== 'GET') return;

  var url = new URL(req.url);

  if(url.origin !== self.location.origin) return;
    /* CX_OFFLINE_ENGINE_11117 */
  var socketClient =
    url.pathname === '/socket.io/socket.io.js';

  if(url.pathname.indexOf('/socket.io/') === 0 &&
     !socketClient) return;
  if(req.headers.has('range')) return;

  var path = url.pathname;

  var publicPage =
    path === '/' ||
    path === '/index.html' ||
    path === '/battle.html';

  var code =
    /^\/(?:js|css|shared|vendor)\//.test(path) &&
    /\.(?:m?js|css)$/i.test(path);

  var asset =
    /^\/assets\//.test(path) &&
    /\.(?:webp|png|jpe?g|svg|gif|avif|glb|gltf|bin|ktx2|mp3|ogg|wav|m4a|woff2?|json)$/i.test(path);

  var manifest = path === '/manifest.webmanifest' || path === '/battle.webmanifest';

  // Account, wallet, API and unknown routes bypass CacheStorage.
  if(!publicPage && !code && !asset && !manifest && !socketClient) return;

  function save(cache,res) {
    if(!res || !res.ok || res.type !== 'basic') {
      return Promise.resolve(res);
    }

    var policy = res.headers.get('Cache-Control') || '';

        var publicCode =
      code || socketClient;

    var privateResponse =
      /\bprivate\b/i.test(policy);

    var noStore =
      /\bno-store\b/i.test(policy);

    if(privateResponse || (noStore && !publicCode)) {
      return cache.delete(req).catch(function(){}).then(function(){
        return res;
      });
    }

    return cache.put(req,res.clone())
      .catch(function(){})
      .then(function(){return res;});
  }

  function unavailable() {
    return new Response('CROWNIX is temporarily offline.',{
      status:503,
      headers:{
        'Content-Type':'text/plain; charset=utf-8',
        'Cache-Control':'no-store'
      }
    });
  }

  // Fresh HTML, JavaScript, CSS and manifest.
  if(publicPage || code || manifest || socketClient) {
    e.respondWith(
      caches.open(V).then(function(cache){
        return fetch(req,{cache:'no-cache'})
          .then(function(res){
            if(res.status >= 500) throw new Error('Server unavailable');
            return save(cache,res);
          })
          .catch(function(){
            return cache.match(req).then(function(hit){
              if(hit) return hit;

              if(path === '/' || path === '/index.html'){
                return cache.match('/').then(function(shell){
                  return shell || unavailable();
                });
              }

              return unavailable();
            });
          });
      })
    );

    return;
  }

  // Mount pages are immutable within each version directory. Reopening
  // the stable must not download the shared geometry again in background.
  if (path.indexOf('/assets/stable/v1/') === 0) {
    e.respondWith(caches.open(V).then(async function(cache) {
      const hit = await cache.match(req);
      if (hit) return hit;
      return save(cache, await fetch(req));
    }).catch(function() { return fetch(req).catch(unavailable); }));
    return;
  }

  // Mutable map models must never silently display a stale cached revision.
  if (/^\/assets\/(?:models|realms)\//.test(path) && /\.(?:glb|gltf|bin|ktx2|webp)$/i.test(path)) {
    e.respondWith(caches.open(V).then(function(cache) {
      return fetch(req,{cache:'no-cache'}).then(function(res) {
        return save(cache,res);
      });
    }).catch(unavailable));
    return;
  }

  // Heavy public assets: cache-first with background refresh.
  var cachePromise = caches.open(V);

  var refresh = cachePromise.then(function(cache){
    return fetch(req).then(function(res){
      return save(cache,res);
    });
  });

  e.waitUntil(refresh.then(function(){},function(){}));

  e.respondWith(
    cachePromise.then(function(cache){
      return cache.match(req).then(function(hit){
        return hit || refresh.catch(unavailable);
      });
    })
  );
});