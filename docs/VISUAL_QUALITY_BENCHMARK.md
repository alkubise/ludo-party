# Visual Quality Benchmark — Ludo Party

**Date:** 2026-12-03
**Reference evidence:** `docs/COMPETITOR_VISUAL_ANALYSIS.md`, `docs/references/`
**Measured build:** `npm start` → `http://127.0.0.1:3111/`, captured with headless Chrome at
1920×1080, 1366×768, 844×390 and 390×844. Board/component rectangles were read from the live DOM
(`getBoundingClientRect`) at the moment of capture, not estimated from the images.

This benchmark exists so "looks better" is replaceable by numbers that can be re-measured after any
change. Every threshold below is either derived from a measured competitor image or from a hard
accessibility/layout requirement.

---

## 1. What the references actually measure

| Reference | Measurement | Source files |
|---|---|---|
| Ludo King landscape gameplay | Board occupies **89.9 %, 90.9 %, 93.8 %** of image height (three creatives) | `references/thumbs/king-08/09/12.jpg` |
| Ludo King landscape gameplay | Board ≈ 51 % of width; each player gutter ≈ 24 % of width | `references/thumbs/king-09.jpg` |
| Ludo King player card | ≈ 21 % of viewport width; avatar ≈ 40 % of card height | `references/thumbs/king-09.jpg` |
| Ludo Club leaderboard | Gold ribbon header, one highlighted row, ≈ 24 px radius at 720 px width | `references/club/club-08.jpg` |
| Yalla Ludo shop | 4-column grid; ≈ 84 px cards at 720 px width; one image + one price per card | `references/yalla/yalla-02.jpg` |
| All three | Rounded heavy display type, high-contrast white body text, gold as a gradient material | contact sheets 01–03 |

What cannot be measured from store creatives (animation timing, exact fonts, real HUD states) is
listed as a gap in the analysis and is **not** turned into a numeric requirement here.

---

## 2. Requirements and thresholds

### 2.1 Composition

| # | Requirement | Threshold | Why |
|---|---|---|---|
| C1 | Board share of viewport height, desktop/laptop landscape | **≥ 78 %** at ≥ 1280×720; stretch goal 85 % at ≥ 1920×1080 | Reference lane is 90–94 % with overlay cards; 78 % is the minimum that stops reading as a browser widget |
| C2 | Board share of viewport width, portrait phone | **≥ 90 %** | Width is the scarce dimension in portrait |
| C3 | Board is square and centred in its column | width/height ratio 0.98–1.02 of the SVG drawing box | Ludo geometry must never be stretched |
| C4 | Player cards never overlap the board or each other | 0 overlaps at all four test sizes | Reference cards live in gutters/rows, not on the board |
| C5 | Dock controls never overlap text or each other | 0 overlaps; separate rows at ≤ 660 px portrait | A control that covers the turn prompt is a functional bug |
| C6 | No horizontal or vertical clipping of board, cards or dock | scrollWidth ≤ clientWidth, scrollHeight ≤ clientHeight on the game screen | Clipped HUD reads as unfinished |

### 2.2 Touch and legibility

| # | Requirement | Threshold |
|---|---|---|
| T1 | Primary controls (play, roll, dice) | ≥ 44 × 44 CSS px |
| T2 | Secondary dock icons | ≥ 40 × 40 CSS px on phones, ≥ 44 × 44 on desktop |
| T3 | Board cell at the smallest tested size | ≥ 18 × 18 CSS px rendered (52-cell track remains distinguishable) |
| T4 | Player name / turn status | ≥ 10 px rendered at 390 px width, ≥ 13 px at desktop |
| T5 | Colour is never the only carrier of turn/seat identity | active card has border + elevation + pips, not only its hue |

### 2.3 Identity and material

