/* Ludo Party – characters: names, voices and reaction lines.
 * Cosmetic only. A character never changes the dice, the turn, a move or a
 * capture; it only gives the player a face, a pitch and something to say.
 * The seat is picked from the player's avatar, so every device agrees.
 */
(function () {
  'use strict';

  var LIST = [
    {
      id: 'sultan', evil: false, pitch: 0.8,
      ar: 'السلطان', en: 'The Sultan',
      taunt: {
        ar: ['ضعيف! الطاولة لي وقطعتك اسيرة.', 'اسمع الجرس… هذا صوت خسارتك.', 'قطعة أخرى في حوزتي — تدرّب أكثر.'],
        en: ['Weak! The table is mine and your pawn is captive.', 'Hear the bell? That is you losing.', 'Another pawn of mine — train harder.']
      },
      hurt: { ar: ['لا! لي عودة — وسأنتقم.', 'استفزاز لا يُغتفر — أذكره.'], en: ['No! I will return — and take revenge.', 'An insult I will not forget.'] },
      win: { ar: ['العرش يعود لصاحبه.', 'أربع قطع، وكلها في المركز.'], en: ['The throne returns to its owner.', 'Four pawns, all at home.'] },
      lose: { ar: ['هذه المرة لك… المرة القادمة لي.', 'السلطان لا يغادر، بل يعود.'], en: ['This one is yours… the next is mine.', 'A sultan never leaves. He returns.'] }
    },
    {
      id: 'lulu', evil: false, pitch: 1.5,
      ar: 'لولو', en: 'Lulu',
      taunt: {
        ar: ['سحقاً لك… برفق!', 'قطعتك في الملجأ — لا عودة!', 'مياو! حاول مجدداً، سأكررها.'],
        en: ['Crushed… gently!', 'Your pawn is back at the shelter — no return!', 'Meow! Try again, I will repeat it.']
      },
      hurt: { ar: ['هذا unsettling! سأعاقبك.', 'لعبتي… بعيداً عن المخالب — حالياً.'], en: ['That is unsettling! I will punish you.', 'My toy… away from the claws — for now.'] },
      win: { ar: ['أنا القطة الأنيقة.', 'كل القطع في بيتها.'], en: ['I am the elegant cat.', 'Every pawn is home.'] },
      lose: { ar: ['نمتَ، فخسرتَ!', 'أرضك الضيقة.'], en: ['The nap was a trap?!', 'Fine. My turf next time.'] }
    },
    {
      id: 'zaqzaq', evil: false, pitch: 1.7,
      ar: 'زقزق', en: 'Zaqzaq',
      taunt: {
        ar: ['غررر! أسر سريع — أين أنت؟', 'طار قطعتك — وليست عودة.', 'تحتاج أجنحة… وعقل.'],
        en: ['Squawk! A quick catch — where were you?', 'Your pawn flew away — no coming back.', 'You need wings… and a brain.']
      },
      hurt: { ar: ['ريشي! سأحلّق أبعد.', 'غدر في وضح النهار — noted.'], en: ['My feathers! I will fly farther.', 'A trick in broad daylight — noted.'] },
      win: { ar: ['أول من وصل!', 'السماح للطائر بالفوز.'], en: ['First to arrive!', 'Let the bird win.'] },
      lose: { ar: ['سأتدرب في الأوكار.', 'الطيران كان سيئاً اليوم.'], en: ['I will train in the nest.', 'Bad flying today.'] }
    },
    {
      id: 'rocket', evil: false, pitch: 0.62,
      ar: 'صاروخ', en: 'Rocket',
      taunt: {
        ar: ['فيه صوت صدام! قطعتك حطام.', 'هذه الحارة ملكي — لا تدخلها.', 'جرّب تجاوزي، سأكرر الصدام.'],
        en: ['That is a crash sound! Your pawn is wreckage.', 'This lane is mine — do not enter.', 'Try to pass me; I will crash you again.']
      },
      hurt: { ar: ['الإطار! سأصلح وأعود.', 'وقود ضائع — لكنني لم أنهَ.'], en: ['The tyre! I will fix and return.', 'Wasted fuel — but not finished.'] },
      win: { ar: ['سبقت الضوء.', 'الخطتة كاملة.'], en: ['Outran the light.', 'The plan was complete.'] },
      lose: { ar: ['سأصلح الطريق وأعود.', 'صفقوا للفائز.'], en: ['I will fix the road and return.', 'Clap for the winner.'] }
    },
    {
      id: 'robi', evil: false, pitch: 0.92,
      ar: 'روبي', en: 'Robi',
      taunt: {
        ar: ['تم الحساب. أسر مؤكد — أنت predictable.', 'خطأ بشري متوقع، كما توقعت.', 'أشكرك على القطعة… لا تكررها.'],
        en: ['Calculated. Capture confirmed — you are predictable.', 'A human error, as expected.', 'Thanks for the pawn… do not repeat it.']
      },
      hurt: { ar: ['خطأ 404: قطعة مفقودة — retry.', 'يعاد التشغيل… with upgrades.'], en: ['Error 404: pawn missing — retry.', 'Rebooting… with upgrades.'] },
      win: { ar: ['النتيجة مطابقة للتوقع.', 'فوز محسوب.'], en: ['Result matches the forecast.', 'A calculated win.'] },
      lose: { ar: ['أحدّث الخوارزمية.', 'درس جديد في الذاكرة.'], en: ['Updating the algorithm.', 'A new lesson in memory.'] }
    },
    {
      id: 'sly', evil: false, pitch: 0.86,
      ar: 'دهاء', en: 'Sly',
      taunt: {
        ar: ['ذكاء لا قوة — وأنت بلا ذكاء.', 'وقعت في الفخ — ساذج.', 'الثعلب لا يستعجل… لكنه يفوز دائماً.'],
        en: ['Wits, not force — and you have no wits.', 'You fell for it — naive.', 'A fox never rushes… but always wins.']
      },
      hurt: { ar: ['خُدعت… أنا؟ — impossible.', 'الكثير من الكلام — next time.'], en: ['Tricked… me? — impossible.', 'Too much talking — next time.'] },
      win: { ar: ['الخطة اكتملت.', 'فاز الثعلب.'], en: ['The plan is complete.', 'The fox wins.'] },
      lose: { ar: ['أنت أذكى اليوم.', 'المكيدة القادمة أفضل.'], en: ['You were sharper today.', 'The next trick will be better.'] }
    },
    {
      id: 'shadow', evil: true, pitch: 0.7,
      ar: 'الظل', en: 'The Shadow',
      taunt: {
        ar: ['أمسكتك! اذهب والعب مع الأطفال — لا مكان لك هنا.', 'هذه قطعتي المفضلة… أسيرة، كم أحبها.', 'تبكي؟ الطاولة لا ترحم — ولا أنا.', 'أحب صوت قطعك وهي تعود… كم هو weak.', 'لا تفرح، أنا دائماً خلفك — وستعود.'],
        en: ['Caught you! Go play with children — no place for you here.', 'My favourite pawn… captured, how I love it.', 'Crying? The table has no mercy — and neither do I.', 'I love the sound of your pawn going home… so weak.', 'Do not smile. I am always behind you — and you will return.']
      },
      hurt: { ar: ['ظلّي لا يسقط… سأعاديكم — doubled.', 'أمسكتني؟ لمرة واحدة — never again.', 'هذا الدين مسجّل — with interest.'], en: ['A shadow does not fall… I will pay you back — doubled.', 'You caught me? Once — never again.', 'The debt is noted — with interest.'] },
      win: { ar: ['كما وعدت: النهاية كانت لك.', 'الظل ينتصر دائماً.'], en: ['As promised: the end was yours.', 'The Shadow always wins.'] },
      lose: { ar: ['استمتع، فالنور لا يدوم.', 'سأعود أقرب.'], en: ['Enjoy it. Light never lasts.', 'I will come back closer.'] }
    }
  ];

  function lang() { return window.I18N && window.I18N.lang === 'en' ? 'en' : 'ar'; }
  function of(avatar) {
    var i = Math.abs((avatar | 0) % LIST.length);
    return LIST[i] || LIST[0];
  }
  function name(ch) { return ch ? (ch[lang()] || ch.ar) : ''; }
  // One line per reaction. The villain has more taunts, so a repeat is rare.
  function line(ch, kind) {
    if (!ch) return '';
    var bag = ch[kind] || ch.taunt;
    var set = bag[lang()] || bag.ar;
    return set[Math.floor(Math.random() * set.length)] || '';
  }
  // Each character speaks on its own pitch, so the same voice sample reads as a
  // different person. Sound is optional and never blocks the reaction.
  function voice(ch, kind) {
    if (ch && window.Sound && window.Sound.character) window.Sound.character(ch.pitch, kind);
  }

  window.Characters = { list: LIST, of: of, name: name, line: line, voice: voice };
})();
