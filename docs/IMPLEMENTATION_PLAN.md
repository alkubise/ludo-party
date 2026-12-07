# Implementation Plan — Lumen Court

**Status:** executed 2026-12-02/03. This file records the plan and the file-level changes actually
made, so the work can be reviewed or repeated without archaeology. No commit or push was performed.

---

## 1. Constraints that shaped the plan

1. **Do not touch gameplay.** `shared/ludo.js` is the geometry and rules source of truth (15×15,
   52-cell track, 5-cell lanes, 8 safe cells, `coord()`, `legalMoves()`), and `public/js/board.js` is
   the 2D controller (taps, animation, capture, finish). Neither may change to serve art.
2. **Do not fork the UI.** The app has a long cascade (`boot`, `tokens`, `style`, `ui`, `menu`,
   `party`, `screens`, `reference`, `neon`). Rewriting it would break selectors used by `app.js`,
   `menu.js` and the server-driven states.
3. **One palette.** Chips, dice glow, 3D pawns and the board must agree. `Board.PAL` is the shared
   object; it is mutated in place by the art layer.
4. **No new assets.** No competitor art, no new font files, no generated bitmap UI. Everything is
   SVG/CSS drawn from the existing tokens.
5. **Keep all working systems**: bots, rooms, chat, gifts, Echo, themes, skins, avatars, install bar,
   translations.

---

## 2. Files

| File | Change | Why |
|---|---|---|
| `public/js/board-art.js` | **new** (243 lines) | Replaces `Board.prototype.draw` after `board.js` loads. Defines gradients, citadels, track, lanes, centre, rail and the token/fx groups. Mutates `Board.PAL` to the jewel set. Exposes `window.LumenArt`. |
| `public/css/lumen.css` | **new** | Final authoring layer: tokens, aurora shell, game bar, court frame, chips, dice, dock, roll button, menu/mode/lobby accents, responsive rules. Loaded after `neon.css`. |
| `public/index.html` | 2 lines | `<link rel="stylesheet" href="/css/lumen.css?v=7.9.6">` after `neon.css`; `<script defer src="/js/board-art.js?v=7.9.6">` after `board.js`. |
| `public/js/board3d.js` | palette + light constants | `PAL`/`DARK` re-pointed to the jewel set; `BRASS3D = 0xd9b45e`, `UNDERCUT3D = 0x14100a`. |
| `public/js/pawns3d.js` | light rig only | Hemisphere `0xfff4dc`/`0x2a2118`, key `0xfff1d0` @ 2.35, rim `0xffe4b0`, fill `0x9fb7ff`. |
| `docs/*.md`, `docs/references/`, `docs/prototypes/`, `docs/mvp-screenshots/` | **new** | Evidence, analysis, benchmark, prototypes, captures. |

**Not modified:** `shared/ludo.js`, `board.js` logic/markup, `server.js`, `shared/` socket handlers,
room/lobby state, bot AI, chat/gifts, service worker behaviour (apart from the versioned shell files
already in the working tree).

---

## 3. Board paint order (inside the existing 150 × 150 SVG)

1. `<defs>`: rail, brass, field, grain, soft filter, one jewel gradient per seat × finish, pale panel,
   centre seal.
2. Table layer (`pointer-events:none`): drop shadow, gold rail, ivory register, field wash + grain,
   four gold rail studs.
3. Court layer: four citadels (frame → pale panel → gold register → seat stud → four sockets).
4. Track: 52 tiles; start cells flooded with the owner jewel + white arrow in the travel direction;
   safe cells gold stars; all other cells white with `#D8C4A2` edge.
5. Home lanes: owner jewel tiles + white chevrons pointing at the centre.
6. Centre: four colour triangles, four finish pockets, gold seal rings + faceted gem.
7. Foot / destination / token / fx groups — the exact group contract `board.js` expects.

Because `board.js` re-runs `draw()` on theme change, the module also maps every theme to an ivory
field variant and repaints on the same call. No board coordinate is recomputed.

---

## 4. Interface changes (CSS only)

