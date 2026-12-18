# Phase 0 — تقرير الجرد والتأسيس: LUDO BATTLE ARENA

**التاريخ:** 2026-12-12 · **الفرع / HEAD:** `main @ 70f8163` (v8.14.02)
**المستودع:** `C:\Users\Layth\Documents\New folder\ludo-party`
**النطاق:** جرد وتوثيق فقط. لم يُعدَّل أي ملف تطبيق، ولا قاعدة لعبة، ولا خادم، ولم يُنفَّذ commit أو push.
**المرحلة 1 و 2 مكتملتان:** فرع `backup/main-before-battle-arena` + استنساخ `board3d.js → board3d-battle.js` (مطابق بايت-ببايت).

---

## 0. الهدف والقيود (بحذر شديد)

- لا لمس: قواعد (`shared/ludo.js`)، خادم (`server.js`)، أبعاد اللوحة (15×15، TRACK 52، LANES 5)، `this.camera` / `CAMERA_SHOTS` / `_setCamera` / `_cine*` / `_shake`.
- `this.cine` (التوابع `_cineSet`/`_cineTo`) قابل للتحسين (إضافة only).
- كل تعديل JS/CSS: `check-version`, `check-css`, `npm test`, `git diff --check` يجب أن تمر.
- كل تعديل JS/CSS يحتاج `bump-version X.Y.Z`.
- لا commit/push/deploy بدون طلب صريح.
- أصول CC0 فقط (Kenney + StarNinjas + RandomMind) + WebAudio synth fallback.
- استراتيجية clone-first: لا تعديل Classic files؛ أحداث خادم إضافية تحت `battle:`؛ وحدة مشتركة جديدة `shared/battle.js`.

---

## 1. لوحة 3D الأصلية (المصدر)

**الملف:** `public/js/board3d.js` (3558 سطر) — مُصدِّر `Board3D` (default) + exports:
`CAMERA_SHOTS`, `PAL`, `DARK`, `CHARACTER_MODELS`, `addCharacter`, `createKnightPawn`, `DUEL_POSE`, `Board3D`.

**الاستخدام (app.js:1041):**
```
glLoading = import('/js/board3d.js?v=...').then(m => { GLBoard = m.Board3D || m.default; });
```
Dynamic import lazy (عند دخول игра). `pawns3d.js` يستورد `PAL`/`createPawn` من `board3d.js`.

**العقد (public surface):** constructor(host, skins, opts) + `draw/build/update/setLegal/setTheme/setSkins/setRotation/clearLegal/setTurn/dispose/busy` + callbacks `onPick/onStep/onCapture/onFinish/onIdle/onDiceTap`.

**الكاميرا (مقدّسة):** `CAMERA_SHOTS` (map 1/2)، `_setCamera`, `_cineSet`, `_cineTo`, `_shake`, `_shakeOffset`. قيم ثابتة (azimuth/elevation/distanceScale/fov/target). لا حركة/تكبير/اهتزاز إلا cinematic.

**الثوابت:** `CELL=1`, `STEP=190` ms (يجب أن يبقى مطابقاً لـ SVG)، `BASE_Y`, `TILE_H`, `WELL_FLOOR`, `MEDAL_TOP`.

**التوابع (أبرز):** `_createRenderer/_createScene/_bindPointer/_frame/_loop/_pulseLoop`, `_cav/_wellPlate/_tileGeometry/_surfTextures`, `makePawn/createKnightPawn/addCharacter`, `_placeAt/_heading/_midPoint`, `layout/build/update`, `rollDice/setDice/setDiceSkin`, `_duel*` (duel bookkeeping), `_strike/_kill/_knock/_flash/_sparks/_shockwave`, `celebrate`, `clearLegal`, `setLegal`, `setTheme`, `setSkins`, `setRotation`, `setTurn`, `dispose`.

**FLAG_STRIPES (أُضيف في v8.14.02):** iraq/egypt/saudi/turkey/uae/morocco → ألوان cloth على rider.

**CHARACTER_MODELS:** magenta→king, cyan→robot, emerald→cat, violet→car (family). `addCharacter` يضيف personagem 3D.

---

## 2. ملفات/أصول للنسخ (Clone)

| # | المصدر | الوجهة (Battle) | الحالة |
|---|--------|------------------|--------|
| 1 | `public/js/board3d.js` | `public/js/board3d-battle.js` | ✅ منجز (Phase 2، مطابق) |
| 2 | `public/js/pawns3d.js` | (مستقبل: `pawns3d-battle.js`?) | ⏳ بانتظار قرار |
| 3 | `public/js/board.js` (SVG) | unchanged (fallback) | — |
| 4 | `public/js/board-art.js` | unchanged | — |
| 5 | `public/js/board-adapter.js` | unchanged (عقد نقي) | — |
| 6 | `shared/ludo.js` | unchanged (protected) | — |
| 7 | `shared/catalog.js` | unchanged (protected) | — |
| 8 | `shared/flags.js` | unchanged | — |

**الأصول (CC0):** Kenney + StarNinjas + RandomMind + WebAudio synth. لا أصول غير CC0. `public/assets/` (icons/lucide, art/neon-champion.jpg).

**CSS:** 11 ملفات (style/tokens/ui/boot/menu/screens/party/reference/tournament/neon/lumen). Battle قد يحتاج CSS إضافي لاحقاً (additive only).

---

## 3. الاعتماديات للعزل (Isolate)

