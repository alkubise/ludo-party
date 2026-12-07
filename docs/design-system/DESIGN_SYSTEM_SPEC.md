# Premium 2.5D Civic Atelier — Design System Specification

**Version:** 1.0 (Phase 1B) · **Date:** 2026-12-04 · **App version:** `7.9.6` · **HEAD:** `master @ 5db1682`
**Scope:** specification only. No application source, CSS, game rule or multiplayer file was changed for this document.
**Companions:** [`COMPONENTS.md`](./COMPONENTS.md) · [`VERIFICATION.md`](./VERIFICATION.md) · [`CHANGE_INVENTORY.md`](./CHANGE_INVENTORY.md) · [`RISKS_AND_DECISIONS.md`](./RISKS_AND_DECISIONS.md)

---

## 0. How to read this document

### 0.1 What "Civic Atelier" means here, concretely

The identity that already ships is *ivory crystal court inside a champagne-brass rail, on an aurora-night shell*:

| Element | Material | Where it is implemented today |
|---|---|---|
| Shell | near-black navy lacquer, two aurora light pools | `lumen.css` `--bg-texture`, `#bg` |
| Table | warm ivory stone field with gold grain | `board-art.js` `lumen-field`, `lumen-grain` |
| Rail | four-stop champagne-brass, engraved inner register | `board-art.js` `lumen-rail`, `brass-rim` |
| Seats | four jewelled citadels, pale enamel panels | `board-art.js` `citadel()` |
| Track | pale stone tiles, gold star on safe cells | `board-art.js` `tile()` |
| Centre | gold seal, four coloured blades, faceted gem | `board-art.js` `centre()` |
| Pawns | faceted enamel + brass rim + owner band | `board.js` `PAWN_SHELL` / `PAWN_ART` |
| Dice | ivory lacquer face, ink pips, brass edge | `lumen.css` `#screen-game .dice` + `app.js` skin vars |
| Controls | gold "pressed-brass" primary, navy secondary | `lumen.css` `.btn.roll`, `.party-play`, `.pp-sub` |

The system is **2.5D by drawn geometry, not by camera**: there is no perspective transform on the board. Depth comes from a rail, bevels, undercuts, contact shadows and one fixed light direction. This is a hard rule for every future component (§6.7).

### 0.2 Status vocabulary used in every table

| Label | Meaning |
|---|---|
| **SHIPPED** | Token name exists and is consumed today. Value is what renders. |
| **SHIPPED-DUP** | Token name exists but is declared more than once; the layer in the *Authority* column wins on screen. |
| **LITERAL** | The value ships as a hard-coded literal with no token name yet. Documented so Phase 2 can name it without changing it. |
| **PROPOSED** | Name and/or value recommended for Phase 2. **Not in the CSS yet.** |
| **DEAD** | Token declared but has zero consumers. Safe to remove in Phase 2 after approval. |

A value is never invented: every number below is copied from a stylesheet, a JS constant, or measured on the running app (evidence in `VERIFICATION.md` §4).

### 0.3 The one structural fact that shapes everything

Eleven stylesheets load in this order: `style → tokens → ui → boot → menu → screens → party → reference → tournament → neon → lumen`.
`lumen.css` is the effective owner of nearly every surface, and it wins with `!important` (292 declarations; `neon.css` has 389). Therefore:

- the **canonical value of a token is the last declaration**, not the one in `tokens.css`;
- 40 of 218 `:root` tokens are re-declared in `neon.css`/`lumen.css`;
- Phase 2 must introduce named tokens **additively** (new names used by new rules) rather than editing the old declarations, or it will re-open the cascade race this phase documented.

`tokens.css` remains the *documentation* source of truth; `lumen.css` remains the *rendering* source of truth until Phase 2 merges them.

---

## 1. Colour

### 1.1 Semantic surfaces

| Role | Token | Value | Authority | Contrast note | Status |
|---|---|---|---|---|---|
| App background (shell) | `--bg` | `#060B16` | `lumen.css` `:root` | 18.81:1 vs primary text | SHIPPED-DUP (tokens `#071322`) |
| Page paint behind everything | *(literal)* | `#05090F` | `lumen.css` `html, body` | darker than `--bg`, prevents edge flash | LITERAL |
| Surface (panel) | `--panel` | `#0E1A2E` | `lumen.css` `:root` | 16.64:1 vs primary text | SHIPPED-DUP |
| Surface elevated | `--surface-soft` | `#13223A` | `lumen.css` `:root` | 15.23:1 vs primary text | SHIPPED-DUP |
| Surface muted / inset well | `--surface-muted` | `#1A2C48` | `lumen.css` `:root` | used for avatar wells, empty seats | SHIPPED-DUP |
| Border, quiet | `--line` | `#2A3D5C` | `lumen.css` `:root` | decorative only, never a text colour | SHIPPED-DUP |
| Border, brass | *(literal)* `rgba(230,197,122,.28)` | — | `lumen.css`, ~20 rules | 1px hairline on cards, dock, bar | LITERAL → **PROPOSED** `--line-brass` |
| Border, brass hover | *(literal)* `rgba(230,197,122,.55…​.65)` | — | `lumen.css` `.pp-sub:hover`, `.mcard:hover` | state emphasis | LITERAL |
| Panel texture | `--panel-texture` | `linear-gradient(180deg,#142441,#0A1526)` | `lumen.css` | subtle vertical lacquer falloff on every panel | SHIPPED-DUP |
| Shell texture | `--bg-texture` | 2 radial pools + `linear-gradient(165deg,#060C18,#081427,#04070F)` | `lumen.css` | aurora veil; must stay behind content | SHIPPED-DUP |
| Court (board field) | `--court-0 … --court-3` | `#FFF8E6`, `#F4E7C8`, `#E3C078`, `#8A6420` | `lumen.css` `:root` | the only light surface in the product | SHIPPED |
| Court ink | `--court-ink` | `#241C10` | `lumen.css` | engraved text/marks on court | SHIPPED (used by SVG paint only) |

