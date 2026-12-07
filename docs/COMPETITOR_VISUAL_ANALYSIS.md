# Competitor Visual Analysis — Ludo Party

**Date:** 2026-12-02
**References:** Yalla Ludo, Ludo Club, Ludo King (Google Play listings + store creatives)
**Collection:** `docs/references/` (raw HTML, full-size downloads, thumbnails, contact sheets, index)

> These are the official store creatives, not captures of a running client. Several are promotional
> composites (mascot + tilted phone + ribbon). Everything below is what is visible in the files in
> `docs/references/`; where a claim cannot be supported by those images it is marked **not observable**.
> No competitor asset is copied or shipped — the collection exists for measurement and critique only.

---

## 0. Evidence base

| Product | Listing | Files | Scale shown on listing |
|---|---|---|---|
| Yalla Ludo – Ludo & Jackaroo | <https://play.google.com/store/apps/details?id=com.yalla.yallagames> | `references/yalla/yalla-01…09.jpg`, `thumbs/`, `sheets/yalla-sheet-01…03.jpg` | 100M+ installs, 4.3★ (1.3M reviews), #6 top grossing board |
| Ludo Club – Fun Dice Game | <https://play.google.com/store/apps/details?id=com.moonfrog.ludo.club> | `references/club/club-01…16.jpg`, `thumbs/`, `sheets/club-sheet-01…03.jpg` | 100M+ installs, 4.3★ (2M reviews) |
| Ludo King® | <https://play.google.com/store/apps/details?id=com.ludo.king> | `references/king/king-01…14.jpg`, `thumbs/`, `sheets/king-sheet-01…03.jpg` | 1B+ installs, 4.0★ (10.3M reviews) |

Measured with a bright-pixel scanline through the board centre (method in
`docs/references/README.md`). Board vertical extent as a share of the image height:

| Reference file | Viewport | Board span | Share of height |
|---|---|---|---|
| `thumbs/king-09.jpg` | 720×405 | y = 18 → 386 | **90.9 %** |
| `thumbs/king-12.jpg` | 720×405 | y = 20 → 384 | **89.9 %** |
| `thumbs/king-08.jpg` | 720×405 | y = 8 → 388 | **93.8 %** |

Ludo King's landscape gameplay keeps the board between **90 % and 94 % of the viewport height**, with
the four player cards in the left and right gutters. That number is the composition target for Ludo
Party's landscape gameplay, and the reason a 65–73 % board reads as "browser game" rather than
"commercial game".

---

## 1. Ludo King — the readability benchmark

**Files inspected:** `king-01`, `king-08`, `king-09`, `king-12`, `king-13`, plus contact sheets 1–3.

### 1.1 Gameplay board (landscape)
- **Layout:** one square board, dead centre; four player cards pinned to the screen corners, two per
  side. Nothing else competes with the board.
- **Screen proportions:** board ≈ 51 % of width and ≈ 91 % of height in a 16:9 frame, so each gutter is
  ≈ 24 % of the width.
- **Board art:** flat, faithful Ludo geometry. Four 6×6 home bases in saturated red (top-left), green
  (top-right), yellow (bottom-right) and blue (bottom-left). The 52-cell track is white with a thin
  grey keyline; start cells and home lanes are flooded with the owner colour and carry a white arrow;
  safe cells carry a star. The centre is four colour triangles converging on a small arrow.
- **Positions:** bases touch the board edge, cells are perfectly square, the board has a narrow
  gold/blue frame and a soft outer shadow.
- **Typography:** rounded heavy sans; names in white with high contrast; tabular numerals.
- **Palette:** primary red/green/yellow/blue, white cells, gold accents, deep blue patterned field.
- **Background:** blue damask/star pattern with a mild vignette, never brighter than the board.
- **Lighting/shadows:** essentially flat board; depth comes from the frame bevel and the cards' drop
  shadows. No glow behind the board.
- **Hierarchy:** board → active player card → dice → everything else.
- **Touch:** the die sits at the board's lower-left edge, large and unambiguous; secondary controls are
  small header icons.
- **Animation:** **not observable** in static creatives.

### 1.2 Player cards
- **Layout:** horizontal pill: circular avatar at the leading edge, two text lines (name, status), a
  currency/level line; a thin coloured ring matches the seat colour.