### Game
- `.board-wrap` max width raised; gold frame replaces the neon slab and perspective transform.
- `.chip` becomes a dark badge with a 3 px seat edge, avatar ring, 4 pips, optional crown.
- Dice: ivory face, navy pips, gold keyline, soft inset; the roller's skin still recolours the face.
- Roll: gold gradient with a 6 px hard shadow and a 2 px press translation.
- Dock: dark navy with a gold hairline; secondary icons gold-stroked; status in champagne.
- Desktop: `grid-template-rows: minmax(0,1fr) minmax(0,1fr) auto` so the board can use the full height
  above the dock.
- Phone landscape: frame width released from the old 100dvh−126px cap; board beside a compact rail.
- Portrait: dock rebuilt into three explicit rows — tools / dice + status + roll / chat + emoji —
  with a 48 px dice, 44 px tool targets and a full-width roll.

### Menu
- Logo crown and wordmark freed from the old cyan `hue-rotate`; gold + crimson gradients.
- Stage re-composed: one centred column on narrow screens, court art + actions side by side at
  ≥ 1100 px, art left / actions right on short landscape.
- Podium re-materialised: brass base, ivory top, warm glow; cyan filters removed from the hero die.
- Play button: gold CTA with no clipped neon corners; sub-actions dark with gold edges.
- Section tabs: one row of three, gold-edged, no neon corner diamond; icons warmed with a filter.
- XP bar, coin/gem pills and player card follow the gold/jewel tokens.

### Mode / lobby / shop shells
- Dark navy panels, gold borders, gold primary buttons, gold room-code plaque, rounded slots and
  segmented controls. These reuse the same tokens; no per-screen art was drawn.

---

## 5. Responsive matrix

| Family | Rule set | Intent |
|---|---|---|
| Desktop ≥ 981 px, height ≥ 561 | two equal board rows + dock row; board width `min(100%, 100dvh−160px)`, max 920 px; chips ≥ 168 px | board uses height before width |
| Short landscape ≥ 3:2, height ≤ 560 | board `100dvh−72px`, frame 100 %, dock as a right rail, chips shrink to 44 px | full-height board beside controls |
| Portrait ≤ 660 px | board full width; chips in two rows; dock three rows; status visible; 44 px tools | no overlaps, thumb-reachable dock |
| Menu ≥ 1100 px | art + actions columns, tabs beneath | widescreen composition |
| Menu landscape ≤ 560 px height | 220 px art column + 420 px actions column | keep one screen, no scroll |

---

## 6. Risks identified before the work / outcomes

| Risk | Mitigation | Outcome |
|---|---|---|
| Art override breaks token taps or animation groups | Rebuild only the groups `board.js` queries (`gTok`, `gDest`, `gFx`, `gFoot`); never touch geometry | Taps, capture, finish and 3D pawns work in the smoke game; tests pass |
| Palette mutation leaks into unrelated UI | `Board.PAL` is the only shared object mutated; CSS tokens use the same values | Chips, dice, pips, 3D pawns consistent; suite's "one coherent palette" check passes |
| CSS cascade fights neon/reference rules | Single final layer after all stylesheets, `!important` only where `neon.css` already uses it | No duplicated UI; old screens keep their DOM |
| Menu becomes a stack that scrolls on phones | Re-composed stage with explicit rows and a landscape variant; `menu-hero` kept but scaled by `vh` | Fits 390×844, 844×390 and 1366×768 without clipping |
| Board grows and pushes the dock off-screen | Board height bound to `100dvh` minus dock; grid rows made flexible | Dock fully visible at all four sizes |
| Bot dice show non-ivory skins | Accepted: dice follows roller's skin | Documented as a product behaviour, not a defect |

---

## 7. Verification plan (executed)

1. `npm test` — full suite (8 groups): rooms, bots, chat, skins, gifts, catalog, renderer contracts,
   portrait layout assertions. **Final run: exit 0.**
2. Start the real server on `127.0.0.1:3111`, drive a real headless Chrome through menu → mode →
   lobby → game with 3 bots, clear storage between sessions.
3. Read live DOM rectangles for `#board`, `.dock`, `.stage`, `#status`; screenshot at 1920×1080,
   1366×768, 844×390, 390×844.
4. Inspect every capture for clipping, overlap, empty gaps, colour drift and missing layers.
5. Record results and gaps in `docs/VISUAL_QUALITY_BENCHMARK.md` and
   `docs/VISUAL_REDESIGN_REPORT.md`.

Not in scope: production deployment, commit/push, shop/reward screen re-art-direction, new gameplay
features.
