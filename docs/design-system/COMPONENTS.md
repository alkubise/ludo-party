# Component Specifications — Premium 2.5D Civic Atelier

**Version:** 1.0 (Phase 1B) · **Date:** 2026-12-04 · **App:** `7.9.6`
**Companion:** [`DESIGN_SYSTEM_SPEC.md`](./DESIGN_SYSTEM_SPEC.md) (tokens referenced as `--token`)

Each component below states **dimensions** (code value → measured result where a live measurement exists), **hierarchy**, **spacing**, **states**, **responsive behaviour**, **ownership** (which file wins today) and **constraints**. No requirement here is implemented yet; this is the contract Phase 2 must satisfy.

Measurement basis: a fresh Chromium session at `127.0.0.1:3111`, four-player game (`V693Z`), viewports 390×844, 844×390, 768×1024, 1366×768, 1920×1080. Full evidence in `VERIFICATION.md`.

---

## 1. Main Menu

**Purpose:** one composition that says "tournament table" before a word is read: wordmark, podium with pawns, one gold primary action, two secondary entries, three destination tiles.

**Anatomy (top → bottom, RTL):**

| Region | Content | Notes |
|---|---|---|
| Top bar `.menu-top` | player card (avatar, name, level, XP), coins, gems, rewards button | 1306×172.5 at 1366 |
| Stage `.menu-stage` | grid: `hero | actions`, side nav row underneath | 1060×559.4 at 1366 |
| Hero `.menu-hero` | podium (3D-ish base + 4 hero pawns + die) | 384×290.9 at 1366; `min(74vw,340px,38vh)` width at portrait, `min(40vw,460px,50vh)` ≥1100, `min(46vw,560px,52vh)` ≥1600 |
| Primary `.party-play` | die icon + "العب الآن" + arrow | 520×75 at 1366, radius 18 |
| Secondary `.pp-sub` ×2 | "الغرف" / "اللعب مع الأصدقاء" | 107×46.1 each at 1366 |
| Side nav `.menu-side` | 3 tiles (المتجر/المهام/المكافآت) | 214.7×48 each, side by side |
| Tiles `.mcard` | 4 mode cards on the mode screen | radius 20, level-4 shadow |

**Hierarchy:** wordmark (3xl) → CTA (30px/800) → podium art → secondary labels (13.7px/900) → side nav (14.7px/900). Exactly one element may use the brass CTA ramp.

**Spacing:** stage gap `clamp(8px,1.7vh,20px)`; actions gap 10; side gap 8; column gap `clamp(28px,5vw,88px)` ≥1100, `clamp(56px,6vw,104px)` ≥1600.

**States**

| Element | Rest | Hover | Pressed | Focus | Disabled |
|---|---|---|---|---|---|
| CTA | brass ramp + 18px radius + `0 6px 0 #7C5A1B` | border darkens, no lift | `translateY(3px)`, ledge `0 3px 0` | 3px gold outline | not used |
| Secondary | navy gradient + brass hairline | hairline 65%, label `--gold-0` | `translateY(2px)` | outline | not used |
| Side tile | navy, level-2 shadow | hairline 55% | — | outline | not used |
| Mode card | navy gradient, gold hairline 24% | hairline 50% | — | outline | locked cards dim |

**Responsive**

| Breakpoint | Composition |
|---|---|
| ≥1600 | stage max 1220; podium `min(46vw,560px,52vh)`; CTA 520×88, label `clamp(26px,1.7vw,32px)` |
| 1100–1599 | two columns: `hero | actions`, side nav spans below; stage 1060 |
| 901–1099 | one column, max 560, hero above actions |
| ≤900 or h≤620 | hero hidden on the mode screen only; menu keeps hero, logo hidden |
| Landscape h≤560 & ratio ≥3/2 | `hero | actions` with hero 220 column, stage max 720, CTA 54 tall |
| Portrait 390 | full stack: hero → CTA → 2 secondary → 3 side tiles, stage 366 wide |

**Ownership:** `lumen.css` wins `.menu-stage`, `.menu-hero`, `.party-play`, `.pp-sub`, `.side-btn`, `.podium`; `party.css` supplies the base grid; `menu.css`/`screens.css` supply earlier layers.
**Constraints:** no second gold element on this screen; the wordmark gradient is the only text-clip gradient allowed; the logo crown must not be hue-rotated (a past regression fixed in `lumen.css`).

---

## 2. Player Pod