| # | Requirement |
|---|---|
| I1 | One board language in every theme: the ivory court and gold rail do not change with the unlocked theme; only the field wash shifts. |
| I2 | Gold is a gradient with a light top bevel and dark keyline, never a flat `#FFD700`. |
| I3 | Player colours are four distinguishable jewels: crimson, emerald, amber, azure. No player is represented by the UI accent colour. |
| I4 | Artwork is separate from gameplay coordinates: the paint layer may not move a cell, token slot, lane or centre. |
| I5 | No competitor asset, mascot, ribbon shape, board skin or font file is shipped. |

---

## 3. Measured result of the implemented build

Captured 2026-12-03, `docs/mvp-screenshots/after-*-game.png`.

| Viewport | Board (px) | Board share | Stage | Dock | Result |
|---|---|---|---|---|---|
| 1920 × 1080 | 893 × 906 | **83.9 % h** | 1904 × 1007 | 709 × 91 | C1 pass at stretch range |
| 1366 × 768 | 581 × 576 | **75.0 % h** | 1350 × 695 | 590 × 91 | C1 **below 78 %** — see gap G1 |
| 844 × 390 | 310 × 309 | **79.2 % h** | 828 × 319 | 150 × 247 | Phone-landscape lane; C1 is not applied at this size, value recorded |
| 390 × 844 | 366 × 366 | **93.8 % w** | 374 × 648 | 374 × 164 | C2 pass; C5 pass (3 dock rows, status visible) |

Other measured facts:

- Four player cards render on every size (`pods: 4`) and the painted board contains the real citadel
  layer (`board: true`, `#board .base` present).
- Portrait dock is 164 px tall with three separate rows: tools / dice + status + roll / chat + emoji.
  Before the pass it was 136 px tall with the dice overlapping the status.
- Desktop 1920 board grew from 780 px (72.2 %) to 906 px (83.9 %).
- The board frame no longer carries the old 2.2° perspective transform, so the drawing box is square
  at every size instead of being vertically compressed on phones.

### Accessibility checks applied by the existing suite

`npm test` includes layout/cascade assertions: one coherent palette, board/dice/HUD contrast, no 2.5D
map renderer, opacity of dice, portrait buttons in non-overlapping rows, 171 translated labels.

---

## 4. Gaps against the benchmark

**G1 — 1366×768 board height (75.0 %, target 78 %).** The vertical budget is consumed by the 91 px
dock plus two grid rows that reserve card space beside the board. Reaching 90 % would require either
overlaying the dock on the board edge (changes gameplay hit-testing and is not done) or shrinking the
player cards below their measured 44 px touch height. Measured against the build captured earlier in
this project (780 px at 1920×1080, 72.2 %), the new 906 px is +11.7 pp; at 1366×768 the board went
from 558 px (72.7 %) to 581 px (75.0 %). It is still short of the 78 % desktop threshold and is
recorded as a failure, not rounded up.

**G2 — Landscape-secondary icons (34 px).** The phone-landscape rail packs five controls into 247 px of
height; the 34 px icon buttons are below the 40 px secondary target. They are 44 px in portrait and
desktop. Fixing this needs a dock redesign (two columns or a sheet), not a CSS nudge.

**G3 — Dice colours vary with the roller's skin.** This is existing product behaviour: the dice uses
the roller's unlocked skin. The Lumen dice face/pip treatment is applied to whatever skin is active,
so a bot can show a dark neon die. It is consistent with the feature, but it means screenshots do not
show one fixed dice material.

**G4 — Only the four game/menu/lobby sizes were verified visually.** Shop, rewards, tournaments,
settings and victory screens were not re-captured after the art layer; they inherit the same tokens
but are not claimed as verified.

---

## 5. Re-measuring

1. Start the app: `PORT=3111 node server.js`.
2. Run the capture harness (headless Chrome via CDP) for the four sizes; it prints `boardRect`,
   `dockRect`, `stage` and `statusDisplay` per size.
3. Compare with section 3; recompute shares as `board.height / viewport.height` and
   `board.width / viewport.width`.
4. Read `docs/mvp-screenshots/after-*-game.png` at 100 % for overlap/clipping, not just the numbers.