**Rule C1 — two worlds, one seam.** Nothing on the board uses the navy panel ramp, and nothing in the shell uses the ivory court ramp. The gold rail is the only material allowed to touch both. A component that needs to sit *on* the court uses court tokens; a component that floats *over* the shell uses surface tokens.

**Rule C2 — the brass hairline is one token.** Today the same colour appears at 11 opacity steps (`.20`, `.22`, `.24`, `.26`, `.28`, `.30`, `.32`, `.5`, `.55`, `.65`, `.7`). Proposal: `--line-brass` (.28 idle), `--line-brass-strong` (.55 hover), `--line-brass-faint` (.20 dividers). Phase 2 may not introduce a twelfth step.

### 1.2 Text

| Role | Token | Value | Authority | Measured contrast | Status |
|---|---|---|---|---|---|
| Primary text | `--text` → `--ink-1` | `#F8FAFC` | `tokens.css` (not overridden) | 18.81:1 on `--bg`, 16.64:1 on panel | SHIPPED |
| Secondary text | `--muted` | `#BFD0E4` | `tokens.css` | 12.52:1 on `--bg` | SHIPPED |
| Tertiary / metadata | `--muted-2` | `#94A8C0` | `tokens.css` | 8.08:1 on `--bg` | SHIPPED |
| Brass / honour text | `--text-gold` | `#F2DDA8` | `lumen.css` (tokens `#FFE6A7`) | 14.70:1 on `--bg` | SHIPPED-DUP |
| Text on gold | `--on-gold` | `#0F172A` | `tokens.css` | used as `#1B1508` on the CTA instead (9.51:1) | SHIPPED |
| Success text | `--text-success` | `#DCFCE7` | `tokens.css` | 15.9:1 on `--bg` (documented in-file) | SHIPPED |
| Warning text | `--text-warning` | `#FFE6A7` | `tokens.css` | 16.05:1 on `--bg` | SHIPPED |
| Danger text | `--text-danger` | `#FCA5A5` | `tokens.css` | 10.37:1 on `--bg` | SHIPPED |
| Info text | `--text-info` | `#BAE6FD` | `tokens.css` | on-navy only | SHIPPED |
| Chip name | *(literal)* `#EFF5FF` | — | `lumen.css` `#screen-game .chip-name` | 14.53:1 on chip fill `#152239` | LITERAL |
| Chip state | *(literal)* `#8FA3C2` | — | `lumen.css` `#screen-game .chip-state` | 6.20:1 on chip fill | LITERAL |
| Court engraved ink | `--court-ink` | `#241C10` | `lumen.css` | 16.82:1 on white tile | SHIPPED |

**Rule C3 — 12px is the floor for live text, 11px for metadata.** Current violations are listed in `RISKS_AND_DECISIONS.md` R5 (`chip-state` renders at 10.2px on phones). Phase 2 raises them; Phase 1B only records them.

**Rule C4 — track Arabic with zero letter-spacing.** Latin micro-labels use `.04–.22em`; Arabic never does. Existing exception to review: `#screen-game .game-logo b` (Arabic wordmark) carries `letter-spacing:.06em` from `lumen.css`.

### 1.3 Actions and status

| Role | Token | Value | Authority | Usage | Status |
|---|---|---|---|---|---|
| Primary action (screen) | *(literal ramp)* | `linear-gradient(180deg,#FFF3CC 0%,#F2D693 32%,#DCB463 66%,#BC8E3A 100%)` | `lumen.css` `.menu-screen .party-play` | "العب الآن" CTA | LITERAL → **PROPOSED** `--action-1` |
| Primary action, compact | *(literal)* | `linear-gradient(180deg,#F9E7B6,#DFB662)` | `lumen.css` `#btn-roll` | roll button | LITERAL → **PROPOSED** `--action-2` |
| Primary action edge | *(literal)* | `#8A6420` | `lumen.css` | 1px border + 4–6px bottom ledge | LITERAL → **PROPOSED** `--action-edge` |
| Primary ledge shadow | *(literal)* | `#7C5A1B` (CTA), `#8A6420` (roll) | `lumen.css` | tactile 3D press | LITERAL |
| Label on primary | *(literal)* | `#201806` (CTA), `#1B1508` (roll) | `lumen.css` | 5.65:1 / 9.51:1 | LITERAL |
| Secondary action | `rgba(255,255,255,.05–.06)` + brass hairline | — | `lumen.css` `.pp-sub`, `.btn.secondary` | "اللعب مع الأصدقاء", cancel | LITERAL |
| System action (legacy) | `--color-action` | `#22C55E` | `tokens.css`, consumed 7× **only in `reference.css`** | progress bars, "on" marks in earlier layer | SHIPPED — **conflicts with gold primary**, see D-3 |
| Action hover | `--color-action-hover` | `#4ADE80` | `tokens.css` | legacy layer only | SHIPPED |
| Indigo action | `--indigo-action` | `#4F46E5` | `tokens.css` | 6.29:1 with white; secondary CTA in legacy layer | SHIPPED |
| Success | `--ok` → `--green-1` | `#22C55E` | `tokens.css` | toasts `.good`, switches | SHIPPED |
| Warning | `--accent` → `--gold-2` | `#D3AD60` | `lumen.css` (tokens `#d19b25`) | toasts `.warn`, timers | SHIPPED-DUP |
| Error solid | `--danger` → `--danger-1` | `#EF4444` | `tokens.css` | toast `.bad` background | SHIPPED |
| Error, accessible solid | `--color-danger-solid` | `#B42318` | `tokens.css` | 6.57:1 with white | SHIPPED |
| Info | `--info-1` | `#38BDF8` | `tokens.css` | informational chips | SHIPPED |

