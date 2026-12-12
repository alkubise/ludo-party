# تراخيص الصوت — Audio Credits

كل ملفات الصوت في `public/assets/audio/` مرخّصة **CC0 1.0** (الملكية العامة).
الاستخدام التجاري مسموح، ولا ذكر مطلوب. نذكر المصادر هنا احتراماً لأصحابها.

| المجلد | الملفات | المصدر | الترخيص |
|---|---|---|---|
| `ui/` | `click`, `click-soft`, `select`, `confirm`, `error`, `tick` | [Kenney — Interface Sounds](https://kenney.nl/assets/interface-sounds) | CC0 1.0 |
| `dice/` | `shake-1`, `shake-2`, `throw-1..3` | [Kenney — Casino Audio](https://kenney.nl/assets/casino-audio) | CC0 1.0 |
| `piece/` | `lay-1..3` | [Kenney — Casino Audio](https://kenney.nl/assets/casino-audio) | CC0 1.0 |
| `steel/` | `clash-1..4` | [StarNinjas — 20 Sword Sound Effects](https://opengameart.org/content/20-sword-sound-effects-attacks-and-clashes) | CC0 1.0 |
| `steel/` | `strike-1..4` | [StarNinjas — 20 Sword Sound Effects](https://opengameart.org/content/20-sword-sound-effects-attacks-and-clashes) | CC0 1.0 |
| `music/` | `bards-tale.mp3` | [RandomMind — Medieval: The Bard's Tale](https://opengameart.org/content/medieval-the-bards-tale) | CC0 1.0 |

## قواعد الاستخدام

- لا نعيد توزيع هذه الملفات كحزمة أصوات مستقلة.
- لا نستخدمها لتدريب أنظمة ذكاء اصطناعي.
- عند إضافة ملف جديد: يُضاف إلى هذا الجدول مع رابطه وترخيصه.

## الاحتياط

`public/js/sound.js` يشغّل نغمات مُولّدة بـ WebAudio إذا فشل تحميل أي ملف.
لذلك تعمل اللعبة بالصوت حتى لو مُنع الوصول إلى مجلد الأصوات.

الحجم الكلي: نحو 300KB للمؤثرات، و3.8MB لموسيقى الخلفية تُحمَّل فقط عند تشغيل الموسيقى.
