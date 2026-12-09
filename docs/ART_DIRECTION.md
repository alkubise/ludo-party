# Art Direction — Lumen Court (بلاط الضياء)

**Selected:** 2026-12-02, after the three-board prototype review in `docs/PROTOTYPE_COMPARISON.md`.
**Implemented in:** `public/js/board-art.js` (board paint), `public/css/lumen.css` (interface layer),
`public/js/board3d.js` + `public/js/pawns3d.js` (3D pawn palette and light).

---

## 1. The idea in one paragraph

A private Ludo court at night: an **ivory crystal floor** cut into pale stone tiles, ringed by a
**champagne-gold rail**, with four **jewelled citadels** at the corners and a **gold seal** at the
centre. The room around it is **aurora night** — deep navy with slow teal and rose light, never bright
enough to compete with the board. It is a place, not a neon arcade and not a wooden pub table. The
name is Lumen Court because the board is the light source: everything else is reflection.

The direction was chosen because Ludo is a *reading* game. Players scan 52 cells, four home lanes,
eight safe stars and sixteen pawns while talking to friends. A high-key court with saturated jewel
seats gives the strongest separation between "my token", "safe cell", "home lane" and "empty track" at
the smallest size tested (390 px wide). The dark neon and dark enamel prototypes looked more dramatic
in a still, but lost cell edges and pawn silhouettes on a phone.

---

## 2. Material system

### 2.1 Court

| Token | Value | Use |
|---|---|---|
| `--court-0` | `#FFF8E6` | tile face, board ground |
| `--court-1` | `#F4E7C8` | field falloff, panel wash |
| `--court-2` | `#E3C078` | rail mid-tone |
| `--court-3` | `#8A6420` | engraved lines, rail shadow |
| `--court-ink` | `#241C10` | text on light surfaces |

Tiles are drawn as a face, a 2.9-unit top highlight at 42 % white, and a 0.3-unit bottom engrave at
14 % gold. Cells are white with a `#D8C4A2` keyline, so the grid stays legible when the board is
downscaled to 310 px.

### 2.2 Gold

`#FFF6DC → #EFD79A → #D3AD60 → #8A6420`, used as a **gradient with a light top edge and a dark
keyline**. Flat yellow is forbidden. The rail, play button, roll button, room code and active card
trim all use the same four-stop family, which is what makes unrelated screens (menu, lobby, game)
read as one product.

### 2.3 Jewels

| Seat | Main | Dark | Highlight | Pale panel |
|---|---|---|---|---|
| Crimson (red) | `#E8355B` | `#8E1030` | `#FFD3DE` | `#FBE0E6` |
| Emerald (green) | `#12A86B` | `#07603F` | `#CFF6E6` | `#DAF6EA` |
| Amber (yellow) | `#E09407` | `#8A5300` | `#FFE7BC` | `#FDEBCB` |
| Azure (blue) | `#2D6FE8` | `#123A96` | `#D2E2FF` | `#DCE8FF` |

These replace the old set where "yellow" rendered violet and the UI accent was also a player colour.
Now **no seat is the UI accent**, and the four seats are distinguishable by hue *and* by position:
citadel, start cell, lane, finish pocket and player card all agree.

`Board.PAL` is mutated **in place** by the art layer, so the 2D chips, dice glow, 3D pawn materials
and capture effects inherit exactly the same four colours. There is one palette, not an art palette
plus a UI palette.

### 2.4 Shell

`#060B16` ground; `#0E1A2E` panels; two large radial auroras (teal at top-left, rose at bottom-right)
over a 165° navy gradient. Panel gradients run `#142441 → #0A1526`. All glows are ≤ 18 % alpha so
nothing behind the board becomes a second focal point.

### 2.5 Typography

- Display / headings: **Baloo Bhaijaan 2** (Arabic + Latin), weights 700–900.
- Body / UI: **IBM Plex Sans Arabic**, weights 500–700.
- Numerals in player cards and coins: tabular where the font allows.
- Arabic display copy is set with normal letter-spacing; Latin eyebrow text (`LUDO PARTY`) uses wide
  tracking. No outlined competitive display type is copied.

---

## 3. Board construction (art, not geometry)

The renderer is a full repaint of the existing `Board` SVG at the same 150 × 150 viewBox and the same
15 × 15 cell grid. Coordinates come from `shared/ludo.js`:

