# Development Roadmap — Ludo Party MVP

**Date:** 2026-12-03  
**Strategy:** MVP-first, phased execution on top of the existing working codebase.  
**Rule:** no rebuild, no parallel app, no destructive cleanup of uncommitted work, no commit/push.

## 1. Product Goal

Deliver a polished, world-class, commercially viable Ludo Party MVP with an original, recognizable 2D tabletop identity while preserving the existing authoritative game logic, multiplayer, Echo, and local systems.

## 2. MVP Scope (Approved)

### In scope
- Innovative original **2D board** preserving exact Ludo geometry and coordinate-movement mapping.
- Clear separation: board visuals != movement coordinates/paths.
- Polished pieces/pawns, movement, capture/finish effects.
- Polished dice, roll motion, result readability, and feel.
- Improved gameplay HUD/screen (turn, dice, actions, status, chat/gift access, mobile landscape).
- Improved main menu, mode selection, and lobby/pre-game flow.
- Improved visual/audio/mobile performance and responsive behavior.
- Visual QA with real app run + screenshots after each major phase.

### Out of scope for MVP (defer, keep compatible)
- Full 3D board replacement.
- Backend/database redesign.
- New monetization/economy systems beyond existing cosmetic/local structures.
- Rewriting Socket.IO protocol or game rules.
- Large asset pipeline requiring external Blender-generated full environment unless a small asset is clearly justified.

## 3. Non-Negotiables

1. **Preserve behavior:** server-authoritative rules, room flow, reconnect, chat, Echo, gifts, admin/local profile cosmetics.
2. **Preserve geometry contract:** `shared/ludo.js` remains source of truth; `public/js/board-adapter.js` translates state; renderers consume adapter/state.
3. **No fake board:** board must be interactive/rendered, not a static image with disconnected hitboxes.
4. **Mobile-first:** gameplay optimized for landscape; menus/lobby usable in portrait and landscape.
5. **Accessibility/perf:** reduced-motion support, readable contrast, tap targets, no severe jank.
6. **Verification before phase advance:** tests + manual run + screenshots + issue log.

## 4. Phase Plan

## Phase 0 — Discovery, Safety, Baseline (current)
**Status:** in progress  
**Deliverables:**
- `docs/PROJECT_AUDIT.md`
- `docs/DEVELOPMENT_ROADMAP.md`
- `docs/TECHNICAL_ARCHITECTURE.md`
- Baseline screenshots in `docs/baseline-screenshots/`
- Risk/register of uncommitted WIP and contracts to preserve

**Exit criteria:**
- Architecture and risk map written.
- Baseline app runs and key shell screens captured.
- Test baseline recorded (`npm test` pass).

## Phase 1 — Design System & Shell (Menu / Mode / Lobby)
**Goal:** establish the “Royal Arcade Table” visual identity across pre-game shell without breaking flow.
**Primary files:** `public/index.html`, `public/css/tokens.css`, `ui.css`, `menu.css`, `screens.css`, `party.css`, `reference.css`, selected overrides in `neon.css/tournament.css`, `public/js/menu.js`, `ui.js`, `app.js` (only hook-safe changes).
**Work:**
- Define/normalize design tokens (color, type, spacing, radii, shadows, motion, z/layers).
- Refine main menu hierarchy: brand, primary CTA, secondary actions, profile/settings clarity.
- Redesign mode selection cards and create/join/lobby surfaces.
- Improve modal/sheet consistency and responsive layout.
- Keep all IDs/data hooks used by JS intact.

**Verify:**
- Menu/mode/create/join/lobby/settings visual screenshots (desktop + mobile portrait/landscape as applicable).
- Create room, join flow, ready/start, bot add/remove, chat panel open/close smoke test.

