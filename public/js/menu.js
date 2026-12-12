/* Ludo Party — main menu: local level & coins, rewards panel, hero scene.
 * The menu never changes game state; it only reads the local profile that
 * app.js already keeps in localStorage and reuses the existing flow buttons.
 */
(function () {
  'use strict';

  var LV_STEP = 3; // matches: one level every 3 finished matches
  var DEV = { level: 99, coins: 999999, gems: 999 }; // local developer profile display values
  var DEMO = { red: [-1, 5, 12, 20], green: [-1, -1, 18, 30], yellow: [3, -1, 40, 26], blue: [-1, 51, 16, 33] };

  var hero = null;
  var observer = null;

  function $(sel) { return document.querySelector(sel); }
  function money(n) { return String(n || 0).replace(/\B(?=(\d{3})+(?!\d))/g, ','); }

  function readProfile() {
    try { return JSON.parse(localStorage.getItem('ludo.profile')) || {}; } catch (e) { return {}; }
  }

  // One unlock flag for both local shortcuts: the admin account simply sets the
  // same cosmetic "dev" state, so level / wallet / catalog use one path.
  function isAdmin(p) { return !!(p || readProfile()).admin; }
  function isDev(p) { var x = p || readProfile(); return !!(x.dev || x.admin); }
  function levelOf(p) { return isDev(p) ? DEV.level : 1 + Math.floor((p.games || 0) / LV_STEP); }
  function coinsOf(p) { p = p || readProfile(); return isDev(p) ? DEV.coins : (p.coins || 0); }
  function gemsOf(p) { p = p || readProfile(); return isDev(p) ? DEV.gems : (p.gems || 0); }

  function writeProfile(p) { try { localStorage.setItem('ludo.profile', JSON.stringify(p)); } catch (e) { /* private mode */ } }

  /* ---------------- daily quests (reset every local day) ---------------- */
  var QUESTS = [
    { id: 'games', goal: 3, coins: 30, icon: 'chest', name: 'qGames' },
    { id: 'caps', goal: 5, coins: 25, icon: 'trophy', name: 'qCaps' },
    { id: 'wins', goal: 2, coins: 40, icon: 'crown', name: 'qWins' }
  ];

  function todayKey() {
    var d = new Date();
    return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate();
  }

  function questsOf(p) {
    var q = p.quests;
    if (!q || typeof q !== 'object' || q.date !== todayKey()) {
      q = { date: todayKey(), games: 0, caps: 0, wins: 0, done: [] };
      p.quests = q;
    }
    if (!Array.isArray(q.done)) q.done = [];
    return q;
  }

  // Adds progress to a daily quest. Returns the coins paid out (0 while unfinished).
  function bump(id, n) {
    var p = readProfile(), q = questsOf(p), def = null, i;
    for (i = 0; i < QUESTS.length; i++) if (QUESTS[i].id === id) def = QUESTS[i];
    if (!def || q.done.indexOf(id) >= 0) { writeProfile(p); return 0; }
    q[id] = (q[id] || 0) + (n || 1);
    var paid = 0;
    if (q[id] >= def.goal) { q.done.push(id); p.coins = (p.coins || 0) + def.coins; paid = def.coins; }
    writeProfile(p);
    refresh(); buildRewards(); buildQuests();
    return paid;
  }

  function buildQuests() {
    var box = $('#quest-grid');
    if (!box) return;
    var p = readProfile(), q = questsOf(p), dev = isDev(p);
    writeProfile(p);
    box.innerHTML = '';
    QUESTS.forEach(function (d) {
      var cur = dev ? d.goal : Math.min(d.goal, q[d.id] || 0), done = dev || q.done.indexOf(d.id) >= 0;
      var card = document.createElement('div');
      card.className = 'rew-card quest' + (done ? ' done' : '');
      card.innerHTML = '<span class="rew-ic"><img src="/assets/icons/' + d.icon + '.png" alt=""></span>' +
        '<span class="rew-body"><span class="rew-name"></span><span class="n-bar"><i></i></span><span class="rew-val"></span></span>';
      card.querySelector('.rew-name').textContent = window.I18N ? window.I18N.t(d.name, { n: d.goal }) : d.name;
      card.querySelector('.n-bar > i').style.width = Math.round(cur / d.goal * 100) + '%';
      card.querySelector('.rew-val').textContent = cur + ' / ' + d.goal + ' · +' + d.coins + (done ? ' ✓' : '');
      box.appendChild(card);
    });
  }

  /* ---------------- local stats ---------------- */
  function refresh() {
    var p = readProfile();
    var lvl = $('#menu-level');
    if (lvl) lvl.textContent = String(levelOf(p));
    var xp = $('#menu-xp');
    if (xp) xp.style.width = isDev(p) ? '100%' : Math.round(((p.games || 0) % LV_STEP) / LV_STEP * 100) + '%';
    var coins = $('#menu-coins'), gems = $('#menu-gems'), badge = $('#dev-badge');
    if (coins) coins.textContent = money(coinsOf(p));
    if (gems) gems.textContent = String(gemsOf(p));
    var worn = $('#menu-title');
    if (worn) {
      var id = titleOf(p);
      worn.hidden = !id;
      worn.textContent = id ? '🎖 ' + titleName(id) : '';
    }
    if (badge) {
      badge.hidden = !isDev(p);
      badge.classList.toggle('admin', isAdmin(p));
      if (isDev(p)) badge.textContent = window.I18N ? window.I18N.t(isAdmin(p) ? 'admin' : 'developer') : (isAdmin(p) ? 'مدير' : 'مطوّر');
    }
  }

  /* ---------------- rewards ---------------- */
  var ACH = [
    { name: 'أول فوز', icon: 'trophy', goal: 1, get: function (p) { return p.wins || 0; } },
    { name: 'خمسة انتصارات', icon: 'crown', goal: 5, get: function (p) { return p.wins || 0; } },
    { name: 'عشرون انتصاراً', icon: 'coin', goal: 20, get: function (p) { return p.wins || 0; } },
    { name: 'عشر مباريات', icon: 'pawn', goal: 10, get: function (p) { return p.games || 0; } },
    { name: 'خمسون مباراة', icon: 'bell', goal: 50, get: function (p) { return p.games || 0; } },
    { name: 'المستوى الخامس', icon: 'chest', goal: 5, get: function (p) { return levelOf(p); } }
  ];

  function buildRewards() {
    var box = $('#rew-grid');
    if (!box) return;
    var p = readProfile(), dev = isDev(p);
    box.innerHTML = '';
    ACH.forEach(function (a) {
      var cur = dev ? a.goal : Math.min(a.goal, a.get(p));
      var done = cur >= a.goal;
      var card = document.createElement('div');
      card.className = 'rew-card' + (done ? ' done' : '');
      card.innerHTML = '<span class="rew-ic"><img src="/assets/icons/' + a.icon + '.png" alt=""></span>' +
        '<span class="rew-body"><span class="rew-name"></span><span class="n-bar"><i></i></span><span class="rew-val"></span></span>';
      card.querySelector('.rew-name').textContent = a.name;
      card.querySelector('.n-bar > i').style.width = Math.round(cur / a.goal * 100) + '%';
      card.querySelector('.rew-val').textContent = cur + ' / ' + a.goal + (done ? ' — مكتمل' : '');
      box.appendChild(card);
    });
  }

  /* ---------------- titles: unlocked by play, worn by choice ----------------
     A title is a local cosmetic. It unlocks from matches on this device and
     can be worn or removed; it never reaches the server or the rules. */
  var TITLES = [
    { id: 'rookie', metric: 'games', need: 1 },
    { id: 'duelist', metric: 'caps', need: 5 },
    { id: 'steady', metric: 'wins', need: 3 },
    { id: 'hunter', metric: 'caps', need: 20 },
    { id: 'veteran', metric: 'games', need: 25 },
    { id: 'champion', metric: 'wins', need: 10 },
    { id: 'legend', metric: 'wins', need: 50 }
  ];
  function metricOf(p, d) {
    if (d.metric === 'wins') return p.wins || 0;
    if (d.metric === 'caps') return p.caps || 0;
    return p.games || 0;
  }
  function titleDef(id) {
    for (var i = 0; i < TITLES.length; i++) if (TITLES[i].id === id) return TITLES[i];
    return null;
  }
  function titleOpen(p, d) { return isDev(p) || metricOf(p, d) >= d.need; }
  function titleOf(p) {
    p = p || readProfile();
    var d = titleDef(p.title);
    return d && titleOpen(p, d) ? d.id : '';
  }
  function titleName(id) { return window.I18N ? window.I18N.t('tl.' + id) : id; }
  // Equip or remove a title; a locked title is ignored.
  function equipTitle(id) {
    var p = readProfile(), d = titleDef(id);
    if (d && !titleOpen(p, d)) return false;
    p.title = p.title === id ? '' : id;
    writeProfile(p);
    refresh(); buildTitles();
    if (window.App && window.App.toast) window.App.toast(window.I18N ? window.I18N.t(p.title ? 'titleEquipped' : 'titleRemoved') : '', 'good');
    return true;
  }
  function buildTitles() {
    var box = $('#title-grid');
    if (!box) return;
    var p = readProfile(), worn = titleOf(p), dev = isDev(p);
    box.innerHTML = '';
    TITLES.forEach(function (d) {
      var open = titleOpen(p, d), cur = Math.min(d.need, dev ? d.need : metricOf(p, d));
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'title-card' + (open ? '' : ' locked') + (worn === d.id ? ' worn' : '');
      btn.disabled = !open;
      btn.setAttribute('aria-pressed', String(worn === d.id));
      btn.innerHTML = '<b class="tc-name"></b><span class="tc-cond"></span>';
      btn.querySelector('.tc-name').textContent = titleName(d.id);
      btn.querySelector('.tc-cond').textContent = open
        ? (worn === d.id ? window.I18N.t('titleWorn') : window.I18N.t('titleEquip'))
        : window.I18N.t('titleNeed.' + d.metric, { n: d.need }) + ' · ' + cur + '/' + d.need;
      btn.addEventListener('click', function () { window.Sound.click(); equipTitle(d.id); });
      box.appendChild(btn);
    });
  }

  function openRewards() {
    var m = document.getElementById('modal-rewards');
    if (!m) return;
    buildRewards();
    buildQuests();
    buildTitles();
    if (window.App && window.App.openModal) window.App.openModal('modal-rewards');
    else {
      m.hidden = false;
      requestAnimationFrame(function () { m.classList.add('open'); });
    }
  }

  /* ---------------- hero ----------------
     The v4 menu hero is pure CSS art (golden dais, four pawns, big die), so
     there is no renderer to mount here any more; the local board renderer is
     only used by the customize screen. */
  function menuActive() {
    var s = document.getElementById('screen-menu');
    return !!(s && s.classList.contains('active'));
  }

  function sync() {
    if (menuActive()) refresh();
  }

  /* ---------------- wiring ---------------- */
  function openStyleTab(tab) {
    var open = document.getElementById('btn-style');
    if (open) open.click();
    var t = document.querySelector('#style-tabs [data-tab="' + tab + '"]');
    if (t) setTimeout(function () { t.click(); }, 40);
  }

  function wire() {
    var rew = document.getElementById('btn-rewards');
    if (rew) rew.addEventListener('click', function () { if (window.Sound) window.Sound.click(); openRewards(); });

    var skins = document.getElementById('btn-skins');
    if (skins) skins.addEventListener('click', function () { if (window.Sound) window.Sound.click(); openRewards(); });

    var themes = document.getElementById('btn-themes');
    if (themes) themes.addEventListener('click', function () { if (window.Sound) window.Sound.click(); openStyleTab('board'); });

    var menu = document.getElementById('screen-menu');
    if (menu && window.MutationObserver) {
      observer = new MutationObserver(function () { sync(); });
      observer.observe(menu, { attributes: true, attributeFilter: ['class'] });
    }
    window.addEventListener('resize', function () {
      if (menuActive()) refresh();
    });
  }

  window.Menu = {
    refresh: refresh, levelOf: levelOf, coinsOf: coinsOf, gemsOf: gemsOf, isDev: isDev, isAdmin: isAdmin,
    openRewards: openRewards, bump: bump, quests: QUESTS,
    titles: TITLES, titleOf: titleOf, titleName: titleName, equipTitle: equipTitle
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { wire(); sync(); });
  else { wire(); sync(); }
  window.addEventListener('load', sync);
})();