**Purpose:** a persistent, colour-keyed identity card for one of four seats, anchored to that seat's corner of the table.

**Anatomy `.chip`:** 4px seat stripe (inline-start) → avatar with progress ring → name + state + pips → crown (turn) / offline badge / empty dash.

**Dimensions (measured)**

| Viewport | Chip | Avatar well | Avatar | Radius | Name | State | Pips |
|---|---|---|---|---|---|---|---|
| 1920 / 1366 / 768 | 204×54 | 40 | 32 (15px glyph) | 14 | .82rem/800 | .64rem | 14×5, r3 |
| 390×844 (2×2 grid) | 182×46 | 26 | 22 | 14 | .64rem | hidden | hidden |
| 844×390 (overlay) | 168×76 | 32 | 26 | 14 | .62rem | hidden | hidden |

Base rules before lumen: `min-height 62`, padding `7px 10px 7px 8px`, gap 9, `border-inline-start:5px`, max-width 210. Lumen: min-height 54, padding `7px 11px 7px 9px`, radius 14, chip glow replaced by a 3px inner stripe.

**Hierarchy:** seat colour stripe → avatar → name (display face) → state → pips. The stripe is the only always-visible colour cue; the name is the only always-visible text.

**States**

| State | Contract |
|---|---|
| turn (`.active`) | `translateY(-2px)`, 1px seat ring + 24px seat-tinted shadow, crown visible, pips lit for remaining pawns |
| self (`.me`) | name gets a gold marker, border `--text-gold` |
| empty (`.chip.empty`) | dashed `--line`, `--surface-soft`, 65% opacity, hidden entirely in landscape overlay mode |
| offline (`.off`) | 62% opacity + wifi-off glyph |
| left (`.gone`) | 40% opacity, name line-through |
| winner | crown persists after the turn ends |

**Responsive:** desktop/tablet = four pods in stage corners (`data-corner` tl/tr/br/bl); landscape ≤560h = absolutely positioned overlay (z 8, max-width 46%, pointer-events none except the chip); portrait ≤900 = 2×2 CSS grid above the table, pods static.
**Ownership:** `party.css` (base + overlay + portrait) then `lumen.css` (final chip skin).
**Constraints:** the chip's `--c` is set from `Board.PAL` — never from a second colour table; the ring must stay a progress ring, not become a decoration.

---

## 3. Ludo Board

**Purpose:** the hero surface. One SVG table plus an optional pawn-only WebGL overlay that shares its exact box.

**Anatomy:** `.board-wrap` (grid area `board`) → `.board-frame` (brass frame, padding `clamp(4px,.55vw,7px)`) → `svg#board` (`viewBox 0 0 150 150`), layers `table-layer → court-layer → foot-layer → dest-layer → tok-layer → fx-layer`; `canvas.p3d-canvas` absolute, z 1.

**Geometry:** 15×15 grid, **1 cell = 10 units**, 52 track cells, 4×5 home lanes, 4 citadels at the corners, centre seal at `75,75`. Rotation: `k` quarter turns so the local player sits bottom-left (`rotate(-angle)` on tokens to keep them upright).

**Dimensions (measured)**

| Viewport | Frame | SVG box | Cell | Pawn footprint | Pawn hit circle |
|---|---|---|---|---|---|
| 1920×1080 | 920×906.5 | 906×892.5 (rotated 90° → 892.5×906) | 59.5–60.4 | 41.7×52.4 | 111.9 dia |
| 1366×768 | 590×594.5 | 580.5×576 | 38.4–38.7 | 26.9×33.8 | 72.2 |
| 768×1024 | 737×737 | 728.6×728.6 | 48.6 | 34.0×42.8 | 91.5 |
| 390×844 | 374×374 | 366×366 | 24.4 | 17.1×21.5 | 45.9 |
| 844×390 | 318×319 | 309.7×308.7 | 20.6 | 14.4×18.1 | **38.8 (below 44)** |

**Hierarchy:** court field → rail → citadels → track → lanes → centre seal → pawns → effects. Pawns are always the topmost SVG layer below effects.

**States**

| State | Contract |
|---|---|
| idle | static, no motion; only the legal-move cues animate |
| local turn | board does not change colour; only pawns and pods signal turn |
| legal token | dashed ring visible, 5s spin, 0.75s bounce, `role=button`, `tabindex=0`, `aria-label` |
| focus-visible | 3px `#FFE6A7` outline, 4px offset, radius 10 |
| moving | 190ms per cell, squash/stretch hop, contact patch follows |
| capture | burst ring + 8 sparks + hit-shake on the victim |
| finished | pawn parks in the centre with a 0.42-unit lateral offset per index |
| theme change | field wash only; geometry, tile positions and colours of seats unchanged |

