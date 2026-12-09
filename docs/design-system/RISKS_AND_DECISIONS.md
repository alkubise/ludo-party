# Remaining Risks and Unresolved Decisions

**Date:** 2026-12-04 · **App:** `7.9.6` · Scope: everything still open after Phase 1A/1B.
Each item is either **measured** on the running app, **read** from source, or marked **inference**. Nothing here is fixed; fixes belong to Phase 2+ and need the decisions in §2.

Severity: **S1** blocks the next phase · **S2** degrades quality/accessibility · **S3** hygiene/tech debt.

---

## 1. Risks

### R1 — `lumen.css` is not in the service-worker precache · **S1** · measured

`sw.js` `SHELL` lists 10 CSS files but **not** `/css/lumen.css`. Live confirmation: cache `ludo-shell-7.9.6` contains `/css/neon.css` and no `/css/lumen.css`.

**Impact:** offline or flaky-network loads keep the old neon layer and lose the entire Civic Atelier look (frame, dock, chips, CTA, menu). The app still runs — it just looks like the previous theme.
**Why it happened:** `lumen.css` was added after the shell list was written; Phase 1A added `palette.js` to the list but (correctly) did not re-open the CSS/version question.
**Fix shape:** add the file to `SHELL`; bump `VERSION` (or rely on the new cache name) so the old cache is dropped; verify offline asset parity.
**Do not** fix by editing `index.html` only — the cache name is the version key.

### R2 — The dock leaves the viewport at 768×1024 · **S1** · measured

Dock `y 926 → 1062` on a 1024-tall viewport; roll button ends at `1047`; `scrollHeight === innerHeight` so there is no scroll escape. This is Phase 0's `D7`, still present (by design: Phase 1A was forbidden to change layout).
**Impact:** a tablet-portrait player cannot press "رمي" without browser chrome tricks; 12px of the button is visible at best.
**Fix shape (needs D-8):** either reduce dock height at 900–1024 portrait, allow the game screen to scroll, or shrink the board by the overflow amount.

### R3 — The board is not guaranteed square · **S1** · measured

`.board-frame` declares `aspect-ratio: 1` (party.css) but `lumen.css` forces `width:100% !important; height:auto !important`, and the grid row then determines the height: measured `920×906.5` at 1920 and `590×594.5` at 1366. The SVG CSS box is `906×892.5` (ratio **1.015**) and the seat rotation swaps its rect to `892.5×906`.
**Impact:** the SVG letterboxes its 150×150 content by ~0.7–1.5%, while `canvas.p3d-canvas` fills the full non-square box. Phase 0 already observed pawns outside their base circles at 2560 — the same mechanism, larger. Any future 2.5D "perspective layer" would amplify it.
**Fix shape:** one authoritative square box (single `min()` expression, `aspect-ratio`), then size the canvas to the SVG *content* rect rather than the frame box.

### R4 — Tap targets below 44px · **S2** · measured/read

| Target | Size | Where |
|---|---|---|
| Dock tool icons `.n-icon` | 36×36 | ≤1179 wide (tablet/desktop 1366 uses 36) |
| Dock icons | 34×34 | ≤460, landscape |
| Roll button height | 38 | portrait ≤660 |
| Pawn hit circle | **38.8px dia** | 844×390 (309px board); 45.9px at 390 portrait — only just over |
| Colour dots | 44 (36 at ≤360) | create room |

`--tap-min: 44px` exists and is used 58 times, so this is a violation of the system's own rule, not a missing token.
**Impact:** missed taps on the smallest devices; the pawn case is the worst because the visual is 14px.
**Fix shape:** raise the hit circle to a size derived from the board (`max(9.4, 44 / (cellPx/10) / 2)`), and set a 44px floor for dock icons at every breakpoint.

### R5 — Text below the 12px floor · **S2** · measured

`chip-state` `.64rem` = **10.2px**; status `.62rem` = **9.9px** on phones; `chip-name` `.64rem` = 10.2px in portrait; `.mc-sub` `.62rem` on short landscape. The scale's own floor is `--fs-2xs: 12px`.
**Impact:** Arabic at 10px loses its dots and joins; the state line is the only text that explains why a player cannot move.
**Fix shape:** map the rem overrides onto the scale (`.75rem` = 12px) and re-measure the dock; the portrait dock has room because the status is a single line.