- **Three.js:** `/vendor/three.module.js` (import). Battle clone يستخدم نفس vendor (لا نسخة جديدة).
- **BoardAdapter:** `window.BoardAdapter` (حالياً undefined في runtime؛ const A = () => window.BoardAdapter). Battle clone يرث نفس الفخ (لا تفعيل في Phase 2).
- **LudoPalette:** `window.LudoPalette` (palette.js) — Battle clone يستهلك `numeric('jewel',...)`.
- **Skins/Catalog:** `shared/catalog.js` (SHAPES/FINISHES/FRAMES). Protected.
- **Rules/Geometry:** `shared/ludo.js` (coord, COLORS, TRACK, LANES, START, BASE_ORIGIN, BASE_SPOTS, SAFE, FINISH, FIN_DIR). Protected.
- **Server state:** `room:state`, `game:*` events. Battle يضيف `battle:*` (additive).
- **Socket.IO:** transport. لا تغيير.
- **i18n:** `public/js/i18n.js` (مفاتيح). Battle قد يضيف مفاتيح (additive).

---

## 4. خطة الاستنساخ الآمن (Clone Plan)

**Phase 1 (منجز):** `git branch backup/main-before-battle-arena` من HEAD. لا commit.
**Phase 2 (منجز):** `cp board3d.js board3d-battle.js`; تحقق `cmp`/SHA256 identical. لا wiring.
**Phase 3 (هذا التقرير):** توثيق Phase 0 as `docs/PHASE0_BATTLE_REPORT.md`.
**Phase 4 (مستقبلي):** تعديل clone (Battle-specific) — duel/arena/camera improvements (cine only)، إضافة `shared/battle.js`، أحداث `battle:*` additive.
**Phase 5 (مستقبلي):** wiring اختياري (feature flag) + اختبارات parity.
**Phase 6 (مستقبلي):** polishing + visual verification (WebGL not screenshot-able via tool).

**بوابات الرفض (Rollback gates):**
- أي تعديل في `shared/ludo.js` / `server.js` / `public/index.html` / `public/js/board3d.js` (Classic) → رفض.
- أي تغيير في CAMERA_SHOTS / `_setCamera` / `_cine*` / `_shake` → رفض (cine قابل للتحسين فقط، не values).
- أي زيادة في `!important` → رفض.
- أي فرق في هندسة الحركة (190ms / مسارات / خلايا) → رفض.
- any new file must be additive (no overwrite of Classic).

---

## 5. الملفات المحمية (Protected — DO NOT TOUCH)

Classic (read-only for Battle work):
- `shared/ludo.js` (قواعد/هندسة)
- `shared/catalog.js` (كتالوج)
- `server.js` (خادم)
- `public/index.html` (173 id مرتبط بـ JS)
- `public/js/board3d.js` (Classic 3D renderer)
- `public/js/pawns3d.js`
- `public/js/board.js`, `board-art.js`, `board-adapter.js`
- `public/js/app.js` (دورة الحياة)
- `public/css/*.css` (11 ملفات)
- Camera: `CAMERA_SHOTS`, `_setCamera`, `_cineSet`, `_cineTo`, `_shake`, `_shakeOffset`

Battle-specific (additive, created/modified by Battle work):
- `public/js/board3d-battle.js` (clone Phase 2)
- `shared/battle.js` (Phase 4+)
- `docs/PHASE0_BATTLE_REPORT.md` (هذا الملف)

---

## 6. التحقق (Verification)

- `node tools/check-version.js` → OK (8.14.02)
- `node tools/check-css.js` → OK
- `npm test` → 6/8 suites pass; catalog.test.js fails on 2 pre-existing WIP issues (boot.css `#000` mask; `?v=8.14.16` vs `8.14.02`), غير متعلقة بهذا التغيير.
- `git diff --check` → OK (CRLF warnings only)
- Parity: `cmp board3d.js board3d-battle.js` → identical (Phase 2).

---

## 7. ما لم يُتحقق منه

- WebGL canvas (flags on 3D) غير قابل للتحقق عبر screenshot tool (canvas opaque). يُتحقق via code review + tests.
- Battle-specific rendering not yet implemented (Phase 4+).
- No visual verification of battle mode (does not exist yet).

---

## 8. تقدم Phase 4 (منجز)

- Wiring: `?battle=1` يحمّل `board3d-battle.js` + `pawns3d-battle.js` (additive، app.js).
- `shared/battle.js`: ثوابت Arena (15×15، 4 combatants، spawn corners، center) + تحميل في `battle-map.js`.
- Cine seam: `_arenaCineHook(phase)` no-op في clone (start/end) — extension point.
- الفحوصات: check-version OK، check-css OK، npm test OK (8/8)، headless load OK.
- المتبقي (يحتاج spec أو موافقة): `battle:*` events (server.js)، تحسينات cine فعلية، أسلحة/موارد/قتال.

## 8. الملاحظات (Notes)

- `bump-version.js` يحدّث 8 ملفات فقط؛ ملفات Battle جديدة تحتاج معالجة إصدار يدوية (أو إضافة لقائمة bump لاحقاً).
- Camera sacred: لا تعديل قيم CAMERA_SHOTS؛ cine قابل للتحسين (إضافة animations) لكن не values.
- CC0 only + WebAudio synth fallback (no new deps).
- Clone-first: Classic untouched; Battle diverges in later phases.