**Rule C5 — exactly one primary per screen.** On the menu that is the gold CTA; in-game it is the roll button. Both use the same brass ramp and the same 4–6px bottom ledge; neither uses a glow. Green is reserved for *system state* (success, toggles, progress), never for the main verb.

### 1.4 The four player colours

Two complete sets ship. This is the single most important colour decision still open (D-1).

| Seat | `JEWEL` (on screen) | `NEON` (legacy declaration) |
|---|---|---|
| red | `#E8355B` · dark `#8E1030` · hi `#FFD3DE` · lane `#F0567A` · pale `#FBE0E6` | `#ff2f9e` · `#7c0b52` · `#ffb3dd` · `#ff6cc0` |
| green | `#12A86B` · `#07603F` · `#CFF6E6` · `#2BC184` · `#DAF6EA` | `#2ee6a8` · `#0c6f52` · `#b6ffe8` · `#63f5c2` |
| yellow | `#E09407` · `#8A5300` · `#FFE7BC` · `#F2B23C` · `#FDEBCB` | `#a78bfa` · `#4c1d95` · `#ddd0ff` · `#c4b5fd` |
| blue | `#2D6FE8` · `#123A96` · `#D2E2FF` · `#5592F5` · `#DCE8FF` | `#22e6ff` · `#0b6f8f` · `#b8f7ff` · `#57efff` |

Source: `public/js/palette.js` (single source since Phase 1); `LudoPalette.pawns('jewel'|'neon')`, `LudoPalette.numeric(...)` for Three.js integers.
`board.js` starts on `neon`, then `board-art.js` overwrites `Board.PAL` in place with `jewel` — that mutation is what chips, dice glow and 3D pawns all read.

Contrast of each seat colour against the court `#FFF8E6` (measured, sRGB):

| Seat | Ratio vs court | Verdict |
|---|---|---|
| red `#E8355B` | 3.89 | fill/shape only |
| green `#12A86B` | 2.90 | fill/shape only |
| yellow `#E09407` | 2.36 | fill/shape only |
| blue `#2D6FE8` | 4.36 | shape ok, text still no |

**Rule C6 — seat colour never carries information alone.** It is always paired with a silhouette, a name label, a pips row or a crown. No seat colour may be used for small text, and none of the four passes 4.5:1 on the court, so **never** put a seat-coloured glyph on ivory.

**Rule C7 — identity is not skin.** `board.js` comments and implements this: cosmetic finishes (`gold`, `chrome`, `glass`, `neon`) may tint the body, but the owner band and the two side pips always use the immutable seat colour. Phase 2 must keep the band when adding materials.

### 1.5 Materials palette (non-semantic, do not reuse for UI chrome)

| Material | Values | Used by |
|---|---|---|
| Brass / champagne | `#FFF6DC`, `#EFD79A`, `#D3AD60`, `#8A6420`, `#4A3508` | rail, frame, CTA, crowns |
| Court stone | `#FFF8E6`, `#FFFFFF`, `#F4EBD8`, `#D8C4A2`, `#EADFC6` | tiles, citadel panels, seal |
| Enamel | the four `JEWEL` ramps | pawns, citadels, lanes, seal blades |
| Shell lacquer | `#060B16`, `#0E1A2E`, `#13223A`, `#1A2C48`, `#2A3D5C` | all chrome |
| Dice | face `#FFFDF4` (fallback), pip `#22304B`, edge `#B99A55` | die |
| Shadow ink | `rgba(2,6,16,…)`, `rgba(1,7,16,…)` | the only shadow colours allowed |

**Rule C8 — no third shadow hue.** Two ink families exist (`rgba(1,7,16)` from `tokens.css`, `rgba(2,6,16)` from `lumen.css`). Proposal: `--ink-shadow: 2 6 16` and derive every shadow from it. Do not add a blue-grey or pure-black shadow.

---

## 2. Typography

### 2.1 Families and fallbacks

| Role | Token | Stack | Weights requested | Status |
|---|---|---|---|---|
| Interface / body | `--font` | `'IBM Plex Sans Arabic','Tajawal',system-ui,-apple-system,'Segoe UI',Roboto,'Noto Sans Arabic',Arial,sans-serif` | 400;500;600;700 | SHIPPED |
| Display / headings / numerals of honour | `--font-display` | `'Baloo Bhaijaan 2','IBM Plex Sans Arabic',system-ui,'Segoe UI',sans-serif` | 500;600;700;800 | SHIPPED-DUP (`lumen.css` drops `Tajawal`) |
| Numeric | `font-variant-numeric: tabular-nums` + `font-feature-settings:'tnum' 1` | applied to `.coin-pill b, #g-code-text, #g-count, .pl-lvl b, .chip-pips, .res-stat b, #res-prize, #lobby-code, .room-code, .timer, [data-num]` | — | SHIPPED |