**Accessibility:** `svg#board` is `role="group"`, `tabindex="0"`, labelled; every legal pawn and destination is individually focusable. Any re-render must preserve these attributes (they are added in `board.js`, not the markup).
**Responsive:** see §10 of the spec. The square is *declared* (`aspect-ratio:1`) but **not guaranteed** — the measured box is 1.5% wider than tall at 1920 and 1920/1366 differ (`R3`).
**Ownership:** geometry `shared/ludo.js`; paint `board-art.js`; interaction/motion `board.js`; box and frame `party.css` + `lumen.css`; `p3d-canvas` `style.css`.
**Constraints:** never change `viewBox`, cell size, track order or `STEP` in a visual phase.

---

## 4. Home Base (Citadel)

**Purpose:** the seat's home fortress and the four parking sockets for its pawns.

**Dimensions:** 58.3 units square (~5.83 cells) at each board corner; four sockets at `BASE_SPOTS` with r 6.3 (shadow), 6.2 (white .66), 6.2 (seat ring .6), 5.05 (brass .3); seat badge r 2.7 + r 1.35; five nested plates at 58.3/57.8/55.2/52.6/49.8 with radii 5.6/5.2/4.4/3.6/3.

**Hierarchy:** seat colour body → pale enamel panel → brass rule → sockets → crest badge. The panel must stay pale: pawns are the darkest thing in the citadel.

**States**

| State | Contract |
|---|---|
| turn | `basePulse` 1.1s (opacity .68 ↔ 1) on `.base-bg` |
| empty | `.base.empty` → 35% opacity |
| has pawns | full opacity, no badge change |
| legal move from base | pawns carry the ring; the citadel itself does not glow |

**Responsive:** scales with the board only; no breakpoint-specific rules. Minimum socket diameter at the smallest board is 12.8 units ≈ 26px, so the **tap target is the pawn's 9.4-unit hit circle**, not the socket.
**Ownership:** `board-art.js citadel()` (paint), `board.js` `.base-bg` (turn/empty states).
**Constraints:** the citadel colour is the seat's, but the surround stays dark-lacquer + brass in the *fallback* renderer; only the Lumen art pass may flood it with enamel. Do not "improve" the fallback.

---

## 5. Track Cell

**Purpose:** one step of the shared 52-cell circuit; the smallest unit the player reads at a glance.

**Dimensions:** cell 10 units; tile face inset `0.45` → 9.1 units with radius 1.6; top light 8.1×2.9; engraving at `y+8.6`. Measured cell size: 59.5px (1920), 48.6px (768), 38.4px (1366), 24.4px (390), **20.6px (844×390)**.

**Hierarchy:** pale stone → engraved edge → (start cell only) seat colour + direction arrow → pawns above.

**States:** empty tile · start cell (seat colour, arrow) · safe cell (gold star) · occupied (1–2 pawns stacked, second offset) · legal destination (ghost ring in `dest-layer`) · capture flash.

**Responsive:** pure scale. At 20.6px per cell the 0.35-unit stroke is 0.72px — visually hairline; this is acceptable for texture but **not** for information, which is why safe cells use a filled star rather than a stroke.
**Ownership:** `board-art.js tile()`; geometry `shared/ludo.js TRACK`.
**Constraints:** tile inset and gutter (0.9 units total) are frozen; a wider tile would collide with pawn art.

---

## 6. Safe Cell

**Purpose:** communicate immunity from capture without a legend.

**Rule:** the eight cells `START[c]` and `(START[c]+8) % 52` — i.e. every seat's start cell plus the star eight steps after it. `shared/ludo.js SAFE`. Capture logic reads the same set, so the mark can never lie.

**Visual:** 10-point star, outer r 3.2, inner r 1.35, `#E3C078` fill with `#8A6420` .25 stroke, on the ordinary pale tile. At 20.6px cells the star is 13.3px wide — still distinguishable because it is a filled silhouette, not an outline.

**States:** safe cells never change state; they are not highlighted for legal moves, and a pawn standing on one shows only the ordinary legal ring.
**Constraints:** the star is the only icon allowed on a track cell; do not add a second glyph, badge or count.

---

## 7. Pawn

**Purpose:** the player's agent on the table — the object that must be identifiable at 14px and satisfying at 111px.

