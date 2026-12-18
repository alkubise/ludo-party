# Ludo Party – لودو بارتي

A premium, mobile-first **online multiplayer Ludo** game. Arabic (RTL) is the default language, English is optional.
Built with **Node.js + Express + Socket.IO** and plain HTML/CSS/JavaScript – no frontend framework, no database, no build step.

خارطة التطوير القادمة والمراحل المكتملة: [ROADMAP.md](ROADMAP.md).

## Run it

```bash
npm install
npm start
```

Open <http://localhost:3000>. To play with friends on the same Wi-Fi open `http://<your-computer-ip>:3000` on their phones.
The server reads the `PORT` environment variable and binds to `0.0.0.0`, so it works on common free Node.js hosts
(Render, Railway, Fly, Koyeb, Glitch, EthioDeploy, …): build command `npm install`, start command `npm start`.

Environment variables:

| Variable | Default | Purpose |
|---|---|---|
| `PORT` | `3000` | HTTP port to listen on |
| `TRUST_PROXY` | unset | Number of trusted proxy hops (e.g. `1` on Render/Railway/Nginx) so rate limits see the real client IP. Leave unset on a directly exposed server. |
| `LUDO_FAST` | unset | `1` shortens all timers; used by the automated tests only — never in production |

Run the automated tests (rules, Echo, health/retention, and real Socket.IO games):

```bash
npm test
```

`GET /health` returns an operational snapshot (`ok`, `uptime`, `rooms`, `replays`, `leagues`, `version`) with no seeds, names, client ids or room codes. Server logs are one JSON object per line on stdout/stderr and include only allowlisted fields.

## AgentMail - the host inbox (optional)

