# Ludo Party — Visual Validation Gate

**Date:** 2026-12-03  
**Mode:** Research/validation only. **No Phase C approval. No implementation.** No CSS/HTML/JS/SVG/asset/source-code modification, no prototype, no commit/push. Existing work preserved.

## 0. Scope and evidence boundary

- **Purpose:** Present visual evidence for human review before any Phase C decision. This gate addresses P0 gap: direct model pixel-vision was not available in-session; decisions must be made by human review of the actual screenshots/contact sheets below.
- **Artifacts created (research-only):** `docs/research/visual-validation/01-current-phaseA-contact-sheet.jpg`, `02-competitor-contact-sheet.jpg`, `03-previous-attempts-contact-sheet.jpg`, `04-concept-A-civic-modern.jpg`, `05-concept-B-atelier-boardroom.jpg`, `06-concept-C-civic-atelier-hybrid.jpg`.
- **Original evidence remains authoritative:** contact sheets are for review convenience; original files are linked in tables.
- **Classification discipline:** items are marked **Observed** (visible in capture/DOM/code/metric), **Inference** (plausible from evidence, needs human visual confirmation), or **Gap** (cannot confirm). Competitor images are **store creatives/promotional** unless clearly gameplay-like.

---

## 1. Visual evidence presentation

### 1.1 Current Ludo Party — Phase A (actual app captures)

> Originals: `docs/redesign-audit/screenshots/phaseA/`. These are the current running interface baseline for critique.

![Current Ludo Party Phase A contact sheet](./visual-validation/01-current-phaseA-contact-sheet.jpg)

| Original | Viewport/screen | Direct link |
|---|---|---|
| 01-menu-desktop.png | 1000×700 menu | `docs/redesign-audit/screenshots/phaseA/01-menu-desktop.png` |
| 02-mode-desktop.png | 1000×700 mode | `docs/redesign-audit/screenshots/phaseA/02-mode-desktop.png` |
| 03-create-desktop.png | 1000×700 create | `docs/redesign-audit/screenshots/phaseA/03-create-desktop.png` |
| 04-join-desktop.png | 1000×700 join | `docs/redesign-audit/screenshots/phaseA/04-join-desktop.png` |
| 05-settings-desktop.png | 1000×700 settings | `docs/redesign-audit/screenshots/phaseA/05-settings-desktop.png` |
| 06-gameplay-desktop.png | 1000×700 gameplay | `docs/redesign-audit/screenshots/phaseA/06-gameplay-desktop.png` |
| menu-1366x768.png | 1400×860 menu responsive | `docs/redesign-audit/screenshots/phaseA/menu-1366x768.png` |
| menu-1920x1080-edge.png | 1920×1080 menu edge case | `docs/redesign-audit/screenshots/phaseA/menu-1920x1080-edge.png` |
| menu-390x844.png | 470×980 menu portrait | `docs/redesign-audit/screenshots/phaseA/menu-390x844.png` |
| menu-844x390.png | 920×520 menu landscape | `docs/redesign-audit/screenshots/phaseA/menu-844x390.png` |
| game-390x844.png | 470×980 gameplay portrait | `docs/redesign-audit/screenshots/phaseA/game-390x844.png` |
| game-844x390.png | 920×520 gameplay landscape | `docs/redesign-audit/screenshots/phaseA/game-844x390.png` |

### 1.2 Competitor references (selected originals / store creatives)

> Originals: `docs/references/originals/*` (43 files). Thumbs used in sheet for readable review; all are store creatives/promotional, some gameplay-like. See `docs/references/README.md`.

![Competitor reference contact sheet](./visual-validation/02-competitor-contact-sheet.jpg)

| Sheet sample | Classification | Why included | Original |
|---|---|---|---|
| Ludo King 08/09/12 | Gameplay-like promo | Board dominance, corner identity placement | `docs/references/originals/king/king-08.jpg`, `king-09.jpg`, `king-12.jpg` |
| Ludo King 01 | Promo/menu | Brand packaging, familiar Ludo identity | `.../king-01.jpg` |
| Ludo Club 08/12/03/15 | Promo/reward/mockup | Gold/ribbon density, reward hierarchy, clutter caution | `docs/references/originals/club/club-08.jpg` etc. |
| Yalla 02/05/08/01 | Promo/shop/gameplay-like | 4-col shop density, social overlay, aqua world identity | `docs/references/originals/yalla/yalla-02.jpg` etc. |

### 1.3 Previous prototype attempts / MVP captures

> Historical artifacts only. They are **not** approved direction or evidence of accepted final quality. Originals: `docs/prototypes/shots/*`, `docs/mvp-screenshots/*`.

