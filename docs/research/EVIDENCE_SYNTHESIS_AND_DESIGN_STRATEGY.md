# Ludo Party — Evidence Synthesis & Design Strategy
## Phase 1–3 | Research-only synthesis (no implementation)

**Date:** 2026-12-03  
**Mode:** READ / VERIFY / COMPARE — no CSS/HTML/JS/SVG/assets/layout changes, no prototype, no commit/push.  
**Workspace status at synthesis time:** existing uncommitted WIP preserved (`git status --short` shows many modified/untracked files; none changed by this report).

## 0. Method, scope, and evidence limits

### What was read (complete)
- `docs/references/README.md`
- `docs/COMPETITOR_VISUAL_ANALYSIS.md`
- `docs/VISUAL_QUALITY_BENCHMARK.md`
- `docs/ART_DIRECTION.md`
- `docs/PROTOTYPE_COMPARISON.md`
- `docs/VISUAL_REDESIGN_REPORT.md`
- Supporting implementation/context docs inspected for verification: `docs/IMPLEMENTATION_PLAN.md`, `docs/PROJECT_AUDIT.md`, `docs/redesign-audit/screenshots/phaseA/*`, `public/index.html`, `public/js/board.js`, CSS file sizes/cascade hotspots.

### What was inspected visually/programmatically
- **Phase A captures (actual running app):** all 16 files in `docs/redesign-audit/screenshots/phaseA/` (dimensions + objective image metrics via Pillow/NumPy; direct pixel-vision model input unavailable in this session, so findings are based on file inspection, metadata, metrics, DOM/code audit, and existing captured measurements/docs).
- **Competitor evidence collection:** `docs/references/` inventory, raw store HTML presence, 43 original images (`yalla/*`, `club/*`, `king/*`), 43 thumbs, 9 contact sheets. Objective metrics computed for thumbs/sheets/Phase A.
- **Prior prototype renders referenced by docs:** `docs/prototypes/shots/*` (existence/context from docs; not re-rendered).

### Hard evidence boundary
- I did **not** invent external research. External web extraction in this environment is limited (JS-rendered Apple HIG pages returned shell content; some sources 403/DNS; `websearch` unavailable). This report therefore prioritizes **local verifiable evidence**. External principles are included only where they can be tied to verifiable public sources by URL and clearly labeled as **source URL recorded / not fully text-extracted in-session**.
- Competitor Play Store creatives are **promotional/store creatives**, not full live-session recordings, unless explicitly obvious from content. This is consistent with `docs/references/README.md` and `docs/COMPETITOR_VISUAL_ANALYSIS.md`.

---

## 1. Evidence inventory

### 1.1 Local research documents

| File | Role | Evidence status | Key value | Verification note |
|---|---|---|---|---|
| `docs/references/README.md` | Reference collection method/index | Verified | Source URLs, download date 2026-12-02, measurement method, licensing/use | Good provenance; explicitly says store creatives and no reuse in shipped art. |
| `docs/COMPETITOR_VISUAL_ANALYSIS.md` | Competitor screen analysis | Partially verified | Board-share measurements for King landscape (90.9/89.9/93.8%), screen comparisons, lessons | Measurements are plausible and method documented; several claims are qualitative and need per-image caution because creatives are promotional. |
| `docs/VISUAL_QUALITY_BENCHMARK.md` | Measurable thresholds + build measurements | Verified with caveats | C1/C2/T1-T5/I1-I5; measured 1920/1366/844x390/390x844 DOM rects | Strongest quantitative doc. Gaps G1-G4 honestly recorded. |
| `docs/ART_DIRECTION.md` | Lumen Court direction spec | Verified as intent/spec | Material system, palette, board construction, motion, do/don't | Direction spec exists; implementation status must be checked against current WIP, not assumed shipped/approved. |
| `docs/PROTOTYPE_COMPARISON.md` | A/B/C board+HUD prototype comparison | Verified as prototype decision record | Weighted scores, A selected | Prototypes are decision artifacts, not user-approved final implementation. |
| `docs/VISUAL_REDESIGN_REPORT.md` | Claimed redesign delivery/report | **Contradicted by current request/context** | Claims delivery/implementation/captures | Useful as historical attempt record; cannot be treated as current accepted outcome because user reports UI still crowded/outdated/generic and asked for research-only reset. |
| `docs/IMPLEMENTATION_PLAN.md` | Planned/executed file-level plan | Verified as plan record | Constraints, file changes, risks | Must not be confused with approval to continue implementation now. |
| `docs/PROJECT_AUDIT.md` | Phase 0 baseline/WIP audit | Verified | WIP inventory, contracts, risks | Confirms large uncommitted WIP and preservation constraints. |

### 1.2 Phase A — actual running interface captures (local, primary for current-state critique)