`agentmail.js` gives the server its own email address through [AgentMail](https://www.agentmail.to), so the game can answer mail about a room. Mail is presentation only, exactly like chat and gifts: it cannot roll dice, move a token or change a room.

- `npm run mail` creates the inbox once (a retried create reuses it) and prints its address.
- `POST /webhooks/agentmail` receives `message.received` from Svix. The signature is checked with `AGENTMAIL_WEBHOOK_SECRET` before the body is read, and deliveries are de-duplicated on `event_id`.
- A verified reply that carries a 5-character room code is answered with the live lobby status (players, ready count, or "the match is playing"). Bulk senders (`no-reply@...`) are never answered.

| Variable | Default | Purpose |
|---|---|---|
| `AGENTMAIL_API_KEY` | unset | API key from the AgentMail console. Unset leaves mail off and the webhook route answers `503`. |
| `AGENTMAIL_INBOX_ID` | unset | Pin an existing inbox id (or address) instead of creating one on first use. |
| `AGENTMAIL_WEBHOOK_SECRET` | unset | Signing secret (`whsec_...`) of the webhook that points at `/webhooks/agentmail`. |

Setup: put the key in the environment (`.env.example` lists every name), run `npm run mail`, then register `https://<your-host>/webhooks/agentmail` in the AgentMail console for `message.received` and copy its signing secret into `AGENTMAIL_WEBHOOK_SECRET`.

## How to play

1. Press **العب الآن / Play now** (or **Create room**) – you get a 5-character room code and an invite link.
2. Friends press **Join**, type the code (or open the link) and pick a free colour.
3. Guests press **I'm ready**; the host presses **Start** (2–4 players).
4. Roll the dice, then tap a glowing token (or its dotted target) to move it. With a keyboard, press **Tab** to reach a glowing token and **Enter/Space** to move it. First to bring all four tokens home wins.

### Rules implemented (server-enforced)
- 4 tokens per player, a **six** is needed to leave the base.
- **Extra turn** for a six, for capturing a token and for bringing a token home (capture / home bonuses can be switched off by the host in the lobby). **Three sixes in a row forfeit the turn.**
- Exact roll needed to finish; tokens cannot overshoot the centre.
- Landing on an opponent captures it (back to base) **except on safe cells** (the 4 start cells and the 4 star cells).
- Tokens on a private home lane can never be captured. First player to finish all 4 tokens wins.
- If nobody can move, the turn passes automatically.

## Features
- **Real 3D game table**: a Three.js walnut table with a bevelled tile field, brass corner posts, warm key light and real contact shadows, framed so it fills the screen (the shaded SVG board takes over without WebGL). The table rotates so **your colour is always bottom-left**.
- **Animated dice**: a CSS cube that tumbles and settles on the exact value rolled by the server. Tap the dice or the Roll button.
- **Cinematic moments**: pawns hop cell by cell with real lift and squash & stretch; a capture has the attacker lunge with a held stick, the victim squash/spin/fly home, and an impact burst with a shockwave. Finishing releases gold sparks.
- **12 local board themes**: Classic (pure white), Wood, Neon, Royal, Ocean, Desert, Cyberpunk, Sunset, Forest, Space, Halloween and Ice — all unlocked from the first match, applied live and seen only by you.
- **Board rotation**: your colour is always at the bottom-left, like commercial Ludo games (toggle in settings).
- **Bots**: the host can fill empty seats with bots (play alone or with fewer friends). Bots use a simple strategy (capture, finish, stay safe).
- **Turn timer** (off / 15 / 30 / 45 s) with a countdown ring around the avatar. If a player times out twice they are put on auto-pilot until they act again.
- **Room rules** chosen by the host: timer, extra turn on capture, extra turn on reaching home.
- **Auto-move** when there is only one meaningful choice (toggle in settings).
- **Emoji pack**: 5 categories (faces, love, hands, fun, animals) with **animated reactions** – burst, rain of hearts, shake and spin effects – plus **12 quick phrases** (Arabic / English), all in one tabbed panel.
- **Skins & styles** (Menu → *Customize*, or from the lobby) with a **live 2D preview**:
  - **12 board themes** (local to each player, applied instantly);
  - **11 pawn shapes** (5 classic + 6 cartoon characters) × **6 finishes** (glossy, matte, gold, chrome, glass, neon), changeable even during a match – every player sees everyone's pawns;
  - **6 dice skins** (ivory, ruby, onyx & gold, ice, neon, wood) – the dice shows the skin of the player who rolls;
  - **40 avatars**.
- **Chat visible while you play**: new messages pop up on screen as a feed pill (avatar, name, text – private ones marked) without leaving the board; tap a pill to open the chat; switch it off in Settings. On wide screens (desktop/tablet landscape) the chat is **docked beside the board** and always visible.
- **Private chat (free, no external service)**: a text chat inside each room, plus **whispers** (a private message that only the chosen player receives). Open it from the reactions panel in a match or from the lobby header; unread messages show a badge and a preview toast. Features: recipient chips, per-player **mute**, the **host can switch chat off** for the room, messages are plain text only (never HTML), capped at 200 characters, rate-limited to 5 messages per 6 seconds, invisible/bidi-override characters stripped, and late joiners / reconnecting players receive the history they are allowed to see.
- **Result screen** with ranking and per-player stats (tokens home, captures, sixes) and a personal win counter on the menu.

## Project structure

CSS is loaded in a fixed cascade order — `style.css` → `tokens.css` (design tokens) → `ui.css` → `boot.css` → `menu.css` → `screens.css` → `party.css` → `reference.css` (final art-direction overrides). Keep new rules in the layer that owns them; `tokens.css` is the single source for colours, spacing and fonts. Redundant later overrides were pruned (99 whole rules + 712 declarations), cutting the CSS payload from ~192 KB raw / ~45 KB gzip to ~165 KB raw / ~35 KB gzip with no computed-style changes.

```
server.js            Authoritative Express + Socket.IO server (rooms, turns, validation)
agentmail.js         AgentMail inbox + signature-verified reply webhook (optional, no game authority)
shared/ludo.js       Rules + board geometry shared by server and client (single source of truth)
public/index.html    All screens (menu, create, join, lobby, game) and modals
public/css/style.css Design system, responsive layouts, animations
shared/catalog.js    Skins, themes, emoji categories/effects – shared by server validation and client UI
public/js/i18n.js    Arabic / English strings, RTL switching
public/js/board.js   2D SVG board renderer (fallback, themes, pawn shapes, finishes)
public/js/board3d.js Three.js game table: camera, lights, materials, pawn models
public/js/pawns3d.js Pawn-only WebGL layer over the flat SVG fallback board
shared/echo.js       Seeded replay spine, house rules, checksums and league keys
public/js/echo.js    Read-only replay player for the story card
public/js/sound.js   Sound effects & music: CC0 samples (Kenney, StarNinjas, RandomMind) with a WebAudio synth fallback – see docs/AUDIO-CREDITS.md
public/js/app.js     Client logic and Socket.IO wiring
test/                rules.test.js, echo.test.js + echo.e2e.test.js (seeded replays, ghosts, rules, league), ops.test.js (health, retention, rate limits, shutdown), e2e.test.js (real multiplayer games), features.test.js (bots, timer, settings, chat), catalog.test.js (skins, emoji, avatars, translations), adapter.test.js (state → renderer model)
```

## Socket.IO protocol (all requests use acknowledgements `{ok, error?}`)

Client → server: `room:create`, `room:peek`, `room:join`, `room:rejoin`, `room:color`, `room:ready`, `room:leave`,
`chat:send {text, to?}`, `chat:history`, `room:skin {skin}`, `room:settings`, `room:addBot`, `room:removeBot`, `game:start`, `game:roll`, `game:move {token}`, `game:again`, `game:emoji {emoji}`, `game:chat {id}`,
`echo:addGhost`, `echo:ruleVote {rule}`, `echo:replay`, `echo:leaderboard {key}` (Echo only; lobby/cosmetic orchestration and read-only replay access).
Server → client: `room:state` (full public state, broadcast after every change), `room:notice`, `game:emoji`, `game:chat` (quick phrases), `chat:msg`, `chat:history`.
A rematch (`game:again`) may be requested by any member; the room returns to the lobby and the host keeps their seat when present.

The server validates room membership, turn, dice state and move legality; clients can never change game state directly.
Dice are rolled on the server with `crypto.randomInt`.

## Reconnection
Each player gets a secret session id kept in `sessionStorage`. After a refresh or a dropped connection the client
re-joins its seat automatically. If the player on turn is offline, the server auto-plays for them after a grace period
so the match never stalls. Abandoned rooms are cleaned up automatically.

## Rendering & performance
The game board is a real Three.js table: a perspective camera framed to its box, a warm key light with one cool fill, procedural studio reflections for the brass and enamel, procedural walnut grain, bevelled instanced tiles, contact shadows under every pawn and a lit rim on the yard of the player on turn. Both renderers read the same `BoardAdapter` model and expose the same `Board` API, so the GPU path can never disagree with the server. If WebGL or the module is unavailable, the shaded SVG board is used instead, with the pawn-only WebGL layer on top of it; the same 190 ms step timing drives both. The full cartoon character family is built once and shared by both renderers; capture/finish effects are cosmetic only. Tap a token to move; the server state is unchanged. The matte navy shell, themes and dice skins come from `tokens.css`; cosmetics never affect dice, turns or move validation.

## Ludo Echo — a room that remembers
Six opt-in phases sit on top of the unchanged classic game:

1. **Verifiable replay spine** — every game records actions with timestamps; Echo games commit to `seedHash` at kickoff and reveal the seed only when the replay is sealed and verified (`echo:replay`).
2. **Daily challenge** — all daily runs share one day-derived dice stream, so the story card compares skill rather than luck.
3. **Echo race** — a private practice run fills empty seats with server-owned ghost pawns; ghosts never feed a ranked board.
4. **House-rule voting** — between Echo rounds every active human casts exactly one vote (a second vote is rejected); at most two rules are active, ties follow catalog order, and votes and rules are cleared for the next round. The server applies them in Echo games only.
5. **Room identity & cosmetics** — ghost seats, rule chips, replay skins and the story card are presentation only; no cosmetic event can emit `game:roll` / `game:move` or alter turn, legality or captures.
6. **Weekly league** — verified daily and weekly runs post a score to an in-memory board (`echo:leaderboard`), keyed by Monday-based UTC weeks; the replay player never writes back to the match.

Classic dice stay on `crypto.randomInt(6)` with the original timers and turn order. `room:create {mode:'echo', echoKey:'daily'|'ghost'|'weekly'}` is the only entry point; leaving Echo off leaves the classic state shape untouched.

## Mobile browser (optional install)
Open the URL on any phone or tablet — the game runs straight into the browser tab in portrait or landscape. There is no fullscreen lock and no rotate gate. A compact in-page install bar uses the native install prompt on Chrome/Android and shows short Safari steps on iPhone/iPad; it can be hidden and never touches gameplay state. Every screen scrolls with native touch momentum, including the game screen on short displays; the board takes the full width and the dice, HUD and chat sit below it where they can always be reached. The service worker only caches the shell for offline reloads.

## Accessibility
Arabic RTL is the default, every screen has an accessible name, modals trap focus and close with `Escape`, switches expose their state with `role="switch"`, and movable tokens are reachable with Tab + Enter/Space. `prefers-reduced-motion` is honoured and live regions announce turn/dice/chat changes.

## Third-party code
- No frontend framework: the UI is hand-written DOM and the 3D table is plain Three.js primitives. Three.js is bundled locally (`public/vendor`), loaded once from the menu and used for the game board itself.
- All textures are generated procedurally at runtime and all sounds are synthesised – no image or audio files are used for the game itself (UI icons live in `public/assets`).

## Security notes
- The server is authoritative: dice, turns, moves and room membership are validated server-side.
- Baseline headers are set on every response: `Content-Security-Policy`, `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`, plus `Strict-Transport-Security` when the request arrives over HTTPS.
- Room creation / joining / peeking / rejoining and all lobby/game state-changing events are rate-limited per client IP; chat is limited to 5 messages per 6 seconds per player and sanitised (control, bidi and zero-width characters stripped). Set `TRUST_PROXY` when running behind a reverse proxy so those limits use the real client IP. WebSocket connections in the CSP are pinned to the page's own origin.
- The gzip layer resolves every asset inside `public/` or `shared/` and refuses paths that escape them.

## Chat privacy – what it does and does not do
- Messages travel over the same Socket.IO connection as the game and are delivered **only to the members of that room**; a whisper is delivered **only to its sender and recipient** (verified by automated tests).
- The server keeps the last 60 messages **in memory** so reconnecting players get their history; they disappear when the room is closed or the server restarts. Nothing is written to disk or a database.
- It is **not end-to-end encrypted** (the server relays the text) and there is no automatic word filter. Use the host switch and per-player mute for moderation, and serve the game over HTTPS (all common hosts do) so messages are encrypted in transit.

## How skins are shared
Pawn shape, finish and dice skin are validated against the catalog on the server, stored per player and broadcast with the room state, so everyone sees them; they can only change in the lobby. The board theme never leaves your device.

The pawn catalog includes the classic abstract shapes and a cartoon character family (king, cat, bird, car, robot, fox). Both renderers draw each character from one parametric model, and the server accepts the same ids because both sides read `shared/catalog.js`.

## Developer profile
The Settings screen has a local **Developer profile** switch. It sets the profile to level 99, shows a full wallet, opens every board theme / pawn character / finish / dice skin, and marks all local quests and achievements complete. It is entirely cosmetic and stored in `localStorage` (`ludo.profile.dev`); it sends no privileged event, grants no server authority, and never changes dice, turns or move rules. Turn it off to return to normal progress.

## Hidden admin panel, members and gifts
The admin panel is deliberately not exposed in the normal menu. Use the private route `#ludo-admin-2026`; only then does the crown entry appear. Sign in with user `admin` and code `ludo2026` (both are client-side constants; this is a cosmetic shortcut, not server authentication). A successful login sets the same local unlock flag as the developer switch — level 99, full wallet, every theme, pawn, finish and dice skin, and all quests and achievements complete — and shows an `ADMIN` badge. Signing out (or turning the developer switch off) clears it.

The panel also manages a local member list: a name, a fixed-colour accent, a whitelisted badge (👑 🏆 🎖️ ⭐ …) and an optional title such as «البطل». Matching names are decorated in the lobby, game HUD, chat, result table, status line and gift targets. Badge, colour and title choices come from `shared/catalog.js`, text is length-capped and stripped of control characters, and everything is rendered with `textContent` — no HTML injection. The panel can also set local matches, wins, coins and gems. All of it is saved only in `localStorage` (`ludo.members`, `ludo.profile`); it sends no socket event and never changes dice, turns, legality, moves or captures.

While in a room, admin players get a 🎁 gift button in the game dock and the lobby header. Gifts come from the shared catalog, can be sent to one player or the whole room, and are relayed with `game:gift` as a visual celebration. The server validates the gift, the recipient and a rate limit, but writes nothing to the room: dice, turns, token positions, settings and results are untouched. Gifts are not purchases and have no wallet cost.

## Limitations
- Skins and themes are cosmetic only and never affect the rules.
- Gold and chrome finishes use real lighting in the WebGL pawns; the SVG fallback approximates them with gradients.
- Frame rate is not measured automatically. Low-end devices get pixel ratio 1, no shadow map and no antialiasing; without WebGL the flat SVG board is used instead.
- Game state lives in server memory (no database): restarting the server ends running games.
- One server instance only (no Redis adapter) – fine for free hosting, not for horizontal scaling.
- Google Fonts (IBM Plex Sans Arabic + Baloo Bhaijaan 2) are loaded from the web; offline they fall back to the system font.
- Sound uses the browser's WebAudio; browsers only allow it after the first tap.