![Previous attempts contact sheet](./visual-validation/03-previous-attempts-contact-sheet.jpg)

| Artifact | Type | Observation | Caution |
|---|---|---|---|
| `board-a-lumen-1366.png` | Isolated board prototype | More material/detail than current baseline; board-centric. | Isolated board != whole product experience. |
| `board-b-prism-1366.png`, `board-c-verdan-1366.png` | Isolated board prototypes | Alternative material explorations. | Not tested in full HUD/menu/mobile flows. |
| `hud-a-lumen-1366/844x390/390x844.png` | HUD prototype slices | Attempts to simplify around board. | Real app still carries dense legacy chrome/CSS. |
| `mvp-screenshots/after-*-game.png` | MVP "after" captures | Show redesign attempt in product context. | User reports still crowded/outdated/generic; cannot be treated as success. |

---

## 2. Human visual review preparation (current screens)

> Use originals for final judgment. Findings below combine **Observed** DOM/code/metrics with **Inference** requiring human confirmation. Metrics cited from prior synthesis: mean luma, dark%, bright%, edge proxy, colorfulness.

### 2.1 Menu — `01-menu-desktop.png` (1000×700)

| Review question | Assessment | Evidence / confidence |
|---|---|---|
| What attracts attention first? | **Inference:** logo/hero/play cluster compete; Play CTA likely strongest but not isolated. | DOM: logo, profile card, coins/gems/tool icons, hero, 3 side buttons, `.party-play`, 2 sub actions, stats (`public/index.html`). Metric: dark 88.8%, moderate edge 2.12. |
| What competes with the main gameplay area? | N/A (menu). Competes with primary action: profile/stats/tool cluster/side rail/hero. | **Observed** DOM density. |
| Which controls are redundant? | **Inference:** bell/settings/sound/help in top area + possible settings paths elsewhere; side rail (quests/rewards/skins) may duplicate lower-priority destinations. | **Observed** multiple entry points; **Gap** needs product intent confirmation. |
| Where is visual congestion most severe? | **Inference:** top-right utility cluster and mid-screen between hero, side buttons, Play, sub-actions. | **Observed** DOM grouping. |
| What makes the board look outdated? | N/A; hero/brand treatment may feel template-like. | **Inference** from "generic arcade" pattern, not pixel-verified. |
| Remove/group/reduce/relocate? | **Group** utilities into overflow/settings; **Reduce** side rail prominence; **Relocate** secondary stats below fold or into profile; **Keep** one dominant Play CTA. | Design recommendation, pending visual confirmation. |

### 2.2 Mode — `02-mode-desktop.png` / `02b-mode-desktop.png`

| Review question | Assessment | Evidence / confidence |
|---|---|---|
| What attracts attention first? | **Inference:** mode cards grid; Echo card likely heavy because it contains nested actions. | DOM: 4 mode cards, Echo has 4 mode buttons + league link; avatar selector; hero image. |
| What competes with the main gameplay area? | N/A. Competes with choosing a single mode: nested Echo actions + avatar selector. | **Observed** DOM. |
| Which controls are redundant? | **Inference:** hero image on mode screen; multiple Echo sub-modes presented at same visual weight as top-level choices. | **Gap**: confirm if all modes need equal prominence. |
| Where is visual congestion most severe? | **Inference:** Echo card and lower avatar selector area. | **Observed** nested controls. |
| What makes the board look outdated? | N/A. | - |
| Remove/group/reduce/relocate? | **Group** Echo sub-modes behind one "Echo" entry then secondary selection; **Reduce** decorative hero; **Relocate** avatar to profile/customize. | Recommendation. |

### 2.3 Create — `03-create-desktop.png` / `03b-create-desktop.png`

| Review question | Assessment | Evidence / confidence |
|---|---|---|
| What attracts attention first? | **Gap / high concern:** `03-create-desktop.png` has bright 0.0%, edge proxy 0.36, colorfulness 12.9 — very low visual signal. | **Observed** metrics. Human must confirm if capture is dark/blank/low contrast. |
| What competes with the main gameplay area? | N/A. | - |
| Which controls are redundant? | **Gap** — cannot confirm from metrics alone. | Needs visual inspection. |
| Where is visual congestion most severe? | **Inference:** likely not congestion but **low hierarchy/contrast** in 03; 03b has more signal. | **Observed** metric delta. |
| What makes the board look outdated? | N/A. | - |
| Remove/group/reduce/relocate? | **Verify** contrast/hierarchy first; then **reduce** options to essential room creation fields; **group** advanced settings. | Conditional. |