| File | Px (W×H) | Mean luma | Bright% | Dark% | Edge proxy | Colorfulness | Bright-run %H (center col proxy) | Classification | Notes |
|---|---:|---:|---:|---:|---:|---:|---:|---|---|
| `01-menu-desktop.png` | 1000×700 | 34.6 | 3.6 | 88.8 | 2.12 | 37.9 | 4.6 | Actual app capture | Desktop menu baseline. |
| `01b-menu-after-play.png` | 1000×700 | 31.7 | 4.2 | 87.3 | 3.65 | 36.2 | 5.4 | Actual app capture | Menu after play interaction. |
| `02-mode-desktop.png` | 1000×700 | 31.7 | 4.2 | 87.3 | 3.65 | 36.2 | 5.4 | Actual app capture | Mode screen. |
| `02b-mode-desktop.png` | 1000×700 | 32.4 | 4.5 | 86.8 | 3.82 | 36.4 | 6.3 | Actual app capture | Mode variant/state. |
| `03-create-desktop.png` | 1000×700 | 27.9 | 0.0 | 94.9 | 0.36 | 12.9 | 0.0 | Actual app capture | Create screen; very dark/low edge detail suggests sparse or low-contrast composition. |
| `03b-create-desktop.png` | 1000×700 | 25.9 | 4.3 | 93.1 | 2.13 | 31.3 | 3.4 | Actual app capture | Create variant/state. |
| `04-join-attempt.png` | 1000×700 | 25.7 | 4.2 | 93.2 | 1.85 | 31.2 | 3.6 | Actual app capture | Join attempt. |
| `04-join-desktop.png` | 1000×700 | 25.7 | 4.2 | 93.2 | 1.85 | 31.2 | 3.6 | Actual app capture | Join screen (near-identical metrics to attempt). |
| `05-settings-desktop.png` | 1000×700 | 18.2 | 1.4 | 96.0 | 2.04 | 19.1 | 0.9 | Actual app capture | Settings; darkest/low colorfulness. |
| `06-gameplay-desktop.png` | 1000×700 | 92.7 | 29.6 | 57.1 | 5.43 | 54.9 | 14.0 | Actual app capture | Gameplay; brightest and most colorful/edge-dense Phase A screen. |
| `menu-1366x768.png` | 1400×860 | 12.8 | 0.1 | 97.9 | 0.35 | 8.6 | 2.4 | Actual app capture | Responsive menu; extremely dark/low detail in metric proxy. |
| `menu-1920x1080-edge.png` | 1920×1080 | 28.7 | 2.6 | 93.5 | 1.76 | 34.2 | 0.5 | Actual app capture | Large desktop menu edge case. |
| `menu-390x844.png` | 470×980 | 14.7 | 0.2 | 94.9 | 0.78 | 13.3 | 0.7 | Actual app capture | Mobile portrait menu. |
| `menu-844x390.png` | 920×520 | 15.1 | 0.2 | 94.9 | 0.81 | 14.2 | 1.3 | Actual app capture | Mobile landscape menu. |
| `game-390x844.png` | 470×980 | 14.7 | 0.2 | 94.9 | 0.77 | 13.4 | 0.7 | Actual app capture | Mobile portrait gameplay. |
| `game-844x390.png` | 920×520 | 15.1 | 0.2 | 94.9 | 0.81 | 13.6 | 1.2 | Actual app capture | Mobile landscape gameplay. |

**Inventory conclusion:** Phase A contains actual app captures across key screens and required responsive classes. It is sufficient to diagnose current-state problems, but not sufficient alone to prove final quality after future changes.

### 1.3 Competitor reference evidence (`docs/references/`)

| Set | Count | Dimensions | Classification | Evidence value | Caveat |
|---|---:|---|---|---|---|
| `yalla/yalla-01..13.jpg` | 13 | 1052×592 | Store creatives / promotional composites | Brand/world, shop density, mode/ribbon patterns | Not verified live gameplay captures. |
| `club/club-01..16.jpg` | 16 | 333×592 or 444×592 | Store creatives / promotional composites | Reward/ribbon/gloss patterns, portrait marketing | Mixed aspect crops; some mockup composites. |
| `king/king-01..14.jpg` + `king-portrait-01.jpg` | 15 | 1052×592, 333×592, 480×480 | Store creatives / promotional + gameplay-like landscape frames | Best board composition evidence (landscape frames) | Still store creatives; animation/HUD behavior not observable. |
| `thumbs/*` | 43 | 720×405 or 228/303×405 | Inspection copies | Used for measurement/review | Derived from originals. |
| `sheets/*` | 9 | 2100×840 | Contact sheets | Fast side-by-side comparison | Secondary artifact. |
| `raw/*.html` | 3 | HTML | Source provenance | Preserves source URL context/date trail | Not visual evidence by itself. |

---

## 2. Screenshot-by-screenshot findings

> Limitation: this model session could not render image pixels directly; findings below combine file metadata, objective metrics, existing measured analyses, and code/DOM audit. Each item is labeled **Observed (metric/doc/code)** or **Inference**. Use the referenced file when reviewing visually.

### 2.1 Phase A — current Ludo Party (actual app captures)

| Screenshot | Screen / viewport | Observed (metric/doc/code) | Strengths | Weaknesses / risks | Severity signal |
|---|---|---|---|---|---|
| `phaseA/01-menu-desktop.png` | Menu / 1000×700 | Dark overall (mean 34.6, dark 88.8%), low edge proxy. Menu DOM in `index.html` includes logo, profile card, coin/gem, bell/settings/sound/help, hero, 3 side buttons, play CTA, 2 sub actions, stats. | Clear brand center potential; single large play CTA exists. | Likely competing focal points (hero + logo + tool cluster + side rail + sub actions). Risk of “arcade template” feel if effects heavy. | P1 |
| `phaseA/01b-menu-after-play.png` | Menu state / 1000×700 | Very similar to `02-mode-desktop.png` by metrics (identical mean/bright/dark/colorfulness). | State continuity. | Possible redundant captures/state ambiguity; indicates navigation/state visuals may be hard to distinguish. | P2 |
| `phaseA/02-mode-desktop.png` | Mode / 1000×700 | Dark, moderate edge proxy. `index.html` shows 4 mode cards including Echo modes + foot avatar selector + hero image. | Multiple entry points available. | Button/card density high; Echo card packs multiple actions; mode screen can become decision wall. | P1 |
| `phaseA/02b-mode-desktop.png` | Mode / 1000×700 | Slightly brighter/more edges than 02; similar dimensions. | Minor hierarchy variation. | Still dense; little evidence of one dominant action. | P1 |
| `phaseA/03-create-desktop.png` | Create / 1000×700 | Bright% 0.0, edge proxy 0.36, colorfulness 12.9 (lowest among desktop). | Potentially simple. | Very low visual signal; likely poor contrast/hierarchy or sparse unfinished look. Needs visual confirmation. | P1 |
| `phaseA/03b-create-desktop.png` | Create / 1000×700 | More edges/color than 03-create. | Improved visibility over 03-create. | Inconsistent state quality between create captures. | P2 |
| `phaseA/04-join-desktop.png` | Join / 1000×700 | Near-identical metrics to 04-join-attempt. | Form-focused flow. | State feedback/change may be weak if attempt and base look metrically identical. | P1 |
| `phaseA/04-join-attempt.png` | Join attempt / 1000×700 | Same dimensions/metrics as join-desktop. | Captures error/attempt case. | Error/validation visibility likely insufficient (inference, verify visually). | P1 |
| `phaseA/05-settings-desktop.png` | Settings / 1000×700 | Darkest mean luma (18.2), dark 96%. | Focused utility screen. | Readability/contrast risk; settings can feel hidden/heavy. | P2 |
| `phaseA/06-gameplay-desktop.png` | Gameplay / 1000×700 | Brightest Phase A (mean 92.7, bright 29.6, edge 5.43). `index.html` shows header info + 4 pods + board + dock with side controls, dice, status, roll, chat, emoji, chat dock. | Board and pieces likely visible; gameplay has energy. | High competition: header pills, pods, dock controls, chat/emoji/gift/skin/theme/surrender. Board dominance not proven by Phase A metrics alone. | P0/P1 |
| `phaseA/menu-1366x768.png` | Menu / 1400×860 | Extremely dark (mean 12.8, dark 97.9), very low edge/color. | May feel cinematic if intentional. | High risk of unreadable/empty-looking screen or capture mismatch; must be visually rechecked before design decisions. | P0 (verification blocker) |
| `phaseA/menu-1920x1080-edge.png` | Menu / 1920×1080 | Dark 93.5%, bright 2.6%. | Full HD capture exists. | Edge composition likely problematic (filename signals edge case). | P1 |
| `phaseA/menu-390x844.png` | Menu / 470×980 | Very dark, low edge/color. | Mobile capture exists. | Touch hierarchy and readability likely constrained; potential overcrowding or over-dark styling. | P1 |
| `phaseA/menu-844x390.png` | Menu / 920×520 | Very dark, low edge/color. | Landscape mobile capture exists. | Landscape menu often suffers cramped hero+actions; verify. | P1 |
| `phaseA/game-390x844.png` | Gameplay / 470×980 | Very dark, low edge/color (0.77 edge). | Portrait capture exists. | Serious concern: board/HUD readability may collapse in portrait or capture is too dark; cannot claim mobile gameplay quality from this alone. | P0 |
| `phaseA/game-844x390.png` | Gameplay / 920×520 | Very dark, low edge/color. | Landscape mobile capture exists. | Same verification blocker as portrait gameplay; dock/pods/board balance uncertain. | P0 |

