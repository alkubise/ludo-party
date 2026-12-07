# Ludo Party — Visual Redesign Report

**Direction:** Lumen Court (بلاط الضياء)
**Build:** 7.9.6, served locally at `http://127.0.0.1:3111/`
**Date:** 2026-12-03
**Commits/pushes:** none (working tree only, as requested)

---

## 1. What was delivered

| Phase | Deliverable | Location |
|---|---|---|
| A — research | 43 reference images (16 Ludo Club, 14 Ludo King, 13 Yalla), raw listings, thumbnails, 9 labelled contact sheets | `docs/references/` |
| A — analysis | Screen-by-screen visual analysis with measured board proportions and explicit "not observable" gaps | `docs/COMPETITOR_VISUAL_ANALYSIS.md` |
| B — benchmark | Measurable thresholds and actual measurements for the shipped build | `docs/VISUAL_QUALITY_BENCHMARK.md` |
| C — identity | Selected art direction, material system, palette, rules | `docs/ART_DIRECTION.md` |
| D — prototypes | Three real-geometry boards + HUD, rendered at 1366×768 (HUD also 844×390, 390×844) | `docs/prototypes/`, `docs/prototypes/shots/` |
| D — decision | Weighted comparison and selection of Lumen Court | `docs/PROTOTYPE_COMPARISON.md` |
| E — implementation | Board paint module, final UI layer, 3D palette/lighting | `public/js/board-art.js`, `public/css/lumen.css`, `public/js/board3d.js`, `public/js/pawns3d.js`, `public/index.html` |
| E — plan | File-level plan, risks, responsive matrix | `docs/IMPLEMENTATION_PLAN.md` |
| F — verification | 12 live captures across menu/lobby/game at four sizes + measured DOM rectangles | `docs/mvp-screenshots/` |

---

## 2. Implementation summary

### Board
- New `public/js/board-art.js` replaces `Board.prototype.draw` **after** `board.js` loads. It paints an
  ivory court inside a champagne-gold rail, four jewelled citadels with pale panels and four sockets,
  a 52-cell white track with gold stars on safe cells, white direction arrows on start cells, jewelled
  home lanes with chevrons, and a gold centre seal with a faceted gem.
- Geometry is read from `shared/ludo.js` (`TRACK`, `LANES`, `SAFE`, `BASE_ORIGIN`, `BASE_SPOTS`,
  `FIN_DIR`). No coordinate, hit area, animation or rule was changed.
- `Board.PAL` is mutated in place to crimson `#E8355B`, emerald `#12A86B`, amber `#E09407`, azure
  `#2D6FE8`, so chips, dice glow, pips, 2D pawns and 3D pawns share one palette.
- 3D pawns keep their existing renderer; the palette was re-pointed and the light rig warmed (warm
  hemisphere/key, champagne rim, cool fill). The flat board remains the only map renderer.

### Interface
- New `public/css/lumen.css` loads after `neon.css` and restyles the game, menu, mode and lobby shells
  with one token set: aurora-night ground, navy panels, champagne gold, jewel seat accents.
- Game: gold board frame (no neon slab, no perspective transform), identity-badge player cards,
  ivory dice with navy pips, gold roll button with a hard shadow, dark dock with a gold hairline.
- Menu: cyan hue-rotate removed from crown/wordmark/hero die; gold + crimson logo; brass podium;
  gold play CTA; three section tabs in one row; gold XP bar; no neon corner diamonds.
- Portrait dock rebuilt into three non-overlapping rows (tools / dice + status + roll / chat + emoji)
  with a 48 px die and 44 px tool targets. Landscape releases the old frame cap so the board gets the
  full stage height beside a compact rail.

### Preserved
Rooms, bots, reconnect, chat/whispers, quick chat, gifts, skins/characters/avatars, themes, Echo
replay, i18n, install bar, service-worker cache version and all existing socket contracts. Versioned
`?v=7.9.6` links kept consistent.

---

## 3. Verification

### 3.1 Automated tests

