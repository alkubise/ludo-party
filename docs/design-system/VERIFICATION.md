# Phase 1A Technical Verification Report

**Date:** 2026-12-04 · **App:** `7.9.6` · **HEAD:** `master @ 5db1682` · **Server:** `http://127.0.0.1:3111` (pre-existing, untouched)
**Method:** real Chromium session driving the running app; not a unit-test substitute and not a mock.
**Verdict:** all ten requested checks pass. Two pre-existing UI defects were observed during the flow and are documented below without being fixed (out of scope).

---

## 1. Session and cache conditions

| Item | Value |
|---|---|
| Session type | fresh incognito profile (`partition: freebuff-browser-f2d60bb1…`), no prior storage, no prior SW |
| Cache | **enabled** (default); HTTP cache and CacheStorage both active |
| Service worker | supported, registered, `state: activated`, scope `http://127.0.0.1:3111/`, `navigator.serviceWorker.controller` present on first load (`clients.claim()`) |
| URL | `http://127.0.0.1:3111/?fresh=phase1b` |
| Load | `document.readyState: complete`, `body[data-screen="menu"]`, title `Ludo Party | لودو بارتي` |

---

## 2. Required checks

### 2.1 `palette.js` loads successfully — **PASS**

| Evidence | Value |
|---|---|
| Network entry | `/js/palette.js?v=7.9.6 → 200 (Script)` |
| Response status / decoded size | `200`, `2292 bytes` (matches the file on disk: 2292 bytes / 53 lines) |
| Runtime object | `typeof window.LudoPalette === "object"`, keys `["NEON","JEWEL","pawns","numeric"]` |
| Values | `LudoPalette.JEWEL.red.main === "#E8355B"`, `LudoPalette.NEON.red.main === "#ff2f9e"` |

### 2.2 It loads before its consumers — **PASS**

`index.html` script order (all `defer`, therefore execution order = document order):

```
socket.io → shared/ludo → shared/catalog → shared/echo → js/i18n → js/sound → js/ui
→ js/palette  ← must precede the three consumers
→ js/board → js/board-art → js/echo → js/app → js/menu
```

Measured resource timings (ms from navigation start):

| Script | start | responseEnd |
|---|---|---|
| `palette.js?v=7.9.6` | 15.2 | 79.9 |
| `board.js?v=7.9.6` | 15.2 | 85.4 |
| `board-art.js?v=7.9.6` | 15.3 | 85.5 |

Runtime proof that the consumers actually received the module (a missing module would throw `js/palette.js must load before …` from the guards in `board.js`/`board-art.js`):

| Probe | Result |
|---|---|
| `Board.PAL.red.main` (set by `board.js`, overwritten by `board-art.js`) | `#E8355B` ← jewel, i.e. both consumers ran after the palette |
| `LumenArt.JEWEL.red.main` | `#E8355B` |
| Live SVG gradient `#lumen-seal-red` stops | `#E8355B`, `#E8355B`, `#8E1030` — the art pass painted with the shared palette |
| 3D path | `board3d.js` + `three.module.js` + `three.core.js` all `200`; `.p3d-on` present in game (WebGL pawn overlay active) |

### 2.3 Service Worker precaches the new file — **PASS**

```
caches.keys() → ["ludo-shell-7.9.6"]
cache "ludo-shell-7.9.6" (29 entries) includes "/js/palette.js"
```

Full precached shell: `/`, `manifest.webmanifest`, `app-192.png`, 10 CSS + **no `lumen.css`** (see R1), `shared/{ludo,catalog,echo}.js`, `js/{app,board,board3d,echo,i18n,menu,palette,pawns3d,sound,ui}.js`, `vendor/{three.module,three.core}.js`, `socket.io/socket.io.js`.

### 2.4 No missing resources or JavaScript reference errors — **PASS**

- Console: **0 messages** — no errors, no warnings — across boot, menu, lobby, game start, five viewport changes and a reload.
- Network: every request returned **200**; no 404/5xx, no blocked request. Local assets: 10 CSS, 14 JS, 5 images, `manifest.webmanifest`; fonts from `fonts.gstatic.com` all 200 (Baloo Bhaijaan 2 + IBM Plex Sans Arabic, `display=swap`).
- Object integrity after the full flow: `window.LudoPalette`, `window.Board`, `window.LumenArt`, `window.Catalog` all present; `Board.PAL` still the shared object; 16 SVG tokens rendered; board layers (`table/court/foot/dest/tok/fx`) present.

### 2.5 Fresh browser session with cache enabled — **PASS**

| Check | Result |
|---|---|
| First load from empty profile | complete, menu rendered, SW installed and claiming |
| Reload with cache + SW | `palette.js` and `board.js` served with `transferSize: 0` (cache hit, SW), `responseStatus: 200` |
| Post-reload runtime | `LudoPalette` present, `Board.PAL.red.main === "#E8355B"`, `navigator.serviceWorker.controller === true` |
| Console after reload | 0 messages |

### 2.6 Real menu → game flow with four players — **PASS**

Executed through the real UI, no injected state:

