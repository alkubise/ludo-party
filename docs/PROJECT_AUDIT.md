# Project Audit — Ludo Party

**Date:** 2026-12-03  
**Repo:** `C:\Users\Layth\Documents\New folder\ludo-party`  
**Branch/HEAD:** `master @ 5db1682 Initial commit: Ludo Party 7.1.0 (Arabic-first multiplayer Ludo)`  
**Current package version:** `7.9.6` (`package.json`)  
**Audit scope:** Phase 0 discovery/safety baseline before MVP redesign implementation. No gameplay rules, multiplayer protocol, or server authority were changed during this audit.

## 1. Executive Summary

Ludo Party is a working Node.js + Express + Socket.IO multiplayer Ludo game with an Arabic-first RTL UI, authoritative server rules, and a substantial uncommitted redesign already in progress. The codebase is not a greenfield; it contains live game logic, Echo/replay features, cosmetic systems, tests, and extensive UI work. The MVP redesign must preserve behavior while replacing/polishing presentation and UX layers.

**Baseline verification:** `npm test` passed on 2026-12-02 before implementation changes (8 suites: rules, echo, ops, e2e, features, echo.e2e, catalog, adapter).

**Primary risk:** the working tree has large uncommitted UI/engine changes (`~5240 insertions / 1657 deletions` across tracked files plus untracked assets/modules). Any MVP work must be additive and carefully scoped to avoid regressing multiplayer, rules, Echo, or existing cosmetics.

## 2. Repository & Working Tree State

### Tracked modified files
- Docs/meta: `README.md`, `package.json`, `package-lock.json`
- Server/shared: `server.js`, `shared/catalog.js`
- UI: `public/index.html`, `public/manifest.webmanifest`, `public/sw.js`
- CSS: `public/css/boot.css`, `menu.css`, `party.css`, `reference.css`, `screens.css`, `style.css`, `tokens.css`, `ui.css`
- JS: `public/js/app.js`, `board.js`, `board3d.js`, `i18n.js`, `menu.js`, `ui.js`
- Tests: `test/catalog.test.js`, `test/features.test.js`

### Untracked / in-progress assets
- `ROADMAP.md` — existing product roadmap (Echo phases 0-6 marked complete).
- `public/css/neon.css`, `public/css/tournament.css` — large visual override layers currently linked by `index.html`.
- `public/js/echo.js`, `public/js/pawns3d.js`, `shared/echo.js` — Echo/replay and 3D pawn overlay modules already referenced by app.
- `public/iron-district/` — experimental/prototype assets; not part of current main app shell.
- `shots/` — many prior screenshots/artifacts.
- `docs/` — created during this audit for required deliverables.

### Safety constraints
- Do **not** commit or push.
- Do **not** discard/overwrite uncommitted work.
- Do **not** rebuild from scratch or create parallel app.
- Preserve Socket.IO events, room lifecycle, auth/admin local flows, Echo flows, and server-authoritative rules.

## 3. Architecture Map (Current)

## 3.1 Runtime & entry points
- **Server:** `server.js` — Express static hosting, `/health`, `/healthz`, Socket.IO room/game/chat/echo handlers, in-memory room/replay/league state, rate limiting, sanitization, graceful shutdown.
- **Shared rules/geometry:** `shared/ludo.js` — canonical constants, track/lane/base/finish coordinates, legal move calculation, capture resolution, move application. Used by both server and client.
- **Shared catalog:** `shared/catalog.js` — themes/pawns/finishes/dice/frames/gifts/avatar counts/unlock maps; validation source used by server and client.
- **Shared Echo:** `shared/echo.js` — seeded replay, checksum/verification, house rules, league scoring, highlight/title helpers.
- **Client shell:** `public/index.html` — all screens/modals/HUD/templates in one HTML file; CSS cascade loaded in specific order; scripts loaded as classic scripts except `pawns3d.js` module.
- **Client orchestration:** `public/js/app.js` — socket request wrapper, session/profile/local prefs, screen routing, lobby/game/Echo/chat/gift/admin UI wiring, audio hooks, board/pawns integration.
- **Board adapter:** `public/js/board-adapter.js` — pure translation from room state to renderer model; preserves server/state authority boundary.
- **2D board renderer:** `public/js/board.js` — SVG board, token rendering, path animation, legal targets, capture/finish effects.
- **3D pawns overlay:** `public/js/pawns3d.js` — Three.js pawn meshes over board; imported by app and preloaded in HTML.
- **Dormant/full 3D board:** `public/js/board3d.js` — present, large, but not the active MVP path unless explicitly selected; current direction should prefer 2D board + 3D/polished pawn treatment as needed.
- **UI helpers:** `public/js/ui.js`, `public/js/menu.js`, `public/js/sound.js`, `public/js/i18n.js`, `public/js/echo.js`.

## 3.2 CSS cascade (actual load order)
1. `css/style.css`
2. `css/tokens.css`
3. `css/ui.css`
4. `css/boot.css`
5. `css/menu.css`
6. `css/screens.css`
7. `css/party.css`
8. `css/tournament.css` (untracked, loaded)
9. `css/reference.css`
10. `css/neon.css` (untracked, loaded last)

**Observation:** there are multiple competing visual systems (Lantern Court/tournament/reference/neon/legacy). MVP should consolidate into a coherent token-driven system while minimizing breakage and preserving selectors/IDs used by JS.