- `npm test` — **exit 0**. Includes room/bot/chat/skin/gift/e2e suites plus catalog and renderer
  contract assertions ("one coherent palette", "flat 2D SVG board is the only map renderer", "portrait
  game buttons stay in separate, non-overlapping rows", "171 labels translated", etc.).
- During the first full run under load, `test/echo.e2e.test.js` hit its timing assertion
  (`host can roll on its turn`) and then its 90 s watchdog. The test passed when run alone and passed
  in the next two full-suite runs; it is recorded here as a load-sensitive timing flake, not as a
  silent pass.

### 3.2 Live captures

Screenshots of the real server, driven through menu → mode → lobby (3 bots) → game:

| Size | Menu | Lobby | Game |
|---|---|---|---|
| 1920×1080 | `mvp-screenshots/after-menu-desktop-1920.png` | `after-desktop-1920-lobby.png` | `after-desktop-1920-game.png` |
| 1366×768 | `after-menu-desktop-1366.png` | `after-desktop-1366-lobby.png` | `after-desktop-1366-game.png` |
| 844×390 | `after-menu-landscape-844.png` | `after-landscape-844-lobby.png` | `after-landscape-844-game.png` |
| 390×844 | `after-menu-portrait-390.png` | `after-portrait-390-lobby.png` | `after-portrait-390-game.png` |

![Desktop gameplay](mvp-screenshots/after-desktop-1920-game.png)

![Desktop menu](mvp-screenshots/after-menu-desktop-1366.png)

![Portrait gameplay](mvp-screenshots/after-portrait-390-game.png)

### 3.3 Measured results (live DOM, final capture)

| Viewport | Board | Board share | Dock | Cards | Status |
|---|---|---|---|---|---|
| 1920×1080 | 893 × 906 | 83.9 % h | 709 × 91 | 4 | visible |
| 1366×768 | 581 × 576 | 75.0 % h | 590 × 91 | 4 | visible |
| 844×390 | 310 × 309 | 79.2 % h | 150 × 247 | 4 | visible (14 px) |
| 390×844 | 366 × 366 | 93.8 % w | 374 × 164 | 4 | visible |

No clipping or overlap was observed in the final captures. The portrait dock previously measured
136 px with the dice over the status; it is now 164 px, three rows, with the status line above the
roll button.

Improvement against the pre-redesign capture: board at 1920 grew from 780 px (72.2 %) to 906 px
(83.9 %); at 1366 it grew from 558 px (72.7 %) to 581 px (75.0 %).

---

## 4. What is still short

1. **1366×768 board height is 75.0 %, below the 78 % benchmark** (see benchmark gap G1). The 91 px
dock and card rows consume the height; reaching 90 % needs an overlay dock or smaller cards, both
of which would change gameplay/hit-testing.
2. **Landscape rail icons are 34 px**, below the 40 px secondary target. Portrait and desktop meet it.
3. **Dice colour varies with the roller's skin** (existing feature). The ivory Lumen treatment is a
   base skin, not a forced one, so bot turns can show a dark die.
4. **Only menu/lobby/game were re-captured.** Shop, rewards, tournaments, settings and victory screens
   inherit the tokens but were not individually re-art-directed or visually verified.
5. **No human multiplayer session** was played; the smoke game uses three bots. Chat and gifts were
   exercised by the automated suite, not re-captured.

---

## 5. Reproduce

```bash
PORT=3111 node server.js   # then open http://127.0.0.1:3111/
npm test
```

The four-size captures were taken with a temporary CDP harness (headless Chrome, storage cleared,
three bots, cache disabled); the harness is developer tooling outside the repo, and the resulting
screenshots in `docs/mvp-screenshots/` are the evidence.

The harness clears storage between runs and starts a fresh room with three bots, then records
`boardRect`, `dockRect`, `stage` and status visibility for each viewport.

---

## 6. Files changed for this pass

```
new  public/js/board-art.js
new  public/css/lumen.css
mod  public/index.html                (+ lumen.css, + board-art.js, both ?v=7.9.6)
mod  public/js/board3d.js             (jewel PAL/DARK, brass + undercut)
mod  public/js/pawns3d.js             (warm light rig)
new  docs/COMPETITOR_VISUAL_ANALYSIS.md
new  docs/VISUAL_QUALITY_BENCHMARK.md
new  docs/ART_DIRECTION.md
new  docs/PROTOTYPE_COMPARISON.md
new  docs/IMPLEMENTATION_PLAN.md
new  docs/VISUAL_REDESIGN_REPORT.md
new  docs/references/…                (collection + index)
new  docs/prototypes/…                (3 boards, HUD, renders)
new  docs/mvp-screenshots/…           (12 final captures)
```

Nothing was committed or pushed.