### R6 — The mobile chat sheet overflows the viewport · **S2** · measured

At 390×844 the sheet is 104px tall (`y 740–844`) while the composer ends at **864.7** and `.chat-sheet-content` is **0px** tall. Header (55px) and composer (63px) therefore collide with the list area, and the input row is clipped by 20.7px.
**Impact:** chat is effectively unusable on a phone until the sheet is resized; also contradicts the "no clipped UI" acceptance gate.
**Fix shape:** make the sheet a flex column with `max-height: 80dvh`, a `min-height` content area and `overflow:hidden` on the sheet; verify with the software keyboard open.

### R7 — Weight 900 is synthesised · **S3** · read

CSS uses `font-weight:900` in **55** declarations and `800` in **56**. The Google Fonts request asks Baloo Bhaijaan 2 for `500;600;700;800` and IBM Plex Sans Arabic for `400;500;600;700`. Measured: `.pp-label` computes `900` at 30px while the loaded file stops at 800 → browser-synthesised bold (fatter, uneven Arabic joins).
**Fix shape:** pick one — request the 900 range, or replace 900 with 800 everywhere. Needs D-5.

### R8 — Cascade debt and token duplication · **S2** · read

- `!important`: 681 declarations (`neon` 389, `lumen` 292) out of 698 in the project.
- 40 of 218 `:root` tokens are re-declared in `neon`/`lumen`; the file that documents them (`tokens.css`) is not the file that wins.
- Several semantic aliases are **dead** (`--color-panel`, `--color-border`, `--color-rail`, `--color-felt`, `--color-seat`: 0 consumers); one (`--color-action` = green) contradicts the gold primary actually on screen.
- `--dur-3` has 0 consumers.

**Impact:** any token "fix" applied in `tokens.css` will silently do nothing. Phase 2 must add **new** tokens and new rules, never edit the old declarations first.
**Fix shape:** declare the new semantic layer in one new file loaded last, migrate consumers, then delete the dead aliases and the duplicated ramps in a separate, testable step.

### R9 — One mutable palette object shared by three board instances · **S2** · read

`Board.PAL` is a static object; `board-art.js` mutates it in place (`p.main = j.main` …). `app.js` creates up to three `Board` instances (game, style preview `#style-preview`, recap snapshot). All share the same static palette.
**Impact:** any per-theme or per-player colour work must be instance-scoped or it will leak into the recap image and the style preview; a future "two boards visible at once" feature would be wrong by construction.
**Fix shape:** make palette resolution a per-instance function (`board.palette`) fed from `LudoPalette`, keep the static as a legacy fallback.

### R10 — Tests pin the legacy palette, not the rendered one · **S2** · read

`test/catalog.test.js` asserts `tokens.css` contains `--red: #ff2f9e` etc. **and** that `palette.js` contains the same NEON strings. The colours actually on screen are `JEWEL` (`#E8355B` …), which the suite never pins. This is a real coverage hole: a JEWEL regression would pass all 8 suites.
**Impact:** false confidence in exactly the area Phase 1A consolidated.
**Fix shape:** assert both sets explicitly (`pawns('jewel')` values and the wiring), and (better) assert that `board-art.js` overwrites `Board.PAL` with the jewel set.

### R11 — No automated visual regression · **S3** · method note

Phase 1A proved "no visual change" with a noise floor (two captures of the same code differ more than before-vs-after, because of `Math.random` particles, dice motion and WebGL). That is sound for a no-change phase, but it cannot detect a *real* 2px regression inside the noise band.
**Fix shape:** deterministic mode for screenshots (fixed RNG seed, freeze dice/motion, disable `p3d`) plus a small per-region diff; or accept the noise floor as the standard and document it.

### R12 — Duplicate timing constant · **S3** · read

