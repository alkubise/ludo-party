# Civic Atelier Visual Prototype (Research / Validation Only)

## Status
- **Standalone visual prototype** — not integrated into the Ludo Party app.
- **No source-code modifications** were made to public/, shared/ludo.js, server.js, or any production app files.
- **No commit/push.** Existing uncommitted work preserved.

## What this is
A high-fidelity visual prototype for the Civic Atelier direction:
- **Civic:** geometric clarity, strong hierarchy, readable controls, no visual noise.
- **Atelier:** matte tabletop materials, subtle brass edge, soft daylight shadows, premium calm.
- **Premium board game:** physical table feel, not SaaS cards, not neon arcade, not Ludo King clone.

## Included screens
- Main Menu: 1366×768, 1920×1080, 390×844, 844×390
- Gameplay: 1366×768, 1920×1080, 390×844, 844×390

## Run locally
From repo root:

`powershell
cd "docs/research/visual-validation/civic-atelier-prototype"
python -m http.server 8123
`

Open: http://localhost:8123/

Alternative (Node):
`powershell
npx --yes serve .
`

## Files
- index.html — prototype document with all viewport frames.
- styles.css — standalone visual system/tokens/layout.
- prototype.js — standalone board geometry/render and screen composition.
- screenshots/ — actual captured screenshots of each viewport.
- COMPARISON_REPORT.md — current vs prototype comparison.

## Ludo geometry preserved
The board render uses the canonical 15×15 Ludo contract:
- 52 main track cells
- 4 home lanes (5 cells each)
- 4 bases with 4 slots
- 8 safe cells (4 starts + 4 stars)
- center finish with 4 directional triangles

No rules, movement, server, or multiplayer behavior were changed.