### 2.2 Competitor references — screenshot-by-screenshot (store creatives, inspected by file + existing analysis)

| File | Game / screen type | Px | Classification | Observed (from file/analysis) | Strengths | Weaknesses / avoid |
|---|---|---:|---|---|---|---|
| `king-01.jpg` | Ludo King / promo gameplay composite | 1052×592 | Promotional | Landscape board + branding; measured board-heavy in similar King frames. | Clear board centrality, familiar Ludo readability. | Promotional polish may hide live HUD complexity. |
| `king-02.jpg` | Ludo King / promo/menu | 1052×592 | Promotional | Brand character/ribbon style. | Strong identity, simple promise. | Mascot-led identity not ownable for us. |
| `king-03.jpg` | Ludo King / promo | 1052×592 | Promotional | Gold/material cues. | Premium cue through material. | Generic mobile-game gloss. |
| `king-04.jpg` | Ludo King / portrait promo | 333×592 | Promotional | Vertical composition. | Mobile-first CTA clarity. | Not gameplay HUD evidence. |
| `king-05.jpg` | Ludo King / portrait promo | 333×592 | Promotional | Character/reward emphasis. | Emotional hook. | Visual noise. |
| `king-06.jpg` | Ludo King / portrait promo | 333×592 | Promotional | Store creative. | Readable at thumbnail. | Ad-like composition. |
| `king-07.jpg` | Ludo King / landscape gameplay-like | 1052×592 | Promotional/gameplay-like | Board central, player cards in gutters per analysis. | Good reference for board dominance. | Exact HUD behavior not observable. |
| `king-08.jpg` | Ludo King / landscape gameplay-like | 1052×592 | Promotional/gameplay-like | Board span 93.8% image height (analysis). | Exceptional board focus. | Overlay cards can obscure edge cells in real play; verify. |
| `king-09.jpg` | Ludo King / landscape gameplay-like | 1052×592 | Promotional/gameplay-like | Board span 90.9%; board ~51% width, gutters ~24%. | Clear spatial hierarchy benchmark. | Static creative; no interaction stress. |
| `king-10.jpg` | Ludo King / promo/menu-event | 1052×592 | Promotional | Dense offer/ribbon/event feel. | Commercial clarity. | Busy, monetization-heavy. |
| `king-11.jpg` | Ludo King / portrait promo | 333×592 | Promotional | Feature card. | Simple message. | Not UI system evidence. |
| `king-12.jpg` | Ludo King / landscape gameplay-like | 1052×592 | Promotional/gameplay-like | Board span 89.9%. | Consistent board-first composition. | Same static caveat. |
| `king-13.jpg` | Ludo King / promo | 1052×592 | Promotional | Social/play framing. | Familiarity. | Generic. |
| `king-14.jpg` | Ludo King / portrait promo | 333×592 | Promotional | Store card. | Thumbnail readability. | No layout detail. |
| `king-portrait-01.jpg` | Ludo King / icon portrait | 480×480 | Promotional/icon | Brand mark/icon. | Recognizable. | Not relevant to in-game UI. |
| `club-01.jpg` | Ludo Club / promo | 333×592 | Promotional | Blue/gold glossy mobile style. | High polish, reward energy. | Glossy casino-like noise. |
| `club-02.jpg` | Ludo Club / promo | 333×592 | Promotional | Character + phone mockup. | Clear focal point. | Mascot dependency. |
| `club-03.jpg` | Ludo Club / promo | 444×592 | Promotional | Ribbon/material treatment. | Gold material cue useful. | Overdecorated. |
| `club-04.jpg` | Ludo Club / promo | 333×592 | Promotional | Mobile card. | Simple CTA hierarchy. | Ad aesthetic. |
| `club-05.jpg` | Ludo Club / promo | 444×592 | Promotional | Event/reward. | Strong value communication. | Dense. |
| `club-06.jpg` | Ludo Club / promo | 444×592 | Promotional | Reward surface. | Hierarchy via ribbon/card. | Too many effects. |
| `club-07.jpg` | Ludo Club / promo | 333×592 | Promotional | Blue/gold. | Consistent brand world. | Not distinctive for us. |
| `club-08.jpg` | Ludo Club / leaderboard-like | 444×592 | Promotional | Gold ribbon header, highlighted row (analysis). | Useful reward/list hierarchy pattern. | Heavy gloss/shadows. |
| `club-09.jpg` | Ludo Club / promo | 444×592 | Promotional | Event/card. | Clear card framing. | Visual clutter. |
| `club-10.jpg` | Ludo Club / promo | 333×592 | Promotional | Mockup. | Thumbnail clarity. | No real HUD detail. |
| `club-11.jpg` | Ludo Club / promo | 444×592 | Promotional | Reward/social. | Emotional reward signal. | Overstimulating. |
| `club-12.jpg` | Ludo Club / promo | 444×592 | Promotional | Board/mockup. | Central object focus. | Tilted mockup distorts layout reading. |
| `club-13.jpg` | Ludo Club / promo | 333×592 | Promotional | Event card. | Simple. | Generic. |
| `club-14.jpg` | Ludo Club / promo | 333×592 | Promotional | Reward card. | Readable. | Generic. |
| `club-15.jpg` | Ludo Club / promo | 444×592 | Promotional | Social play. | Lively. | Cluttered. |
| `club-16.jpg` | Ludo Club / promo | 333×592 | Promotional | Store creative. | Brand consistency. | Little actionable UI detail. |
| `yalla-01.jpg` | Yalla Ludo / promo | 1052×592 | Promotional | Aqua world + mascot. | Strong identity/world. | Mascot/world not transferable; noisy. |
| `yalla-02.jpg` | Yalla Ludo / shop-like | 1052×592 | Promotional | 4-column grid, pill tabs, one image+price (analysis). | Useful density pattern for shop. | Dense; childlike gloss. |
| `yalla-03.jpg` | Yalla Ludo / promo | 1052×592 | Promotional | Feature mix. | High energy. | Too many stimuli. |
| `yalla-04.jpg` | Yalla Ludo / promo | 1052×592 | Promotional | Social/voice. | Social identity. | Clutter. |
| `yalla-05.jpg` | Yalla Ludo / promo gameplay-like | 1052×592 | Promotional | Board centered with social cues (analysis). | Social+board coexistence reference. | Bubbles/overlays risk clutter. |
| `yalla-06.jpg` | Yalla Ludo / promo | 1052×592 | Promotional | Brand world. | Recognizable palette. | Noisy gradients/effects. |
| `yalla-07.jpg` | Yalla Ludo / promo | 1052×592 | Promotional | Event/feature. | Clear commercial messaging. | Overloaded. |
| `yalla-08.jpg` | Yalla Ludo / promo | 1052×592 | Promotional | Voice rooms/social emphasis. | Community signal. | Not board-first. |
| `yalla-09.jpg` | Yalla Ludo / promo | 1052×592 | Promotional | Brand card. | Strong thumbnail. | Generic promo. |
| `yalla-10.jpg` | Yalla Ludo / promo | 1052×592 | Promotional | Feature card. | Readable. | Ad style. |
| `yalla-11.jpg` | Yalla Ludo / promo | 1052×592 | Promotional | Feature card. | Vibrant. | Noisy. |
| `yalla-12.jpg` | Yalla Ludo / promo | 1052×592 | Promotional | Feature card. | Consistent identity. | Busy. |
| `yalla-13.jpg` | Yalla Ludo / promo | 1052×592 | Promotional | Feature card. | Simple CTA. | Promotional only. |

