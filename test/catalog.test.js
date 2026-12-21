'use strict';
// Catalog consistency: skins, emoji, avatars and that every label exists in both languages.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const C = require('../shared/catalog');
const E = require('../shared/echo');

const uniq = (a) => new Set(a).size === a.length;
['THEMES', 'PAWNS', 'FINISHES', 'DICES', 'EMOJIS'].forEach((k) => { assert(C[k].length > 0 && uniq(C[k]), k + ' non-empty and unique'); });
assert(C.EMOJI_CATS.length >= 5, 'emoji categories');
Object.keys(C.EFFECTS).forEach((k) => C.EFFECTS[k].forEach((e) => assert(C.EMOJIS.includes(e), 'effect emoji ' + e + ' is in the catalog')));
assert.strictEqual(C.effectOf('🎉'), 'burst'); assert.strictEqual(C.effectOf('❤️'), 'rain'); assert.strictEqual(C.effectOf('🙏'), 'float');
assert.deepStrictEqual(C.cleanSkin(undefined), C.DEFAULT_SKIN);
assert.deepStrictEqual(C.cleanSkin({ pawn: 'gem' }), { pawn: 'gem', finish: 'glossy', dice: 'ivory', frame: 'none' });
assert.strictEqual(C.cleanSkin({ pawn: 'dragon' }), null); assert.strictEqual(C.cleanSkin('x'), null); assert.strictEqual(C.cleanSkin({ dice: 5 }), null);
// seasonal frames: exactly one ring per season, still a valid skin
assert.deepStrictEqual(Object.keys(C.SEASONAL_FRAMES).sort(), ['autumn', 'spring', 'summer', 'winter']);
Object.keys(C.SEASONAL_FRAMES).forEach((s) => {
  const id = C.SEASONAL_FRAMES[s];
  assert(C.FRAMES.includes(id) && C.FRAME_COLORS[id] && C.UNLOCK.frame[id] === 1, 'seasonal frame ' + id);
});
assert.strictEqual(C.seasonOf(new Date(2026, 0, 15)), 'winter');
assert.strictEqual(C.seasonOf(new Date(2026, 3, 15)), 'spring');
assert.strictEqual(C.seasonOf(new Date(2026, 6, 15)), 'summer');
assert.strictEqual(C.seasonOf(new Date(2026, 9, 15)), 'autumn');
assert.strictEqual(C.seasonalFrame(new Date(2026, 0, 15)), 'snow');
assert.deepStrictEqual(C.cleanSkin({ frame: 'snow' }), { pawn: 'classic', finish: 'glossy', dice: 'ivory', frame: 'snow' });
assert(C.THEMES.includes(C.DEFAULT_STYLE.theme) && C.PAWNS.includes(C.DEFAULT_STYLE.pawn));
assert(C.CHARACTERS.every((x) => C.PAWNS.includes(x) && C.UNLOCK.pawn[x] > 0), 'every character is a pawn with an unlock level');
{ const maps = { THEMES: 'theme', PAWNS: 'pawn', FINISHES: 'finish', DICES: 'dice' };
  Object.keys(maps).forEach((k) => assert(Object.keys(C.UNLOCK[maps[k]]).length > 0, k + ' unlock map')); }
C.CHARACTERS.forEach((x) => assert.deepStrictEqual(C.cleanSkin({ pawn: x }), { pawn: x, finish: 'glossy', dice: 'ivory', frame: 'none' }, 'character ' + x + ' accepted'));
console.log('ok  catalog lists, effects, characters and skin validation');

// the client avatar table must match what the server accepts
const src = fs.readFileSync(path.join(__dirname, '../public/js/app.js'), 'utf8');
const avatars = eval(src.match(/var AVATARS = (\[[\s\S]*?\]);/)[1]); // eslint-disable-line no-eval
assert.strictEqual(avatars.length, C.AVATAR_COUNT, 'client has ' + C.AVATAR_COUNT + ' avatars');
assert.strictEqual(avatars[C.BOT_AVATAR], '🤖', 'robot avatar reserved for bots');
assert(uniq(avatars), 'avatars are unique');
console.log('ok  40 unique avatars, robot reserved for bots');

