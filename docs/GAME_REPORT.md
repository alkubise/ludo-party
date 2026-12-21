# تقرير شامل — Ludo Party (لودو بارتي)

**الإصدار:** 8.14.90  
**التاريخ:** 2026-12-21  
**الحالة:** فحص `npm run check` و`npm test` ناجحان.

---

## 1) نظرة عامة

- **الاسم/الإصدار:** Ludo Party v8.14.90.
- **النوع:** لعبة لودو متعددة اللاعبين عبر الويب، في الوقت الفعلي (real-time).
- **اللغة/الاتجاه:** العربية (RTL) افتراضية، الإنجليزية اختيارية.
- **المنصة:** Node.js + Express + Socket.IO، واجهة HTML/CSS/JavaScript بدون إطار عمل، بدون قاعدة بيانات، بدون خطوة بناء.
- **الرابط (محلي):** `http://localhost:3000` (أو IP الجهاز على Wi‑Fi).
- **الصحة:** `GET /health` و`GET /healthz`.
- **الحالة (git):** آخر إصدار مُسجّل v8.14.72؛ شجرة العمل تحتوي تغييرات غير مُودعة (حتى v8.14.90) + ملفات غير متتبعة (`docs/reference/loading/…`, `tmp-game.png`). لا commit ولا push.

---

## 2) الألعاب ووضعيات اللعب

### A. Ludo Party (المسار الرئيسي `/` — `public/index.html`)

- **Classic (كلاسيكي):** لودو 2–4 لاعبين، 4 قطع لكل لاعب.
- **Ludo Echo (صدى لودو):** 6 مراحل اختيارية فوق الكلاسيكي:
  1. سجل إعادة قابل للتحقق (seedHash، توقيع، تحقق).
  2. تحدي يومي (بذرة يومية، مقاعد ghost سيرفرياً، قياسات).
  3. تصويت قواعد between rounds (صوت واحد/لاعب، ≤2 قواعد).
  4. بطاقة قصة (لقطة WebGL للقطعة الفائزة + نص عربي).
  5. هوية الغرفة (ألقاب، إطارات).
  6. دوري أسبوعي (verified runs، لوحة ترتيب).
- **Bots:** ملء المقاعد الفارغة (سهل/عادي/صعب)؛ لعب بمفردك أو بأقل من 4 أصدقاء.
- **Rematch:** أي عضو يطلب إعادة؛ العودة للوبي، المضيف يبقى في مقعده.

### B. Battle Arena (المسار `/battle.html`)

- لعبة لودو تكتيكية مبنية على نفس هندسة اللوحة (52 خانة).
- **قدرات (power-ups):** Shield، Freeze، Swap، Magnet، Steal، Teleport (+ Lightning/Bomb legacy).
- **ميكانيكات:** موارد (Metal/Energy)، صناديق/جوائز، حواجز (barriers)، قنابل (bombs)، inventories (≤3).
- بوتات (easy/normal/hard) + مباريات بوت.
- واجهة 3D (table/courtyard) + SVG fallback.

---

## 3) قواعد اللعب (Ludo أساسي — سيرفري)

- 4 قطع/لاعب؛ خروج من القاعدة يتطلب **6**.
- **دور إضافي** لـ6 وللأسر وللوصول للمنزل (قابل للإيقاف من المضيف).
- **3 ستات على التوالي = forfeiture** (خسارة الدور).
- ** needing exact roll** للانتهاء؛ لا overshoot للمركز.
- ** capture** على خلية خصم (إلا خلايا آمنة: 4 starts + 4 stars).
- خلايا home lane خاصة لا تُؤسر.
- **أول من يُدخل 4 قطع يفوز**.
- إذا لا حركة ممكنة → تمرير تلقائي.

---

## 4) الميزات (Features)

### عرض/مظهر