- 52-cell `TRACK`, clockwise, start indices `red 0 / green 13 / yellow 26 / blue 39`.
- Four 6 × 6 citadel blocks at `BASE_ORIGIN`, each with four 2D slots at `BASE_SPOTS`.
- Five-cell home lanes (`LANES`) with chevrons pointing to the centre.
- Eight safe cells (`SAFE`): each start plus the star eight steps later.
- Centre seal with four colour triangles facing `FIN_DIR`.

Art layers: gold rail → ivory field with grain → citadels (coloured frame, pale panel, gold register,
four white sockets, one gold-keyed seat stud) → track tiles (start cells flooded with the owner's
jewel and a white direction arrow; safe cells gold stars) → home lanes → centre seal with a faceted
gold gem → foot/destination/token/fx groups.

**Nothing in this list changes a move, a hit area, a path or an animation.** The paint pass rebuilds
only the SVG children groups the existing board controller expects (`gTok`, `gDest`, `gFx`, `gFoot`).

### Theme handling

Every board theme keeps the same ivory court and gold rail; `FIELD` only shifts the ground wash
(`classic` ivory, `ocean` cool ivory, `forest` green-tinted ivory, dark themes `neon`, `cyberpunk`,
`space` get a night ground with pale tiles). A player cannot unlock a theme that makes the game harder
to read. This is a deliberate product rule, not an art shortcut.

### 3D pawns

The existing Three.js pawn renderer stays the only pawn renderer over the flat board (`.p3d-on`
hides the SVG hop/ground). The palette was re-pointed to the jewel set; lighting was warmed:
hemisphere `#FFF4DC / #2A2118`, key `#FFF1D0` at 2.35, rim `#FFE4B0`, cool fill `#9FB7FF`, brass
`#D9B45E`, undercut `#14100A`. Pawns are lit like objects on an ivory table, not neon toys.

---

## 4. Interface layer

`lumen.css` is a **final authoring layer** loaded after all existing CSS, not a rewrite of ten
competing stylesheets. It restyles:

- **Game:** gold-framed board with no neon slab, player cards as dark identity badges with the seat
  jewel as a 3 px leading edge and pips, ivory dice with navy pips, a gold roll button with a 6 px
  hard shadow, a compact dark dock with a gold hairline.
- **Menu:** one centred court composition. Crown and wordmark are gold/crimson (the old cyan
  hue-rotate is removed); the pawn podium sits on a brass base; the play button is the gold CTA; the
  three section buttons are a single row of dark gold-edged tabs.
- **Mode / lobby / shop shells:** dark navy surfaces, gold borders, gold primary buttons, rounded
  room code plaque.

The CSS keeps every existing id, class and DOM contract used by `app.js`, `menu.js`, `board.js` and
the socket layer. No behaviour selector was renamed.

---

## 5. Motion

Existing timings are preserved: 190 ms per track step, 520 ms capture, dice tumble and hop arcs,
reduced-motion fallback. New motion is limited to:

- 220 ms chip lift on the active seat,
- 140 ms button press translation (gold buttons drop onto their hard shadow),
- no ambient pulsing behind the board and no looping glow on the menu CTA.

The old screen had a constantly pulsing podium, a shimmering logo and a plasma rail; three competing
loops made the menu feel like a slot machine. The court is still.

---

## 6. Do / do not

**Do**
- Keep the board the brightest object on screen.
- Use jewel hue + position + shape, never hue alone.
- Keep gold a material: light top bevel, saturated middle, dark keyline, hard contact shadow.
- Keep art in `board-art.js` and surface styling in `lumen.css`; extend, do not fork, `shared/ludo.js`.

**Do not**
- Add a wooden board, a mascot, a ribbon banner or a starburst background.
- Add a second accent hue that competes with the four seats.
- Put cards, dice or buttons over the track.
- Recolour a theme so that cells lose their keyline.

---

## 7. Known limits

- The menu hero is a pawn-and-die still life on a brass podium, not a rendered 3D courtyard. It is
  coherent with the court but less illustrative than a dedicated hero render.
- Shop and reward cards inherit the token system but were not individually art-directed or
  re-captured.
- The 1366×768 board remains below the 78 % composition target (see
  `docs/VISUAL_QUALITY_BENCHMARK.md`, gap G1).