## 3.3 State & authority boundaries
- **Authoritative:** dice rolls, turn order, legal moves, captures, finish, timers/auto actions, room membership/settings validation, chat/gift validation — server.
- **Shared deterministic:** geometry/path/legal/capture rules (`shared/ludo.js`), catalog validation (`shared/catalog.js`), Echo replay verification (`shared/echo.js`).
- **Client-only/presentational:** theme selection, local profile/cosmetics display, animation, sound, camera/visual effects, local admin/dev cosmetic unlock flags, layout/responsive behavior.

## 4. Feature Inventory

### Core gameplay
- Create/join/rejoin room, color selection, ready/start, bots, rematch.
- Server-authoritative roll/move/capture/finish/win, turn timer, auto-move, AFK handling.
- 2-4 players, private room codes, reconnect/session.

### Social/meta
- Room chat, quick chat, emoji reactions, gifts, player stats/result.
- Echo mode: seeded replay, daily/ghost/weekly flows, house-rule voting, story card, league/metrics.

### Customization/admin
- Avatars, pawn shapes/finishes, dice skins, board themes, frames.
- Local profile/quests/achievements/wallet cosmetics.
- Hidden local admin/dev profile switches; cosmetic-only by design.

## 5. Baseline Visual/UX Observations (from captured screenshots)

Screenshots captured to `docs/baseline-screenshots/01.jpg...` on 2026-12-03 against local server `http://localhost:3017/`.

- **Main menu:** functional but visually dense; brand presence exists, yet hierarchy and CTA focus can be stronger for commercial first impression. Background/art direction feels themed but not yet premium-cohesive.
- **Mode select:** clear options, but cards/spacing/iconography need stronger system consistency and tactile polish.
- **Create/Join/Settings overlays:** usable, but modal layering, contrast, and component consistency need refinement for a premium product feel.
- **General:** current art layers appear to mix multiple visual directions; MVP should establish one clear identity while preserving layout hooks and functionality.

> Note: baseline capture in this pass focused on pre-game shell/screens. Game/HUD/dice/pawn motion require creating/starting a room and should be captured during Phase 1/2 implementation checkpoints with the same browser tab/session.

## 6. Risks / Constraints

| Risk | Impact | Mitigation |
|---|---|---|
| Large uncommitted WIP | Easy regression or accidental overwrite | Small, targeted edits; preserve selectors/IDs; avoid broad deletes; frequent tests/screenshots |
| Competing CSS layers (`neon`, `tournament`, `reference`, etc.) | Style conflicts, specificity wars | Define MVP token/system layer, load-order discipline, scoped overrides, remove only after verification |
| Board visual changes breaking geometry | Illegal-looking moves, misaligned pawns/hit targets | Keep `shared/ludo.js` authoritative; route visuals through `board-adapter`; verify coord mapping and click targets |
| Three.js/pawn overlay perf on mobile | Jank/battery drain | Profile on mobile viewport; reduce shadows/post effects; fallback SVG pawns |
| Socket/event contract drift | Multiplayer broken | Do not rename events/payload fields; add compatibility only |
| Echo/admin/local profile flows | Hidden regressions | Smoke test Echo entry points, admin modal, local profile persistence |

## 7. MVP Gap Assessment (against requested MVP)

| MVP requirement | Current state | Gap |
|---|---|---|
| Original innovative 2D board, exact Ludo geometry | SVG 2D board exists; geometry tied to `shared/ludo.js` | Needs new visual identity while preserving mapping/animation/hit targets |
| Board visuals separate from movement coordinates | Adapter exists; board draws from geometry | Reinforce contract, avoid hardcoded visual-only path assumptions |
| Polished pieces/motion/effects | `pawns3d.js` + SVG effects exist | Needs premium material/motion tuning, capture/finish feel, mobile perf pass |
| Polished dice/motion/effects | CSS dice + sound hooks exist | Needs higher-fidelity visual response, timing, readability, reduced-motion support |
| Improved gameplay HUD/screen | HUD exists in `index.html`/`app.js`/CSS | Needs hierarchy, clarity, spacing, responsive landscape behavior |
| Improved main menu/mode/lobby | Screens exist | Needs cohesive visual system, better CTA flow, premium onboarding |
| Visual/audio/mobile performance | Many features present | Needs profiling, asset discipline, responsive QA, sound polish |

## 8. Recommended MVP Execution Order

1. **Phase 0 (this pass):** docs + baseline capture + contract map.  
2. **Phase 1:** design tokens/shell/menu/mode/lobby visual system; preserve IDs/hooks.  
3. **Phase 2:** 2D board redesign using same geometry/adapter; verify move/capture/finish alignment.  
4. **Phase 3:** pawn/piece material + motion polish; keep SVG fallback.  
5. **Phase 4:** dice/HUD/turn feedback/combat readability polish.  
6. **Phase 5:** responsive/perf/a11y/audio QA, regression tests, screenshot pack, final report.

## 9. Audit Commands / Evidence

```text
npm test                  # PASS (8 suites) before implementation changes
git status --short        # large uncommitted WIP; preserved
git diff --stat           # ~5240 insertions / 1657 deletions tracked
node server.js (PORT=3017) # local baseline server, HTTP 200
```

Baseline screenshots: `docs/baseline-screenshots/01.jpg`–`05.jpg` (menu/mode/create/join/settings shell capture).
