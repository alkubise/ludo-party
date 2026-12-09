# Ludo Party — Royal Premium Gaming UI Redesign

Version: 8.13.39

## What changed

A new interface skin for the game screen and its dialogs, in the Royal Premium
Gaming style: dark burgundy and obsidian surfaces, antique gold trim, champagne
text, emerald for the active player, soft red for alarms. The 3D table, the SVG
board, the knights, the dice cube, the camera, the map, the game rules, the
server and the WebSocket logic were not touched.

## Files changed

- `public/css/royal.css` — new file. The whole royal skin. Loaded last so it
  replaces the previous paper skin of the chrome.
- `public/index.html` — added the link to `royal.css` and changed the theme
  colour to the burgundy ground.

## Files not touched

- `public/js/board3d.js`, `public/js/board.js`, `public/js/pawns3d.js`,
  `public/js/board-adapter.js`, `public/js/board-art.js` (map, table, pieces,
  camera, combat).
- `public/js/app.js`, `public/js/ui.js`, `public/js/menu.js` (game logic and
  DOM hooks). The chip already shows the turn state (`دور الآن`), so no JS
  change was needed for the active-player badge.
- `public/js/sound.js`.
- `server.js`, `shared/*`.

## What the skin covers

- Game header: obsidian bar with a gold hairline, round tool buttons, a gold
  room-code pill with a copy glyph.
- Player cards: rounded cards with a gold avatar ring, coloured accent stripe,
  name, status and pip row. The active card glows emerald; the local player's
  active card glows gold and shows the turn badge. Offline cards are dimmed.
- Turn clock: a thin gold bar under the active card that shrinks with the turn
  timer, turning red in the last seconds.
- Dock: obsidian bar with a large gold 3D roll button, quiet secondary
  buttons, a dark velvet pad for the dice and an alarm-coloured surrender
  button.
- Dialogs, sheets, modals, chat panel, toasts, inputs, segments, switches,
  tags: unified obsidian and gold treatment.
- Menu, mode, lobby and store screens: the same velvet court background and
  gold accents, so the whole app reads as one product.
- Motion: one small entrance fade and a gentle pulse on the roll button. Both
  stop when the user prefers reduced motion.

## Tests run

- `npm test` — passed (catalog.test.js, adapter.test.js).
- `node tools/check-version.js` — passed (8.13.39).
- `node tools/check-css.js` — passed.
- `git diff --check` — passed.
- Browser (Chromium, real GPU): phone (412x915) and desktop (1280x800), a
  quick match from menu to game. Zero console errors. The map, the knights,
  the camera map picker and the combat system rendered unchanged. The chat
  panel is burgundy on wide screens and the active-player badge reads
  `دور الآن`.

## Backup

- `backup-royal-ui-20261209/` holds the files touched by this redesign.

## ZIP

- `ludo-royal-ui-8.13.39.zip` contains `public/css/royal.css`,
  `public/index.html` and this README.

## Known limits

- The knights are still not rigged models: no skeleton and no animation clips.
  The combat system drives the joints that exist. This redesign does not change
  that.
- The 2x2 player-card grid on phones is kept as the existing corner overlay
  around the board, so the map keeps its size and no card overlaps it.