// each renderer keeps one parametric builder instead of one function per pawn
const boardSrc = fs.readFileSync(path.join(__dirname, '../public/js/board.js'), 'utf8');
const board3dSrc = fs.readFileSync(path.join(__dirname, '../public/js/board3d.js'), 'utf8');
const paletteSrc = fs.readFileSync(path.join(__dirname, '../public/js/palette.js'), 'utf8');
assert(/var PAL = window\.LudoPalette\.pawns\('neon'\)/.test(boardSrc), 'board palette is wired to the single palette module');
assert(!/\bPAWN_SHAPES\b/.test(boardSrc), 'old per-shape SVG builders are gone');
assert.strictEqual((boardSrc.match(/function pawnMarkup/g) || []).length, 1, 'one shared SVG pawn builder');
assert.strictEqual((board3dSrc.match(/^\s*_addCharacter\(/gm) || []).length, 1, 'one shared 3D character builder');
assert(/var PAWN_SHELL/.test(boardSrc) && /var PAWN_ART/.test(boardSrc), 'SVG shell and art table are centralised');
assert(/const CHARACTER_MODELS/.test(board3dSrc), '3D character flags are centralised');
C.CHARACTERS.forEach((x) => {
  const re = new RegExp('\\b' + x + ':\\s*\\{');
  assert(re.test(boardSrc), x + ' has SVG art data');
  assert(re.test(board3dSrc), x + ' has 3D model data');
});
console.log('ok  one parametric pawn builder per renderer, all characters covered');

// neon 3D showcase accents: one camera helper, one glow path, tokens from one source
assert.strictEqual((board3dSrc.match(/^\s*_setCamera\(/gm) || []).length, 1, 'one shared camera placement helper');
assert(/finish === 'neon'/.test(board3dSrc), 'neon pawn finish has a real emissive glow');
const tokensSrc = fs.readFileSync(path.join(__dirname, '../public/css/tokens.css'), 'utf8');
const styleSrc = fs.readFileSync(path.join(__dirname, '../public/css/style.css'), 'utf8');
const uiCssSrc = fs.readFileSync(path.join(__dirname, '../public/css/ui.css'), 'utf8');
const partySrc = fs.readFileSync(path.join(__dirname, '../public/css/party.css'), 'utf8');
assert(/--neon:\s*#00E5FF/.test(tokensSrc), 'reference neon colour is a token');
assert(/\.fin-neon[^}]*var\(--neon\)/.test(styleSrc), 'neon finish swatch uses the token');
const lumenCss = fs.readFileSync(path.join(__dirname, '../public/css/lumen.css'), 'utf8');
assert(/\.board-frame\.gl-board[^}]*background:\s*none/.test(lumenCss), 'the 3D table has no outer plate: the map paints its own rail');
assert(/\.board-frame\.gl-board[^}]*box-shadow:\s*none/.test(lumenCss), 'no shadow or border is drawn around the 3D table');
assert(/\.board-frame\.gl-board[^}]*aspect-ratio:\s*1 \/ 1/.test(lumenCss), 'the engine viewport is square, so the table is never stretched');
console.log('ok  neon 3D accents use one camera helper and centralised tokens');