- **Relative dimensions:** card ≈ 21 % of viewport width; avatar ≈ 40 % of card height.
- **Active state:** gold border + warm glow + lifted card; a small timer ring wraps the avatar.
- **Internal hierarchy:** avatar and name first, coin count second, state text third.
- **Lesson:** the card is a *glanceable identity badge*, not a panel — under 12 characters of name, one
  status line, four progress pips.

### 1.3 Dice
- White cube with deep-navy pips, thick rounded corners, a soft contact shadow, sized close to a board
  cell, placed **over the board's edge** — which buys back vertical space for the board.
- The roll affordance is a separate large button; the die itself is also tappable.

### 1.4 Promotional language (menu, rewards, shop)
- **Header ribbons:** gold gradient ribbons with white display type and a dark outline; the ribbon is
  the strongest brand element across menu, reward and event screens.
- **Composition:** mascot (king character) at 40–55 % of frame height, one tilted phone mockup with
  gameplay inside, one gold ribbon across the bottom with a two-line promise.
- **Shop:** dense grids of square item cards in 3–4 columns, price chips at the card's bottom edge,
  currency pills in the header.
- **Lesson:** one recurring "ribbon + coin + character" grammar makes unrelated screens feel like one
  product. Ludo Party adopts the *grammar* (gold rail, crest, jewel cards), not the artwork.

---

## 2. Ludo Club — the reward and social benchmark

**Files inspected:** `club-01`, `club-03`, `club-08`, `club-12`, plus contact sheets 1–3.

- **Orientation in creatives:** portrait (333×592 and 444×592 crops); the listing sells the phone
  experience, not landscape.
- **Composition:** deep blue starburst background, one large tilted phone, a second smaller card
  (leaderboard, event, puzzle) overlapping it at an angle, an orange-gold ribbon across the bottom.
- **Board inside the mockup:** classic green-felt table, saturated bases, a 3D die with a strong
  specular highlight and coloured bounce.
- **Leaderboard card (`club-08`):** gold ribbon header, rank rows with circular badges, the current
  player's row highlighted with gold fill and a star; large radius (≈ 24 px at 720 px width).
- **Player interaction:** chat and emoji appear as small rounded speech bubbles near the board corner
  plus a bottom input bar — never a full-screen panel during play.
- **Palette:** royal blue ground, gold trim, magenta/red jewels; gold is a *material* (gradient + inner
  highlight), not a flat yellow.
- **Lighting/shadows:** heavy and glossy — strong top-light on dice, soft occlusion under cards, bloom
  on gold. This is the "premium" signal competitors compete on.
- **Typography:** very rounded and heavy; gold-gradient headings with a dark stroke; white body.
- **Animation:** **not observable**.
- **Lesson:** reward surfaces carry the emotional weight; they need a ribbon header, a rank number and
  one highlighted row. Gloss and bloom sell "expensive" more than extra detail does.

---

## 3. Yalla Ludo — the identity and density benchmark

**Files inspected:** `yalla-01`, `yalla-02`, `yalla-05`, `yalla-07`, `yalla-08`, plus contact sheets.

- **Identity:** an aqua underwater world — teal water, light rays, bubbles, a cartoon horse mascot. The
  brand colour is unmistakable at thumbnail size, the strongest thing about it.
- **Shop (`yalla-02`):** a **4-column grid** of square item cards, preview-on-top / price-on-bottom;
  a row of pill tabs above the grid; the currency balance as a header pill. At phone width that is
  ≈ 84 px per card — dense but legible because each card has exactly one image and one price.
- **Gameplay in creatives:** green table, board centred, a rounded dice tray at the bottom, circular
  avatars with level rings in the corners, voice/chat bubbles along the bottom edge.
- **Palette:** cyan/teal dominant, magenta and gold accents, white text with thick outlines.
- **Typography:** heavy display type with outline/shadow on promotional overlays; a simpler sans
  in-game.
- **Composition:** mascot on the left third, phone on the right, gold ribbon along the bottom — almost
  identical to Ludo Club's template, which shows how converged this market is.