**Competitor evidence quality note:** The collection is useful for **pattern extraction** (board dominance, material cues, reward density), but weak for **live HUD behavior** (animation, timers, error states, chat overlays, real touch ergonomics). This gap was correctly flagged in `COMPETITOR_VISUAL_ANALYSIS.md`.

---

## 3. Verified competitor comparisons

| Dimension | Ludo King (evidence) | Ludo Club (evidence) | Yalla Ludo (evidence) | Verified pattern | Ludo Party implication |
|---|---|---|---|---|---|
| Board dominance (landscape) | **Measured** 89.9–93.8% image height in `king-08/09/12` (`COMPETITOR_VISUAL_ANALYSIS.md`, `references/README.md`) | Not measurable from portrait promos | Not measurable from promos | Board can be dominant when gutters carry identity | Our benchmark C1 ≥78% desktop is reasonable minimum; current 1366 gap (75%) is real. |
| Player info placement | Corner/gutter cards, ~21% width (`king-09` analysis) | Corner cards/bubbles in mockups | Avatars/rings in promos | Identity at edges, not over track | Keep pods/cards outside track; reduce card chrome. |
| Dice prominence | Large die near board edge (`king` analysis) | Glossy 3D die | Dice tray/prominent cube | Dice is primary action object | Make roll/dice primary but not oversized; one clear state. |
| Button density | Small header icons, large die/button | Dense promo UI | Dense social/shop UI | Commercial Ludo apps trend dense | **Avoid copying density**; this is our differentiation opportunity. |
| Lobby/multiplayer | Lobby/private room indicated | Invite/room cards | Voice seats/social | Social presence matters | Lobby should prioritize room code, players, ready/start; secondary social in drawers. |
| Typography/color/material | Rounded heavy sans, saturated classic board, gold material | Glossy gold/blue, heavy rounded type | Aqua world, outlined promo type | Strong material identity aids recall | Pick one calm material system; avoid glossy/casino/mascot copying. |
| Mobile vs desktop | Landscape gameplay evident | Portrait promos dominate | Portrait promos dominate | Many competitors optimize for phone-first marketing; gameplay clarity varies | We must verify real gameplay at 390×844 and 844×390 with live captures, not promo logic. |

**Verified claim check:**

- **Supported:** “Ludo King landscape creatives keep board very dominant.” Evidence: measured 90.9/89.9/93.8% in `COMPETITOR_VISUAL_ANALYSIS.md` + method in `references/README.md`.
- **Supported:** “Reference set is store creatives, some promotional composites.” Evidence: both reference docs state it.
- **Partially supported:** Screen-by-screen feature presence table in competitor analysis. Evidence exists as creatives, but some cells infer behavior not directly observable; should be treated as “appears in creative”, not “confirmed live behavior”.
- **Unsupported to claim as user outcome:** “Visual redesign delivered / improved” in `VISUAL_REDESIGN_REPORT.md`. Contradicted by current user instruction and product reality (“still looks crowded, outdated, and visually generic”). The report is evidence of an attempt, not acceptance.