### 2.4 Join — `04-join-desktop.png` / `04-join-attempt.png`

| Review question | Assessment | Evidence / confidence |
|---|---|---|
| What attracts attention first? | **Gap** — visually near-identical metrics (mean ~25.7, dark ~93.2, edge ~1.85). | **Observed** metric parity. |
| What competes with the main gameplay area? | N/A. | - |
| Which controls are redundant? | **Gap**. | Visual review needed. |
| Where is visual congestion most severe? | **Inference:** probably low; main risk is weak feedback, not congestion. | Metric parity suggests state change not salient. |
| What makes the board look outdated? | N/A. | - |
| Remove/group/reduce/relocate? | **Add/promote** error/validation state visibility (future design requirement); keep form simple. | P1 feedback clarity. |

### 2.5 Settings — `05-settings-desktop.png`

| Review question | Assessment | Evidence / confidence |
|---|---|---|
| What attracts attention first? | **Gap** — darkest screen (mean 18.2, dark 96%, bright 1.4%). | **Observed** metrics. |
| What competes with the main gameplay area? | N/A. | - |
| Which controls are redundant? | **Gap** — requires visual inspection of settings groups. | - |
| Where is visual congestion most severe? | **Inference:** either dense settings or poor contrast/spacing; metrics suggest low visibility rather than busy edges. | **Observed** low edge/color. |
| What makes the board look outdated? | N/A. | - |
| Remove/group/reduce/relocate? | **Group** settings by frequency (Audio/Display/Game/Account); **reduce** visible at once; **improve** contrast and row spacing. | Recommendation. |

### 2.6 Gameplay Desktop — `06-gameplay-desktop.png` (1000×700)

| Review question | Assessment | Evidence / confidence |
|---|---|---|
| What attracts attention first? | **Inference:** board likely central, but header pills, 4 player pods, and bottom dock compete. Metrics show brightest/most colorful Phase A screen (mean 92.7, edge 5.43). | **Observed** metrics + DOM: top bar has code pill/count/room title/chat/sound/settings/exit; 4 `.p-chip` pods; dock has surrender/rewards/skins/themes/gift/dice/status/roll/chat/emoji. |
| What competes with the main gameplay area? | **Primary competition:** bottom dock action cluster, 4 player pods, top bar controls. **Secondary:** chat/emoji/gift/theme affordances. | **Observed** DOM/code. |
| Which controls are redundant? | **Inference:** themes/skins/gift/surrender/chat/emoji as simultaneous dock-level controls; room title+code+count+icons can be compressed. | **Observed** many simultaneous affordances; needs frequency validation. |
| Where is visual congestion most severe? | **Inference:** bottom dock and corners where pods meet board margin; top bar on smaller widths. | **Observed** DOM; benchmark G2 shows 34px icons in 844x390 landscape. |
| What makes the board look outdated? | **Inference:** heavy treatment/glow/texture or generic board-art style competing with readability; possible legacy neon/tournament/lumen layer blend. `board.js` has "NEON VOID" palette comment while Lumen docs exist. | **Observed** code/docs fragmentation; visual confirmation required. |
| Remove/group/reduce/relocate? | **Remove** persistent secondary actions from dock; **Group** chat/emoji/gift/theme/skins into drawers; **Reduce** pod chrome and top-bar icons; **Relocate** surrender to overflow; keep dice/status/roll primary. | Strong P0/P1 recommendation. |

### 2.7 Responsive menu — `menu-1366x768.png`, `menu-1920x1080-edge.png`, `menu-390x844.png`, `menu-844x390.png`

| Screenshot | Key concern | Evidence | Remove/group/reduce/relocate |
|---|---|---|---|
| menu-1366x768 | **P0 verification blocker**: extremely dark/low-signal (mean 12.8, dark 97.9, edge 0.35). | Observed metrics. | Re-capture/verify; ensure menu hierarchy visible at 1366. |
| menu-1920x1080-edge | Edge composition risk; dark 93.5%, bright 2.6%. | Observed metrics + filename. | Constrain max-width/content alignment; test ultrawide/edge. |
| menu-390x844 | Mobile portrait cramped/dark risk (dark 94.9%). | Observed metrics. | Single-column, one CTA above fold, collapse utilities. |
| menu-844x390 | Mobile landscape constrained height. | Observed metrics. | Prioritize Play + essential nav; avoid tall hero. |

### 2.8 Responsive gameplay — `game-390x844.png`, `game-844x390.png`