| Step | Action | Observed |
|---|---|---|
| 1 | Menu → "العب الآن" | mode screen (`screen-mode`) with create/join/echo cards |
| 2 | "إنشاء غرفة" | create form; name `Layth`, seat red |
| 3 | Type name → "إنشاء الغرفة" | lobby, room code **`V693Z`**, 1 host + 3 empty slots, start disabled |
| 4 | "إضافة روبوت" ×3 | 4 seats: `🐧 Layth (المضيف)`, `🤖 روبوت 1/2/3`; start enabled |
| 5 | "ابدأ اللعبة" | `body[data-screen="game"]`, status "دورك! ارمِ النرد" |
| 6 | Inspect board | 16 tokens (4 seats × 4), 4 pods (`tl/tr/br/bl`), 4 chips carrying `--c` = `#E8355B / #12A86B / #E09407 / #2D6FE8`, active chip = the local red seat, `.p3d-on` active |
| 7 | Resize through 5 viewports | no console output, no broken layout request, `scrollWidth === innerWidth` at every size |
| 8 | Reload | app returned to a live game screen with palette intact, 0 console messages |

### 2.7 Console and Network errors — **PASS** (none)

See 2.4. The only non-local traffic is Google Fonts, all 200.

### 2.8 `npm test` remains green — **PASS**

`npm test` → `EXIT=0`, 8 suites, no skipped suite, no weakened assertion. Tail of the run:

```
echo.e2e.test.js: deterministic replay, ghost, rules and league passed
ok  catalog lists, effects, characters and skin validation
ok  one parametric pawn builder per renderer, all characters covered
ok  one coherent palette; player colours still match the board
ok  dice is fully opaque in every state and skin
ok  portrait game buttons stay in separate, non-overlapping rows
ok  171 labels translated in Arabic and English
catalog.test.js: all assertions passed
adapter.test.js: 6 assertions passed
```

---

## 3. Measured layout after the flow (four players, live)

| Viewport | Board | Frame | Dock (bottom) | Chip | Dice | Roll | Chat | Horizontal scroll |
|---|---|---|---|---|---|---|---|---|
| 390×844 | 366×366 | 374×374 | 374×164 @609.5 → 773.5 | 182×46 | 48 | 299×38 | sheet | none |
| 844×390 | 309.7×308.7 | 318×319 | 150×247 @686 → 346.2 | 168×76 | 44 | 72.7×50 | sheet | none |
| 768×1024 | 728.6×728.6 | 737×737 | 737×136 @926 → **1062** | 362.4×54 | 62 | 104×50 | hidden | none |
| 1366×768 | 580.5×576 | 590×594.5 | 590×90.5 @669.5 → 760 | 204×54 | 62 | 148×50 | 292 wide | none |
| 1920×1080 | 892.5×906 | 920×906.5 | 708.6×90.5 @981.5 → 1072 | 204×54 | 62 | 148×50 | 292×1007 | none |

Menu at 1366×768 (second fresh tab, same build): stage 1060×559.4, hero/podium 384×290.9, actions 460, CTA 520×75 (radius 18, 30px/800 label), secondary 107.2×46.1, side tiles 214.7×48, top bar 1306×172.5.

---

## 4. Defects observed during verification (pre-existing, **not fixed**)

These were found by measuring the running UI, not inferred. Both predate Phase 1A and are outside its "no visual change" mandate.

### V-D1 — Dock leaves the viewport at 768×1024 (was Phase 0 `D7`)

Dock occupies `y 926 → 1062` on a 1024px-tall viewport; the roll button ends at `1047`. `scrollHeight === innerHeight === 1024`, so there is **no scroll path** to the clipped 38px. Still reproducible after Phase 1A, as designed.

### V-D2 — Mobile chat sheet overflows at 390×844 (new observation, same cause family)

`#chat-sheet-mobile` box: `y 740 → 844` (height **104**), but `.chat-row` ends at **874.7** and `#chat-sheet-input` at **864.7** — the composer sits **20.7px below the viewport**; `.chat-sheet-content` computes to **0px** height, so the header overlaps the list area. Scrim `6999`, sheet `7000` are correct; the failure is intrinsic height, not layering. Not caused by Phase 1A (no chat rule was touched); recorded as R6 for Phase 2.

---

## 5. What this report does **not** claim

| Not verified | Why it matters |
|---|---|
| Real iOS Safari / Android Chrome | `env(safe-area-inset-*)`, `100dvh` behaviour and SW lifetime differ; only Chromium on Windows was used |
| Two real devices in one room | The four seats were host + 3 server bots; socket fan-out to remote clients was exercised by `npm test` (e2e), not by this browser session |
| Full offline reload | Navigation is network-first by design (`sw.js`), so offline reload is not a supported path; only asset cache hits were verified |
| Long sessions (>1 turn, captures, finishes) | The flow reached the first turn; capture/finish motion was not driven to completion in this session |
| Screen-reader output | ARIA attributes were inspected in the accessibility tree and DOM, not listened to |
| Performance / frame rate | No FPS measurement was taken; the WebGL overlay was only checked for presence and absence of errors |
| Pointer/touch gestures and hover states | Only click navigation and programmatic resizes were used |
| The seven-size screenshot set | Phase 1A already produced it (`docs/phase1-baseline-after/`); this phase did not re-shoot |

---

## 6. Reproduction recipe

```bash
# from the project root; the server was already running on 3111
npm test                       # expect EXIT=0, 8 suites
curl -s -o /dev/null -w "%{http_code}\n" http://127.0.0.1:3111/   # 200
# browser: open http://127.0.0.1:3111 in a fresh private window (cache on)
#   menu → العب الآن → إنشاء غرفة → name → إنشاء الغرفة
#   إضافة روبوت ×3 → ابدأ اللعبة
# console must stay empty; DevTools → Application → Cache Storage → ludo-shell-7.9.6
# must list /js/palette.js
```