---

## 4. Previous design failure analysis

| Previous claim / artifact | Evidence | Verification outcome | Why it likely failed to produce noticeable improvement |
|---|---|---|---|
| `VISUAL_REDESIGN_REPORT.md` declares Lumen Court delivered, measured, improved | Report itself + `mvp-screenshots/*` referenced | **Not accepted as final success** | A visual report can pass local checks yet still feel generic/crowded in real product context. The user’s current feedback is the decisive product signal. |
| `ART_DIRECTION.md` defines strong material system (ivory court, gold, jewels, aurora night) | Spec exists | **Intent verified, effect unverified** | Material tokens alone do not fix hierarchy/crowding. If layout density and competing surfaces remain, the screen still reads noisy. |
| `PROTOTYPE_COMPARISON.md` selected A (Lumen Court) by weighted score | Prototype renders/docs | **Decision record verified** | Prototypes were isolated boards/HUD slices; real app includes menu, lobby, drawers, chat, gifts, settings, themes, legacy CSS layers. |
| `VISUAL_QUALITY_BENCHMARK.md` shows some passes (1920 board 83.9%, 390 width 93.8%) | DOM measurements | **Partially true** | Passing board-share thresholds does not guarantee perceived calm, premium quality, or clear action hierarchy. G1-G4 remain. |
| “No behavior selector renamed / no gameplay change” (impl plan) | `IMPLEMENTATION_PLAN.md` | **Good constraint** | Correct constraint, but preserved DOM/CSS accumulation also preserved complexity. |
| Lumen/neon/tournament/reference/party layers added as overrides | `index.html` loads 11 CSS files incl. `tournament.css`, `neon.css`, `lumen.css` (all late) | **High-risk** | Cascade stacking increases specificity wars and visual inconsistency. `neon.css`/`lumen.css` contain many `!important` overrides. |
| Board art separated into `board-art.js` | WIP files present, `board.js` still large | **Partially good** | Separation helps, but two visual systems (old neon/tournament + lumen) can coexist in perception. |
| Phase A captures show very dark mobile/menu states | Phase A metrics/files | **Current problem evidence** | Dark, low-edge, low-colorfulness captures suggest readability/focus issues; redesign must be validated against these, not only new post-hoc screenshots. |

**Root-cause summary:** previous attempts optimized **surface styling and isolated board prototypes** more than **end-to-end information architecture, interaction density, and cascade discipline**. The result can be “different” without being “clearer, calmer, or more professional”.

---

## 5. Prioritized design problems (current actual interface)

> Priorities based on Phase A captures, DOM structure, CSS cascade audit, and benchmark gaps. Measurements are included where available; where not measured in-session, marked as measurement needed.

### P0 — Fundamental blockers to professional visual experience

| ID | Problem | Evidence | User impact | Measurement / verification needed |
|---|---|---|---|---|
| P0-1 | **Visual direction fragmentation / cascade conflict** | `index.html` loads 11 CSS files in order ending with `party.css`, `reference.css`, `tournament.css`, `neon.css`, `lumen.css`. `neon.css` ~59KB, `lumen.css` ~27KB, many `!important`. | UI reads inconsistent, “patched”, or theme-colliding; hard to achieve calm premium feel. | Build a selector/cascade map; count `!important`, overlapping selectors for `#screen-game`, `.dock`, `.p-chip`, `.board-frame`. |
| P0-2 | **Mobile gameplay readability unproven / likely weak** | Phase A `game-390x844.png`, `game-844x390.png` have mean luma ~15, dark ~95%, edge proxy ~0.8, very low bright/colorfulness. | Core gameplay may be hard to read on phones; unacceptable for product. | Re-capture live mobile gameplay with controlled exposure/theme; measure board share, text contrast, tap targets, FPS. |
| P0-3 | **No single source of visual truth** | Multiple art directions/docs exist (Royal Arcade, Neon Void in board.js comments, Lumen Court docs, untracked `neon.css/lumen.css/tournament.css`). | Team/design decisions drift; redesigns become layer accumulation. | Choose and document one direction after user approval; deprecate others. |
| P0-4 | **Evidence mismatch / false confidence risk** | `VISUAL_REDESIGN_REPORT.md` claims delivery; user states still crowded/outdated/generic. | Future work may repeat same mistake. | Require approval gates with side-by-side Phase A vs new captures and rubric scoring. |

### P1 — Major hierarchy and layout problems

| ID | Problem | Evidence | User impact | Measurement / verification needed |
|---|---|---|---|---|
| P1-1 | **Game HUD density/competition** | `index.html` game screen includes top bar (logo, code pill, players count, room title, chat/sound/settings/exit), 4 pods, board, dock with surrender/rewards/skins/themes/gift/dice/status/roll/chat/emoji/reaction panels. | Board competes with controls; turn focus unclear. | Count simultaneous visible controls at 1920/1366/390x844; measure % viewport occupied by non-board chrome. |
| P1-2 | **Menu has multiple competing calls-to-action** | Menu DOM: profile, logo, coins/gems/bell/admin/settings/sound/help, hero, 3 side buttons, big Play, Join/Play Friends, stats. | New user hesitation; no calm focal point. | Eye-path test: 5-second first-click test; measure CTA contrast/size/spacing. |
| P1-3 | **Mode selection is dense and mixed intent** | Mode screen: 4 large cards; Echo card contains 4 mode buttons + league link; avatar selector; hero image. | Cognitive overload before play. | Count choices above fold; measure tap target spacing and reading order. |
| P1-4 | **Responsive layout not intentionally designed per breakpoint** | Phase A has 1366/844x390/390x844 captures but dark/low-signal mobile outputs; benchmark G1/G2 indicate layout compromises. | Mobile/landscape feels squeezed or unstable. | Define per-breakpoint layout spec and verify with live DOM rects + screenshots. |
| P1-5 | **Status/feedback visibility risk in forms** | `04-join-desktop.png` and `04-join-attempt.png` have identical metrics. | Users may miss join errors/state changes. | Visual inspection + contrast/focus/error-state audit. |