| Screenshot | Key concern | Evidence | Remove/group/reduce/relocate |
|---|---|---|---|
| game-390x844 | **P0 blocker**: very dark/low signal (mean 14.7, dark 94.9, edge 0.77). Board/HUD readability unproven. | Observed metrics; benchmark C2 pass (93.8%) was measured in different capture context — must reconcile. | Re-capture with controlled theme/state; design portrait-specific HUD (no squeeze). |
| game-844x390 | **P0 blocker**: very dark/low signal (mean 15.1, dark 94.9, edge 0.81). | Observed metrics; benchmark G2 (34px icons) known. | Landscape-specific dock rails, 44px touch targets, reduce pod footprint. |

---

## 3. Validate Civic Atelier visually (concept boards, not prototypes)

> These are **visual research boards** composed from existing local images + schematic layout overlays. They do **not** modify the app and are **not** implementation prototypes.

### A. Civic Modern

![Concept A - Civic Modern](./visual-validation/04-concept-A-civic-modern.jpg)

| Aspect | Visual/concept definition | Evidence/references used |
|---|---|---|
| Actual board design reference | High-contrast tiled grid, clear keylines, simple safe markers, no glow. | Schematic board mock; Ludo King 09 for board-dominance reference (`docs/references/thumbs/king-09.jpg`). |
| Gameplay screen composition | Board centered; minimal top status; 4 compact pods off-board; 3-zone bottom dock. | Schematic composition panel. |
| Player information layout | Small edge pods: avatar/name/turn/timer state; color+label+shape, not color-only. | Layout principle aligned with `better-layout` grouping. |
| Dice and action controls | Dice + status + ROLL as single center cluster; secondary actions in drawer. | Schematic dock. |
| Main menu composition | One dominant PLAY, two quiet secondary actions. | Schematic menu panel. |
| Color, typography, materials, spacing | Cool neutrals, one accent, clear seat colors; grotesk sans; matte/daylight; 8px grid. | Concept board palette/type/material block. |

### B. Atelier Boardroom

![Concept B - Atelier Boardroom](./visual-validation/05-concept-B-atelier-boardroom.jpg)

| Aspect | Visual/concept definition | Evidence/references used |
|---|---|---|
| Actual board design reference | Tactile board-as-object, subtle brass edge, inlaid cells, calm material contrast. | Schematic mock + `docs/prototypes/shots/board-a-lumen-1366.png` as material attempt reference. |
| Gameplay screen composition | Centered board object, generous margins, quiet edge identity, restrained dock. | Schematic composition panel. |
| Player information layout | Caption-like pods/cards, low chrome, clear active state. | Schematic layout. |
| Dice and action controls | Material dice object, one primary roll action, subdued utilities. | Schematic dock. |
| Main menu composition | Brand + board/object preview + one Play CTA + quiet secondary. | Schematic menu; contrasted against dense `mvp-screenshots/after-menu-desktop-1366.png`. |
| Color, typography, materials, spacing | Stone/ivory/brass/ink; editorial+sans; felt/stone/brass/soft studio light; generous spacing. | Concept board palette/type/material block. |

### C. Civic Atelier (Hybrid — Recommended)

![Concept C - Civic Atelier Hybrid](./visual-validation/06-concept-C-civic-atelier-hybrid.jpg)

| Aspect | Visual/concept definition | Evidence/references used |
|---|---|---|
| Actual board design reference | Civic grid clarity with restrained atelier edge/material; no glow, no texture noise. | Schematic mock + King 09 board dominance + Lumen HUD material cue (`docs/prototypes/shots/hud-a-lumen-1366.png`). |
| Gameplay screen composition | Board-first; off-track pods; minimal top bar; 3-zone bottom dock (status/dice+roll/comms overflow). | Schematic composition panel. |
| Player information layout | Compact pods at corners/edges, stable positions, turn state obvious by border/text/icon. | Schematic + P1-1 density fix. |
| Dice and action controls | Primary: Roll. Secondary: chat/settings behind drawer. No persistent theme/skin/gift clutter. | Schematic dock; addresses P0-1/P1-1. |
| Main menu composition | One dominant Play, Join/Settings quiet secondary, no equal-weight cluster. | Schematic menu. |
| Color, typography, materials, spacing | Neutral canvas/surface/ink + restrained brass accent + clear seat colors; clear sans UI; matte tabletop/soft daylight; 8px spacing system. | Concept board palette/type/material block. |

---

## 4. Final comparison

### 4.1 Why Civic Atelier is better than the other directions

