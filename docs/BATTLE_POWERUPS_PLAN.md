# Battle Arena → Ludo Classic + Power-ups
خطة ترحيل (مرحلة الفحص). لا كود تنفيذي بعد.

## 1) نتيجة فحص النظام الحالي

| الملف | ما يفعله اليوم | الحكم |
|---|---|---|
| `shared/battle.js` (603 سطر) | قواعد Battle كاملة: `rollDice`, `movePiece`, `collectResource`, `openCrate`, `craftItem`, `useShield`, `attack`, `attackBarrier`, `placeBarrier`, `endTurn`, `checkWinner`, بوت | يُطوَّر ويُعاد استخدامه |
| `shared/ludo.js` (117 سطر) | هندسة اللوحة 52 خانة + `legalMoves` + `captureTargets` + `moveToken` + `SAFE` + `FINISH` | **لا يُعدَّل** (مشترك مع Classic) |
| `server.js` — قسم Battle (سطور 819–940 و1388–1660) | غرف `battleRooms`، إنشاء/انضمام/إعادة اتصال، `battle:ready/start`، كل أحداث اللعب، `broadcastBattle`، `scheduleBotIfNeeded`, `runBotStep` | يبقى كما هو + إضافة معالج واحد |
| `public/battle.html` | واجهة Battle: لوحة 3D، شريط اللعب، لوحة `#ba-panel` التقنية | يُعدَّل الجزء التقني فقط |
| `public/js/battle-ui.js` (590 سطر) | كل منطق الواجهة + تحميل لوحة Battle | يُعدَّل |
| `public/js/board3d-battle.js` (3573 سطر) | طاولة 3D خاصة بـBattle | يُعدَّل (علامات الخانات فقط) |
| `public/js/board-art-battle.js` | SVG بديل لـBattle | يُعدَّل (علامات الخانات فقط) |
| `public/js/battle-fx-controller.js` + `battle-announcer.js` + `battle-audio.js` | المؤثرات والإعلان والصوت | **لا تُعدَّل** |
| `public/js/app.js`, `index.html`, `board.js`, `board3d.js`, `pawns3d.js` | Classic | **لا تُعدَّل** |

### أهم استنتاج
نقطة 1 في طلبك (لعب Ludo Classic) **منجزة أصلاً** داخل Battle:
`movePiece` يستدعي `L.moveToken`، أي رمي النرد، الخروج بستة، الحركة بعدد النرد، أكل الخصم وإعادته للقاعدة، الخانات الآمنة، المسار الخاص، الوصول للنهاية، والفوز بإيصال الأربع.

الفارق الحقيقي عن Classic ثلاثة أشياء فقط:
1. بعد كل حركة تفرض مرحلة `collect` إلزامية حتى لو الخانة فارغة (تحتاج ضغط Skip).
2. لا دور إضافي عند 6 (Classic فيه `bonus` و`bonusCapture`).
3. لوحة تقنية ظاهرة (Metal/Energy/Craft/Collect/Attack/Barrier/Tactical).

## 2) جدول الوظائف

| الوظيفة الحالية | الحكم | البديل |
|---|---|---|
| `RESOURCE_CELLS` metal/energy + `collectResource` | يُستبدل بالواجهة، يبقى في الكود | خانات Power-up |
| `CRATE_CELLS` + `openCrate` | يُعاد استخدامه | خانة «؟» تعطي قدرة عشوائية |
| `craftItem` + `CRAFT_COST` + المخزون | يُعطَّل عن الواجهة، لا يُحذف | جمع مباشر بلا تصنيع |
| `useShield` + `state.shields` | يُعاد استخدامه كما هو | Shield |
| `attack` + `sword` + `WEAPONS` | يُعطَّل عن الواجهة، لا يُحذف | الأكل العادي يقوم بالمهمة |
| `placeBarrier`/`attackBarrier` + `state.barriers` | يبقى معطّلاً في الكود | Bomb (فخ على المسار) |
| `turnPhase: collect` الإلزامية | تُعدَّل | تُتخطّى تلقائياً إذا لا يوجد شيء للجمع |
| `runBotStep` + `botChooseTactical` | يُعدَّل | منطق بوت للقدرات |
| `#ba-panel` (Turn/Phase/Dice/Metal/Energy/Tactical/Metal/Craft/Attack/Barrier) | يُحذف من الواجهة | شريط قدرات مختصر |
| الغرف، Socket.IO، rejoin، opLog، snapshots، FX، Announcer، Audio | **بدون تغيير** | — |

## 3) تصميم Power-ups

شريط مخزون بسعة 3 (نُبقي `INV_MAX = 3`). قدرة واحدة لكل دور (`turnActionUsed` الموجود).

| القدرة | التأثير | الحالة في الكود |
|---|---|---|
| Shield | تحمي قطعة من أكلة واحدة | موجودة |
| Freeze | تجمّد قطعة خصم دوراً كاملاً | جديد (`frozen`) |
| Swap | تبديل موقع قطعة لي مع قطعة خصم على المسار المشترك | جديد |
| Lightning | رمي إضافي فوري في نفس الدور | جديد |
| Bomb | فخ على خانة: أول قطعة خصم تقف عليها تعود للقاعدة | جديد (`bombs`) |
| Magnet | جذب أقرب قطعة خصم (≤8 خانات) خانتين نحو قطعتي؛ الأكل يُحلّ بالقواعد العادية | جديد |