### P2 — Secondary styling and refinement issues

| ID | Problem | Evidence | User impact | Measurement / verification needed |
|---|---|---|---|---|
| P2-1 | **Material/effect overuse** | `neon.css`/`lumen.css` include glows, gradients, clip-paths, heavy shadows, many decorative selectors. | Can feel dated/game-template rather than premium calm. | Reduce decorative effects; run accumulation audit. |
| P2-2 | **Typography/spacing consistency unknown** | Multiple CSS systems; token files exist but late override layers. | Subtle amateur feel. | Token audit: font sizes, radii, spacing, shadows, color ramps. |
| P2-3 | **Settings/create visual sparsity or low contrast** | `03-create-desktop.png`, `05-settings-desktop.png` low luma/edge. | Utility screens feel unfinished. | Contrast and layout audit at all breakpoints. |
| P2-4 | **Icon/surface semantics overlap** | Dock includes rewards/skins/themes/gift/chat/emoji/surrender; menu also has bell/rewards/themes paths. | Users learn multiple paths inconsistently. | Information architecture map and task-frequency ranking. |

---

## 6. Five genuinely different creative directions

> These are **original strategy directions** for Ludo Party, not implementation. They deliberately avoid copying competitor mascots/ribbons/skins. All preserve Ludo geometry/contracts.

### Direction 1 — **Atelier Boardroom** (Quiet Luxury, tactile editorial)

| Aspect | Definition |
|---|---|
| Visual identity | Calm, private, premium tabletop room; “designed object” not arcade app. |
| Board architecture | Board as centered physical object on matte felt/plaster surface; thin metal frame; no neon/plasma. |
| Cell design language | Crisp inlaid cells with subtle bevel; safe/star as understated embossed mark; home lanes as tonal inlay. |
| Player bases | Soft stone/quartz quadrants with clear seat-color edge and small monogram. |
| Dice and pieces | Dice: matte ivory/resin with sharp pip contrast. Pieces: weighted lacquer or ceramic with one material highlight. |
| Main menu | One hero board/object, one primary “Play”, secondary actions as quiet text/icon row below. |
| Gameplay HUD | Edge-anchored slim identity rails; bottom action tray with dice + roll + status only. |
| Lobby | Card-like table invite: room code, seats, ready/start; chat/gifts behind drawer. |
| Typography | Editorial serif/display for brand moment + clean geometric sans for UI; strict tabular numerals. |
| Materials/lighting | Felt, stone, brushed brass, soft studio light, long soft shadows. |
| Why different from Ludo competitors | Replaces saturated mobile-game gloss with calm physical luxury and low UI density. |

### Direction 2 — **Civic Modern** (Architectural public board, bright clarity)

| Aspect | Definition |
|---|---|
| Visual identity | Contemporary civic/wayfinding clarity: bright, airy, confident, highly legible. |
| Board architecture | Board as modular tiled plaza/map with strong grid and clear zoning. |
| Cell design language | Flat high-contrast tiles, large numerically-agnostic iconography for safe/start/home; thick but calm keylines. |
| Player bases | Architectural “districts” with colored structural beams/corners. |
| Dice and pieces | Dice: solid enamel cube with oversized pips. Pieces: simple machined tokens with clear silhouette. |
| Main menu | Bright poster layout: brand, one Play block, three secondary tiles. No hero clutter. |
| Gameplay HUD | Top thin status strip; player cards as compact badges; dock as fixed 3-action cluster. |
| Lobby | Structured table/list layout, strong labels, ready states as clear chips. |
| Typography | Grotesk sans with large sizes and strict hierarchy; no decorative display. |
| Materials/lighting | Matte ceramic, powder-coated metal, daylight; almost no glow. |
| Why different from Ludo competitors | Anti-gloss, anti-casino, anti-mascot; looks like a modern public product/system. |

### Direction 3 — **Museum Play** (Gallery object, curated color)

| Aspect | Definition |
|---|---|
| Visual identity | Contemporary art gallery: board is exhibited object, UI is caption-like. |
| Board architecture | Floating framed board on neutral gallery wall/floor tone; generous margins. |
| Cell design language | Precise geometric cells with subtle color fields; safe cells as small inlaid brass star. |
| Player bases | Color-field plinths; seat identity through shape + color + label. |
| Dice and pieces | Dice: stone/resin cube. Pieces: sculptural minimal pawns with matte finish. |
| Main menu | Sparse: name, one artwork-like board preview, Play, small utility icons. |
| Gameplay HUD | “Caption cards” at corners/edges with minimal metadata; actions in one understated bar. |
| Lobby | Invitation card layout with ample whitespace and clear seat slots. |
| Typography | Humanist serif for headings, neutral sans for UI labels. |
| Materials/lighting | Plaster, oak, brushed metal, museum track lighting. |
| Why different from Ludo competitors | Treats game as curated object; extreme restraint and whitespace, rare in Ludo apps. |

### Direction 4 — **Soft Kinetic Toy** (playful but premium, tactile motion)

| Aspect | Definition |
|---|---|
| Visual identity | Premium playful toy product: warm, friendly, tactile, not childish casino. |
| Board architecture | Soft molded board tray with rounded outer frame and clear inner grid. |
| Cell design language | Rounded-square cells with gentle depth; safe/home indicated by icon + color + emboss. |
| Player bases | Rounded “home docks” with large piece sockets and color identity. |
| Dice and pieces | Dice: chunky rounded resin with slight bounce animation. Pieces: soft capsule pawns. |
| Main menu | Friendly centered composition, big Play, two secondary cards; small animated toy cues only on interaction. |
| Gameplay HUD | Large touch-friendly bottom dock; player cards as colorful but calm pills. |
| Lobby | Playroom table cards with clear ready states and avatars. |
| Typography | Rounded sans with disciplined weights/sizes; high readability. |
| Materials/lighting | Soft plastic/resin, matte rubber, warm daylight, subtle shadows. |
| Why different from Ludo competitors | Keeps fun/tactility but removes aggressive gloss, mascots, and monetization noise. |

### Direction 5 — **Heritage Inlay** (modern Arabic craft, geometric ornament restraint)