## Phase 2 — Geometry-Safe 2D Board Redesign
**Goal:** original premium 2D board with exact movement mapping.
**Primary files:** `public/js/board.js`, `public/js/board-adapter.js` (only if needed), `public/css/party.css/reference.css/tokens.css`, possibly SVG defs in board code.
**Work:**
- Replace visual treatment (surface, lanes, home bases, center, safe/star markers, tracks) while keeping cell geometry and path mapping.
- Preserve token coordinates, legal target placement, click/keyboard move selection.
- Ensure board scales cleanly in landscape/mobile and remains centered/no overflow.
- Keep `board3d.js` dormant unless explicitly needed; do not fork rules.

**Verify:**
- Start real match; screenshot board idle, legal moves, move path, capture, finish.
- Confirm token positions match expected cells after moves/reconnect.
- Run `test/adapter.test.js`, `test/rules.test.js`, `test/e2e.test.js`.

## Phase 3 — Pieces / Motion / Effects
**Goal:** commercial-grade piece identity and motion.
**Primary files:** `public/js/pawns3d.js`, `public/js/board.js`, `public/js/app.js`, `public/css/*` for effects, asset files if needed.
**Work:**
- Tune pawn materials/silhouettes/readability per color/team.
- Polish move hop timing/easing, capture impact, finish celebration.
- Preserve reduced-motion fallback and SVG fallback when WebGL unavailable.
- Keep shadows/lighting subtle and performant.

**Verify:**
- Capture/finish/reconnect scenarios.
- Mobile emulation perf check (no obvious frame drops).
- Visual check for clipping/overlap/z-order.

## Phase 4 — Dice / HUD / Gameplay Screen Polish
**Goal:** make gameplay readable, tactile, and premium.
**Primary files:** `public/index.html`, `public/js/app.js`, `public/js/sound.js`, `public/css/style.css`, `screens.css`, `party.css`, `reference.css`.
**Work:**
- Improve dice presentation, roll anticipation, settle, result clarity.
- Refine HUD: turn state, player pods, timers, status messages, action buttons.
- Improve in-game chat/gift/reaction affordances without clutter.
- Ensure state colors/feedback are accessible and consistent.

**Verify:**
- Turn cycle, six/bonus, no-move, capture, win, auto-move, AFK timer.
- Screenshot HUD states and dice outcomes.

## Phase 5 — Polish, Performance, Responsive & Final QA
**Goal:** production-ready MVP quality.
**Work:**
- Responsive QA: desktop, tablet, mobile portrait menus, mobile landscape gameplay.
- Performance pass: CSS/JS hotspots, avoid heavy always-on effects, image sizes, audio behavior.
- Accessibility pass: focus, aria labels, reduced motion, contrast, tap targets.
- Regression pass for Echo/admin/profile/chat/gift flows.
- Final screenshot pack and implementation report.

**Verify:**
- `npm test` full suite pass.
- Manual smoke checklist completed.
- Final report with evidence, residual risks, and next-phase backlog.

## 5. Verification Matrix

| Area | Automated | Manual/Visual |
|---|---|---|
| Rules/geometry | `rules.test.js`, `adapter.test.js` | Token lands on correct cell, legal targets align |
| Multiplayer flow | `e2e.test.js`, `features.test.js` | Create/join/rejoin/ready/start/rematch |
| Echo | `echo.test.js`, `echo.e2e.test.js` | Echo lobby/replay/card smoke |
| Catalog/skins | `catalog.test.js` | Skin selection applies, no invalid IDs |
| Ops/health | `ops.test.js` | `/health` ok, no console errors |
| UI/MVP polish | N/A | Screenshots, responsive, reduced motion, tap behavior |

## 6. Reporting Cadence (per phase)

For every phase:
1. Change summary + files touched.
2. Tests run and results.
3. Screenshots/evidence paths.
4. Issues found/fixed/deferred.
5. Explicit “safe to proceed” checkpoint.

## 7. Definition of MVP Done

- MVP scope checklist complete.
- No regression in core gameplay/multiplayer/server rules.
- Geometry-safe board and polished dice/pieces/HUD/shell.
- Mobile/desktop visual QA passed with screenshots.
- `npm test` passes.
- Final implementation report delivered; no commits/pushes made.