**Anatomy (all silhouettes share it):** contact patch → dark undercut → faceted body → faceted head → brass rim → owner band + 2 owner pips → selection ring → invisible hit circle.

**Dimensions:** footprint 7 units wide × 8.8 tall (0.7 × 0.88 cell); selection ring r 6 (1.1 stroke, dash 2.1 1.6); hit circle **r 9.4** (18.8 units diameter). Measured: 45.9px hit on 390 portrait, **38.8px on 844×390**, 72.2px on 1366, 91.5px on 768, 111.9px on 1920.

**Hierarchy:** owner band and pips (identity) > silhouette (character) > finish (cosmetic). A gold or chrome finish must never erase the band — this is enforced in `pawnMarkup`.

**States**

| State | Contract |
|---|---|
| idle | static, upright, contact patch visible |
| legal | ring visible + spin, bounce, pointer, focusable, `aria-label` with seat + index |
| selected | same as legal plus the destination ghosts appear |
| moving | hop per cell (190ms), squash .88–1.12, contact patch follows, −5.2px apex |
| captured | burst ring scale .4→3.6, 8 sparks, victim shake 0.26s |
| finished | parks at radius 1.0 from centre with 0.42-unit offset per index |
| echo ghost | 62% opacity silhouette with dashed frame, no interaction |
| WebGL on | SVG `.hop`/`.ground` hidden, `p3d-canvas` renders the same model; falls back silently without WebGL |

**Responsive:** pawns scale with the board only. At the smallest board the hit target drops below `--tap-min` (R4) — the fix belongs to Phase 2 (enlarge the hit circle or the board floor), not to a new art pass.
**Ownership:** `board.js` (`PAWN_SHELL`, `PAWN_ART`, `makeToken`), `pawns3d.js` + `board3d.js` (mesh), palette from `palette.js`.
**Constraints:** 4 pawns per seat, 16 total; silhouettes come from the catalog, never from ad-hoc art; the shell parts are parametric and must stay shared.

---

## 8. Dice

**Purpose:** the only random object; it must read as a physical ivory die and as a button.

**Anatomy:** `.dice` button → `.tilt` (perspective) → `.cube` (6 faces) → `.face` with pip grid; `.dice-well` cloth pocket; `#dice-announce` live region.

**Dimensions (measured / coded)**

| Context | Well | Cube | Face radius | Border |
|---|---|---|---|---|
| Desktop / tablet | 64 | 52 | 12 | 1px `#B99A55` |
| 1366/1920 measured | 62 | 51.5 (rotated bbox) | 12 | — |
| Compact (≤1179) | 48 | 38 | 12 | — |
| Portrait ≤660 | 48 | 38 | 12 | — |
| Landscape ≤560 | 46 | 36–40 | 12 | — |
| ≤360 width | 60 | 42 | 12 | — |

**Colours:** face `#FFFDF4` (fallback `--dice-face`), pip `#22304B` (`--dice-pip`), edge `#B99A55`; a skin may overwrite both variables from the catalog, but the die must remain fully opaque (asserted by `catalog.test.js`).

**States**

| State | Contract |
|---|---|
| idle | faint bob (`diceIdle`), shadow fixed |
| my turn (`.mine`) | gold drop-shadow 14px, tap enabled |
| rolling | 3D rotation to the rolled face, 380–620ms, no layout shift |
| result | face settles, `#dice-announce` speaks the value (`aria-live=polite`) |
| not my turn | no glow, tap is inert |
| reduced motion | rotation collapses to an instant face change via the global `.01ms` rule |

**Responsive:** the well is the first thing hidden on portrait (`display:none`) so the cube can share a row with status and roll.
**Ownership:** `.dice` base `screens.css`/`style.css`, final skin `lumen.css`, variables set in `app.js`.
**Constraints:** never make the die translucent; never animate layout around it; never remove the live announcement.

---

## 9. Roll Button

**Purpose:** the single verb of a turn.

**Dimensions (measured):** 148×50 desktop; 104×50 tablet 768; 299×38 portrait 390; 72.7×50 landscape 844×390. Coded: `min-width clamp(148px,20vw,260px)`, `min-height 52`, radius 12 (lumen) / pill (party), border 0 + `0 4px 0 #8A6420` ledge, label 800 with `.04em` tracking.

**Hierarchy:** label > die icon > ledge. No secondary text inside the button.

**States**