| Aspect | Definition |
|---|---|
| Visual identity | Contemporary Arabic craft/inlay: geometric pattern used sparingly as structure, not decoration overload. |
| Board architecture | Board as inlaid wooden/stone table with geometric frame motif at perimeter only. |
| Cell design language | Clear square cells; pattern appears only in safe/home markers or frame corners; track remains plain. |
| Player bases | Inlay medallions with seat color and geometric signature. |
| Dice and pieces | Dice: bone/resin with etched pips. Pieces: turned wood/metal cap pawns. |
| Main menu | Centered emblem + board preview; Play primary; Arabic/English typography balanced. |
| Gameplay HUD | Compact side badges and bottom tray; ornament never behind text or track. |
| Lobby | Majlis-table invite card: room code, seats, ready; minimal ornament border. |
| Typography | High-quality Arabic-first sans/display pairing; careful Latin companion. |
| Materials/lighting | Walnut, brass, stone, linen; warm evening light. |
| Why different from Ludo competitors | Culturally distinctive and premium without copying Yalla/Ludo King/Ludo Club visual tropes. |

---

## 7. Scoring matrix (1–10)

Scoring rubric: 1=poor, 5=acceptable, 10=excellent. Scores are evidence-informed judgments; not user-validated.

| Direction | Originality | Visual elegance | Readability | Board-game identity | Gameplay clarity | Mobile usability | Technical feasibility | Distinction from competitors | Weighted total* |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| 1. Atelier Boardroom | 8 | 9 | 8 | 9 | 8 | 7 | 7 | 8 | **8.1** |
| 2. Civic Modern | 7 | 7 | 10 | 7 | 10 | 9 | 9 | 8 | **8.5** |
| 3. Museum Play | 9 | 9 | 7 | 8 | 7 | 6 | 7 | 10 | **7.9** |
| 4. Soft Kinetic Toy | 7 | 7 | 8 | 9 | 8 | 8 | 8 | 7 | **7.8** |
| 5. Heritage Inlay | 9 | 8 | 7 | 9 | 7 | 7 | 6 | 9 | **7.8** |

\*Weighted total uses: Originality 15%, Elegance 15%, Readability 20%, Board-game identity 10%, Gameplay clarity 15%, Mobile usability 10%, Technical feasibility 10%, Distinction 5%.

### Score rationale (evidence/reasoning)

| Direction | Why these scores | Main risk |
|---|---|---|
| Atelier Boardroom | Strong premium calm fit; aligns with “less crowded” goal. Readability good if contrast disciplined. Feasibility moderate due material rendering/tokens. | Can become too muted on low-end mobile screens if contrast not tuned. |
| Civic Modern | Best clarity/mobile/system feasibility. Easy to map to existing DOM/components and accessibility targets. Less “luxury object” but very professional. | May feel utilitarian if not carefully branded. |
| Museum Play | Most original and distinctive; excellent for brand memorability. But whitespace/object framing can reduce mobile gameplay density and clarity. | Beautiful stills, weaker in live play ergonomics. |
| Soft Kinetic Toy | Good board identity and mobile friendliness; feasible with existing SVG/animation. Less distinctive vs mobile game market. | Can drift into generic casual-game look. |
| Heritage Inlay | Strong cultural distinction and originality. Risk: ornament/pattern can harm readability and implementation complexity. | Decorative drift; harder to keep calm/minimal. |

---

## 8. Recommended design strategy

## Recommendation: **Hybrid “Civic Atelier”** (primary: Civic Modern clarity, secondary: Atelier Boardroom material restraint)

### Why this hybrid
- **Civic Modern** wins where the product is currently failing: clarity, hierarchy, mobile usability, gameplay focus, feasibility. Evidence: P0/P1 issues are mostly density/hierarchy/readability, not lack of decoration.
- **Atelier Boardroom** supplies the premium feel the user asked for: calm materials, restrained palette, tactile board object. It prevents Civic Modern from becoming sterile.
- **Museum Play / Heritage Inlay** remain inspiration sources, not base systems, because their risks (mobile clarity/ornament complexity) are high for the current state.

### Strategic principles

1. **One dominant focus per screen.** Menu: Play. Lobby: Room + Ready/Start. Gameplay: Board + turn + roll.
2. **Board is the product.** Non-board chrome must be visually quieter than track/cells/pieces. Target: preserve/beat benchmark C1/C2 without sacrificing clarity.
3. **Calm by subtraction.** Remove redundant entry points/loops before adding style. No ambient pulsing/glow behind board.
4. **Material, not effects.** Use few tactile cues (edge, surface, shadow depth) instead of neon/glass/particle stacks.
5. **Context-sensitive controls.** Secondary actions (themes/skins/gifts/chat details) move into drawers/sheets; primary in-game dock limited.
6. **Token-first, cascade-disciplined.** One token source, one component layer, one screen layout layer; avoid late `!important` wars.
7. **Preserve contracts.** No geometry/rule/server/socket/ID-hook breakage. `shared/ludo.js` and board-adapter contracts remain authoritative.

### Board redesign principles (geometry preserved)

- Keep 15×15 grid, 52-track, 4 home lanes, 8 safe cells, base slots, exact logical mapping from `shared/ludo.js`.
- Redesign visual language only: cell fills/strokes, base treatment, safe markers, center seal, frame, piece silhouette styling.
- Safe cells and start cells must be identifiable by **shape + icon + tone**, not hue alone.
- Player seat identity must be consistent across board, pods, dice glow/accent, turn state.
- No perspective tilt, no board-edge overlapping controls, no decorative texture that reduces cell edge contrast.

### Gameplay HUD layout principles

- **Top bar:** minimal status (room, players, menu/settings). No marketing/logo dominance.
- **Player identity:** 4 compact pods/cards anchored off-board; active state obvious (border/scale/timer/text), color not sole indicator.
- **Bottom dock:** 3 primary zones max: left utility, center dice+status+roll, right comms. Secondary controls in sheet.
- **Chat/emoji/gifts:** contextual overlays/drawers; never permanently cover board.
- **Turn clarity:** status text + active pod + movable-piece cue. One motion cue at a time.

### Main menu and lobby principles