| Criterion | Civic Modern | Atelier Boardroom | Civic Atelier (Hybrid) | Verdict |
|---|---|---|---|---|
| Solves current P0/P1 density/hierarchy | Strong | Medium | **Strong** | Civic layout discipline is required. |
| Premium/calm feel requested by user | Medium | Strong | **Strong** | Atelier material restraint supplies this. |
| Mobile readability/robustness | **Strong** | Medium-low risk (muted) | **Strong if contrast-guarded** | Hybrid must keep Civic contrast rules. |
| Feasibility in existing stack | High | Medium | **Medium-high** | Mostly CSS/token/layout discipline + board paint refinement. |
| Distinct from competitors | Medium | High | **High** | Avoids Ludo King/Yalla/Ludo Club gloss/mascot tropes. |

**Conclusion:** Civic Atelier is better because the product’s main failure is **structural (density/hierarchy/cascade)**, not lack of ornament. Civic Modern fixes structure; Atelier Boardroom prevents the fix from becoming sterile. The hybrid keeps the former as non-negotiable and the latter as controlled finish.

### 4.2 What it borrows conceptually from each direction

| From Civic Modern | From Atelier Boardroom |
|---|---|
| Clear system hierarchy and one primary action per screen | Calm, premium, tactile mood |
| Board-first composition and off-track HUD | Material cues (matte surface, subtle edge, restrained metallic accent) |
| Strong readability, spacing rhythm, responsive discipline | “Designed object” feel instead of arcade/game-template noise |
| High feasibility and component/system clarity | Editorial restraint and confidence |

### 4.3 What makes it original

- **Not mascot-led** (unlike Yalla/Club promo identity), **not glossy casino/gacha**, **not neon-arcade**.
- **Board-as-product + system clarity**: combines tabletop tactility with modern product UI discipline, rather than copying mobile-store promo aesthetics.
- **Cultural neutrality with premium warmth**: can support Arabic/English without relying on ornamental clichés; Heritage Inlay can be a future accent layer only if readability is preserved.
- **Subtraction-first**: originality comes from calm confidence and clear play, not more visual effects.

### 4.4 Risks that could make it look generic or outdated

| Risk | Trigger | Mitigation / acceptance check |
|---|---|---|
| Generic “SaaS card UI” | Too much Civic, too little material identity | Keep subtle board/table material, controlled accent, strong brand wordmark; no default purple-gradient/card-template look. |
| Muted/unreadable premium | Too much Atelier, weak contrast | Enforce contrast targets, clear seat colors, shape+label state cues, mobile dark-mode/light checks. |
| Style layering regression | Adding hybrid on top of existing neon/lumen/reference layers | P0-1: cascade audit and layer consolidation plan before visual implementation. |
| Decorative drift | Reintroducing glow, glass, particles, ribbons | “No ambient effect behind board” rule; every effect must justify state communication. |
| Incomplete responsive design | Desktop-first scaling down | Design 390×844 and 844×390 as first-class layouts with DOM/touch-target checks. |

### 4.5 Does it solve the documented P0 problems?

| P0 (from synthesis) | Civic Atelier response | Solved by concept? | What must be proven after approval |
|---|---|---|---|
| P0-1 Visual direction fragmentation/cascade conflict | Token-first, layer-discipline, one visual system, no late override wars. | **Partially (strategy yes, implementation pending)** | CSS audit, layer map, removal/consolidation plan, visual regression captures. |
| P0-2 Mobile gameplay readability unproven/likely weak | Mobile-first layout rules, 3-zone dock, compact pods, contrast guardrails. | **Partially** | Fresh 390×844/844×390 captures, contrast/touch-target/overlap measurements. |
| P0-3 No single source of visual truth | Select Civic Atelier as sole direction; deprecate others. | **Yes, if approved** | Explicit approval + design token/spec artifact. |
| P0-4 Evidence mismatch/false confidence risk | This gate, contact sheets, original references, measurable acceptance criteria. | **Improved** | Human visual review + before/after evidence gate for any future prototype. |

---

## 5. Restriction compliance

- No source-code modifications.
- No CSS/HTML/JS/SVG/asset modifications.
- No prototype.
- No commit/push.
- Existing work preserved.
- Created only research artifacts under `docs/research/visual-validation/` and this report.

## 6. Required decision (stop here)

I am stopped after presenting visual evidence. **No Phase C started.**

Please reply with one of:
- `اعتمد Civic Atelier بعد المراجعة البصرية` — approve Civic Atelier for Phase C prototype (next step only after this explicit approval).
- `عدّل Civic Atelier: ...` — request specific visual changes; I will update research boards/report only.
- `ارفض Civic Atelier واختر <اتجاه>` — pick Civic Modern / Atelier Boardroom / Museum Play / Soft Kinetic Toy / Heritage Inlay with reason.