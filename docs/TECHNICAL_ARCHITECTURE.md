# Technical Architecture — Ludo Party

**Date:** 2026-12-03  
**Purpose:** Phase 0 technical map for MVP redesign. Describes current system as-is, preservation contracts, and target MVP implementation boundaries.

## 1. System Overview

Ludo Party is a real-time multiplayer Ludo web app:

- **Backend:** Node.js + Express + Socket.IO (`server.js`)
- **Shared deterministic modules:** `shared/ludo.js`, `shared/catalog.js`, `shared/echo.js`
- **Frontend:** static HTML/CSS/JS in `public/` (no bundler/framework)
- **Rendering:** SVG 2D board (`board.js`) + Three.js pawn overlay (`pawns3d.js`) + dormant full 3D board (`board3d.js`)
- **State model:** server-authoritative game state; client renders from received state and local presentation settings

## 2. Runtime Topology

```text
Browser
  ├─ public/index.html (screens/modals/HUD)
  ├─ public/css/* (tokenized + layered styles)
  ├─ public/js/app.js (orchestration, socket, UI state)
  ├─ public/js/board-adapter.js (pure state -> render model)
  ├─ public/js/board.js (SVG board + interaction + animation)
  ├─ public/js/pawns3d.js (Three.js pawn overlay)
  ├─ public/js/ui.js/menu.js/sound.js/i18n.js/echo.js
  └─ shared/ludo.js, shared/catalog.js, shared/echo.js
          │
          │ Socket.IO events / ack requests
          ▼
server.js (Express + Socket.IO)
  ├─ room lifecycle, validation, rate limits
  ├─ authoritative dice/turn/legal move/capture/finish
  ├─ echo replay/league/metrics
  └─ static hosting + /health
```

## 3. Key Modules and Responsibilities

| Area | File(s) | Responsibility | MVP change policy |
|---|---|---|---|
| Rules/geometry | `shared/ludo.js` | Track, lanes, bases, finish, legal moves, capture targets, move application | **Preserve contract**; no rule/coord drift |
| Render translation | `public/js/board-adapter.js` | Pure mapping from room state to scene/tokens/legal model | Preserve; extend only compatibly |
| 2D board | `public/js/board.js` | SVG draw, cell/pixel mapping, token placement, legal targets, move animation | Primary MVP visual redesign target; keep geometry/hooks |
| 3D pawns | `public/js/pawns3d.js` | Pawn meshes/animation over board | Polish/tune; keep fallback compatibility |
| Dormant 3D board | `public/js/board3d.js` | Full 3D board renderer (not default path) | Avoid risky activation in MVP |
| Client orchestration | `public/js/app.js` | Socket requests, state, screen/HUD wiring, game actions | Preserve logic; minimal hook-safe UI integration |
| UI shell | `public/index.html` | All screens/modals/HUD markup | Preserve IDs/data hooks; improve structure/styling |
| Styling | `public/css/*.css` | Tokens, layout, components, screen/board/overlay visuals | Consolidate carefully; manage cascade |
| Server | `server.js` | Auth-less room/game authority, validation, chat/gifts/echo, health | No protocol/rule breakage |
| Catalog | `shared/catalog.js` | Allowed skins/themes/gifts/emojis; validation | Keep IDs stable; extend compatibly only |
| Echo | `shared/echo.js`, `public/js/echo.js` | Seeded replay, verification, house rules, story/league | Preserve behavior and UI hooks |

## 4. Authoritative Contracts to Preserve

### 4.1 Game rules & geometry
- Token positions: `-1` base, `0..50` track, `51..55` home lane, `56` finish.
- `Ludo.coord(color,pos,tokenIndex)` is the canonical board coordinate source.
- Legal moves/captures/finish come from shared rules/server validation; client animates but does not authorize.

### 4.2 Socket/API surface (do not break)
Client emits/requests include: `room:create|peek|join|rejoin|color|ready|leave|skin|settings|addBot|removeBot`, `game:start|roll|move|again|emoji|chat|gift`, `chat:send|history`, `echo:addGhost|ruleVote|replay|leaderboard|metrics`.
Server emits: `room:state`, `room:notice`, `game:emoji|chat|gift`, `chat:msg|history`, plus ack responses.

### 4.3 Render contract
- `BoardAdapter.scene(...)` returns render model; `BoardAdapter.path(...)` gives step sequence for animation.
- `board.js` must place tokens/targets using geometry-compatible coords; any visual cell styling cannot change hitbox/path meaning.
- `pawns3d.js` must align with board coordinates and animation timing/state.

## 5. Current CSS/Asset Layering

### CSS load order (from `index.html`)
`style.css` → `tokens.css` → `ui.css` → `boot.css` → `menu.css` → `screens.css` → `party.css` → `tournament.css` → `reference.css` → `neon.css`.

### Implication
There are overlapping design systems. MVP should pick a single direction (Royal Arcade Table) and implement via tokens + component layers, using late override files only as controlled compatibility bridges during migration.

## 6. MVP Target Architecture (Incremental)

## 6.1 Visual system
- **Tokens first:** consolidate color/type/space/radius/shadow/motion tokens in `tokens.css` (or a clearly owned token section) and map component styles to them.
- **Component layers:** shell/menu/lobby/HUD/board/dice/effects separated by responsibility.
- **Compatibility:** keep legacy selectors until JS/HTML references are migrated.

## 6.2 Board redesign strategy
- Keep SVG 2D board as authoritative visual interaction layer for MVP.
- Redesign cell/home/lane/center visuals via SVG defs/styles and CSS variables.
- Preserve `toX/toY` mapping semantics (`cell + 0.5` center, 150x150 viewBox / 10 units per cell).
- Add polish (glow, depth, texture) without changing coordinates or legal target logic.

## 6.3 Piece/dice/HUD strategy
- **Pieces:** refine `pawns3d.js` materials, scale, shadows, move arcs; maintain SVG fallback.
- **Dice:** enhance existing dice DOM/CSS animation and sound cues; keep server result authoritative.
- **HUD:** restructure markup minimally for hierarchy/responsive layout; bind to existing app state fields.

## 7. Testing & Verification Architecture

### Automated
- `npm test` runs: `rules`, `echo`, `ops`, `e2e`, `features`, `echo.e2e`, `catalog`, `adapter`.
- Add/adjust tests only when behavior intentionally changes; prefer visual/manual evidence for MVP styling.

### Manual/visual
- Local server on dedicated port (currently `3017` for baseline).
- Browser screenshots for menu/mode/create/join/lobby/game/HUD/dice/move/capture/win.
- Mobile viewport checks (portrait shell, landscape gameplay).
- Reduced-motion and WebGL fallback smoke checks.

## 8. Performance & Risk Notes

- **Risk:** late CSS layers cause specificity conflicts and regressions. *Control:* scoped selectors, token ownership, avoid !important unless containment is explicit.
- **Risk:** 3D pawn effects hurt mobile FPS. *Control:* cap DPR, simplify shadows/materials, disable heavy effects on low-power/reduced-motion.
- **Risk:** board visuals diverge from geometry. *Control:* adapter-driven rendering, coordinate assertions/manual move checks.
- **Risk:** large uncommitted WIP. *Control:* minimal diffs, preserve file ownership, no cleanup commits.

## 9. Phase 0 Artifact Index

- Audit: `docs/PROJECT_AUDIT.md`
- Roadmap: `docs/DEVELOPMENT_ROADMAP.md`
- Architecture: `docs/TECHNICAL_ARCHITECTURE.md`
- Baseline screenshots: `docs/baseline-screenshots/`