Both families load from Google Fonts with `display=swap`; the system stack is the guaranteed fallback. Arabic and Latin share the same families — there is no separate Latin face, which is why mixing scripts in one line stays visually consistent.

**Rule T1 — two voices only.** Display face for: wordmark, screen titles, modal titles, CTA label, chip name, result title, roll button. Everything else is the interface face. Never a third family.

**Rule T2 — 900 is used but not loaded.** CSS uses `font-weight:900` in 55 declarations and `800` in 56 (weights requested: Baloo 500–800, IBM 400–700). At 900 the browser synthesises weight. Either request the 800 file and use 800, or add a 900 range — decision D-5. Phase 1B does not change it.

### 2.2 Type scale

| Token | Value | Effective | Typical use |
|---|---|---|---|
| `--fs-2xs` | `12px` | 12 | metadata, state line, captions |
| `--fs-xs` | `13px` | 13 | secondary labels |
| `--fs-sm` | `14px` | 14 | body small, sheet copy |
| `--fs-md` | `16px` | 16 | body, inputs |
| `--fs-lg` | `18px` | 18 | section leads, player names on desktop |
| `--fs-xl` | `22px` | 22 | card titles |
| `--fs-2xl` | `clamp(26px,3vw,38px)` | 26–38 | screen headings |
| `--fs-3xl` | `clamp(34px,5vw,56px)` | 34–56 | wordmark, hero numerals |

Component sizes that bypass the scale (documented, not sanctioned): `.82rem` (13.1px) chip name, `.64rem` (10.2px) chip state, `.62rem` (9.9px) status on phones, `.78rem` (12.5px) roll label on portrait, `clamp(26px,1.7vw,32px)` CTA on ≥1600, `24px` result title.

**Rule T3 — the scale is closed.** Phase 2 replaces the rem overrides with scale steps (`.75rem`→`--fs-2xs`, `.875rem`→`--fs-sm`), except where a measured fit constraint is documented.

### 2.3 Weights, line heights, rhythm

| Property | Values in use | Rule |
|---|---|---|
| Weights | 400, 500, 600, 700, 800, 900 | 400 body · 600 label · 700 emphasis · 800 display/CTA · 900 reserved for numerals and wordmark |
| Line height, tight | `--lh-tight: 1.15` | headings, chip name, status |
| Line height, body | `--lh-body: 1.5` | paragraphs, sheet copy |
| Line height, compact UI | `1.25` | status on portrait phones, .mc-sub on short landscape |
| Tracking, Latin | `.01–.22em` | eyebrows `.22em`, room-code `.06em`, CTA `.02em` |
| Tracking, Arabic | `0` | see Rule C4 |
| Numerals | tabular | always where a value changes in place |

---

## 3. Spacing

### 3.1 The ladder (4pt)

| Token | Value | Canonical use |
|---|---|---|
| `--sp-0` | `0` | resets |
| `--sp-1` | `4px` | icon-to-text in tight chips, pip gap |
| `--sp-2` | `8px` | intra-card gaps, dock row gap |
| `--sp-3` | `12px` | card padding, dock inline padding |
| `--sp-4` | `16px` | sheet padding, section gap |
| `--sp-5` | `20px` | card outer gap |
| `--sp-6` | `24px` | panel padding on desktop |
| `--sp-8` | `32px` | block separation |
| `--sp-10` | `40px` | screen padding on large desktop |
| `--sp-12` | `48px` | hero separation |
| `--sp-16` | `64px` | maximum breathing room |
| `--page-x` | `clamp(12px,2.4vw,28px)` | horizontal page inset |
| `--page-y` | `clamp(8px,1.6vh,18px)` | vertical page inset |

### 3.2 Measured rhythm (live, 4 players)

| Interface | Values actually rendering | Source |
|---|---|---|
| Game shell padding | `6px 10px 8px` + safe-area insets | `party.css` `.game-screen` |
| Top bar | height 53px, padding `5px 8px`, gap 10 | measured |
| Stage | `column-gap clamp(6px,1.1vw,18px)`, `row-gap 6px` | `party.css` |
| Chip | padding `7px 11px 7px 9px`, gap 9, min-height 54 | `lumen.css` |
| Dock | padding `8px 10px`, gap `clamp(8px,1.3vw,18px)` | `lumen.css` / `party.css` |
| Board frame | padding `clamp(4px,.55vw,7px)` | `lumen.css` |
| Menu stage | `gap clamp(8px,1.7vh,20px)`, actions gap 10 | `lumen.css` |

**Rule S1 — spacing comes from the ladder or from a clamp tied to a viewport axis.** No new fixed pixel gaps. The only sanctioned exceptions are optical: 3px pip radius, 1px engraving offsets, −5px crown overhang.

---

## 4. Radii