| State | Contract |
|---|---|
| ready | brass ramp, black-brown label, 4px ledge, 10px ambient shadow |
| pressed | `translateY(2px)`, ledge 2px, no colour change |
| disabled (not your turn) | 45% opacity, ledge removed, `disabled`, no pointer |
| focus-visible | 3px gold outline |
| reduced motion | no transform beyond the press |

**Responsive:** full width of its column in portrait; fixed narrow pill in landscape; min 38px height in portrait (below `--tap-min`, R4).
**Ownership:** `party.css` base, `lumen.css` final.
**Constraints:** exactly one roll button exists; the dice is an alternate trigger, not a second button.

---

## 10. Turn Status

**Purpose:** one line that answers "whose turn, and what do I do".

**Dimensions:** 92×19.5 at 1366; `max-width 30ch` desktop, 26vw at 1024-class, none in portrait; font `.62rem`–`.82rem`, `line-height 1.15–1.25`, colour `--text-gold` (`#F2DDA8`) with `.mine` at `#FFF1C9`.

**Hierarchy:** single sentence, no icons, no badges. It may name the player and the required action.

**States:** my turn ("دورك! ارمِ النرد") · other player's turn · blocked/no legal move · waiting for connection. All announced through `aria-live="polite"`.
**Responsive:** hidden in landscape overlay and in portrait dock rows where space is contested (the roll label carries the action instead).
**Ownership:** `style.css` base, `lumen.css` colour, `party.css` responsive hiding.

---

## 11. Top HUD (`.game-bar`)

**Purpose:** room identity and escape hatches, never competing with the board.

**Dimensions:** measured 1350×53 at 1366 (1904×53 at 1920, 374×53 at 390, 620×53 at 768). Grid `auto | 1fr | auto`, padding `5px 8px`, gap 10, radius `0 0 14px 14px` (lumen) with only a bottom brass hairline.

**Anatomy:** logo chip (die + wordmark, hidden ≤980/portrait/≤460) · room code pill (copy) + player count + optional room title · four icon buttons (chat, sound, settings, exit).

**Spacing:** code pill `min-height 34`, radius 999, brass hairline .3; icon buttons 44 (reference) → 34 measured at narrow widths, radius 9–10.

**States:** code copied (tooltip/check), count 0/4…4/4, chat badge, sound on/off, connection banner (layer 7700), offline shell shift (`--off:32px`).
**Responsive:** three columns always; on ≤460 the logo and the count label disappear, leaving code + icons.
**Ownership:** `party.css` base, `lumen.css` skin, `screens.css` icons.
**Constraints:** no new control may enter the bar without removing one; the bar never scrolls.

---

## 12. Bottom Action Dock

**Purpose:** the control tray: tools on one side, the turn loop in the middle, chat/emoji on the other.

**Anatomy:** `.dock` grid `tool | dice+status+roll | chat` → `.dock-side` ×2, `.dock-mid` (well, dice, status, roll), `.emoji-panel` (absolute, z 60).

**Dimensions (measured)**

| Viewport | Dock | Layout | Dice | Roll |
|---|---|---|---|---|
| 1920 | 708.6×90.5 @y981.5 | one row, gap 18 | 62 | 148×50 |
| 1366 | 590×90.5 @y669.5 | one row | 62 | 148×50 |
| 768×1024 | 737×136 @y926 | one row, tools collapsed to icons | 62 | 104×50 |
| 390×844 | 374×164 @y609.5 | 3 rows (tools / dice+status+roll / chat+emoji) | 48 | 299×38 |
| 844×390 | 150×247 @x686 | vertical column beside the table | 44 | 72.7×50 |

Coded: radius 18 (lumen) / 22 (party), border 1px brass .28, padding `8px 10px`, shadow level 3 + inset top light, `backdrop-filter: blur(8px)`.

**Hierarchy:** roll (brass) > dice (ivory) > status (brass text) > tool icons (ghost) > chat/emoji (ghost). The tray must never contain two brass objects.

**States:** default · emoji panel open (tray above, z 60) · chat badge · gift hidden · tools collapsed (icons only, labels removed) · scroll-safe positioning.
**Responsive:** portrait restructures with `grid-template-areas: "dice status" "dice roll"`; landscape turns the tray into a column and hides the status; ≤400 height shrinks padding to 4px and icons to 34.
**Ownership:** `party.css` (grid + responsive), `lumen.css` (skin), `screens.css` (emoji panel).
**Constraints:** the roll button and dice must stay in the same visual group; the tray must never overlap the board (portrait and landscape are the two implementations of that rule).

