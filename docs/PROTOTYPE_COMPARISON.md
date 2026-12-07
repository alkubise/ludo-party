# Board & HUD Prototype Comparison

**Date:** 2026-12-02
**Prototypes:** `docs/prototypes/board-a-lumen.html`, `board-b-prism.html`, `board-c-verdan.html`,
`hud-a-lumen.html`
**Renders:** `docs/prototypes/shots/board-*-1366.png`, `hud-a-lumen-{1366,844x390,390x844}.png`

All three boards were drawn from the **same geometry source** as the game: a 15 × 15 grid, 52-cell
clockwise track, four 6 × 6 citadels with four token slots each, five-cell home lanes, eight safe
cells and the shared centre. The prototypes differ only in material, palette and surface treatment —
no prototype invents cells that the engine does not have.

---

## 1. What each direction tested

| | **A — Lumen Court** | **B — Prism Arcade** | **C — Verdant Atlas** |
|---|---|---|---|
| World | Ivory crystal court at night | Dark neon arcade | Dark enamel atlas |
| Board ground | Pale stone tiles | Near-black cells with cyan/violet edges | Deep green-black field |
| Citadels | Jewelled frames, pale panels, gold register | Glowing outline frames on black | Brass-framed enamel blocks |
| Rail | Champagne gold with studs | Thin plasma line + cyan bloom | Antique brass with engraved corners |
| Track cells | White, `#D8C4A2` keyline | Dark, 1 px neon keyline | Dark, muted gold keyline |
| Safe cells | Gold star | Cyan diamond | Gold compass star |
| Centre | Gold seal + faceted gem | Holographic prism | Bronze compass rose |
| Type | Warm gold display, white UI | Cyan/violet glow type | Brass serif-ish display |
| Risk | Low; high contrast | High bloom, low cell contrast | Elegant but low contrast at small size |

Each board was judged at **1366 × 768** (desktop) and **844 × 390** (phone landscape, board A only for
the extra sizes). The HUD prototype (A) was rendered at 1366×768, 844×390 and 390×844 to test the
four-card + dice + dock composition in all three aspect families.

---

## 2. Observed results

### A — Lumen Court
**Strengths**
- The 52-cell track is readable at a glance: white tiles, warm keyline, clear start arrows.
- Jewel seats separate from each other and from the gold UI; the board stays the brightest object.
- Citadel panels give each seat a large area of identity without putting decoration on the track.
- At phone size the pale board holds its edges down to 310 px; no cell merges with its neighbour.
- The dark aurora shell makes the ivory board pop without adding a glow behind it.

**Weaknesses**
- At 1366×768 the board still shares height with the dock and cards; it does not reach the 90 %
  competitor composition on its own (measured 74.2 %, see benchmark G1).
- Pale citadel panels can look empty at 1920 until pawns fill them; the seat stud and gold register
  are doing most of the detail work.
- The hero/menu still life is simpler than a full illustrated key art.

### B — Prism Arcade
**Strengths**
- The most "game-like" thumbnail: strong cyan/magenta signature, glowing rail, dark cells.
- Dice and pawns read as luminous objects; the centre prism is a memorable brand shape.

**Weaknesses**
- Cell boundaries depend on thin neon keylines; at 844×390 the track and the empty field start to
  merge, and dark cells make the 52-cell path harder to count.
- Four player colours compete with two accent hues (cyan + violet), so "whose seat is this?" takes
  longer than in A.
- Bloom behind the rail reduces the apparent board edge — the board looks smaller than it is.

### C — Verdant Atlas
**Strengths**
- The most "premium table" of the three: brass, deep enamel, compass rose, engraved corners.
- Excellent for a portrait marketing still or a collector's board skin.

**Weaknesses**
- Lowest contrast of the three on a phone; muted gold on dark green loses the safe stars and the home
  lane chevrons at small sizes.
- The palette is one temperature, so the four seats rely almost entirely on hue.
- It reads closer to a premium chess set than a fast party game; the tone fights the social/lively
  product.

### HUD prototype (A)
- 1366: four cards pinned to the corners of the board column, dice and roll in a single dock under the
  board; no overlap.
- 844×390: cards become a left rail, dock a right rail; board keeps the centre. The first render
  exposed that the dice must shrink below 48 px and that the status line needs to stay visible.
- 390×844: four cards in two rows above the board, dock below. The first render exposed the exact
  failure later fixed in the real app: dice and status sharing one row without enough width.

---

## 3. Scores

Scale 1–5; weighted for a playable phone-first Ludo product.

| Criterion | Weight | A Lumen | B Prism | C Verdan |
|---|---|---|---|---|
| Cell/pawn readability at 390 px | 30 % | **5** | 3 | 2 |
| Four-seat distinguishability | 20 % | **5** | 3 | 4 |
| Originality vs the three references | 15 % | 4 | **5** | 4 |
| Board-first composition potential | 15 % | **4** | 4 | 4 |
| Consistency with existing UI/3D pawns | 10 % | **5** | 4 | 3 |
| Implementation risk | 10 % | **5** | 2 | 3 |
| **Weighted** | | **4.75** | **3.45** | **3.05** |

A wins on the criteria that decide whether the game is playable on a phone; B wins only originality.
C is the most atmospheric still and the least usable board.

---

## 4. Decision

**Selected: A — Lumen Court (بلاط الضياء).**

Reasons, in order:

1. It is the only direction where the 52-cell track, eight safe stars and four home lanes remain
   countable at the smallest tested width without zooming.
2. It gives each seat a jewel identity that is not the UI accent, fixing the old "yellow renders
   violet" confusion and the cyan-on-cyan HUD.
3. It can be implemented as a paint override over the existing board controller, so no gameplay
   geometry, hit target or animation changes.
4. Gold-on-ivory is a material story distinct from Ludo King's damask + white board, Ludo Club's
   felt + starburst and Yalla's underwater teal; it borrows no competitor asset.

**Rejected:** B for contrast and accent competition; C for small-size legibility and tone.

B and C remain in `docs/prototypes/` as evidence of the exploration and are not shipped.

---

## 5. What was carried into the build

- A's board paint: gold rail, ivory tiles, jewelled citadels, star safe cells, chevron lanes, gold
  centre seal — `public/js/board-art.js`.
- A's HUD tokens and layout rules: chip-as-identity-badge, ivory dice, gold roll, dark dock with a gold
  hairline — `public/css/lumen.css`.
- A's palette into the shared `Board.PAL`, 3D pawn materials and chip pips.
- The HUD prototype's mobile lessons: separate dock rows on portrait, compressed rail on landscape.

Not carried: prototype-only labels, measurement rulers, and the standalone prototype CSS (the shipped
layer is written against the real DOM, not the simplified prototype DOM).
