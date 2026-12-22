# Royal Memory · 8.16.2

Base 8.15.12, restore branch backup/pre-royal-memory-8.15.12. Keep the preview on feature/royal-memory until accepted. Run npm ci, npm run memory, then open http://localhost:3000. The memory server forces cards for Classic and Battle and refuses legacy Echo games. Normal startup keeps older clients and Echo available. New web clients request cards by default for Classic and Battle.

Choose reveal duration in Memory training on the home screen before creating a room. Press Start memorizing once. Tap any unused slot once. The server consumes it, shows the number, then offers legal moves or passes the turn automatically. A six opens a base without awarding another turn. Capture and finish bonuses remain. Each player refreshes on their next turn. Reconnecting never repeats the private reveal. Shared devices rely on players respecting handoff. State survives reconnects within one server process only.

## Dependency review

- server.js and shared/battle.js keep numeric movement interfaces, bot scheduling, room timers and move validation. memory-rooms.js maps the private engine to these interfaces. shared/ludo.js paths stay unchanged.
- app.js, battle-ui.js, battle-castle.js and citadel.js switch visuals. Existing board renderers, sound, translations and CSS still include legacy dice code. sw.js includes the card assets. Card finishes reuse existing catalog identifiers to preserve selections.
- Echo replay and seed verification in shared/echo.js need a separate protocol before legacy removal. Never store private decks in public replay logs.
- shop.js saves personal best and badges for eligible wallets after matches. Practice awards nothing. The experimental score weights the fraction of playable cards, time, difficulty, streak, six successful cards and captures or moves to safety. It is independent of wins. No global ranking yet.

## Release gates

Run npm run check and npm test. Verify private reveal with four separate sessions, timeout, reconnect, hotseat, chat, bot matches, battery and frame time on physical devices. Tune difficulty and rating before ranked play. Server timing starts at reveal issuance, client display uses the full interval on receipt. A browser can record its own reveal. No certification is implied. Retire legacy pathways only after approval.