- **Menu:** one primary CTA (Play). Secondary: Join/Rooms, Customize/Settings as quiet secondary. Remove equal-weight button clusters.
- **Lobby:** room code prominent, player slots clear, ready/start dominant, rules/settings secondary.
- **No dead-end promo blocks** on core flow screens.
- **Social features visible but not noisy.**

### Responsive layout requirements (must be designed, not scaled)

| Viewport | Layout intent | Board target | HUD target | Acceptance checks |
|---|---|---:|---|---|
| 1920×1080 | Spacious desktop | ≥85% height stretch goal; ≥78% required | Pods in gutters, dock below/side with clear spacing | No overlap, 5s focus = board/turn. |
| 1366×768 | Laptop | ≥78% height required | Compact pods, reduced chrome, no secondary persistent bar | C1 pass or documented tradeoff; no clipping. |
| 844×390 | Phone landscape | Max height within safe areas | Dock becomes side rail or compact bottom strip; no over-board controls | Touch targets ≥44 primary/40 secondary; status visible. |
| 390×844 | Phone portrait | ≥90% width required | Pods above/beside in compact rows; dock 2-3 rows max, no overlap | Board readable, roll/status visible, no scroll traps. |

### Technical implementation considerations (for later, after approval)

- **CSS cascade cleanup first:** inventory selectors, remove/contain `neon.css`/`reference.css`/`tournament.css` conflicts; establish layer order and token ownership.
- **Component contract preservation:** keep IDs/classes used by `app.js`, `menu.js`, `board.js`, socket handlers.
- **Board visual layer:** keep `board.js` geometry/hit areas; isolate paint in one module; avoid duplicate renderers.
- **3D/2D consistency:** one palette source for chips, dice, pawns, turn indicators.
- **Performance:** avoid heavy always-on blur/shadow/filters on mobile; test on low-end devices.
- **Accessibility:** contrast checks, focus-visible, 44px targets, reduced motion, screen-reader labels.
- **Evidence gate:** before/after screenshots at all required viewports + DOM rect measurements + interaction smoke.

---

## 9. Measurable acceptance criteria

### Visual hierarchy & calm

- [ ] 5-second test (internal): ≥80% of reviewers identify primary action on Menu and primary game state (whose turn / roll) within 5 seconds.
- [ ] Simultaneous visible primary+secondary controls in gameplay: ≤8 desktop, ≤6 mobile (excluding board cells/pieces).
- [ ] No permanent overlapping controls/panels over board track at 1920×1080, 1366×768, 844×390, 390×844.

### Composition / board dominance

- [ ] Board share ≥78% viewport height at ≥1280×720 landscape (C1).
- [ ] Board share ≥90% viewport width at 390×844 portrait (C2).
- [ ] Board remains square (0.98–1.02 draw ratio) and centered.

### Readability & accessibility

- [ ] Primary controls ≥44×44 CSS px; secondary ≥40×40 mobile, ≥44 desktop where possible.
- [ ] Text contrast meets WCAG AA for normal text; status/turn indicators not color-only.
- [ ] Focus-visible present for keyboard/touch-assist navigation on key controls.

### Responsive behavior

- [ ] No horizontal/vertical clipping of board, pods, dock, critical status at four required viewports.
- [ ] Mobile portrait dock uses non-overlapping rows/areas; status and roll visible simultaneously.

### Product integrity

- [ ] `npm test` passes.
- [ ] No changes to `shared/ludo.js` rules/geometry behavior or server-authoritative flow.
- [ ] Multiplayer room/join/chat/gifts/skins/themes still functional (smoke test).

### Evidence

- [ ] Before/after screenshot set captured for same viewports/states.
- [ ] DOM measurement table recorded (board rect, dock rect, overlaps, target sizes).
- [ ] All major claims in final report cite local screenshot/doc or verifiable external source.

---

## 10. Outstanding research gaps

| Gap | Why it matters | Needed evidence | Priority |
|---|---|---|---|
| Direct pixel visual inspection in this session | I could not see image pixels directly via model vision; used metrics/docs/code | Human/vision pass over all Phase A and reference images; annotate findings | P0 |
| Live competitor gameplay footage/screenshots | Store creatives miss real HUD behavior, animation, touch ergonomics | Captured gameplay videos/screenshots (mobile/desktop) for Yalla, Ludo King, Ludo Club | P1 |
| Apple HIG / Epic / Asmodee external text extraction | External sources were JS/403/DNS/402 constrained in-session | Save Markdown/PDF/screenshots into `docs/references/external/` with URL+date | P1 |
| Current mobile gameplay actual visual quality | Phase A mobile gameplay metrics are very dark/low detail | Fresh live captures on 390×844 and 844×390, confirmed theme/state | P0 |
| Accessibility measurements | No contrast/tap-target audit report in current pass | Axe/Playwright contrast + focus + target-size audit | P1 |
| User perception testing | “Premium/calm/original” is partly subjective | 5-second tests and preference tests with target users | P2 |
| Performance on low-end mobile | Visual effects may harm feel/perf | FPS/long-task profiling on mid/low devices | P2 |

---

## Final synthesis (strongest findings)

1. **The core problem is not “missing style”, it is hierarchy + density + visual fragmentation.** Evidence: Phase A screen inventory shows many simultaneous controls; `index.html` loads 11 CSS layers with late override files (`neon.css`, `lumen.css`, `tournament.css`) and heavy `!important` usage.
2. **Previous Lumen Court work is a useful artifact, not a validated success.** Evidence: `VISUAL_REDESIGN_REPORT.md` claims improvement, but the user reports the live product still looks crowded/outdated/generic; benchmark gaps G1-G2 remain.
3. **Competitors prove board dominance and identity work, but also show density/gloss traps to avoid.** Evidence: Ludo King board-height measurements 89.9–93.8% (`COMPETITOR_VISUAL_ANALYSIS.md`); Yalla/Ludo Club creatives show strong identity but often promotional density/gloss.
4. **The safest distinctive strategy is Civic Modern clarity + Atelier Boardroom restraint.** It directly targets P0/P1 failures, preserves Ludo readability, and is feasible in the existing architecture.

**No implementation was performed.** Awaiting explicit user approval before any prototype/design changes.