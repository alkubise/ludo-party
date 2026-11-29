'use strict';
// Catalog consistency: skins, emoji, avatars and that every label exists in both languages.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const C = require('../shared/catalog');

const uniq = (a) => new Set(a).size === a.length;
['THEMES', 'PAWNS', 'FINISHES', 'DICES', 'EMOJIS'].forEach((k) => { assert(C[k].length > 0 && uniq(C[k]), k + ' non-empty and unique'); });
assert(C.EMOJI_CATS.length >= 5, 'emoji categories');
Object.keys(C.EFFECTS).forEach((k) => C.EFFECTS[k].forEach((e) => assert(C.EMOJIS.includes(e), 'effect emoji ' + e + ' is in the catalog')));
assert.strictEqual(C.effectOf('🎉'), 'burst'); assert.strictEqual(C.effectOf('❤️'), 'rain'); assert.strictEqual(C.effectOf('🙏'), 'float');
assert.deepStrictEqual(C.cleanSkin(undefined), C.DEFAULT_SKIN);
assert.deepStrictEqual(C.cleanSkin({ pawn: 'gem' }), { pawn: 'gem', finish: 'glossy', dice: 'ivory' });
assert.strictEqual(C.cleanSkin({ pawn: 'dragon' }), null); assert.strictEqual(C.cleanSkin('x'), null); assert.strictEqual(C.cleanSkin({ dice: 5 }), null);
assert(C.THEMES.includes(C.DEFAULT_STYLE.theme) && C.PAWNS.includes(C.DEFAULT_STYLE.pawn));
assert(C.CHARACTERS.every((x) => C.PAWNS.includes(x) && C.UNLOCK.pawn[x] > 0), 'every character is a pawn with an unlock level');
{ const maps = { THEMES: 'theme', PAWNS: 'pawn', FINISHES: 'finish', DICES: 'dice' };
  Object.keys(maps).forEach((k) => assert(Object.keys(C.UNLOCK[maps[k]]).length > 0, k + ' unlock map')); }
C.CHARACTERS.forEach((x) => assert.deepStrictEqual(C.cleanSkin({ pawn: x }), { pawn: x, finish: 'glossy', dice: 'ivory' }, 'character ' + x + ' accepted'));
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
const partySrc = fs.readFileSync(path.join(__dirname, '../public/css/party.css'), 'utf8');
assert(/--neon:\s*#00E5FF/.test(tokensSrc), 'reference neon colour is a token');
assert(/\.fin-neon[^}]*var\(--neon\)/.test(styleSrc), 'neon finish swatch uses the token');
assert(/\.board-frame\.gl-board[^}]*var\(--neon-bg\)/.test(partySrc), 'GL frame uses the token');
console.log('ok  neon 3D accents use one camera helper and centralised tokens');

// dormant 3D renderer: kept in the tree but never loaded by the client
['_tileGeometry', '_gridTexture', '_glowTexture', '_shockwave'].forEach((fn) => {
  assert.strictEqual((board3dSrc.match(new RegExp('^\\s*' + fn + '\\(', 'gm')) || []).length, 1, 'one ' + fn + ' helper (dormant)');
});
const appSrc = fs.readFileSync(path.join(__dirname, '../public/js/app.js'), 'utf8');
assert(!/board3d\.js|Board3D|glAllowed|loadBoard3D|upgradeBoard|boardKind|\?gl=/.test(appSrc), 'the client never loads or switches to the 3D board');
assert(/new window\.Board\(\$\('#board'\)/.test(appSrc), 'the flat SVG board is the only renderer');
const referenceSrc = fs.readFileSync(path.join(__dirname, '../public/css/reference.css'), 'utf8');
const screensSrc = fs.readFileSync(path.join(__dirname, '../public/css/screens.css'), 'utf8');
const menuCssSrc = fs.readFileSync(path.join(__dirname, '../public/css/menu.css'), 'utf8');
assert(!/rotateX|perspective\(/.test([boardSrc, referenceSrc, partySrc].join('\n')), 'no perspective tilt on the board or its frame');
assert(!/\.board-frame[^}]*rotateX|\.hero-board[^}]*rotateX|perspective: 1500px/.test([screensSrc, menuCssSrc].join('\n')), 'board previews are flat too');
assert(!/g-bevel|g-gloss|g-medal|PAWN_SHELL\.shadow/.test(boardSrc), 'no bevel, gloss or contact shadow on the map');
console.log('ok  flat 2D SVG board is the only renderer; no 2.5D perspective');