| Token | `tokens.css` | `lumen.css` (wins) | Applied to |
|---|---|---|---|
| `--r-xs` | 8px | 8px | inner icon wells, pips |
| `--r-sm` | 12px | 12px | buttons, dice well, inputs |
| `--r-md` | 18px | **16px** | cards, sheets, dock (18), player card (16) |
| `--r-lg` | 26px | **22px** | dock base, large panels |
| `--r-xl` | 34px | 34px | rare, hero surfaces |
| `--r-pill` | 999px | 999px | pills, roll button, code pill |
| *(frame)* | — | `clamp(16px,1.8vw,24px)` | board frame |
| *(board art)* | — | `8` SVG units on a 150 canvas | rail, citadel, tile rx 1.6, dice face 12px |

**Rule R1 — radius must not exceed half the shortest side.** The board frame at 390px is 374 wide with a 24px radius (fine); a 44px icon button uses 11px; anything ≤20px tall uses `--r-pill` or 6–8px only.

**Rule R2 — two radii per container maximum** (outer surface, inner child). The frame uses 24 outer / 19 inner court radius, which is the reference implementation of this rule.

---

## 5. Shadows and elevation

### 5.1 The ladder

| Level | Token | Value (winner) | Applied to |
|---|---|---|---|
| 0 | none | — | court, tiles, flat type |
| 1 | `--sh-xs` | `0 1px 3px rgba(1,7,16,.32)` | hairlines, small chips |
| 2 | `--sh-sm` | `lumen`: `0 6px 14px rgba(2,7,16,.38)` | player chip, top bar |
| 3 | `--sh-md` | `lumen`: `0 12px 26px rgba(2,7,16,.46)` | dock, cards |
| 4 | `--sh-lg` | `lumen`: `0 22px 44px rgba(2,7,16,.55)` | sheets, modals, CTA |
| — | `--sh-inset` | `inset 0 1px 0 rgba(255,255,255,.06)` | top light on panels |
| — | board | `0 24px 46px rgba(2,6,16,.6)` + `filter: drop-shadow(0 26px 42px …)` | table on shell |
| — | tactile ledge | `0 6px 0 #7C5A1B` (CTA) · `0 4px 0 #8A6420` (roll) · `0 4px 0 rgba(2,6,16,.55)` (secondary) | physical press |

### 5.2 Rules

- **E1 — depth is stacked, never blurred.** A raised object = 1 top inset highlight + 1 bottom inset shade + 1 outer shadow. Ambient glows are forbidden except on *state* (active turn, legal move, `.mine` dice).
- **E2 — one light source, top-left.** Highlights go on the top edge, shades on the bottom edge, contact shadows below. The SVG board encodes this physically: light rect at `y+0.9`, engraving at `y+8.6`, contact ellipse at `cy 3.6`.
- **E3 — no shadow on the court itself.** The ivory field may be framed, never floated; its depth is the rail.
- **E4 — `--glow-gold`/`--glow-green` are `none`.** They stay `none`. State glow uses `color-mix` from the seat colour, never a new global glow token.

---

## 6. Material definitions (2.5D)

All SVG units below are on the 150×150 board canvas; **1 cell = 10 units**.

### 6.1 Rail and frame

| Part | Geometry | Paint |
|---|---|---|
| Frame (DOM) | width 100%, padding `clamp(4px,.55vw,7px)`, radius `clamp(16,1.8vw,24)`, box-shadow 3 layers | `linear-gradient(160deg,#FFF7DE 0%,#E4C481 42%,#C39B4D 72%,#F3DFAC 100%)` |
| Rail (SVG) | rect `0.5,0.5 · 149×149 · rx 8` | `lumen-rail`: `0 #FFF6DC · .18 #D3AD60 · .42 #FFF6DC · .68 #D3AD60 · 1 #8A6420`, stroke `#8A6420` .5 |
| Inner ivory register | rect `1.9 · 146.2×146.2 · rx 5.8` | `#FFF9E8` @ .95, stroke `#8A6420` .22 |
| Field plate | rect `2.8 · 144.4² · rx 5` | `lumen-field` + `lumen-grain` @ .7 |
| Rail studs | 4 diamonds at `(4.9,4.9)` etc., r 1.8 | `#FFF3D0` fill, `#8A6420` .3 stroke |
| Inner register strokes | rects at 2.05 / 2.7 | gold light .3 @ .7 / gold deep .28 @ .42 |

### 6.2 Field

`lumen-field` = light stop `fieldOf(theme)` → same → `#F4EBD8` (or the same dark value for neon/cyberpunk/space). Grain = 2.4-unit pattern of a 0.16r dot in `#8A6420` at .14 (.22 on dark fields).
Theme washes are a closed list in `board-art.js` `FIELD` (classic, wood, neon, royal, ocean, desert, cyberpunk, sunset, forest, space, halloween, ice).

### 6.3 Citadel (home base)

| Layer | Inset from origin | Size | Radius | Paint |
|---|---|---|---|---|
| drop | −0.15 | 58.3² | 5.6 | `p.dark` @ .5 |
| body | +0.1 | 57.8² | 5.2 | `p.main`, stroke `p.dark` .35 |
| panel | +1.4 | 55.2² | 4.4 | `lumen-panel-{seat}` (white .75 → pale → pale .85) |
| panel line | +1.4 | 55.2² | 4.4 | stroke `p.dark` .28 @ .45 |
| brass rule | +2.7 | 52.6² | 3.6 | stroke `#E3C078` .45 @ .9 |
| enamel rule | +4.1 | 49.8² | 3 | stroke `p.main` .22 @ .38 |
| seat badge | crest corner | r 2.7 + r 1.35 | — | `p.main` + gold deep .45, inner ring gold light .4 |
| four spots | `BASE_SPOTS` | r 6.3 shadow, r 6.2 white .66, r 6.2 ring, r 5.05 brass .3 | — | white seat with brass register |

