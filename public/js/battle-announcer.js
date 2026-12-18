/* Battle Arena Announcer (Slice D) - new file */
(function (global) {
  'use strict';
  const lang = 'ar';
  const texts = {
    ar: {
      battleStart: 'بدأت المعركة!',
      dice: 'رمية النرد',
      enterBattle: 'دخلت قطعة المعركة',
      metal: 'تم جمع معدن',
      energy: 'تم جمع طاقة',
      crate: 'تم فتح صندوق إمداد',
      craft: 'تم التصنيع',
      shield: 'تم تفعيل الدرع',
      sword: 'هجوم بالسيف',
      barrierHit: 'إصابة حاجز',
      barrierDestroyed: 'تم تدمير الحاجز',
      shieldProtect: 'تم حماية القطعة',
      nearWin: 'اقترب من الفوز',
      victory: 'الفائز',
      capture: 'تم الأسر',
      powerupCollect: 'تم جمع قدرة',
      shield: 'تم تفعيل الدرع',
      freeze: 'تم تجميد قطعة',
      swap: 'تم التبديل',
      magnet: 'تم سحب قطعة',
      steal: 'تم سرقة قطعة',
      teleport: 'تم الانتقال',
      powerupCollect: 'تم جمع قدرة'
    },
    en: {
      battleStart: 'Battle started!',
      dice: 'Dice rolled',
      enterBattle: 'Piece entered battle',
      metal: 'Metal collected',
      energy: 'Energy collected',
      crate: 'Supply crate opened',
      craft: 'Item crafted',
      shield: 'Shield activated',
      sword: 'Sword attack',
      barrierHit: 'Barrier hit',
      barrierDestroyed: 'Barrier destroyed',
      shieldProtect: 'Piece protected',
      nearWin: 'Near victory',
      victory: 'Winner',
      capture: 'Captured',
      powerupCollect: 'Power-up collected',
      shield: 'Shield activated',
      freeze: 'Piece frozen',
      swap: 'Pieces swapped',
      magnet: 'Piece pulled',
      steal: 'Piece stolen',
      teleport: 'Teleported',
      powerupCollect: 'Power-up collected'
    }
  };

  let container = null;
  let currentTimeout = null;
  const recent = new Map(); // key -> timestamp
  const COOLDOWN = 900;

  function ensureContainer() {
    if (container) return container;
    container = document.createElement('div');
    container.className = 'ba-announcer';
    container.setAttribute('aria-live', 'polite');
    document.body.appendChild(container);
    return container;
  }

  function announce(key, extra) {
    const now = Date.now();
    const dedupKey = key + '|' + (extra || '');
    const last = recent.get(dedupKey) || 0;
    if (now - last < COOLDOWN) return false;
    recent.set(dedupKey, now);
    const c = ensureContainer();
    const t = (texts[lang] && texts[lang][key]) || key;
    c.textContent = extra ? (t + ': ' + extra) : t;
    c.classList.add('ba-show');
    if (currentTimeout) clearTimeout(currentTimeout);
    currentTimeout = setTimeout(() => c.classList.remove('ba-show'), 1600);
    return true;
  }

  function setLanguage(l) { if (texts[l]) lang = l; }

  global.BattleAnnouncer = { announce, setLanguage };
})(typeof window !== 'undefined' ? window : global);