**قواعد الجمع:** تُجمع القدرة عندما **تقف** القطعة على خانة القدرة (لا أثناء المرور). السبب: الحركة تبقى خطوة واحدة في `L.moveToken`، فالأكل والمزامنة لا يتغيران. الخانة تُغلق ثم تعود بعد 3 أدوار (الموجود 2، نرفعه إلى 3).

**خانات Map 2** (مؤشرات المسار المشترك، بعيدة عن خانات البداية والنجوم):
Shield 5، Bomb 11، Freeze 17، Magnet 23، Swap 29، Lightning 42. وخانات «؟» العشوائية: 12، 25، 38، 49.

> تصحيح أثناء التنفيذ: الخانات 8 و21 و34 و47 هي خانات آمنة (نجوم)، فوُضعت القدرات على 11 و17 و23 و29 و42 بدلاً منها.

**دور إضافي:** 6 يمنح رمياً آخر (مثل Classic)، و`bonusCapture` اختياري عبر إعداد الغرفة — بدون إعدادات جديدة الآن: نبدأ بـ6 فقط.

## 4) أقل مجموعة ملفات تحتاج تعديلاً (8)

1. `shared/battle.js` — قواعد القدرات + خانات + تخطي collect الفارغة + 6.
2. `server.js` — حدث `battle:use-powerup` واحد + ربط الجمع/الفخ في `battle:move-piece` + فرع البوت.
3. `public/battle.html` — حذف `#ba-panel` وإضافة شريط القدرات.
4. `public/js/battle-ui.js` — عرض المخزون، اختيار الهدف، حذف ربط اللوحة القديمة.
5. `public/css/battle-ui.css` — تنسيق الشريط بأسلوب Classic.
6. `public/js/board-art-battle.js` — علامات الخانات (SVG).
7. `public/js/board3d-battle.js` — علامات الخانات (3D).
8. `test/battle.test.js` — اختبارات القدرات.

ملفات Classic وشبكة الغرف والمزامنة: صفر تعديل.

## 5) خطة الترحيل (حفظ البيانات)

- حالة اللعب في الذاكرة فقط (`battleRooms`)، ولا تُحفظ على القرص. لا حاجة لترحيل بيانات.
- `newGame` يضيف الحقول الجديدة بقيم افتراضية، و`clone`/`battlePublicState` ينقلانها للعميل تلقائياً.
- `opLog` و`version` و`rejoin` تعمل كما هي: كل قدرة تحمل `opId` مثل بقية الأحداث، فتكرار الطلب محمي.
- الأحداث القديمة تبقى مسجّلة في الخادم (لا نحذف) لكن الواجهة تتوقف عن إرسالها.
- كل مرحلة تُشغَّل وتُختبر قبل التالية:
  - **م1** القواعد + الخادم + البوت (اختبارات Node).
  - **م2** الواجهة: شريط القدرات والهدف.
  - **م3** علامات الخانات على اللوحة.
  - **م4** التحقق: `node --check`، `test/battle.test.js`، مباراة مع بوت في المتصفح، وفتح `index.html` للتأكد أن Classic لم يتأثر.

## 6) المخاطر

| الخطر | الحد |
|---|---|
| لمس `shared/ludo.js` يكسر Classic | لا يُعدَّل إطلاقاً |
| تعارض مع مؤثرات FX | FX يقرأ `st.game` فقط؛ الحقول الجديدة إضافية |
| لوحة 3D كبيرة (3573 سطر) | نضيف دالة علامات واحدة، بدون لمس البناء الحالي |
| كاش `sw.js` | رفع رقم `?v=` في `battle.html` |
| تغيير توازن اللعب | قدرة واحدة لكل دور، وسعة 3 |

## 7) حالة التنفيذ
تمت الموافقة ونُفِّذت المراحل م1–م4:

- `shared/battle.js`: خانات القدرات، `usePowerup`، `botChoosePowerup`، `frozen`، `bombs`، تخطي مرحلة الجمع، دور إضافي عند 6.
- `server.js`: حدث `battle:use-powerup`، ومنطق بوت القدرات.
- `public/battle.html`: حُذفت لوحة `#ba-panel`، وأُضيف شريط `#pu-bar`.
- `public/js/battle-ui.js`: شريط القدرات، اختيار الهدف، إنهاء الدور، حذف ربط اللوحة القديمة.
- `public/css/battle-powerups.css`: ملف جديد، يُحمَّل في `battle.html` فقط.
- `public/js/board3d-battle.js` و`public/js/board-battle.js`: علامات الخانات والقنابل.
- `test/battle.test.js`: اختبارات القدرات.

التحقق: `node test/battle.test.js` ينجح، ومباراة كاملة عبر Socket.IO جمعت قدرات واستخدمتها، وصفحة Classic تعمل بلا أخطاء جديدة.