### 6.4 Track cell, safe cell, lane

- **Tile:** inset face `+0.45 · 9.1² · rx 1.6`, stroke `.35`; top light `+0.95/+0.9 · 8.1×2.9 · rx 1.1` white .42; bottom engraving `1.4→8.6` at `y+8.6`, `#8A6420` .3 @ .14. Idle face `#FFFFFF` (dark field `#FBF3E1`), edge `#D8C4A2`.
- **Start cell:** face `p.main`, edge `p.dark` at `.5` stroke, sheen white .18, plus a direction arrow (path `M-1.7 -1.9 L2.3 0 L-1.7 1.9`) rotated toward the next track cell.
- **Safe cell:** 10-point star, outer r 3.2, inner r 1.35, `#E3C078` fill, `#8A6420` .25 stroke — sits on an ordinary pale tile, never on a seat colour.
- **Home lane:** `9.1²` rect, `p.main`, `p.dark` .45 stroke, sheen white .2, white chevron `.9` stroke pointing inward.
- **Seal:** four triangles meeting at `75,75` with `lumen-seal-{seat}`, gold .5 edges; finish pockets r 2.1 at ±5.4 on each axis; centre rings r 8.6 (field fill + gold 1.1), r 7.1, r 6.25 dashed `1.1 1.4`; faceted gem `M75 70.6 L78.6 75 L75 79.4 L71.4 75 Z`.

### 6.5 Pawn

Shell (identical for all silhouettes — `PAWN_SHELL`):

| Part | Geometry | Paint |
|---|---|---|
| contact patch | ellipse `cy 3.6 · rx 4.3 · ry 1.6` | `jewel-ground-{seat}` radial |
| undercut | ellipse `cy 3.3 · 3.6×1.2` + trapezoid | `#031216` .82 / `#0b2024` .9 |
| body + head | silhouette-specific, ≤ 8.8 units tall | `jewel-{seat}-{finish}` gradient: `p.hi → base → base → p.dark` |
| brass rim | `M-3.5 2.5 Q0 4.25 3.5 2.5`, .55 | `brass-rim` gradient |
| owner band | same arc, 1.2 stroke | **`p.main`** (immutable) |
| owner pips | r .95 at `±3.3, 3` | `p.main` + brass .3 |
| selection ring | r 6, dash `2.1 1.6`, 1.1 | `#f7e6bd`, spins 5s when legal |
| hit target | r 9.4 transparent | — |

Silhouettes: classic, crown, gem, orb, rook, king, cat, bird, car, robot, fox (catalog-driven). Finishes: glossy (`p.main`), matte (`p.dark`), gold (`#E8C17A`), chrome (`#DDE5E6`), glass (`p.hi`), neon (`p.hi`).

### 6.6 Dice

| Part | Value |
|---|---|
| Well | desktop 64×64, tablet/landscape 46–48, portrait 48, short-landscape 46, ≤360 60 |
| Cube | 52×52 desktop, 38–40 compact |
| Face | `border:1px solid #B99A55`, `border-radius:12px`, `background:#FFFDF4` (`--dice-face`), inset top highlight `0 2px 0 rgba(255,255,255,.85)`, inset bottom `0 -5px 0 rgba(150,120,60,.28)` |
| Pip | `#22304B` (`--dice-pip`), inset `0 -1px 1px rgba(255,255,255,.45)` |
| Cast | `0 8px 16px rgba(2,6,16,.4)` + optional `--dice-shadow` animation |
| Own turn | `filter: drop-shadow(0 0 14px rgba(240,214,150,.5))` |
| Skin override | `app.js` sets `--dice-face`/`--dice-pip` from the catalog swatch; the die must stay fully opaque in every skin (asserted by `catalog.test.js`) |

### 6.7 The 2.5D contract

1. **No camera tilt, no perspective transform on the board or its layers.** Depth is drawn.
2. **One light direction (top-left).** Every material has a light face and a shade face.
3. **Three-plane maximum:** table (rail + field), objects (citadels, tiles, pawns), effects (bursts, shadows). No fourth plane.
4. **WebGL is a pawn overlay only.** `canvas.p3d-canvas` fills the frame box, is `pointer-events:none`, `z-index:1`, and the SVG stays authoritative for hit-testing, accessibility and fallback.
5. **Colour parity is structural:** Three.js integers are parsed from the same hex strings (`parseInt(hex.slice(1),16)`), so a pawn can never drift from its SVG chip.
6. **No player-coloured light.** Glows are seat-coloured only on state, and never tint the court.

---

## 7. Motion

### 7.1 Tokens

