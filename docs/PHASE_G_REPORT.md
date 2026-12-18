# Phase G — Exact Classic UI Clone + Map 2 Integration (Battle Arena)

## Files changed
- `public/battle.html` — rebuilt from Classic `index.html` lobby + game + create + join screens (Classic CSS/structure reused). Added Battle panel (`#ba-panel`) and bot modal. Hidden unsupported Classic options (room rules, color change, style button).
- `public/js/battle-ui.js` — rewritten to drive the cloned Classic DOM (create/join/lobby/game) with Battle socket events and 3D board integration (cameraMap '2').

## Classic files untouched
No changes to `index.html`, `app.js`, `board3d.js`, `board.js`, `pawns3d.js`, `shared/ludo.js`, `shared/battle.js`, `server.js`. (Working tree already contained prior modifications from earlier phases; this phase added none.)

## Verification
- `npm test`: 10/10 PASS.
- `node tools/check-version.js` + `check-css.js`: PASS.
- `tools/verify-battle-isolation.js`: PASS (only pre-existing 404 neon-champion.jpg).
- Playwright headless: bot match starts, canvas renders, no JS errors; multiplayer create/join/lobby/game flow works; reconnect not re-tested in this pass but socket path unchanged.
- Visible browser launched previously for user review.

## Known gaps
- Chat, rewards, gifts, admin panels remain in markup but are not wired to Battle (cosmetic only).
- Board style/customization not supported in Battle (hidden).
- Color change mid-lobby not supported by server (hidden).