- **طاولة 3D (Three.js):** طاولة جوز، بلاط مائل، أعمدة نحاس، ظلال؛ دوران لتكون لونك bottom-left.
- **نرد CSS** (cube) يُظهر قيمة سيرفر.
- **12 ثيمات لوحة** (Classic, Wood, Neon, Royal, Ocean, Desert, Cyberpunk, Sunset, Forest, Space, Halloween, Ice) — محلية، تُطبق فوراً، كل لاعب يرى خاصته.
- **11 شكل قطعة × 6 finishes** (glossy, matte, gold, chrome, glass, neon) — مشتركة (كل اللاعبين يرون).
- **6 skins نرد** (ivory, ruby, onyx&gold, ice, neon, wood) — نرد من يُرمي.
- **40 أفاتار**.
- **12 phrases سريعة** (عربي/إنجليزي) + **emoji** (5 فئات: faces, love, hands, fun, animals) مع تأثيرات (burst, rain, shake, spin).

### لعب/إدارة

- **Bots** (سهل/عادي/صعب).
- **مؤقت دور** (off/15/30/45s) مع ring حول الأفاتار؛ timeout مرتين → auto-pilot.
- **Auto-move** عند خيار واحد (toggle).
- **Room rules** (timer, bonus capture, bonus home, chat on/off).
- **Board rotation** toggle.
- **Turn timer** + auto-play للاعب غير متصل.

### تواصل/هدايا

- **Chat** (نص، whispers/private)، rate limit 5/6s، 200 chars، sanitization، history (60) للمنضمين/العودين.
- **Chat feed pills** أثناء اللعب (toggle في Settings).
- **Docked chat** على شاشات عريضة (≥1180px).
- **Emoji reactions** + animated reactions.
- **Gifts** (catalog، لاعب واحد أو room، server-validated، rate-limited، لا تغيير state).
- **Admin panel** (مسار `#ludo-admin-2026`، user `admin` / code `ludo2026`) — cosmetic only.
- **Developer profile** toggle (localStorage) — cosmetic only.

### Echo (تذكير)

- Replay مُختوم (seedHash، تحقق)، daily challenge، ghost runs، house-rule voting، story card (WebGL snapshot)، weekly league.
- `clientId` مجهول للقياس فقط.

### تثبيت/وصولية

- **PWA install bar** (Chrome/Android native prompt، Safari steps).
- **Service worker** (cache shell only).
- **Accessibility:** RTL default، accessible names، modal focus trap + Escape، switches role="switch"، Tab+Enter/Space للقطع، `prefers-reduced-motion`، live regions.
- **Reduced motion** honoured.

---

## 5) البنية التقنية

### ملفات رئيسية

| ملف | دور |
|---|---|
| `server.js` | سيرفر authoritative (rooms, turns, validation, chat, gifts, echo, battle rooms, /health) |
| `agentmail.js` | AgentMail inbox + webhook (optional, no game authority) |
| `shared/ludo.js` | قواعد/هندسة اللوحة (shared) |
| `shared/battle.js` | قواعد Battle Arena |
| `shared/catalog.js` | skins/themes/emoji/avatars (shared validation) |
| `shared/echo.js` | Replay spine, house rules, checksums, league keys |
| `shared/flags.js` | feature flags |
| `public/index.html` | كل شاشات Ludo + modals |
| `public/battle.html` | شاشة Battle Arena |
| `public/js/app.js` | orchestration Ludo + socket |
| `public/js/battle-ui.js` | orchestration Battle |
| `public/js/board.js` | 2D SVG board (fallback) |
| `public/js/board3d.js` | 3D table (Ludo) |
| `public/js/board3d-battle.js` | 3D table (Battle) |
| `public/js/pawns3d.js` / `pawns3d-battle.js` | 3D pawns |
| `public/js/board-adapter.js` | state → render model |
| `public/js/ui.js`, `menu.js`, `sound.js`, `i18n.js`, `echo.js` | UI, sound, i18n, replay player |
| `public/css/*` | tokens + layers |
| `store.js` | optional persistence (in-memory default + JSON file) |
| `test/*` | suites |