| Token | Value | Use |
|---|---|---|
| `--dur-1` | `.16s` | hover, focus, small state change |
| `--dur-2` | `.28s` | card/chip transform, sheet entry |
| `--dur-3` | `.45s` | screen-level transition (**0 consumers today**, DEAD until used) |
| `--ease-out` | `cubic-bezier(.2,.8,.25,1)` | default for every state change |
| `--ease-back` | `cubic-bezier(.34,1.56,.64,1)` | playful pop (2 uses) |
| board step | `190ms` per cell | `board.js` `STEP`, duplicated in `pawns3d.js` — **gameplay timing, frozen** |
| token move | `.19s cubic-bezier(.25,.7,.3,1)` | `style.css` `.tok` |
| chip transition | `.22s var(--ease-out)` | `lumen.css` |
| dice spin | 6 faces, `rotateX/rotateY` per roll | `screens.css` |
| legal-move cues | ring spin 5s linear, hop bounce .75s, ghost pulse 1.1s | `style.css` |

### 7.2 Rules

- **M1 — one property family at a time.** Transform and opacity only; never animate layout, colour ramps or shadows on scroll.
- **M2 — no entrance animation on information the player must read now.** The board, dice result and status text appear immediately; only overlays may animate in.
- **M3 — 190ms is a rules constant, not a design token.** A design pass may not retime the walk. If it must change, it changes in both files and in the server-timing assumptions.
- **M4 — reduced motion is mandatory and already implemented:** `animation-duration:.01ms`, `iteration-count:1`, `transition-duration:.01ms` across `.game-screen`/`.menu-screen` descendants, plus `style.css` and `lumen.css` blocks. New components inherit this automatically only if they live under those roots — a new top-level overlay must add its own guard.

---

## 8. Z-index and layer ownership

### 8.1 Current stack (measured from CSS, highest wins)

| z | Owner selector | Layer role |
|---|---|---|
| 9000 | `#boot` | boot screen, above everything |
| 8000 | `#fx-wipe` | scene wipe / transition curtain |
| 7800 | `#loader` | blocking loader |
| 7700 | `#net-banner` | connection banner |
| 7600 | `#toasts` | transient notices |
| 7200 | `.modal` | dialogs (results, rewards, settings) |
| 7000 | `.chat-sheet-mobile` | mobile bottom sheet |
| 6999 | `.chat-sheet-scrim` | sheet backdrop |
| 90 | `#confetti`, `#scene-fade` | celebration, scene fade |
| 61 | `.fxp` | floating effects |
| 60 | `#reaction-layer`, `#chat-feed`, `.emoji-panel` | reactions, chat feed, emoji tray |
| 45 | `#chat-dock` | chat column (in-stage) |
| 20 / 6 | `.hud-rail` | floating player rail (tablet / landscape) |
| 8 | `.pods` (overlay mode) | pods over the table corners |
| 2 | `.board-frame::before`, `.menu-dice`, `.logo-banner` | decorative overlays |
| 1 | `.p3d-canvas`, `.menu-screen > *:not(.menu-bg)` | WebGL pawns, menu content |
| 0 | `.menu-screen::before` | lantern pools |
| −1 | `#app::before`, `.screen::before`, `.menu-bg`, `.mode-bg`, `.logo-banner::before`, `.board-wrap::before` | decoration behind content |

**Note:** `#screen-game .pods` is set to `z-index:auto` in `neon.css` (`!important`) and `auto` in `party.css`; the pods only become a stacking layer (8) inside the `max-height:560px / max-width:900px` overlay mode. Both declarations are load-bearing; see D-7.

### 8.2 Layer ownership rules for Phase 2

1. Bands are fixed: **decoration ≤ 0**, **content 1–10**, **in-stage chrome 20–90**, **transient UI 45–90**, **overlays 7000–7900**, **system 8000–9000**.
2. A component may only use a value inside its band; it may never pick 7001 "because 7000 was taken".
3. New tokens: `--z-decor:-1`, `--z-content:1`, `--z-pods:8`, `--z-rail:20`, `--z-chat:45`, `--z-feed:60`, `--z-confetti:90`, `--z-sheet:7000`, `--z-modal:7200`, `--z-toast:7600`, `--z-banner:7700`, `--z-loader:7800`, `--z-wipe:8000`, `--z-boot:9000`.
4. Anything fixed-position must declare its z-index explicitly; the current stack has **39 declarations across 8 files** and no single owner (`lumen.css`, `ui.css` and `tokens.css` declare none).

---

## 9. Component interaction states

The state model is shared by every interactive element; components in `COMPONENTS.md` only add what is specific to them.

| State | Visual contract | Token usage | Existing implementation |
|---|---|---|---|
| Rest | surface texture + 1px brass/line border, level-2 shadow | `--panel-texture`, `--line`, `--sh-sm` | `.chip`, `.pp-sub`, `.n-icon` |
| Hover (pointer, ≥981px) | border → brass 55%, label → brass 100%, no size change | `--line-brass-strong`, `--text-gold` | `.pp-sub:hover`, `.mcard:hover` |
| Pressed | translateY(+2…3px), ledge shadow shrinks 6px→3px | tactile ledge | `#btn-roll:active`, `.party-play:active` |
| Focus-visible | 3px outline `#FFE6A7`, offset 2–4px; never removed | `--focus`/`--gold-0` | `#board:focus-visible`, inputs, `.tok[tabindex]` |
| Selected / on | fill becomes brass gradient, label ink; `aria-pressed` mirrors it | action ramp | `.seg button.on`, `.mf-av.on` |
| Turn-active | seat-coloured ring + 2px lift + soft seat glow + crown | `color-mix(--c)` | `.chip.active` |
| Legal-move | ring visible, slow spin, bounce; `role=button`+`tabindex` | — | `.tok.legal` |
| Disabled | `disabled` attribute, 45–55% opacity, no shadow change, no pointer | — | `#btn-start[disabled]` |
| Empty / absent | dashed border, 65% opacity, muted fill | `--line`, `--surface-soft` | `.chip.empty` |
| Offline | shell shifts by 32px (`--off`), banner pinned | `#app.offline` | `style.css` |