---

## 13. Secondary Drawer (chat / emoji / sheets)

**Purpose:** hold conversation and secondary tools without stealing the table.

**Desktop column `#chat-dock`:** 292×1007 at 1920 (fills the stage height), radius 20, header 30px icon button, list `gap 8`, input 40px pill, send 38px circle. Visible only at `min-width:1180px and min-height:620px`; hidden otherwise. Layer 45.

**Mobile bottom sheet `#chat-sheet-mobile`:** fixed, layer 7000, scrim 6999, radius top, handle 46×5, header 55 with two tabs and a close button, content panel with privacy note, list, input 44 + send 44×44.
**Sheets/modals:** layer 7200, radius 18, level-4 shadow, `backdrop-filter: blur(4px)`.

**Measured defect (390×844, four-player game):** the sheet renders 390×104 (`y 740–844`) while its `.chat-row` ends at **874.7** and the input at **864.7** — the composer sits **20.7px below the viewport**, and `.chat-sheet-content` collapses to **0px** height, so header and composer overlap the list area. This is a real overflow bug in the drawer (recorded as R6); it was not caused by Phase 1A and is not fixed here.

**States:** closed · open (scrim + sheet) · tab switching (chat/emoji) · unread badge · chat disabled by host setting · offline notice ("chatOff") · keyboard-open (composer must remain visible — currently violated).
**Responsive:** desktop column ↔ mobile sheet is a hard switch at 1180×620; no intermediate form exists.
**Ownership:** `party.css` `#chat-dock`, `screens.css` sheet/modals, `neon.css` owns `#chat-dock` chrome in places (lumen does not).
**Constraints:** the scrim must stay *outside* the dialog (implemented) so a backdrop tap dismisses; focus must return to the trigger.

---

## 14. Room & Lobby Controls

**Purpose:** create/join a room, seat four players, agree on rules, start.

**Anatomy:** room-code card (code `2rem`, copy, share) · four seat slots · "تخصيص القطع والنرد" · "إضافة روبوت" · turn timer segmented (بدون/15/30/45) · three switches (capture bonus, finish bonus, room chat) · colour picker (4 dots) · primary "ابدأ اللعبة" · "مغادرة".

**Dimensions:** slot radius 14, `--surface-soft` fill, 1px line border; room code `2rem` tabular with gold gradient; segmented buttons radius 10 with the selected one on the brass ramp; primary start uses the same CTA ramp as the menu; colour dots ≥44px (36 on ≤360).

**States**

| Control | States |
|---|---|
| Seat slot | empty (waiting text) · host · bot · ready · offline |
| Add bot | enabled until 4 seats, disabled when full |
| Timer segment | 4 options, one selected via `aria-pressed` |
| Switches | `aria-checked`, on = green fill + handle right |
| Start | disabled until ≥2 players; disabled text explains why ("بانتظار لاعب آخر على الأقل…") |
| Colour dot | selected ring, disabled when taken by another seat |
| Copy / share | copied confirmation / native share fallback |

**Responsive:** lobby body scrolls fully on short screens (asserted: "create-room and waiting-room lists scroll fully on short screens"); the code card stacks above seats on ≤660; the mode screen collapses to one column ≤1100 and hides its hero art ≤980.
**Ownership:** `screens.css` (structure), `tournament.css`/`neon.css` (earlier skins), `lumen.css` (cards, code pill, segments, slots).
**Constraints:** no control may rename or remove a contract `id` (`btn-create-go`, `btn-join-go`, `btn-addbot`, `btn-ready`, `btn-start`, `btn-lobby-leave`, `g-code`, `g-count`); a seat slot count of four is fixed by the rules, not by the layout.

---

## Cross-component rules

1. **One brass object per view.** Menu: CTA. Game: roll. Lobby: start. If two compete, the secondary becomes navy.
2. **Colour never alone** (states, seats, danger).
3. **44px minimum** for every human target — currently violated in three places (R4) and scheduled for Phase 2.
4. **No new `!important`.** Every new rule must win on order and specificity, or the layer plan must change first.
5. **No new fixed pixel dimensions** without a clamp or a token.
6. **Reduced motion is inherited only inside `.game-screen`/`.menu-screen`** — a new top-level overlay must add its own guard.
7. **Accessibility contract to preserve:** `#board` group + focus ring; legal pawns as buttons; `aria-live` for status and dice; `aria-pressed` on toggles; visible focus on every custom field.