### CSS cascade (Ludo)

`style.css` → `tokens.css` → `ui.css` → `boot.css` → `menu.css` → `screens.css` → `party.css` → `reference.css` → `neon.css` (+ others).  
`tokens.css` هو مصدر الألوان.

### Socket.IO protocol

Client→server: `room:*`, `chat:*`, `game:*`, `echo:*`, `battle:*`.  
Server→client: `room:state`, `room:notice`, `game:emoji`, `game:chat`, `game:gift`, `chat:msg`, `chat:history`, etc.  
كل الطلبات use acks `{ok, error?}`.

### Reconnection

- secret session id في `sessionStorage`.
- auto rejoin after refresh/drop.
- offline player on turn → auto-play after grace.
- abandoned rooms cleaned.

### Rendering

- 3D table (WebGL) primary; SVG fallback; pawns3d overlay.
- `BoardAdapter` model shared by both renderers.

---

## 6) الأمان (Security)

- **Server authoritative:** dice (`crypto.randomInt`), turns, moves, membership validated server-side.
- **Headers:** CSP, X-Content-Type-Options, X-Frame-Options, Referrer-Policy, Permissions-Policy, HSTS (HTTPS).
- **Rate limits:** room create/join/peek/rejoin + state changes per IP; chat 5/6s per player.
- **Chat sanitization:** control/bidi/zero-width stripped; plain text only; ≤200 chars; no HTML.
- **WebSocket CSP** pinned to page origin.
- **gzip layer** resolves assets inside `public/` or `shared/` only.
- **No DB:** state in memory; restart ends games.
- **One instance only** (no Redis adapter).

---

## 7) الأداء/موارد

- Low-end: pixel ratio 1, no shadow map, no AA; بدون WebGL → SVG board.
- CSS/JS budgets (targets): CSS ≤180KB raw, JS ≤220KB gzip, first paint <2s on slow 3G.
- Google Fonts loaded from web; offline fallback system font.
- WebAudio needs first tap.

---

## 8) الاختبارات (Verification)

- Command: `npm test`.
- Suites: rules, battle, echo, ops, e2e, battle.e2e, features, echo.e2e, catalog, adapter.
- **Result (run on 2026-12-21): ALL PASSED** (feature checks, catalog 199 labels, adapter 6 assertions, echo replay/ghost/rules/league, etc.).
- `npm run check`: version + CSS passed.

---

## 9) الحالة الحالية/العمل (Recent)

- Version bumped to 8.14.90.
- Recent UI work (per conversation memory):
  - 3D board tiles neon per player then revert; player cards 50% transparent fixed size; avatar inside card with thin neon frame.
  - WhatsApp-like chat/emoji floating rectangle.
  - New in-game chat bar (send arrow + input + emoji button) replacing two large cards.
- Chat verified on 390×844: send via arrow and Enter works, clears input, shows in sheet; emoji button opens emoji tab; no console errors.
- Not tested: desktop wide (≥1180px) layout and whisper paths (unaffected).

---

## 10) القيود (Limitations)

- Skins/themes cosmetic only; never affect rules.
- Gold/chrome finishes use real lighting in WebGL; SVG approximates.
- FPS not measured automatically.
- Game state in server memory (no DB); restart ends games.
- One server instance (no horizontal scaling).
- Google Fonts from web; offline fallback.
- Sound requires user gesture.
- Chat not E2E encrypted (server relays); no word filter; use host switch + mute.

---

## 11) ملاحظات للتطوير (حسب ROADMAP)

- Stages 0–5 (Echo) + Stage 6 (hardening) complete.
- Planned: Stage 7 CI, Stage 8 accessibility/perf, Stage 9 persistence/privacy, Stage 10 release engineering, Stage 11 feature flags.
- Non-negotiables: server authority, classic untouched, Arabic-first RTL, mobile-first, tokens.css source of colors, opaque dice, admin cosmetic only, gifts no state change, privacy.