// the dice is solid in every skin and even while waiting for another player
assert(/\.dice \.cube \.face\s*\{[^}]*background:\s*var\(--dice-face\)/.test(screensSrc), 'dice face is a solid skin colour');
assert(/\.dice \.cube \.face i\.on\s*\{[^}]*background:\s*var\(--dice-pip\)/.test(screensSrc), 'dice pips are solid');
assert(/\.dice:disabled\s*\{[^}]*opacity:\s*1/.test(screensSrc), 'dice never fades out when disabled');
assert(/\.dock \.dice\s*\{[^}]*background:#ffffff/.test(referenceSrc), 'dice tray is solid white');
console.log('ok  dice is fully opaque in every state and skin');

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

// the service worker, shell and dynamic import must share one cache-busting version
const swSrc = fs.readFileSync(path.join(__dirname, '../public/sw.js'), 'utf8');
const uiJsSrc = fs.readFileSync(path.join(__dirname, '../public/js/ui.js'), 'utf8');
const pkg = require('../package.json');
assert.strictEqual(pkg.version, '7.4.2', 'package version matches this shell');
assert(swSrc.includes("var VERSION = '" + pkg.version + "';"), 'service worker cache version matches');
assert(uiJsSrc.includes("var VERSION = '" + pkg.version + "';"), 'boot version matches');
assert(html.includes('?v=' + pkg.version) && html.includes('content="' + pkg.version + '"'), 'asset URLs and meta version match');
assert(!html.includes('?v=7.1.0'), 'no stale asset URLs');
console.log('ok  one cache-busting version across shell, service worker and client shell');

// install is optional and local: normal tab still works, rotation stays free
const manifest = JSON.parse(fs.readFileSync(path.join(__dirname, '../public/manifest.webmanifest'), 'utf8'));
const uiCssSrc = fs.readFileSync(path.join(__dirname, '../public/css/ui.css'), 'utf8');
assert.strictEqual(manifest.display, 'standalone', 'installed app opens without browser chrome');
assert.strictEqual(manifest.orientation, 'any', 'portrait and landscape both work');
assert(!/rotate-gate|rg-skip|rg-try/.test(html), 'no landscape gate covers the game');
assert(/mobile-web-app-capable/.test(html) && /apple-mobile-web-app-capable/.test(html), 'install meta tags are back');
assert(/apple-touch-icon/.test(html), 'iOS gets a home-screen icon');
assert(html.includes('id="install-bar"') && html.includes('id="btn-install"') && html.includes('id="modal-install"'), 'in-page install bar and iOS steps exist');
assert(/beforeinstallprompt/.test(src) && /appinstalled/.test(src) && /iosDevice/.test(src), 'Android prompt and iOS fallback share one client path');
assert(/\.n-install\s*\{[^}]*background: #fff/.test(uiCssSrc), 'install bar uses the crisp white palette');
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
['admin', 'adminAccount', 'adminLogin', 'adminUser', 'adminCode', 'adminHint', 'adminOn', 'adminOff', 'adminWrong', 'adminLogout', 'adminGifts', 'gifts', 'giftTo', 'giftSent', 'giftReceived', 'giftNeedRoom'].forEach((x) => keys.push(x));
['installTitle', 'installAndroid', 'installIos', 'installBtn', 'installHow', 'installClose', 'installModalTitle', 'installStep1', 'installStep2', 'installStep3', 'installNote', 'installDone'].forEach((x) => keys.push(x));
C.GIFTS.forEach((g) => keys.push('gift.' + g.id));
['ar', 'en'].forEach((lang) => {
  I.setLang(lang);
  keys.forEach((k) => assert(I.t(k) !== k, 'missing ' + lang + ' translation for "' + k + '"'));
});
console.log('ok  ' + keys.length + ' labels translated in Arabic and English');
console.log('catalog.test.js: all assertions passed');