`STEP = 190` exists in `board.js` and in `pawns3d.js` with a comment that they must match. A design/motion pass cannot change one without the other.
**Fix shape:** export it once (from `board.js` or a shared module) and import it in `pawns3d.js`. This is a rules constant, not a token.

---

## 2. Unresolved decisions (need an explicit answer before Phase 2 code)

| ID | Decision | Options | Recommendation | Consequence if wrong |
|---|---|---|---|---|
| **D-1** | Which player palette is canonical? | (a) `JEWEL` canonical, `NEON` legacy; (b) `NEON` canonical and re-skin; (c) keep both forever | **(a)** — it is what ships on screen; keep `NEON` only while `tokens.css`/tests reference it | picking (b) means a full visual regress of every screenshot and the 3D pawn colours |
| **D-2** | Is the 2.5D look "drawn only"? | (a) drawn geometry only (current); (b) allow a fixed camera tilt / perspective on the table; (c) true 3D board | **(a)** — it is the identity, it is cheap, and it keeps SVG hit-testing + accessibility | (b/c) invalidates `viewBox`, token coordinates, pawn hit targets and the WebGL overlay's alignment |
| **D-3** | What is "primary action" colour? | (a) gold everywhere, green = system state only; (b) green primary (as `--color-action` implies), gold decorative | **(a)**, then delete the contradictory aliases | (b) re-paints the CTA and roll button and breaks the "one brass object" rule |
| **D-4** | Where does board squareness live? | (a) `aspect-ratio` on the frame + `min()` one-liner; (b) JS sets a pixel square on resize; (c) accept the 1.5% error | **(a)** with a measured invariant and a p3d canvas sized to the SVG content box | (c) leaves pawn/3D drift, the exact class of bug Phase 0 found at 2560 |
| **D-5** | Typography weights | (a) request 900, use 900; (b) drop to 800 everywhere | **(b)** — fewer bytes, one display weight, no synthesis | (a) adds a font file and keeps two "heaviest" weights |
| **D-6** | Token naming | (a) keep existing names, add only what is missing; (b) introduce a `--ds-*` namespace that mirrors everything | **(a)** — a parallel namespace doubles maintenance while both layers exist | (b) creates two names per concept and a new duplication problem |
| **D-7** | Layer ownership | (a) fix bands + `--z-*` tokens in one file; (b) leave the 26 scattered declarations | **(a)** | (b) every new overlay keeps guessing a number (7001, 7300…) |
| **D-8** | 768×1024 dock overflow | (a) shrink the dock at 900–1024 portrait; (b) let the screen scroll; (c) shrink the board | **(c) or (a)** — the board has 728px on a 1024 screen and can give back 38px without becoming small | (b) breaks the "no scroll on the game screen" gate |
| **D-9** | Breakpoints | (a) keep 26 ad-hoc media queries; (b) four archetypes with 3 shared breakpoints (560h, 660/900w, 1180×620) | **(b)**, migrated one component at a time | (a) every new component invents a fifth behaviour |
| **D-10** | Dead tokens & duplicate files | (a) delete `--color-*` dead aliases and eventually `neon.css`/`tournament.css`; (b) leave them | **(a)** after D-3, in a separate commit with a visual diff | (b) the cascade stays un-auditable |

---

## 3. What Phase 1B deliberately did not do

- No CSS, JS, HTML, server or test file was modified. The only new files are documents in `docs/design-system/`.
- No defect above was fixed, including the two found during verification (R2 re-confirmation, R6 new).
- No WIP file was deleted or replaced; no commit or push.
- Phase 2 has not started; the token/component recommendations are proposals pending D-1…D-10.

---

## 4. Suggested order once approved

1. **D-1, D-3, D-4, D-8** (they change what other work depends on).
2. R1 (one-line cache fix, independent, immediately testable offline).
3. R3 + D-4 (square invariant) — unblocks 3D alignment and every later layout change.
4. R2/D-8, R4, R5 (layout + accessibility at the broken sizes).
5. R6 (drawer), R7/D-5, R9, R10 (quality + test integrity).
6. R8/D-6/D-7/D-9/D-10 (cascade consolidation) — last, with full visual diff, because it touches every file.