- **Animation:** **not observable**.
- **Lesson:** one committed hue plus one mascot beats a neutral "premium" palette; density is fine when
  each card has a single job. Ludo Party therefore commits to one court identity (ivory + jewel + gold
  on aurora night) instead of a neutral dark UI.

---

## 4. Screen-by-screen comparison

Legend: ✓ present in the inspected creatives, — not shown, **n/o** not observable.

| Screen | Yalla Ludo | Ludo Club | Ludo King |
|---|---|---|---|
| Main menu | ✓ mascot + ribbon + stacked play buttons | ✓ mascot + single dominant CTA | ✓ character + gold ribbon + coin header |
| Mode selection | ✓ mode pills / 4 gameplay types | ✓ mode cards | ✓ 2–6 player + tournament entries |
| Matchmaking | — | — | ✓ "search players" sheet |
| Lobby | ✓ voice seats | ✓ invite/room card | ✓ private room + invite |
| Gameplay board | ✓ centred board, bubbles below | ✓ felt table, board centred | ✓ board 90–94 % height, cards in gutters |
| Player cards | ✓ corner avatars + level rings | ✓ corner cards | ✓ four corner cards, gold active state |
| Dice | ✓ rounded tray | ✓ glossy 3D die | ✓ white cube at board edge |
| Tokens | ✓ glossy pawns | ✓ glossy pawns | ✓ classic pawns with colour ring |
| Turn indicator | ✓ ring/timer on avatar | ✓ highlight + timer | ✓ gold card glow + timer ring |
| Player interaction | ✓ voice bubbles, emoji | ✓ chat bubbles near board | ✓ text + voice chat |
| Victory screen | ✓ ribbon + confetti | ✓ podium/confetti | ✓ trophy + ribbon + rewards |
| Shop | ✓ 4-column grid, pill tabs | ✓ item grids, gold ribbons | ✓ dice/board skin grids |
| Rewards | ✓ daily chests, tasks | ✓ puzzle/album, lucky dice | ✓ daily goals, season pass |
| Tournament | — | ✓ Survival Arena events | ✓ 8-player tournament |
| Mobile orientation | portrait creatives | portrait creatives | landscape gameplay |
| Touch targets | dense, icon-heavy | medium | large dice, small header icons |

---

## 5. What each game teaches — and what Ludo Party must not copy

**Take from Ludo King**
1. Board-first composition: the board owns 90 %+ of the short dimension in landscape.
2. Player identity lives in the gutters, never on top of the board.
3. A flat, high-contrast board beats a textured one: cell edges and start arrows readable at a glance,
   decoration confined to the frame.
4. Overlapping the board edge with the die buys back space.

**Take from Ludo Club**
1. Gold must be a material (gradient, inner highlight, dark keyline), not `#FFD700`.
2. Reward surfaces get a ribbon header, a rank and one highlighted row.
3. Chat lives in small bubbles near the board, not a modal.

**Take from Yalla Ludo**
1. Commit to one recognisable world colour instead of a neutral shell.
2. Shop grids work at 4 columns when each card has one image and one price.
3. Mode entry points are pills/cards with an icon, a label and one line of copy.

**Do not copy**
- Any competitor artwork, mascot, ribbon shape, board skin, icon set, font pairing or brand-specific
  layout (Ludo King's damask field and crown mascot, Yalla's underwater horse, Ludo Club's starburst).
- Their exact palette. Ludo Party uses its own jewel set (crimson / emerald / amber / azure) on ivory
  stone inside a champagne rail — a different material story.
- Their game-screen density. Ludo Party keeps four controls in the dock and moves the rest to the
  header.

---

## 6. Gaps this research could not close

- **Animation timing and easing** cannot be measured from store images; Ludo Party keeps its existing
  server-timed 190 ms step, 520 ms capture and reduced-motion fallback.
- **Real HUD behaviour** (timer expiry, auto-move, chat overlays) is visible only in gameplay videos,
  which were not part of this collection.
- **Exact fonts** are unverifiable; only the style (rounded, heavy, high contrast) is documented.
- **Tablet layouts** are not represented in any of the three listings.

These gaps are recorded rather than filled with guesses; the benchmark in
`docs/VISUAL_QUALITY_BENCHMARK.md` only sets requirements that can be checked in the running product.