// one engine table is the game board; the flat SVG map is its no-WebGL fallback
['_tileGeometry', '_gridTexture', '_glowTexture', '_shockwave'].forEach((fn) => {
  assert.strictEqual((board3dSrc.match(new RegExp('^\\s*' + fn + '\\(', 'gm')) || []).length, 1, 'one ' + fn + ' helper');
});
const appSrc = fs.readFileSync(path.join(__dirname, '../public/js/app.js'), 'utf8');
assert(/import\('\/js\/board3d\.js\?v=/.test(appSrc) && /new GLBoard\(host, skins/.test(appSrc), 'the engine table is the game board');
assert(/new window\.Board\(svg, skins/.test(appSrc) && /attachPawns3D\(S\.board\)/.test(appSrc), 'the flat SVG map survives as the no-WebGL fallback');
assert(/PerspectiveCamera/.test(board3dSrc) && /_frame\(\)/.test(board3dSrc), 'the engine board is a real perspective camera, not a CSS tilt');
const boardHtml = fs.readFileSync(path.join(__dirname, '../public/index.html'), 'utf8');
assert(boardHtml.includes('/js/board-adapter.js'), 'the engine table reads the shared board adapter');
const referenceSrc = fs.readFileSync(path.join(__dirname, '../public/css/reference.css'), 'utf8');
const screensSrc = fs.readFileSync(path.join(__dirname, '../public/css/screens.css'), 'utf8');
const menuCssSrc = fs.readFileSync(path.join(__dirname, '../public/css/menu.css'), 'utf8');
assert(!/rotateX|perspective\(/.test([boardSrc, referenceSrc, partySrc].join('\n')), 'the fallback stays flat: no CSS perspective fake');
assert(!/\.board-frame[^}]*rotateX|\.hero-board[^}]*rotateX|perspective: 1500px/.test([screensSrc, menuCssSrc].join('\n')), 'board previews are flat too');
assert(!/g-bevel|g-gloss|g-medal|PAWN_SHELL\.shadow/.test(boardSrc), 'no bevel or gloss on the fallback tiles');
console.log('ok  3D table is the only game board, flat SVG map is its fallback');

// pawn-only WebGL: real 3D pieces, the same board and the same authoritative tokens
const pawns3dSrc = fs.readFileSync(path.join(__dirname, '../public/js/pawns3d.js'), 'utf8');
assert(/import \* as THREE/.test(pawns3dSrc) && /import \{[^}]*createKnightPawn[^}]*\}/.test(pawns3dSrc), '3D pawns reuse the one shared pawn builder');
assert(/static attach\(board\)/.test(pawns3dSrc) && /board\.p3d = p/.test(pawns3dSrc), 'one attach path per board instance');
assert(!/\bTRACK\b|\bLANES\b|\btile\(/.test(pawns3dSrc), 'the 3D layer never draws board tiles or paths');
assert(!/socket\.emit|request\(/.test(pawns3dSrc), 'the 3D layer sends no game events');
assert(/this\.board\.tokens/.test(pawns3dSrc) && /this\.svg\.style\.transform/.test(pawns3dSrc), '3D pawns follow the SVG tokens and board rotation');
assert(/webglcontextlost/.test(pawns3dSrc) && /classList\.remove\('p3d-on'\)/.test(pawns3dSrc), 'WebGL loss falls back to the SVG pawns');
assert(/\.p3d-stage/.test(styleSrc) && /\.p3d-canvas\s*\{[^}]*pointer-events:\s*none/.test(styleSrc), 'the 3D canvas never blocks board taps');
assert(/\.p3d-on \.tok \.hop\s*\{[^}]*opacity:\s*0/.test(styleSrc), 'SVG pawn art hides only while 3D pawns are live');
assert(/\.p3d-on \.tok \.ground\s*\{[^}]*opacity:\s*0/.test(styleSrc), 'the WebGL layer owns the contact shadow while it is live');
console.log('ok  real 3D pawns over the flat board, one shared model and SVG click targets');

// the dice is solid in every skin and even while waiting for another player
assert(/\.dice \.cube \.face\s*\{[^}]*background:\s*var\(--dice-face\)/.test(screensSrc), 'dice face is a solid skin colour');
assert(/\.dice \.cube \.face i\.on\s*\{[^}]*background:\s*var\(--dice-pip\)/.test(screensSrc), 'dice pips are solid');
assert(/\.dice:disabled\s*\{[^}]*opacity:\s*1/.test(screensSrc), 'dice never fades out when disabled');
assert(/\.dock \.dice\s*\{[^}]*background:\s*var\(--ivory\)/.test(referenceSrc), 'dice tray stays solid ivory');
console.log('ok  dice is fully opaque in every state and skin');

// every large surface is fixed at its source: matte navy, no gloss or photo backdrop
assert(/\.screen \{[^}]*background: var\(--bg-texture\)/.test(screensSrc), 'screens use the matte navy weave');
assert(/\.game-screen \{[^}]*background: var\(--bg-texture\)/.test(partySrc), 'game shell uses the matte navy weave');
assert(/\.menu-bg \{[^}]*background: var\(--bg-texture\)/.test(partySrc), 'menu backdrop uses the matte navy weave');
assert(/\.menu-screen \.menu-bg \{[^}]*background:\s*var\(--bg-texture\)/.test(referenceSrc), 'last-loaded menu backdrop stays navy');
assert(/\.game-screen \.stage \{[^}]*background:\s*var\(--bg-texture\)/.test(referenceSrc), 'last-loaded game stage stays navy');
assert(/\.board-frame \{[^}]*background:\s*var\(--ivory\)/.test(referenceSrc), 'board frame stays ivory white');
assert(!/url\(/.test([styleSrc, tokensSrc, partySrc, screensSrc, menuCssSrc, referenceSrc].join('\n')), 'no photographic backdrop can dim the navy shell');
console.log('ok  matte navy shell; board, dice and HUD keep their contrast');

// one coordinated palette: matte navy, ivory type, brass, emerald, indigo, sky and one red
assert(/--bg:\s*#071322/.test(tokensSrc) && /--panel:\s*#10233b/.test(tokensSrc), 'shell and panels are matte navy');
assert(/--bg-texture:[\s\S]*?repeating-linear-gradient/.test(tokensSrc), 'the navy shell has a fine dry grain');
assert(/--text:\s*var\(--ink-1\)/.test(tokensSrc) && /--ink-1:\s*#f8fafc/.test(tokensSrc), 'text is ivory, never navy-on-navy');
assert(/--muted:\s*#bfd0e4/.test(tokensSrc) && /--muted-2:\s*#94a8c0/.test(tokensSrc), 'secondary text uses one cool ramp');
assert(/--brass:\s*#d19b25/.test(tokensSrc) && /--accent:\s*var\(--gold-1\)/.test(tokensSrc), 'accent is warm brass');
assert(/--ok:\s*var\(--green-1\)/.test(tokensSrc) && /--danger:\s*var\(--danger-1\)/.test(tokensSrc), 'status colours share the ramps');
assert(/--info-1:\s*#38bdf8/.test(tokensSrc) && /--indigo-2:\s*#6366f1/.test(tokensSrc), 'info and secondary actions stay distinct');
// NEON VOID palette: magenta, emerald, violet and cyan keep the four seats distinct.
[['red', '#ff2f9e'], ['green', '#2ee6a8'], ['yellow', '#a78bfa'], ['blue', '#22e6ff']].forEach(([name, hex]) => {
  assert(new RegExp('--' + name + ':\\s*' + hex, 'i').test(tokensSrc), name + ' token matches the board player colour');
  assert(paletteSrc.includes("'" + hex + "'"), name + ' player colour is unchanged in the palette');
});
const allCss = [styleSrc, tokensSrc, uiCssSrc,
  fs.readFileSync(path.join(__dirname, '../public/css/boot.css'), 'utf8'),
  menuCssSrc, screensSrc, partySrc, referenceSrc].join('\n');
const legacyHex = ['#9B6BFB', '#7B45E8', '#4C1FA8', '#2E0F6B', '#A9F06A', '#6FD23A', '#3FA22A', '#23610F',
  '#2C1A4F', '#231342', '#180C31', '#0F0722', '#FFF7E6', '#F6E4BE', '#3A2106', '#b6ff62', '#62d92a',
  '#2b9a0c', '#14660a', '#cdb6ff', '#1d1040', '#a566ff', '#5a8bff', '#4b2f9c', '#7ef06c', '#8df25a',
  '#ffbb63', '#ee7c22', '#ad450c', '#6d4b2d', '#2e1e13', '#d9b45c', '#ff4a4a', '#46cf34', '#8bf35a',
  '#d4ff9b', '#8ceb4d', '#ff9aa4', '#ff7d6b', '#c22b25', '#ecfeff', '#c9c3f0', '#b91c1c', '#3b2405',
  '#3b1400', '#05301a', '#2a1d00', '#94a3b8', '#9a6a05', '#facc15', '#b3800a', '#9d1717', '#0f7433',
  '#f3f4f6', '#000', '#666', '#888'];
legacyHex.forEach((hex) => assert(!new RegExp(hex + '\\b', 'i').test(allCss), 'legacy colour ' + hex + ' is gone'));
const compactCss = allCss.replace(/\s+/g, '');
const legacyRgba = ['247,206,91', '29,138,18', '120,74,20', '150,78,4', '150,80,4', '20,92,6', '140,70,4',
  '0,0,0', '255,245,190', '255,232,160', '120,226,60', '141,242,90', '255,60,60', '86,52,12',
  '255,246,210', '255,200,90', '90,30,160', '120,50,4', '232,179,74', '255,93,108', '255,190,90',
  '255,200,110', '255,214,120', '255,214,140', '255,236,196'];
legacyRgba.forEach((rgb) => assert(!compactCss.includes('rgba(' + rgb), 'legacy rgba(' + rgb + ' is gone'));
assert(!/var\(--(?:wood|plum|amber-1b|red-[012])\b|--(?:wood|plum|amber-1b|red-[012])\s*:/.test(allCss) &&
  !/var\(--(?:candy|pn)-[0-3]\b|--(?:candy|pn)-[0-3]\s*:/.test(allCss), 'legacy ramp names are gone');
console.log('ok  one coherent palette; player colours still match the board');

// tall create/join/lobby forms must scroll from the top, never clip it via centring
assert(/\.form-body \{[^}]*flex: 0 0 auto[^}]*justify-content: flex-start[^}]*overflow: visible/.test(screensSrc), 'forms do not create a nested touch-scroll trap');
assert(/\.screen \{[^}]*overflow-y: auto[^}]*touch-action: pan-y/.test(styleSrc), 'the whole screen is the single touch-scroll container');
assert(/#screen-create \.form-body,\s*#screen-join \.form-body,\s*#screen-lobby \.form-body/.test(screensSrc), 'waiting room shares the safe form layout');
console.log('ok  create-room and waiting-room lists scroll fully on short screens');

// capture is a friendly stick tap from the attacker, not a detached weapon
assert(!/smash-mallet/.test(boardSrc) && /smash-grip/.test(boardSrc), 'the attacker holds the capture stick');
assert(/Board\.prototype\.hop = function[\s\S]{0,500}translateY\(-5\.2px\) scale\(\.94, 1\.08\)/.test(boardSrc), 'each step squashes, stretches and lands');
assert(/\.tok \{[^}]*cubic-bezier\(\.25, \.7, \.3, 1\)/.test(styleSrc), 'token travel has a lively easing');
assert(/\.tok\.bonked \.hop\s*\{[^}]*animation: bonk/.test(styleSrc), 'a captured pawn spins from the tap');
console.log('ok  capture uses a held stick and pawns move with squash and bounce');

// the local developer mode must stay local: UI hook + display helpers, no server event
const menuSrc = fs.readFileSync(path.join(__dirname, '../public/js/menu.js'), 'utf8');
const html = fs.readFileSync(path.join(__dirname, '../public/index.html'), 'utf8');
assert(html.includes('id="tg-dev"') && html.includes('id="dev-badge"'), 'developer profile UI is present');
assert(/function isDev/.test(menuSrc) && /function coinsOf/.test(menuSrc) && /function gemsOf/.test(menuSrc), 'developer display helpers are centralised');
assert(/function toggleDev/.test(src) && /profile\.dev/.test(src), 'developer switch is wired in the client');
console.log('ok  local developer profile wiring');

// admin account: one unlock path, one gift catalog, no second renderer or state channel
assert(/function isAdmin/.test(menuSrc) && /x\.dev \|\| x\.admin/.test(menuSrc), 'admin reuses the single unlock flag');
assert(/var ADMIN = \{ user: 'admin', code: 'ludo2026' \}/.test(src), 'local admin credentials are one constant');
assert(/function loginAdmin/.test(src) && /function logoutAdmin/.test(src), 'one login and one logout path');
assert(!/function isAdminAccount|function unlockAll/.test(src), 'no parallel unlock system');
['modal-admin', 'modal-gifts', 'btn-admin', 'btn-gift', 'btn-lobby-gift', 'admin-code', 'gift-grid'].forEach((id) => {
  assert(html.includes('id="' + id + '"'), 'admin/gift UI has ' + id);
});
assert(C.GIFTS.length >= 4 && C.giftOf(C.GIFTS[0].id).emoji, 'shared gift catalog is validated on both sides');
assert(/socket\.on\('game:gift'/.test(src) && /request\('game:gift'/.test(src), 'gifts use one socket event');
console.log('ok  local admin account + cosmetic gifts share one unlock path');

// hidden admin panel: local member ornaments + progress, validated and never networked
const sharedSrc = fs.readFileSync(path.join(__dirname, '../shared/catalog.js'), 'utf8');
assert(C.NAME_COLORS.length >= 4 && C.NAME_BADGES.length >= 6 && C.NAME_TITLES.length >= 4, 'shared cosmetic catalog covers colours, badges and titles');
assert(/NAME_COLORS: NAME_COLORS, NAME_BADGES: NAME_BADGES, NAME_TITLES: NAME_TITLES/.test(sharedSrc), 'member catalog is exported once');
assert(/id="btn-admin" hidden/.test(html), 'admin entry stays hidden until the secret route is used');
assert(/#ludo-admin-2026/.test(src), 'admin panel has one hidden route');
['member-list', 'member-name', 'member-title', 'member-badge', 'member-color', 'btn-member-save', 'btn-progress-save', 'title-suggestions'].forEach((id) => {
  assert(html.includes('id="' + id + '"'), 'hidden admin panel has ' + id);
});
assert(/function cleanMember/.test(src) && /CAT\.NAME_BADGES\.indexOf/.test(src) && /slice\(0, 14\)/.test(src), 'member input is whitelisted and length-capped');
assert(/function paintName/.test(src) && /name-badge/.test(src) && /name-title/.test(src), 'badges and titles are rendered before player names');
assert((src.match(/paintName\(/g) || []).length >= 6 && /decoratedText\(nameOf\(/.test(src), 'ornaments reach lobby, chips, chat, results and status text');
assert(/\\u0000-\\u001f/.test(src), 'member text strips control characters before storage');
assert(/save\('ludo\.members'/.test(src) && /save\('ludo\.profile'/.test(src), 'member ornaments and progress persist locally');
assert(!/request\('[^']*admin/.test(src) && !/socket\.emit\([^)]*admin/.test(src), 'admin panel never sends gameplay or auth events');
console.log('ok  hidden admin panel saves validated ornaments and player progress locally');

// the service worker, shell and dynamic import must share one cache-busting version
const swSrc = fs.readFileSync(path.join(__dirname, '../public/sw.js'), 'utf8');
const uiJsSrc = fs.readFileSync(path.join(__dirname, '../public/js/ui.js'), 'utf8');
const pkg = require('../package.json');
assert.strictEqual(pkg.version, '8.14.97', 'package version matches this shell');
assert(swSrc.includes("var VERSION = '" + pkg.version + "';"), 'service worker cache version matches');
assert(uiJsSrc.includes("var VERSION = '" + pkg.version + "';"), 'boot version matches');
assert(html.includes('?v=' + pkg.version) && html.includes('content="' + pkg.version + '"'), 'asset URLs and meta version match');
// boot.css is versioned on its own (it is the loading screen's delivery unit);
// its ?v= is exempt exactly like in tools/check-version.js. Every other URL must
// carry the app version.
var appUrl = '?v=' + pkg.version;
var bootUrl = (html.match(/\/css\/boot\.css\?v=[0-9.]+/) || [''])[0].split('/css/boot.css')[1];
var staleUrls = ['?v=' + pkg.version]
  .concat(html.match(/\?v=([0-9.]+)/g) || [])
  .filter(function (u, i, list) { return u !== appUrl && list.indexOf(u) === i; })
  .filter(function (u) {
    var total = html.split(u).length - 1;
    var bootOnly = html.split('/css/boot.css' + u).length - 1;
    return !(u === bootUrl && total === bootOnly && bootOnly > 0);
  })
  .slice(1);
assert(staleUrls.length === 0, 'no stale asset URLs: ' + staleUrls.join(', '));
assert(appSrc.includes("import('/js/pawns3d.js?v=" + pkg.version + "')"), 'the pawn-only 3D module uses the same version');
assert(swSrc.includes("'/js/pawns3d.js' + A") && swSrc.includes("'/js/board3d.js' + A"), 'the offline shell caches the pawn layer');
assert(html.includes('/shared/echo.js?v=' + pkg.version) && html.includes('/js/echo.js?v=' + pkg.version), 'echo modules share the same cache version');
assert(swSrc.includes("'/shared/echo.js' + A") && swSrc.includes("'/js/echo.js' + A"), 'the offline shell caches Ludo Echo');
console.log('ok  one cache-busting version across shell, service worker and client shell');

// Ludo Echo is replay-only: deterministic dice, sealed records, cosmetic UI.
const echoSrc = fs.readFileSync(path.join(__dirname, '../shared/echo.js'), 'utf8');
const echoUiSrc = fs.readFileSync(path.join(__dirname, '../public/js/echo.js'), 'utf8');
const echoServerSrc = fs.readFileSync(path.join(__dirname, '../server.js'), 'utf8');
assert(E.RULES.length >= 4 && E.RULES.every((r) => E.ruleOf(r.id) === r && r.label && r.hint), 'house-rule catalog is complete');
assert(/seedHash[\s\S]{0,200}verifySeed/.test(echoSrc) && /checksum/.test(echoSrc), 'replay spine commits and verifies a seed');
assert(/function EchoPlayer/.test(echoUiSrc) && !/socket\.emit|request\(/.test(echoUiSrc), 'the replay player emits no game events');
['echo:addGhost', 'echo:ruleVote', 'echo:replay', 'echo:leaderboard'].forEach((ev) => assert(echoServerSrc.includes("socket.on('" + ev + "'"), ev + ' is server-authoritative'));
assert(/rollDie\(r\)/.test(echoServerSrc) && /r\.mode === 'echo' \? dieStream\(r\) : 1 \+ crypto\.randomInt\(6\)/.test(echoServerSrc), 'classic dice stay on crypto.randomInt');
assert(/sealGame\(r, p\)/.test(echoServerSrc) && /E\.verifySeed\(r\.replay\)/.test(echoServerSrc), 'only verified replays reach the league');
['echo-rules', 'echo-rule-list', 'btn-recap', 'modal-recap', 'recap-board', 'recap-play', 'modal-league', 'league-list'].forEach((id) => assert(html.includes('id="' + id + '"'), 'echo UI has #' + id));
['mcard-echo', 'mode-echo-daily', 'mode-echo-ghost', 'mode-echo-weekly', 'btn-league'].forEach((id) => assert(!html.includes('id="' + id + '"'), 'mode screen drops echo entry #' + id));
assert(/stepRecap\(|toggleRecap\(/.test(src) && /openLeague\(/.test(src), 'story card and league are wired');
assert(!/echo[^\n]{0,80}(game:roll|game:move)/.test(src), 'echo UI never drives a live game intent');
console.log('ok  Ludo Echo is a sealed replay layer with no gameplay shortcuts');

// install is optional and local: normal tab still works, rotation stays free
const manifest = JSON.parse(fs.readFileSync(path.join(__dirname, '../public/manifest.webmanifest'), 'utf8'));
assert.strictEqual(manifest.display, 'standalone', 'installed app opens without browser chrome');
assert.strictEqual(manifest.orientation, 'portrait', 'installed app locks to portrait');
assert(html.includes('class="rotate-lock-overlay"'), 'portrait lock overlay exists for browsers');
assert(/mobile-web-app-capable/.test(html) && /apple-mobile-web-app-capable/.test(html), 'install meta tags are back');
assert(/apple-touch-icon/.test(html), 'iOS gets a home-screen icon');
assert(html.includes('id="install-bar"') && html.includes('id="btn-install"') && html.includes('id="modal-install"'), 'in-page install bar and iOS steps exist');
assert(/beforeinstallprompt/.test(src) && /appinstalled/.test(src) && /iosDevice/.test(src), 'Android prompt and iOS fallback share one client path');
assert(/\.n-install\s*\{[^}]*background:\s*var\(--panel-texture\)/.test(uiCssSrc), 'install bar uses the navy panel palette');
assert(/\.screen\s*\{[^}]*touch-action: pan-y/.test(fs.readFileSync(path.join(__dirname, '../public/css/style.css'), 'utf8')), 'screens scroll by touch on every device');
console.log('ok  optional install bar with Android prompt and iOS steps; rotation stays free');

// maps, shapes and finishes are selectable from the first match, and skins can change mid-game
Object.keys(C.UNLOCK).forEach((k) => Object.keys(C.UNLOCK[k]).forEach((id) => {
  assert.strictEqual(C.UNLOCK[k][id], 1, k + '.' + id + ' is unlocked immediately');
}));
const serverSrc = fs.readFileSync(path.join(__dirname, '../server.js'), 'utf8');
assert(/cosmetic only[\s\S]{0,200}room:skin/.test(serverSrc) && !/room:skin[\s\S]{0,180}phase !== 'lobby'/.test(serverSrc), 'skin changes are cosmetic in every phase');
assert(/S\.board\.setSkins\(skins\)/.test(src), 'the live board repaints when a skin changes');
assert(/classic: \{ paper: \['#ffffff', '#ffffff'\]/.test(boardSrc), 'the default map is crisp white');
console.log('ok  all maps and shapes change immediately on a white board');

// portrait game layout: separate bands for player cards, board and controls
const portraitStart = partySrc.indexOf('@media (orientation: portrait) and (max-width: 900px)');
const portraitCss = partySrc.slice(portraitStart, partySrc.indexOf('/* WebGL board', portraitStart));
assert(portraitStart >= 0 && portraitCss.length > 0, 'portrait game layout exists');
assert(/"tl tr"\s*"bl br"\s*"board board"\s*"dock dock"/.test(portraitCss), 'player cards, board and dock occupy separate grid rows');
assert(/\.game-screen \.pods \{[^}]*display: contents[^}]*position: static/.test(portraitCss), 'player cards are never absolutely overlaid on the board');
assert(/\.game-bar \.gp-count \{ display: none; \}/.test(portraitCss), 'room HUD drops the count before it can collide with the action buttons');
assert(/grid-template-rows: auto auto/.test(portraitCss) && /grid-column: 2;[\s\S]{0,40}grid-row: 2/.test(portraitCss), 'dice and chat buttons use two tidy rows');
console.log('ok  portrait game buttons stay in separate, non-overlapping rows');

// every label used by the customize screen and phrases exists in Arabic and English
global.window = global;
global.document = { documentElement: {}, querySelectorAll: () => [] };
require('../public/js/i18n.js');
const I = global.I18N, keys = [];
C.THEMES.forEach((x) => keys.push('t.' + x)); C.PAWNS.forEach((x) => keys.push('p.' + x));
C.FINISHES.forEach((x) => keys.push('f.' + x)); C.DICES.forEach((x) => keys.push('d.' + x));
for (let i = 0; i < C.QUICK_CHAT; i++) keys.push('chat' + i);
['styleTitle', 'tabBoard', 'tabPawn', 'tabDice', 'btnStyle', 'lobbyStyle', 'groupShape', 'groupChar', 'groupFinish', 'chatFeedToggle', 'phrasesTab', 'developer', 'devProfile', 'devOn', 'devOff'].forEach((x) => keys.push(x));
['modeLocal', 'modeLocalSub', 'localTitle', 'localCount', 'localSeat', 'localNamePh', 'localStart', 'localHint',
  'localPassTitle', 'localPassSub', 'localPassBtn', 'localBadge'].forEach((x) => keys.push(x));
['admin', 'adminAccount', 'adminLogin', 'adminUser', 'adminCode', 'adminHint', 'adminOn', 'adminOff', 'adminWrong', 'adminLogout', 'adminGifts', 'gifts', 'giftTo', 'giftSent', 'giftReceived', 'giftNeedRoom'].forEach((x) => keys.push(x));
['installTitle', 'installAndroid', 'installIos', 'installBtn', 'installHow', 'installClose', 'installModalTitle', 'installStep1', 'installStep2', 'installStep3', 'installNote', 'installDone'].forEach((x) => keys.push(x));
['echoTitle', 'echoSub', 'echoDaily', 'echoGhost', 'echoGhostSelf', 'echoGhostFriend', 'echoFriendHint', 'echoWeekly',
  'echoLeague', 'echoLeagueSub', 'echoRuleHint', 'echoRecap', 'echoPlay', 'echoPause', 'echoVerified', 'echoPractice',
  'echoMomentCapture', 'echoMomentWin', 'echoMomentCaptureTime', 'echoMomentWinTime', 'echoMomentSwing',
  'echoGhostTag', 'echoRuleActive', 'echoRecord', 'echoEmptyLeague', 'echoShareText', 'echoRecapSub',
  'echoScoreLine', 'echoMetrics', 'echoSaveCard', 'echoCardAlt', 'echoCardWait', 'echoCardSaved',
  'roomTitleTriple', 'roomTitleSwing', 'tabFrame'].forEach((x) => keys.push(x));
E.COLORS.forEach((c) => keys.push('echoColor.' + c));
C.FRAMES.forEach((id) => keys.push('frame.' + id));
E.RULES.forEach((r) => { keys.push(r.label); keys.push(r.hint); });
['adminPanelTitle', 'adminMembers', 'membersEmpty', 'memberName', 'memberTitle', 'memberBadge', 'memberColor', 'memberSave', 'memberClear', 'memberEdit', 'memberRemove', 'memberReset', 'progressTitle', 'progGames', 'progWins', 'progCoins', 'progGems', 'progressSave', 'progressSaved', 'memberSaved', 'memberRemoved', 'membersReset'].forEach((x) => keys.push(x));
C.GIFTS.forEach((g) => keys.push('gift.' + g.id));
['ar', 'en'].forEach((lang) => {
  I.setLang(lang);
  keys.forEach((k) => assert(I.t(k) !== k, 'missing ' + lang + ' translation for "' + k + '"'));
});
console.log('ok  ' + keys.length + ' labels translated in Arabic and English');
console.log('catalog.test.js: all assertions passed');