**Rule I1 — state never relies on colour only.** Every state pairs colour with geometry (lift, ring, dash, crown) or text.
**Rule I2 — `aria-pressed` must mirror visual selection** for segmented controls, language and colour pickers.
**Rule I3 — no `!important` in new state rules.** If a state cannot win without it, the cascade layer must be fixed first.

---

## 10. Responsive layout tokens

### 10.1 The four archetypes

| Archetype | Conditions (as implemented) | Board sizing | Pods | Dock | Chat |
|---|---|---|---|---|---|
| **Portrait** | `(orientation:portrait) and (max-width:900px)`; game dock rules at `max-width:660px` | wrap 100%, frame `min(100%,620px)` in portrait band, 100% ≤660 | 2×2 grid above the board | 3 stacked rows | bottom sheet |
| **Landscape** | `(max-height:560px) and (min-aspect-ratio:3/2)` | frame `min(100%, calc(100dvh - 80px), 760px)` | absolute overlay on table corners | column at the right, status hidden | bottom sheet |
| **Tablet** | 601–900 portrait / 901–1179 landscape, height >560 | frame `min(100%, calc(100dvh - 184px), 760px)` | corners of the stage | single row under the table | hidden |
| **Desktop** | `min-width:1180px and min-height:620px`; stage max 1220 at ≥1600 | wrap `min(100%, calc(100dvh - 148…160px))`, cap 920 | four corners, cards 204–215 wide | row under the table | 246–292 column |

### 10.2 Measured layout tokens (live game, four players)

| Viewport | Board (`#board`) | Frame | Dock | Chip | Dice | Roll | Bottom of dock | Scroll |
|---|---|---|---|---|---|---|---|---|
| 390×844 | 366×366 | 374×374 | 374×164 @y609.5 | 182×46 | 48 | 299×38 | 773.5 (fits) | none |
| 844×390 | 309.7×308.7 | 318×319 | 150×247 @x686 | 168×76 | 44 | 72.7×50 | 346.2 (fits) | none |
| 768×1024 | 728.6×728.6 | 737×737 | 737×136 @y926 | 362.4×54 | 62 | 104×50 | **1062 (38px clipped)** | none reported |
| 1366×768 | 580.5×576 | 590×594.5 | 590×90.5 @y669.5 | 204×54 | 62 | 148×50 | 760 (fits) | none |
| 1920×1080 | 892.5×906 | 920×906.5 | 708.6×90.5 @y981.5 | 204×54 | 62 | 148×50 | 1072 (fits) | none |

### 10.3 Layout tokens to formalise (PROPOSED)

```css
--layout-max-stage: 1220px;   /* menu composition cap, ≥1600 */
--layout-max-board: 920px;    /* table cap, desktop */
--layout-max-frame: 760px;    /* tablet/landscape cap */
--layout-hud: 53px;           /* measured top bar */
--layout-dock-h: 90px;        /* desktop row */
--layout-chat-w: clamp(246px, 22vw, 292px);
--layout-chip-min: 168px;     /* ≥981px */
--layout-gap-stage: clamp(6px, 1.1vw, 18px);
--layout-gap-dock: clamp(8px, 1.3vw, 18px);
```

**Rule L1 — the board is square or the layout is wrong.** `aspect-ratio:1` exists on `.board-frame` (`party.css`) but is not guaranteed: the frame is `920×906.5` at 1920 and the SVG CSS box is `906×892.5` (rotated by the seat transform to a `892.5×906` rect). Phase 2 must make the square a measured invariant, not an intention (D-1/D-6, R3).
**Rule L2 — the dock must never leave the viewport.** 768×1024 violates this today by 38px with no scroll path (D7, R2).
**Rule L3 — tap targets are 44px minimum** (`--tap-min`). Current exceptions: dock icons 36px on tablet/desktop, 34px on landscape and ≤460px; pawn hit circle is 38.8px on a 309px board. Recorded as R4; not changed in Phase 1B.

---

## 11. Token gap summary (what Phase 2 must add)

| Gap | Proposal | Blocking decision |
|---|---|---|
| No named primary action ramp | `--action-1`, `--action-2`, `--action-edge`, `--action-ledge` | D-3 |
| No brass hairline token | `--line-brass`, `-strong`, `-faint` | — |
| No court tokens consumed by CSS (only `lumen` `:root`) | keep `--court-*`, add `--court-ink-soft` | — |
| No elevation names for tactile ledge | `--ledge-cta`, `--ledge-roll`, `--ledge-ghost` | — |
| No layer tokens | `--z-*` band (§8.2) | D-7 |
| Dead semantic tokens | remove `--color-panel`, `--color-border`, `--color-rail`, `--color-felt`, `--color-seat` (0 consumers) | D-3 |
| Two palettes for one thing | pick `JEWEL` as canonical, keep `NEON` as legacy alias or delete | **D-1** |
| `--dur-3` unused | either use it for screen transitions or delete | D-5 |

Nothing in this section was implemented in Phase 1B.
