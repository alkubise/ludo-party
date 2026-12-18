# Royal UI — Phase 1 QA evidence

Reference snapshot: `backup-royal-ui-phase0-full-20261217-191751/` (created before any edit; 735 files).

## Commands

- `npm test` — all 10 suites passed.
- `npm run check` — version `8.14.61`, CSS cascade gates passed.
- `node tools/check-boot.js http://127.0.0.1:43111` — boot contract OK.
- `node tools/verify-battle-isolation.js http://127.0.0.1:3017/ docs/royal-ui-qa/battle-isolation` — `RESULT: PASS` (29 checks; Classic and Battle board modules remain isolated).
- `node tools/royal-ui-qa.js http://127.0.0.1:43112/ http://127.0.0.1:43111/ docs/royal-ui-qa` — 8/8 cases, 0 failures, 0 console errors.
- `node --check` on the three new core files and the QA tool — clean.

## Before/after coverage

Viewports: `360x800`, `390x844`, `430x932`, `844x390`.
Modes: Classic and Battle (Battle via its own create-vs-bots flow; no engine changes).

For every case the board/board-wrap geometry, dock, roll control and status box match the snapshot within 0.6 px. No horizontal overflow, no dock/board overlap, and no new console errors. Raw numbers and screenshots are in `report.json` and the `before-*`/`after-*` PNG files.

## State bridge

`window.RoyalUI` is installed before the game scripts and consumes only the real socket channels:

- Classic: `room:state` → `BoardAdapter.scene()` → `royalui:state`
- Battle: `battle:state` → `window.Battle.currentColor()` fallback → `royalui:state`

Observed in the browser after a live game started:

- Classic: `mode=classic`, `phase=playing`, 4 players, `currentPlayer=red`, `body.dataset.ruMode=classic`.
- Battle: `mode=battle`, `phase=rolling`, 4 players, `currentPlayer=red`, `body.dataset.ruMode=battle`.

The engine files (`shared/ludo.js`, `shared/battle.js`, `server.js`, `public/js/app.js`, `battle-ui.js`, `board*.js`, `pawns3d*`) were not modified relative to the snapshot.

## Accessibility

- Game-bar/dock hit areas were measured at all four viewports. Controls painted below 44 px get a transparent `::after` expansion (no layout change), so every tested target reaches 44–48 px.
- With `reducedMotion: 'reduce'`: `--ru-dur-base = 0ms`, screen animation `none`, menu CTA animation `none`.
- Safe-area padding is applied only to header/dock chrome; the board keeps its own aspect ratio.

## Files added/changed since the snapshot

- `public/index.html`: 3 deferred core script tags.
- `public/battle.html`: royal-ui stylesheets + 3 core script tags.
- `public/royal-ui/core/*.js`: passive bridge, theme and layout helpers.
- `public/royal-ui/css/materials.css`, `responsive.css`: frames, SVGs, touch and safe-area chrome.
- `public/royal-ui/css/battle.css`, four SVG ornaments: Battle chrome only.
- `tools/royal-ui-qa.js`: reproducible before/after harness.
