/* Royal Memory – client application. All game state comes from the server. */
(function () {
  'use strict';
  var L = window.Ludo, T = window.I18N.t, PAL = window.Board.PAL;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

  var CAT = window.Catalog, E = window.Echo, CHARS = window.Characters;
  // index 11 (robot) is reserved for bots and is never offered in the picker
  var AVATARS = ['🦁', '🐯', '🦊', '🐼', '🐸', '🐙', '🦄', '🐲', '🦅', '🐬', '🐱', '🤖',
    '🐶', '🐺', '🦉', '🐢', '🦈', '🐒', '🦋', '🐧', '🦖', '🐘', '🦓', '🐨', '🦜', '🐝', '🦔', '🐳',
    '🤠', '🥷', '🧙', '🧛', '🧜', '🦸', '👸', '🤴', '👾', '🦇', '🎅', '👻'];
  function randAvatar() { var i; do { i = Math.floor(Math.random() * AVATARS.length); } while (i === CAT.BOT_AVATAR); return i; }
  var PIPS = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };
  // cube orientation [rotateX, rotateY] that brings each face towards the player
  var ORI = { 1: [0, 0], 6: [0, 180], 3: [0, -90], 4: [0, 90], 2: [-90, 0], 5: [90, 0] };
  // Local-only demo credentials. This is a cosmetic shortcut, not server auth.
  var ADMIN = { user: 'admin', code: 'ludo2026' };
  var giftTo = null;

  /* ---------- storage ---------- */
  function load(k, d) { try { var v = JSON.parse(localStorage.getItem(k)); return v && typeof v === 'object' ? Object.assign({}, d, v) : d; } catch (e) { return d; } }
  function save(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* private mode */ } }
  /* CX_MATCH_RECOVERY_11145 */
  function loadSession() {
    var stores=['sessionStorage','localStorage'];

    for(var i=0;i<stores.length;i++){
      try{
        var raw=window[stores[i]].getItem('ludo.session');
        var v=JSON.parse(raw||'null');

        if(v &&
           typeof v.code==='string' &&
           typeof v.pid==='string' &&
           v.code && v.pid){
          return {
            code:v.code,
            pid:v.pid,
            color:v.color
          };
        }
      }catch(e){}
    }

    return null;
  }
  function saveSession() {
    if(!S.me || !S.me.code || !S.me.pid)return;

    var value=JSON.stringify({
      code:S.me.code,
      pid:S.me.pid,
      color:S.me.color
    });

    try{
      sessionStorage.setItem('ludo.session',value);
    }catch(e){}

    try{
      localStorage.setItem('ludo.session',value);
    }catch(e){}
  }
  function clearSession() {
    try{
      sessionStorage.removeItem('ludo.session');
    }catch(e){}

    try{
      localStorage.removeItem('ludo.session');
    }catch(e){}
  }

  /* ---------- local data: export / delete ----------
     Everything the game knows about this player lives in localStorage (plus the
     single session entry). Export hands back exactly that; delete clears it. */
  var DATA_KEYS = ['ludo.prefs', 'ludo.profile', 'ludo.client', 'ludo.install', 'ludo.members', 'ludo.webgl'];
  var deleteArmed = 0;
  function exportData() {
    var out = {
      app: 'ludo-party', version: window.UI ? window.UI.version : '',
      exportedAt: new Date().toISOString(), local: {}
    };
    DATA_KEYS.forEach(function (k) {
      var raw = null;
      try { raw = localStorage.getItem(k); } catch (e) { raw = null; }
      if (raw === null) return;
      try { out.local[k] = JSON.parse(raw); } catch (e) { out.local[k] = raw; }
    });
    var blob = new Blob([JSON.stringify(out, null, 2)], { type: 'application/json' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = 'ludo-party-data-' + out.exportedAt.slice(0, 10) + '.json';
    document.body.appendChild(a);
    a.click();
    setTimeout(function () { URL.revokeObjectURL(url); if (a.parentNode) a.parentNode.removeChild(a); }, 0);
    toast(T('dataExportDone'), 'good');
  }
  // Two-step delete: the first press asks, the second one inside five seconds clears.
  function deleteData() {
    var btn = $('#btn-data-delete');
    if (!deleteArmed) {
      deleteArmed = setTimeout(function () {
        deleteArmed = 0;
        if (btn) { btn.textContent = T('dataDelete'); btn.classList.add('secondary'); btn.classList.remove('danger'); }
      }, 5000);
      if (btn) { btn.textContent = T('dataDeleteConfirm'); btn.classList.add('danger'); btn.classList.remove('secondary'); }
      return;
    }
    clearTimeout(deleteArmed);
    deleteArmed = 0;
    try { localStorage.removeItem('ludo.palace.key'); } catch (_) {}
    DATA_KEYS.forEach(function (k) { try { localStorage.removeItem(k); } catch (e) { /* ignore */ } });
    clearSession();
    toast(T('dataDeleteDone'), 'good');
    setTimeout(function () { location.reload(); }, 600);
  }

  var prefs = load('ludo.prefs', { lang: 'ar', sfx: true, ambience: true, autoMove: true, rotate: true, feed: true });
  var profile = load('ludo.profile', { name: '', avatar: randAvatar(), color: 'red', games: 0, wins: 0, coins: 0, gems: 0, dev: false });
  if (!(profile.avatar >= 0 && profile.avatar < AVATARS.length && profile.avatar !== CAT.BOT_AVATAR)) profile.avatar = 0;
  if (typeof profile.avatarUrl !== 'string' || !/^data:image\//.test(profile.avatarUrl)) profile.avatarUrl = null;
  profile.style = (function (st) {
    var d = CAT.DEFAULT_STYLE, ok = function (list, v, def) { return list.indexOf(v) >= 0 ? v : def; };
    st = st || {};
    return { theme: ok(CAT.THEMES, st.theme, d.theme), pawn: ok(CAT.PAWNS, st.pawn, d.pawn), finish: ok(CAT.FINISHES, st.finish, d.finish), dice: RoyalMemory.back(ok(CAT.DICES, st.dice, d.dice)), frame: ok(CAT.FRAMES, st.frame, d.frame) };
  })(profile.style);
  if (L.COLORS.indexOf(profile.color) < 0) profile.color = 'red';
  // Anonymous local id used only by Echo success metrics. It is never a name,
  // never shown to other players and never sent with a gameplay action.
  var clientPrefs = load('ludo.client', {});
  if (!clientPrefs.id || !/^[A-Za-z0-9_-]{8,64}$/.test(clientPrefs.id)) {
    clientPrefs.id = 'c-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 12);
    save('ludo.client', clientPrefs);
  }
  // Install prompts are optional and local: one snooze flag, no gameplay state.
  var installPrefs = load('ludo.install', { dismissedAt: 0 });
  var deferredInstall = null;
  // Local member ornaments: validated on load and never sent to the server.
  var members = loadMembers();
  var memberEdit = -1;

  var S = {
    screen: 'menu', room: null, me: null, connected: false, everConnected: false, wasDown: false,
    board: null, lastRollId: -1, lastActionId: null, prevTurn: null, diceAnim: false, rolling: false, moving: false,
    resultShown: false, joinColor: null, joinTaken: [], joinOk: false, peekTimer: null, diceTimer: null,
    chips: null, rot: 0, spin: 0, clockOffset: 0, autoPick: null, lastTick: 0, matchStart: 0,
    diceBuilt: false, boardTheme: null,
    echo: { replay: null, player: null, key: 'daily', verified: false, card: null, cardText: '' }
  };

  var socket = io({ auth:window.PalaceWallet?.auth()||{}, reconnectionDelayMax: 3000 });
  PlayerCard.bind(socket,{battle:false,avatars:AVATARS,apply:acceptWallet,
    gift:color=>{giftTo=color;buildGiftPanel();openModal('modal-gifts')}});
  const memory=RoyalMemory.install(socket);

  // Capture the native prompt before the browser consumes it, then present our
  // own in-page bar. Safari has no event, so it gets a short instructions sheet.
  window.addEventListener('beforeinstallprompt', function (e) {
    e.preventDefault();
    deferredInstall = e;
    syncInstallBar();
  });
  window.addEventListener('appinstalled', onInstalled);

  /* ---------- ui helpers ---------- */
  function playerOf(st, color) { return st && st.players[L.COLORS.indexOf(color)] || null; }
  // Bot names come from their colour, so every screen in a room agrees and no
  // seat is called "Bot 1". The robot glyph keeps them apart from people.
  var BOT_NAMES = {
    ar: { green: 'نمر', yellow: 'صقر', red: 'ثعلب', blue: 'فهد' },
    en: { green: 'Tiger', yellow: 'Falcon', red: 'Fox', blue: 'Cheetah' }
  };
  function botName(color) {
    var set = BOT_NAMES[window.I18N.lang === 'ar' ? 'ar' : 'en'];
    return set[color] ? '🤖 ' + set[color] : '';
  }
  function nameOf(st, p) {
    if (!p) return '';
    if (p.ghost) return p.name;            // echo seats keep their own label
    if (!p.bot) return p.name;
    return botName(p.color) || p.name;
  }
  function setAvatar(node, idx, color, seat) {
    node.style.setProperty('--ac', PAL[color || profile.color].main);
    if(seat)return PlayerCard.avatar(node,seat);
    delete node.dataset.portrait;
    const url=arguments.length===3&&(PlayerCard.own?PlayerCard.own.photo:profile.avatarUrl);
    if (url) {
      node.textContent = '';
      var img = document.createElement('img');
      img.src = url;
      img.alt = '';
      img.style.width = '100%';
      img.style.height = '100%';
      img.style.objectFit = 'cover';
      img.style.borderRadius = 'inherit';
      node.appendChild(img);
      return;
    }
    node.textContent = AVATARS[idx] || AVATARS[0];
  }
  // Haptics are optional and only fire after the player has interacted with the
  // page: browsers reject vibrate() before that and log an error every turn.
  function vibrate(ms) {
    if (!navigator.vibrate) return;
    if (navigator.userActivation && !navigator.userActivation.hasBeenActive) return;
    try { navigator.vibrate(ms); } catch (e) { /* optional */ }
  }

  function toast(msg, kind) {
    var box = $('#toasts');
    while (box.children.length >= 3) box.removeChild(box.firstChild);
    var d = document.createElement('div');
    d.className = 'toast' + (kind ? ' ' + kind : '');
    d.textContent = msg;
    box.appendChild(d);
    setTimeout(function () { if (d.parentNode) d.parentNode.removeChild(d); }, 2700);
  }
  /* ---------- character reactions (cosmetic, one speech bubble) ----------
     A capture plays two lines: the attacker boasts, then each victim yelps. The
     lines are queued so two quick captures never cut each other off. Nothing
     here reads or changes the server state. */
  var sayQ = [], sayBusy = false;
  function speak(player, kind, delay) {
    if (!CHARS || !player) return;
    setTimeout(function () {
      if (sayQ.length > 3) return;
      sayQ.push({ avatar: player.avatar, color: player.color, name: player.name || '', kind: kind });
      pumpSay();
    }, delay || 0);
  }
  function pumpSay() {
    if (sayBusy || !sayQ.length) return;
    var box = $('#char-bubble');
    if (!box) { sayQ.length = 0; return; }
    var it = sayQ.shift(), ch = CHARS.of(it.avatar), text = CHARS.line(ch, it.kind);
    if (!text) return pumpSay();
    sayBusy = true;
    var av = box.querySelector('.cb-av');
    av.textContent = AVATARS[it.avatar] || '🎭';
    av.style.setProperty('--ac', PAL[it.color] ? PAL[it.color].main : '#fff');
    box.querySelector('.cb-name').textContent = it.name || CHARS.name(ch);
    box.querySelector('.cb-line').textContent = text;
    box.dataset.kind = it.kind;
    box.hidden = false;
    void box.offsetWidth;
    box.classList.add('on');
    CHARS.voice(ch, it.kind);
    setTimeout(function () {
      box.classList.remove('on');
      setTimeout(function () {
        box.hidden = true;
        sayBusy = false;
        pumpSay();
      }, 380);
    }, 2200);
  }
  function errText(code) { return T('err.' + code) === 'err.' + code ? T('err.BAD_INPUT') : T('err.' + code); }
  function setLoader(on) { $('#loader').hidden = !on; }

  // Inline busy state for the few actions that own a long request. The global
  // loader still appears, but the control that was pressed also explains itself.
  function runBusy(btn, ev, data, opts, done) {
    if (!btn) return request(ev, data, opts).then(done);
    if (btn.disabled) return;
    var was = btn.disabled;
    btn.disabled = true;
    btn.setAttribute('aria-busy', 'true');
    btn.classList.add('busy');
    return request(ev, data, opts).then(function (r) {
      btn.disabled = was;
      btn.removeAttribute('aria-busy');
      btn.classList.remove('busy');
      done(r);
    });
  }

  /* ---------- optional install bar (cosmetic, never gameplay) ---------- */
  function standaloneMode() {
    return !!(navigator.standalone || (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches));
  }
  function iosDevice() {
    var p = navigator.platform || '';
    return /iPad|iPhone|iPod/.test(p) || (p === 'MacIntel' && navigator.maxTouchPoints > 1);
  }
  function installSnoozed() {
    return Date.now() - (installPrefs.dismissedAt || 0) < 7 * 24 * 60 * 60 * 1000;
  }
  function syncInstallBar() {
    var bar = $('#install-bar');
    if (!bar) return;
    var ios = iosDevice();
    if (standaloneMode() || installSnoozed() || (!ios && !deferredInstall)) { bar.hidden = true; return; }
    $('#install-hint').textContent = T(ios ? 'installIos' : 'installAndroid');
    $('#btn-install').textContent = T(ios ? 'installHow' : 'installBtn');
    bar.hidden = false;
  }
  function snoozeInstall() {
    installPrefs.dismissedAt = Date.now();
    save('ludo.install', installPrefs);
    var bar = $('#install-bar');
    if (bar) bar.hidden = true;
  }
  function onInstalled() {
    deferredInstall = null;
    snoozeInstall();
    toast(T('installDone'), 'good');
  }
  function wireInstall() {
    $('#btn-install-close').addEventListener('click', function () { window.Sound.click(); snoozeInstall(); });
    $('#btn-install').addEventListener('click', function () {
      window.Sound.click();
      if (iosDevice()) return openModal('modal-install');
      if (!deferredInstall) return toast(T('installAndroid'), 'warn');
      var evt = deferredInstall;
      deferredInstall = null;
      evt.prompt();
      var choice = evt.userChoice;
      if (!choice || !choice.then) return syncInstallBar();
      choice.then(function (r) {
        if (r && r.outcome === 'accepted') snoozeInstall();
        else syncInstallBar();
      }).catch(function () { syncInstallBar(); });
    });
    syncInstallBar();
  }

  /* ---------- local member ornaments (cosmetic, validated) ---------- */
  function cleanMember(x) {
    if (!x || typeof x !== 'object') return null;
    var name = String(x.name == null ? '' : x.name).replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, 14);
    var title = String(x.title == null ? '' : x.title).replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, 18);
    var badge = CAT.NAME_BADGES.indexOf(x.badge) >= 0 ? x.badge : '';
    var color = CAT.NAME_COLORS.indexOf(x.color) >= 0 ? x.color : CAT.NAME_COLORS[0];
    if (!name && !title && !badge) return null;
    return { name: name, title: title, badge: badge, color: color };
  }
  function loadMembers() {
    var data = load('ludo.members', { list: [] });
    if (!data || !Array.isArray(data.list)) return [];
    return data.list.map(cleanMember).filter(Boolean).slice(0, 24);
  }
  function saveMembers() { save('ludo.members', { list: members }); }
  function memberFor(name) {
    var n = String(name == null ? '' : name).trim().toLowerCase();
    for (var i = 0; i < members.length; i++) {
      if (members[i].name && members[i].name.toLowerCase() === n) return members[i];
    }
    return null;
  }
  function decoratedText(name) {
    var m = memberFor(name), plain = String(name == null ? '' : name);
    if (!m) return plain;
    return (m.badge ? m.badge + ' ' : '') + plain + (m.title ? ' ' + m.title : '');
  }
  function paintName(node, name, color) {
    var m = memberFor(name), accent = m ? m.color : (PAL[color] ? PAL[color].main : '');
    node.textContent = '';
    if (accent) node.style.setProperty('--name-ac', accent); else node.style.removeProperty('--name-ac');
    if (m && m.badge) {
      var b = document.createElement('span');
      b.className = 'name-badge';
      b.textContent = m.badge;
      node.appendChild(b);
      node.appendChild(document.createTextNode(' '));
    }
    var txt = document.createElement('span');
    txt.className = 'name-text';
    txt.textContent = String(name == null ? '' : name);
    node.appendChild(txt);
    if (m && m.title) {
      var t = document.createElement('small');
      t.className = 'name-title';
      t.textContent = m.title;
      node.appendChild(document.createTextNode(' '));
      node.appendChild(t);
    }
    return node;
  }
  function refreshNames() {
    if (S.screen === 'lobby' && S.room && S.me) renderLobby();
    if (S.screen === 'game' && S.room) { renderChips(S.room); renderControls(); }
    if (chatOpen()) renderChat();
    if (window.Menu) window.Menu.refresh();
  }

  function show(name) {
    if (name !== 'style') stopPreview();
    var fade = $('#scene-fade');
    if (fade) { fade.classList.remove('run'); void fade.offsetWidth; fade.classList.add('run'); }
    S.screen = name;
    if (name === 'mode') syncResume();
    document.body.setAttribute('data-screen', name);
    if (window.syncHeader) window.syncHeader();
    $$('.screen').forEach(function (s) {
      var on = s.id === 'screen-' + name;
      s.classList.toggle('active', on);
      if (on) s.setAttribute('aria-current', 'page');
      else s.removeAttribute('aria-current');
    });
    closeModals();
    $('#emoji-panel').hidden = true;
    placeChat();
    if (name === 'menu' && window.Menu) window.Menu.refresh();
    var active = $('#screen-' + name);
    if (active) {
      active.setAttribute('tabindex', '-1');
      requestAnimationFrame(function () { active.focus({ preventScroll: true }); });
    }
  }
  /* Modals behave like real dialogs: labelled, modal to assistive tech, focus is
   * moved in, trapped while open, and returned to the trigger on close. */
  var modalReturnFocus = null;
  function modalFocusable(m) {
    return $$('button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])', m).filter(function (el) {
      return !el.hidden && !!(el.offsetWidth || el.offsetHeight || el.getClientRects().length);
    });
  }
  function openModal(id) {
    var m = $('#' + id);
    if (!m || !m.hidden) return;
    if (!modalReturnFocus) modalReturnFocus = document.activeElement;
    m.hidden = false;
    m.setAttribute('role', 'dialog');
    m.setAttribute('aria-modal', 'true');
    var title = m.querySelector('h1,h2,h3,h4,[data-modal-title]');
    if (title) {
      if (!title.id) title.id = 'modal-title-' + id;
      m.setAttribute('aria-labelledby', title.id);
    }
    requestAnimationFrame(function () {
      m.classList.add('open');
      /* Focus the dialog shell, not its first control: in tall sheets the
         first control can be at the bottom (e.g. Rewards > close), which made
         the browser scroll the sheet past its own heading on open. */
      m.setAttribute('tabindex', '-1');
      m.focus({ preventScroll: true });
    });
  }
  function closeModals() {
    var recap = $('#modal-recap');
    if (recap && !recap.hidden && S.echo && S.echo.player) S.echo.player.pause();
    var wasOpen = $$('.modal').some(function (m) { return !m.hidden; });
    $$('.modal').forEach(function (m) {
      m.classList.remove('open');
      m.hidden = true;
      m.removeAttribute('aria-modal');
    });
    closeSheet();
    if (wasOpen && modalReturnFocus && document.contains(modalReturnFocus)) modalReturnFocus.focus();
    modalReturnFocus = null;
  }
  document.addEventListener('keydown', function (e) {
    var m = $$('.modal').filter(function (x) { return !x.hidden; })[0];
    if (m) {
      if (e.key === 'Escape') { e.preventDefault(); closeModals(); return; }
      if (e.key === 'Tab') {
        var f = modalFocusable(m);
        if (!f.length) { e.preventDefault(); return; }
        var first = f[0], last = f[f.length - 1];
        if (!m.contains(document.activeElement)) { e.preventDefault(); first.focus(); }
        else if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
      return;
    }
    if (isSheetOpen()) {
      var sheet = $('#chat-sheet-mobile');
      if (e.key === 'Escape') { e.preventDefault(); closeSheet(); return; }
      if (e.key === 'Tab') {
        var sf = modalFocusable(sheet);
        if (!sf.length) { e.preventDefault(); return; }
        var firstSheet = sf[0], lastSheet = sf[sf.length - 1];
        if (!sheet.contains(document.activeElement)) { e.preventDefault(); firstSheet.focus(); }
        else if (e.shiftKey && document.activeElement === firstSheet) { e.preventDefault(); lastSheet.focus(); }
        else if (!e.shiftKey && document.activeElement === lastSheet) { e.preventDefault(); firstSheet.focus(); }
      }
    }
  });

  function request(ev, data, opts) {
    if(ev==='room:create'&&data.mode!=='echo')data.memoryMs=RoyalMemory.duration();
    if(ev==='game:move'&&S.room?.memoryMs)Object.assign(data,memory.stamp());
    opts = opts || {};
    return new Promise(function (resolve) {
      var done = false, lt = null, to = null;
      function fin(r) {
        if (done) return;
        done = true; clearTimeout(lt); clearTimeout(to);
        if (!opts.noLoader) setLoader(false);
        resolve(r);
      }
      if (!socket.connected) return fin({ ok: false, error: 'NETWORK' });
      if (!opts.noLoader) lt = setTimeout(function () { setLoader(true); }, 250);
      to = setTimeout(function () { fin({ ok: false, error: 'NETWORK' }); }, 8000);
      socket.emit(ev, data, fin);
    });
  }

  function copyText(text) {
    if (navigator.clipboard && window.isSecureContext) return navigator.clipboard.writeText(text);
    return new Promise(function (res, rej) {
      try {
        var ta = document.createElement('textarea');
        ta.value = text; ta.setAttribute('readonly', ''); ta.style.cssText = 'position:fixed;opacity:0;top:0';
        document.body.appendChild(ta); ta.select();
        var ok = document.execCommand('copy'); document.body.removeChild(ta);
        ok ? res() : rej();
      } catch (e) { rej(e); }
    });
  }
  function inviteLink(code) { return location.origin + '/?room=' + code; }

  /* ---------- profile ---------- */
  // Friendly nicknames replace the flat "Player 96" default. Each entry is two
  // short words, so it still fits a seat chip on a phone.
  var NICKS = {
    ar: ['نجم الليل', 'قمر بارتي', 'فارس العاج', 'صقر ذهبي', 'سيد النرد', 'ملك الستّات', 'بطل المركز', 'ظل اللودو', 'تاج الجمر', 'نمر الفجر'],
    en: ['Midnight Star', 'Party Moon', 'Ivory Knight', 'Golden Falcon', 'Dice Master', 'Six King', 'Centre Champ', 'Ludo Shadow', 'Ember Crown', 'Dawn Tiger']
  };
  var LEGACY_NAME = /^(لاعب|Player) \d+$/;
  function pickNick() {
    var pool = NICKS[window.I18N.lang === 'ar' ? 'ar' : 'en'];
    return pool[Math.floor(Math.random() * pool.length)];
  }
  function defaultName() { return pickNick(); }
  function currentName() {
    if(PlayerCard.own)return PlayerCard.own.name;
    var cur = profile.name.trim();
    // A name saved by an older build is replaced once, so existing players also
    // lose the "لاعب 96" default.
    if (!cur || LEGACY_NAME.test(cur)) {
      profile.name = pickNick();
      save('ludo.profile', profile);
      syncProfileUI();
    }
    return profile.name.trim();
  }
  function pullProgress() {
    var stored=load("ludo.profile",{});
    ["games","wins","caps","battleStats","recent","title","coins","quests"].forEach(function(key){if(stored[key]!==undefined)profile[key]=stored[key];});
  }
  window.addEventListener("party-profile",pullProgress);
  window.addEventListener("storage",function(e){if(e.key==="ludo.profile")pullProgress();});
  function renderMenuStats() {
    var box = $('#menu-stats');
    box.innerHTML = '';
    [[profile.wins || 0, T('stWins')], [profile.games || 0, T('stGames')]].forEach(function (x) {
      var s = document.createElement('span'), b = document.createElement('b');
      b.textContent = x[0]; s.appendChild(b); s.appendChild(document.createTextNode(' ' + x[1])); box.appendChild(s);
    });
  }
  function syncProfileUI() {
    $$('#inp-name, .name-input:not(.local-seat-name)').forEach(function (i) { if (i.value !== profile.name) i.value = profile.name; });
    var ma = $('#menu-avatar'); if (ma) { var _lvl = ma.querySelector('#menu-level'); setAvatar(ma, profile.avatar, profile.color); if (_lvl) ma.appendChild(_lvl); }
    $$('[data-avatar-view]').forEach(function (n) { setAvatar(n, profile.avatar, profile.color); if(atelier)decorate(n,profile.style.frame); });
    var badge = $('#dev-badge');
    if (badge) badge.hidden = !profile.dev;
    renderMenuStats();
    syncHeader();
  }
  function syncHeader() {
    var p = profile || {};
    var nameEl = $('#hudPlayerName');
    if (nameEl) nameEl.textContent = (typeof currentName === 'function') ? currentName() : (p.name || '');
    var av = $('#btn-avatar-menu');
    if (av) setAvatar(av, p.avatar, p.color);
    var coinsEl = $('#hudCoins');
    if (coinsEl) {
      var c = (window.Menu && window.Menu.coinsOf) ? window.Menu.coinsOf(p) : (p.coins || 0);
      coinsEl.textContent = String(c || 0).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    }
    var gemsEl = $('#hudGems');
    if (gemsEl) {
      var g = (window.Menu && window.Menu.gemsOf) ? window.Menu.gemsOf(p) : (p.gems || 0);
      gemsEl.textContent = String(g || 0);
    }
    var xpEl = $('#hudXpFill');
    if (xpEl) {
      var isDev = (window.Menu && window.Menu.isDev) ? window.Menu.isDev(p) : false;
      var pct = isDev ? 100 : Math.round(((p.games || 0) % 3) / 3 * 100);
      xpEl.style.width = pct + '%';
    }
    var lvEl = $('#hudLevel');
    if (lvEl) {
      var lv = (window.Menu && window.Menu.levelOf) ? window.Menu.levelOf(p) : 1 + Math.floor((p.games || 0) / 3);
      lvEl.textContent = String(lv);
    }
  }
  window.syncHeader = syncHeader;
  function renderColors(box, selected, taken, onPick) {
    box.innerHTML = '';
    L.COLORS.forEach(function (c) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'color-dot' + (c === selected ? ' sel' : '');
      b.style.setProperty('--c', PAL[c].main);
      b.style.setProperty('--cd', PAL[c].dark);
      b.disabled = taken.indexOf(c) >= 0 && c !== selected;
      b.setAttribute('aria-label', T('c.' + c));
      b.setAttribute('aria-pressed', String(c === selected));
      b.innerHTML = '<img class="ic" src="/assets/icons/with/check_mark.svg" alt="" draggable="false">';
      b.addEventListener('click', function () { window.Sound.click(); onPick(c); });
      box.appendChild(b);
    });
  }
  function renderCreateColors() {
    renderColors($('#create-colors'), profile.color, [], function (c) { profile.color = c; save('ludo.profile', profile); syncProfileUI(); renderCreateColors(); });
  }
  /* mode screen: 4-character picker strip (arrows page through the full list) */
  var MODE_AV = { start: 0, list: [] };
  function avatarPool() {
    if (MODE_AV.list.length) return MODE_AV.list;
    for (var i = 0; i < AVATARS.length; i++) if (i !== CAT.BOT_AVATAR) MODE_AV.list.push(i);
    return MODE_AV.list;
  }
  function renderModeAvatars() {
    var box = $('#mode-avatars');
    if (!box) return;
    var pool = avatarPool(), n = pool.length;
    if (!n) return;
    if (!MODE_AV.started) {
      MODE_AV.started = true;
      var at = pool.indexOf(profile.avatar);
      MODE_AV.start = at < 0 ? 0 : Math.max(0, at - 1);
    }
    box.innerHTML = '';
    for (var i = 0; i < Math.min(4, n); i++) {
      (function (idx) {
        var b = document.createElement('button');
        b.type = 'button';
        b.className = 'mf-av' + (idx === profile.avatar ? ' on' : '');
        b.textContent = AVATARS[idx];
        b.setAttribute('aria-label', T('chooseAvatar'));
        b.setAttribute('aria-pressed', String(idx === profile.avatar));
        b.addEventListener('click', function () {
          profile.avatar = idx; save('ludo.profile', profile); syncProfileUI(); renderModeAvatars(); window.Sound.click();
        });
        box.appendChild(b);
      })(pool[(MODE_AV.start + i) % n]);
    }
  }
  function modeAvatarStep(dir) {
    var n = avatarPool().length;
    if (!n) return;
    MODE_AV.started = true;
    MODE_AV.start = (MODE_AV.start + dir + n * 4) % n;
    renderModeAvatars();
  }

  function renderJoinColors() {
    if (!S.joinColor || S.joinTaken.indexOf(S.joinColor) >= 0) S.joinColor = L.COLORS.filter(function (c) { return S.joinTaken.indexOf(c) < 0; })[0] || profile.color;
    renderColors($('#join-colors'), S.joinColor, S.joinTaken, function (c) { S.joinColor = c; renderJoinColors(); });
  }

  /* ---------- session / room lifecycle ---------- */
  function afterEnterRoom(r) {
    if (!S.me || S.me.code !== r.code) resetChat();
    S.me = { code: r.code, pid: r.pid, color: r.color };
    saveSession();
    if (S.room && S.room.code === r.code) handleState(S.room);
  }
  function createRoom(btn) {
    window.Sound.click();
    runBusy(btn || $('#btn-create-go'), 'room:create', {
      name: currentName(), avatar: profile.avatar, color: profile.color, skin: mySkin(), clientId: clientPrefs.id
    }, {}, function (r) {
      if (!r.ok) return toast(errText(r.error), 'bad');
      afterEnterRoom(r);
    });
  }
  // Quick play: create our own room and fill it with bots so a match starts at once.
  function quickPlay(btn) {
    window.Sound.click();
    runBusy(btn, 'room:create', {
      name: currentName(), avatar: profile.avatar, color: profile.color, skin: mySkin(), clientId: clientPrefs.id
    }, {}, function (r) {
      if (!r.ok) return toast(errText(r.error), 'bad');
      afterEnterRoom(r);
      var tries = 0;
      (function fill() {
        if (!S.room || !S.me || S.room.phase !== 'lobby' || S.room.host !== S.me.color) {
          if (tries++ < 40) setTimeout(fill, 100);
          return;
        }
        var taken = S.room.players.filter(Boolean).length;
        if (taken < 4) {
          request('room:addBot', {}, { noLoader: true }).then(function () { setTimeout(fill, 80); });
          return;
        }
        request('game:start', {}, { noLoader: true });
      })();
    });
  }

  // Ludo Echo: create a deterministic room and fill every other seat with a
  // server-owned echo. The client only chooses which seeded race to enter.
  function quickEcho(key, autoFill, btn) {
    window.Sound.click();
    runBusy(btn, 'room:create', {
      name: currentName(), avatar: profile.avatar, color: profile.color, skin: mySkin(),
      mode: 'echo', echoKey: key, clientId: clientPrefs.id
    }, {}, function (r) {
      if (!r.ok) return toast(errText(r.error), 'bad');
      afterEnterRoom(r);
      if (autoFill === false) { toast(T('echoFriendHint'), 'good'); return; }
      var tries = 0;
      (function fill() {
        if (!S.room || !S.me || S.room.phase !== 'lobby' || S.room.host !== S.me.color) {
          if (tries++ < 40) setTimeout(fill, 100);
          return;
        }
        var taken = S.room.players.filter(Boolean).length;
        if (taken < 4) {
          request('echo:addGhost', {}, { noLoader: true }).then(function () { setTimeout(fill, 80); });
          return;
        }
        request('game:start', {}, { noLoader: true });
      })();
    });
  }

  /* ---------- pass & play: 2–4 players share one device ---------- */
  var LOCAL = { n: 2, seats: [] };
  var passFor = null;
  function localSeats() {
    var pool = avatarPool(), out = [];
    for (var i = 0; i < LOCAL.n; i++) {
      var prev = LOCAL.seats[i] || {};
      out.push({
        color: L.COLORS[i],
        name: prev.name || T('localSeat', { n: i + 1 }),
        avatar: prev.avatar == null ? pool[i % pool.length] : prev.avatar
      });
    }
    LOCAL.seats = out;
    return out;
  }
  function syncLocalSeg() {
    $$('#seg-local button').forEach(function (b) {
      var on = +b.getAttribute('data-n') === LOCAL.n;
      b.classList.toggle('on', on);
      b.setAttribute('aria-pressed', String(on));
    });
  }
  function renderLocalSetup() {
    var box = $('#local-seats');
    if (!box) return;
    box.innerHTML = '';
    localSeats().forEach(function (seat, i) {
      var row = document.createElement('div');
      row.className = 'local-seat';
      row.style.setProperty('--c', PAL[seat.color].main);
      var no = document.createElement('span');
      no.className = 'local-seat-no'; no.textContent = String(i + 1);
      no.setAttribute('aria-hidden', 'true');
      var av = document.createElement('button');
      av.type = 'button'; av.className = 'avatar sm local-seat-av';
      av.setAttribute('aria-label', T('chooseAvatar'));
      setAvatar(av, seat.avatar, seat.color, seat);
      av.addEventListener('click', function () {
        window.Sound.click();
        var pool = avatarPool(), at = pool.indexOf(seat.avatar);
        LOCAL.seats[i].avatar = pool[(at + 1) % pool.length];
        renderLocalSetup();
      });
      var nm = document.createElement('input');
      nm.className = 'name-input local-seat-name';
      nm.maxLength = 14; nm.value = seat.name; nm.setAttribute('dir', 'auto');
      nm.setAttribute('aria-label', T('localSeat', { n: i + 1 }));
      nm.placeholder = T('localNamePh');
      nm.addEventListener('input', function () { LOCAL.seats[i].name = nm.value.slice(0, 14); });
      row.appendChild(no); row.appendChild(av); row.appendChild(nm);
      box.appendChild(row);
    });
  }
  function startLocal(btn) {
    window.Sound.click();
    var seats = localSeats().map(function (s, i) {
      return { name: (s.name || '').trim() || T('localSeat', { n: i + 1 }), avatar: s.avatar };
    });
    runBusy(btn, 'room:create', { mode: 'local', seats: seats }, {}, function (r) {
      if (!r.ok) return toast(errText(r.error), 'bad');
      passFor = null;
      afterEnterRoom(r);
    });
  }

  function joinRoom(btn) {
    window.Sound.click();
    var code = $('#inp-code').value.trim().toUpperCase();
    if (code.length !== 5) { toast(errText('ROOM_NOT_FOUND'), 'bad'); return; }
    runBusy(btn || $('#btn-join-go'), 'room:join', {
      code: code, name: currentName(), avatar: profile.avatar, color: S.joinColor, skin: mySkin(), clientId: clientPrefs.id
    }, {}, function (r) {
      if (!r.ok) { window.Sound.error(); if (r.error === 'COLOR_TAKEN' || r.error === 'ROOM_NOT_FOUND') peekCode(); return toast(errText(r.error), 'bad'); }
      afterEnterRoom(r);
    });
  }
  function leaveRoom() {
    request('room:leave', {}, { noLoader: true });
    clearSession();
    S.me = null; S.room = null; S.resultShown = false; S.matchStart = 0; passFor = null;
    resetChat();
    $('#modal-result').classList.remove('open');
    if (S.board) S.board.snap = null;
    show('menu');
  }
  function peekCode() {
    var code = $('#inp-code').value.trim().toUpperCase(), box = $('#join-status');
    clearTimeout(S.peekTimer);
    S.joinOk = false;
    if (code.length < 5) { box.textContent = ''; box.className = 'join-status'; S.joinTaken = []; renderJoinColors(); return; }
    box.textContent = T('checking'); box.className = 'join-status';
    S.peekTimer = setTimeout(function () {
      request('room:peek', { code: code }, { noLoader: true }).then(function (r) {
        if ($('#inp-code').value.trim().toUpperCase() !== code) return;
        if (!r.ok) { box.textContent = errText(r.error); box.className = 'join-status bad'; S.joinTaken = []; }
        else if (r.phase !== 'lobby') { box.textContent = errText('GAME_STARTED'); box.className = 'join-status bad'; S.joinTaken = r.taken; }
        else if (r.count >= 4) { box.textContent = errText('ROOM_FULL'); box.className = 'join-status bad'; S.joinTaken = r.taken; }
        else { box.textContent = T('roomOpen', { n: r.count }); box.className = 'join-status good'; S.joinTaken = r.taken; S.joinOk = true; }
        renderJoinColors();
      });
    }, 150);
  }

  // Resume is an optional action in Classic. Battle restores its own session.
  let cxManualResume = new URLSearchParams(location.search).get('resume') === 'manual';
  if (cxManualResume) {
    const url = new URL(location.href);
    url.searchParams.delete('resume');
    history.replaceState(history.state, '', url.href);
  }
  const resumeClassic = $('#mode-resume');
  function syncResume() {
    if (resumeClassic) resumeClassic.hidden = !loadSession();
  }
  function continueClassic() {
    if (!loadSession()) return syncResume();
    cxManualResume = false;
    if (!socket.connected) return toast(T('connecting'));
    tryRejoin();
  }
  if (resumeClassic) resumeClassic.addEventListener('click', continueClassic);
  window.addEventListener('crownix:continue-classic', continueClassic);
  window.addEventListener('storage', function (event) {
    if (!event.key || event.key === 'ludo.session') syncResume();
  });

  function tryRejoin() {
  if(cxManualResume)return;
    var ses = loadSession();
    if (!ses || !ses.code || !ses.pid) return;
    request('room:rejoin', { code: ses.code, pid: ses.pid, clientId: clientPrefs.id }, { noLoader: true }).then(function (r) {
      if (r && r.ok) return afterEnterRoom(r);
      if (!r || !['ROOM_NOT_FOUND','NO_SESSION'].includes(r.error)) return;
      clearSession(); syncResume(); S.me = null; S.room = null;
      if (S.screen === 'mode') toast(errText(r.error), 'bad');
      if (S.screen === 'lobby' || S.screen === 'game') { toast(errText(r.error), 'bad'); show('menu'); }
    });
  }

  /* ---------- state routing ---------- */
  function handleState(st) {
    S.room = st;
    if (st.now) S.clockOffset = st.now - Date.now();
    // Cosmetic skins may change in any phase. Repaint the live board as soon as
    // the server echoes them, even while the style screen is open, so a shape or
    // finish choice is visible immediately and never waits for the next match.
    if (S.board && st.players) {
      var skins = skinMap(st), sig = JSON.stringify(skins);
      if (S.boardSkinSig !== sig) {
        S.board.setSkins(skins);
        S.boardSkinSig = sig;
        applyDiceSkin();
      }
    }
    if (!S.me || S.me.code !== st.code) return;
    if (S.screen === 'style') return; // keep browsing skins while the match carries on
    if (chatOpen()) { renderChatTo(); $('#chat-input').disabled = !chatOn(); $('#btn-chat-send').disabled = !chatOn(); $('#chat-off').hidden = chatOn(); }
    S.moving = false;
    if (st.phase === 'lobby') {
      if (S.screen !== 'lobby') { S.resultShown = false; S.matchStart = 0; $('#modal-result').classList.remove('open'); $('#modal-result').hidden = true; if (S.board) S.board.snap = null; show('lobby'); }
      renderLobby();
      return;
    }
    var enter = S.screen !== 'game';
    if (enter) enterGame(st);
    RoyalMemory.present?.(st,'entrance');
    // A capture is being played on the table: the fight finishes before the
    // turn can change hands or the die can move again.
    if (!enter && boardBusy()) {
      deferState();
      renderControls();
      if (st.phase === 'ended') scheduleResult(st);
      return;
    }
    renderGame(st, enter);
    if (st.phase === 'ended') scheduleResult(st);
    else { S.resultShown = false; }
  }

  /* ---------- lobby ---------- */
  function renderLobby() {
    var st = S.room, me = S.me, iAmHost = st.host === me.color;
    $('#lobby-code').textContent = st.code;
    paintRoomTitle(st);
    var box = $('#lobby-slots');
    box.innerHTML = '';
    var others = [], allReady = true, count = 0;
    L.COLORS.forEach(function (c, i) {
      var p = st.players[i], slot = document.createElement('div');
      slot.className = 'slot' + (p ? '' : ' empty') + (p && c === me.color ? ' me' : '');
      slot.setAttribute('data-color', c);
      slot.style.setProperty('--c', PAL[c].main);
      var notch = document.createElement('span');
      notch.className = 'seat-notch'; notch.setAttribute('aria-hidden', 'true');
      slot.appendChild(notch);
      if (!p) {
        slot.insertAdjacentHTML('beforeend', '<span class="slot-dot"><svg viewBox="0 0 48 48" aria-hidden="true"><use href="#i-crest"/></svg></span><span class="muted"></span>');
        slot.lastChild.textContent = T('waitingSeat');
      } else {
        count++; others.push(c);
        if (c !== st.host && (!p.ready || !p.connected)) allReady = false;
        var crest = document.createElement('span');
        crest.className = 'seat-crest'; crest.setAttribute('aria-hidden', 'true');
        crest.innerHTML = '<svg viewBox="0 0 48 48"><use href="#i-crest"/></svg>';
        slot.appendChild(crest);
        var av = document.createElement('span'); av.className = 'avatar'; setAvatar(av, p.avatar, c, p);
        var info = document.createElement('div'); info.className = 'slot-info';
        var nm = document.createElement('b'); paintName(nm, nameOf(st, p), c); info.appendChild(nm);
        if (c === st.host) { var h = document.createElement('span'); h.className = 'tag'; h.innerHTML = '<img class="ic" src="/assets/icons/with/crown.svg" alt="" draggable="false">'; h.appendChild(document.createTextNode(T('host'))); info.appendChild(h); }
        slot.appendChild(av); slot.appendChild(info);
        if (p.bot && iAmHost) {
          var x = document.createElement('button'); x.className = 'slot-x'; x.type = 'button'; x.innerHTML = '<img class="ic" aria-hidden="true" src="/assets/icons/with/cross_mark.svg" alt="" draggable="false">'; x.setAttribute('aria-label', T('removeBot'));
          x.addEventListener('click', function () { window.Sound.click(); request('room:removeBot', { color: c }, { noLoader: true }).then(function (r) { if (!r.ok) toast(errText(r.error), 'bad'); }); });
          slot.appendChild(x);
        } else {
          var bd = document.createElement('span');
          var state = !p.connected ? 'off' : p.ready ? 'ok' : 'wait';
          bd.className = 'badge ' + state;
          bd.innerHTML = '<img class="ic" aria-hidden="true" src="/assets/icons/with/' + (state === 'off' ? 'warning' : state === 'ok' ? 'check_mark' : 'hourglass_not_done') + '.svg" alt="" draggable="false"><span></span>';
          bd.lastChild.textContent = !p.connected ? '—' : p.ready ? T('ready') : '…';
          slot.appendChild(bd);
        }
      }
      box.appendChild(slot);
    });
    renderColors($('#lobby-colors'), me.color, others.filter(function (c) { return c !== me.color; }), function (c) {
      request('room:color', { color: c }, { noLoader: true }).then(function (r) {
        if (!r.ok) return toast(errText(r.error), 'bad');
        S.me.color = r.color; saveSession(); profile.color = r.color; save('ludo.profile', profile);
        if (S.room) renderLobby();
      });
    });
    // host rules
    var s = st.settings;
    $$('#seg-timer button').forEach(function (b) {
      var on = +b.getAttribute('data-t') === s.timer;
      b.classList.toggle('on', on);
      b.setAttribute('aria-pressed', String(on));
      b.disabled = !iAmHost || !!st.memoryMs;
    });
    [['#rs-cap', s.bonusCapture], ['#rs-home', s.bonusHome], ['#rs-chat', s.chat !== false]].forEach(function (x) { var sw = $(x[0]); sw.setAttribute('aria-checked', String(x[1])); sw.disabled = !iAmHost; });
    $$('#seg-bot button').forEach(function (b) {
      var on = (s.botLevel || 'normal') === b.getAttribute('data-l');
      b.classList.toggle('on', on);
      b.setAttribute('aria-pressed', String(on));
      b.disabled = !iAmHost;
    });
    $('#btn-addbot').hidden = !iAmHost || count >= 4;
    $("#hall-bot").hidden = !iAmHost || count >= 4;
    $("#hall-count").textContent = count + " / 4";

    var hint = $('#lobby-hint'), rb = $('#btn-ready'), sb = $('#btn-start');
    rb.hidden = iAmHost; sb.hidden = !iAmHost;
    if (iAmHost) {
      sb.disabled = !(count >= 2 && allReady);
      hint.textContent = count < 2 ? T('hintNeed') : allReady ? T('hintHost') : T('hintWaitReady');
    } else {
      var mine = playerOf(st, me.color), ready = mine && mine.ready;
      rb.textContent = ready ? T('cancelReady') : T('imReady');
      rb.className = 'btn xl ' + (ready ? 'secondary' : 'primary');
      hint.textContent = ready ? T('hintGuestReady') : T('hintGuest');
    }
    renderEchoLobby(st, iAmHost);
  }

  /* House-rule voting lives between Echo rounds. It only changes the next
     Echo game's rule list on the server; classic rooms never show this card. */
  function renderEchoLobby(st, iAmHost) {
    var card = $('#echo-rules'), list = $('#echo-rule-list'), active = $('#echo-active-rules');
    if (!card || !list || !active) return;
    var echo = st.echo || {};
    card.hidden = echo.mode !== 'echo';
    if (card.hidden) return;
    list.innerHTML = ''; active.innerHTML = '';
    var votes = echo.votes || {};
    var mine = S.me ? votes[S.me.color] : null;
    E.RULES.forEach(function (rule) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'echo-rule' + (mine === rule.id ? ' on' : '');
      b.disabled = st.phase !== 'lobby' || !!mine; // one vote per player; not just the host
      var head = document.createElement('b'); head.textContent = T(rule.label);
      var hint = document.createElement('span'); hint.textContent = T(rule.hint);
      b.appendChild(head); b.appendChild(hint);
      b.addEventListener('click', function () {
        window.Sound.click();
        request('echo:ruleVote', { rule: rule.id }, { noLoader: true }).then(function (res) {
          if (!res.ok) toast(errText(res.error), 'bad');
        });
      });
      list.appendChild(b);
    });
    (echo.rules || []).forEach(function (id) {
      var chip = document.createElement('span');
      chip.className = 'echo-chip'; chip.textContent = T(E.ruleOf(id).label);
      active.appendChild(chip);
    });
    if (!(echo.rules || []).length) {
      var none = document.createElement('span'); none.className = 'muted small'; none.textContent = T('echoRuleHint');
      active.appendChild(none);
    }
    // Ghost seats get a visible marker; it is presentation only.
    (echo.ghostColors || []).forEach(function (c) {
      var slot = $('#lobby-slots [data-color="' + c + '"]');
      if (!slot || slot.querySelector('.echo-tag')) return;
      var tag = document.createElement('span'); tag.className = 'tag echo-tag'; tag.textContent = T('echoGhostTag');
      slot.appendChild(tag);
    });
  }

  /* ---------- game screen ---------- */
  function buildChips() {
    if (S.chips) return;
    S.chips = {};
    L.COLORS.forEach(function (c) {
      var d = document.createElement('div');
      d.className = 'chip'; d.setAttribute('data-color', c);
      d.style.setProperty('--c', PAL[c].main);
      d.innerHTML = '<img class="chip-crown" aria-hidden="true" src="/assets/icons/with/crown.svg" alt="" draggable="false">' +
        '<span class="chip-crest" aria-hidden="true"><svg viewBox="0 0 48 48"><use href="#i-crest"/></svg></span>' +
        '<div class="av"><svg class="ring" viewBox="0 0 44 44"><circle class="rt" cx="22" cy="22" r="19.5"/><circle class="rf" cx="22" cy="22" r="19.5" pathLength="100"/></svg><span class="avatar sm"></span></div>' +
        '<div class="chip-info"><div class="chip-name"></div><div class="chip-level" hidden></div><div class="chip-state"></div><div class="chip-pips"><i></i><i></i><i></i><i></i></div></div><img class="ic chip-off" src="/assets/icons/with/warning.svg" alt="" draggable="false">';
      S.chips[c] = d;
    });
  }
  // Corner order is TL, TR, BR, BL (clockwise). Rotating the board by k quarter turns moves colour i to corner (i+k)%4.
  // Each colour's pod sits in the screen corner that matches its board corner, so player info is spatially tied to the board.
  function placeChips(k) {
    var slots = $$('#pods .pod');
    var at = function (corner) { return L.COLORS[(corner - k + 8) % 4]; };
    for (var corner = 0; corner < 4; corner++) {
      if (slots[corner]) slots[corner].appendChild(S.chips[at(corner)]);
    }
    placeChipsOnYards();
  }
  /* Each plate sits outside the board, beside the corner of its own home yard,
     and a thin gold line joins the two. The 3D table projects the yard corner
     and the board centre; the SVG fallback keeps the old corner grid (the rules
     only apply to .gl-live). */
  var chipYardRO = null, chipYardRAF = 0;
  function placeChipsOnYards() {
    var pods = $('#pods');
    var b = S.board;
    if (!pods || !b || !b.yardAnchors || S.screen !== 'game') return;
    var host = document.querySelector('#screen-game .board-frame.gl-board');
    if (!host) return;
    var anchors;
    try { anchors = b.yardAnchors(); } catch (e) { return; }
    var hr = host.getBoundingClientRect(), pr = pods.getBoundingClientRect();
    if (!hr.width || !pr.width) return;
    // The table is a diamond inside its box, so the board leaves a free band on
    // each side. Each plate waits in that band, on the side of its own yard,
    // and a thin gold line points from the plate to the yard.
    var mid = anchors.center || { x: hr.width / 2, y: hr.height / 2 };
    var needSize = false;
    for (var corner = 0; corner < 4; corner++) {
      var pod = pods.children[corner];
      // Same corner order as placeChips: TL, TR, BR, BL.
      var a = pod && anchors[L.COLORS[(corner - S.rot + 8) % 4]];
      if (!a) continue;
      var ax = hr.left - pr.left + a.x, ay = hr.top - pr.top + a.y;
      var dx = a.x - mid.x, dy = a.y - mid.y;
      var pw = pod.offsetWidth, ph = pod.offsetHeight;
      var x = ax, y = ay;
      if (!pw || !ph) needSize = true;
      else {
        if (Math.abs(dx) >= Math.abs(dy)) {
          x = (dx < 0 ? hr.left : hr.right) - pr.left + (dx < 0 ? 1 : -1) * (pw / 2 + 8);
          y = ay;
        } else {
          y = (dy < 0 ? hr.top : hr.bottom) - pr.top + (dy < 0 ? 1 : -1) * (ph / 2 + 8);
          x = ax;
        }
        // Ludo classic: two name plates above the top yards and two below the
        // bottom yards, centered over each yard. Keep them clear of the home
        // cells so pawn names do not cover the pieces in the yards.
        if (document.body.classList.contains('ludo-classic')) {
          var topRow = corner < 2;
          x = hr.left - pr.left + hr.width * (corner % 2 === 0 ? 0.25 : 0.75);
          y = (topRow ? hr.top : hr.bottom) - pr.top + (topRow ? -1 : 1) * (ph / 2 + 14);
        }
        // Keep the plate on screen on a narrow phone.
        x = Math.max(pw / 2 + 4, Math.min(pr.width - pw / 2 - 4, x));
        y = Math.max(ph / 2 + 4, Math.min(pr.height - ph / 2 - 4, y));
      }
      pod.style.setProperty('--cx', Math.round(x) + 'px');
      pod.style.setProperty('--cy', Math.round(y) + 'px');
      // The leader line runs from the plate centre to the yard.
      var lx = ax - x, ly = ay - y;
      pod.style.setProperty('--lw', Math.round(Math.sqrt(lx * lx + ly * ly)) + 'px');
      pod.style.setProperty('--la', Math.round(Math.atan2(ly, lx) * 180 / Math.PI) + 'deg');
    }
    // The first pass can run before the plates have a size; clamp on the next.
    if (needSize) scheduleChipYards();
    if (!chipYardRO && window.ResizeObserver) {
      chipYardRO = new ResizeObserver(scheduleChipYards);
      chipYardRO.observe(host);
    }
  }
  function scheduleChipYards() {
    if (chipYardRAF) return;
    chipYardRAF = requestAnimationFrame(function () { chipYardRAF = 0; placeChipsOnYards(); });
  }
  function rotationFor() {
    if (!prefs.rotate || !S.me) return 0;
    // One phone means one shared board: rotating it for each seat would spin the
    // map every time the device changes hands, so hotseat games stay fixed.
    if (S.room && S.room.local) return 0;
    return (3 - L.COLORS.indexOf(S.me.color) + 4) % 4; // put the local colour at the bottom-left corner
  }
  function snapshot(st) {
    var o = {};
    st.players.forEach(function (p) { if (p && !p.left) o[p.color] = p.tokens.slice(); });
    return o;
  }
  function wireBoard(b) {
    b.onPick = pick;
    b.onStep = function () { if(!b._sound||b._reduce)window.Sound.step(); };
    b.onCapture = function (caps, att) {
      if(!b._sound||b._reduce)window.Sound.capture(); vibrate(60);
      var st = S.room, list = caps || [], i;
      if (st && att) {
        var attacker = playerOf(st, att.c);
        if (attacker) speak(attacker, 'taunt', 140);
        for (i = 0; i < list.length && i < 3; i++) {
          var victim = playerOf(st, list[i].c);
          if (victim) speak(victim, 'hurt', 1300 + i * 240);
        }
      }
      if (att && st && att.c === actColor(st)) {
        // Lifetime captures feed the local titles; nothing leaves this device.
        profile.caps = (profile.caps || 0) + (list.length || 1);
        save('ludo.profile', profile);
        if (window.Menu) {
          var paid = window.Menu.bump('caps', list.length || 1);
          if (paid) toast(T('questDone', { n: paid }), 'good');
        }
      }
    };
    b.onFinish = function () { window.Sound.home(); };
    b.onIdle = renderControls;
    b.onDiceTap = function () { roll(); };
    return b;
  }
  /* ---------- board renderers: one 3D table, one flat SVG fallback ----------
     The game board is the Three.js table: a real perspective camera, real
     lights and real contact shadows. Both renderers expose the same Board API
     and read the same adapter, so the GPU path can never diverge from the
     server-authoritative state. Without WebGL the SVG map takes over. */
  var GLBoard = null, glLoading = null;
  // Shared display setting, independent of the current viewport.
  function webglEnabled() {
    /* CX_UNIFIED_MAP_RENDERER_P02: shared WebGL renderer */
    return window.CXDisplay.get()==='3d';
  }
  function battleMode() {
    return /(?:\?|&)battle=1(?:&|$)/.test(location.search);
  }
  function loadGLBoard(preload) {
    if (!preload && !webglEnabled()) return;
    if (GLBoard || glLoading) return;
    var modPromise = battleMode()
      ? import('/js/board3d-battle.js?v=8.17.62&stable=2')
      : import('/js/board3d.js?v=8.17.62&p05e=1&ride=2&island=1&ocean=light7-20261226-220535-863&stable=2');
    glLoading = modPromise.then(function (m) {
      GLBoard = m.Board3D || m.default;
      // The module is fetched from the menu, so it normally lands before the
      // first game. If a game screen is already open, build its one board now.
      if (webglEnabled() && S.room && S.screen==='game' && S.lastState) {
        ensureBoard(true);
        S.board?.setRotation(S.rot,false);
        renderGame(S.lastState,true);
      }
    }).catch(function (err) {
      glLoading=null;
      console.error('Classic 3D',err);
      document.documentElement.dataset.cxMapError='module: '+String(err?.message||err);
      if(!GLBoard&&webglEnabled()){
        window.CXDisplay.set('2d',false);
        if(S.room&&S.screen==='game'&&S.lastState){
          ensureBoard(true);S.board?.setRotation(S.rot,false);renderGame(S.lastState,true);
        }
      }
    });
  }
  function attachPawns3D(b) {
    if (!b || b.p3d) return;
    if (battleMode()) {
      if (window.Pawns3DBattle) { window.Pawns3DBattle.attach(b); return; }
      import('/js/pawns3d-battle.js?v=8.17.62&stable=2').then(function (m) {
        if (S.board === b && !b.p3d) (m.Pawns3D || window.Pawns3DBattle).attach(b);
      }).catch(function () { /* SVG pawns remain when WebGL is unavailable */ });
      return;
    }
    if (window.Pawns3D) { window.Pawns3D.attach(b); return; }
    import('/js/pawns3d.js?v=8.17.62').then(function (m) {
      if (S.board === b && !b.p3d) m.Pawns3D.attach(b);
    }).catch(function () { /* SVG pawns remain when WebGL is unavailable */ });
  }
  /* The two approved maps share one table design and differ only in the shot.
     The saved choice is read here and passed to the renderer before it builds
     the scene, so each map always starts on its own camera. */
  function activeCameraMap() {
    // Map 1 is temporarily disabled: Classic runs on Map 2 only.
    return '2';
  }
  function mountCameraMapPicker(host) {
    if (!host || !host.parentNode) return;
    var wrap = host.parentNode;
    var picker = wrap.querySelector('.board-camera-map-picker');
    if (!picker) {
      picker = document.createElement('div');
      picker.className = 'board-camera-map-picker';
      picker.setAttribute('role', 'group');
      picker.setAttribute('aria-label', 'اختيار الماب');
      ['1', '2'].forEach(function (id) {
        var button = document.createElement('button');
        button.type = 'button';
        button.textContent = 'الماب ' + id;
        button.setAttribute('data-camera-map', id);
        if (id === '1') {
          // Map 1 is stopped: keep the button visible but disabled.
          button.disabled = true;
          button.classList.add('is-disabled');
          button.setAttribute('aria-disabled', 'true');
        }
        button.addEventListener('click', function () {
          if (id === '1') return; // Map 1 is stopped.
          if (activeCameraMap() === id) return;
          try { localStorage.setItem('ludo.cameraMap', id); } catch (e) { /* ignore */ }
          window.Sound.click();
          // Rebuild the table so the chosen shot is in place before it is shown.
          ensureBoard(true);
          if (S.lastState && S.screen === 'game') renderGame(S.lastState, true);
        });
        picker.appendChild(button);
      });
      wrap.appendChild(picker);
    }
    var selected = activeCameraMap();
    Array.prototype.forEach.call(picker.querySelectorAll('button[data-camera-map]'), function (button) {
      var active = button.getAttribute('data-camera-map') === selected;
      button.classList.toggle('is-active', active);
      button.setAttribute('aria-pressed', active ? 'true' : 'false');
    });
  }

  /* One board, built once. The 3D table is the only board: if its module is
     still loading, wait for it instead of building the flat SVG board first and
     throwing it away one frame later. The SVG board survives only as the
     fallback for a browser that cannot create a WebGL context. */
  function ensureBoard(force) {
    var theme = profile.style.theme;
    var skins = S.room ? skinMap(S.room) : {};
    var skinSig = JSON.stringify(skins);
    if (!force && S.board && !!S.board.is3d===webglEnabled() && S.boardTheme === theme && S.boardSkinSig === skinSig) return;
    if (webglEnabled() && !GLBoard) { loadGLBoard(); return; }
    if (S.board && S.board.dispose) S.board.dispose();
    var svg = $('#board'), host = svg.parentNode || svg;
    S.board = null;
    if (webglEnabled() && GLBoard) {
      try {
        S.board = wireBoard(new GLBoard(host, skins, { theme: theme, cameraMap: activeCameraMap() }));
        S.board.is3d = true;
        delete document.documentElement.dataset.cxMapError;
        mountCameraMapPicker(host);
      } catch (e) { console.error('[CROWNIX] WebGL:', e); document.documentElement.dataset.cxMapError='renderer: '+String(e?.message||e); S.board = null; }
    }
    if (!S.board) {
      var stalePicker = host.parentNode && host.parentNode.querySelector('.board-camera-map-picker');
      if (stalePicker) stalePicker.remove();
      host.classList.remove('gl-board');
      host.classList.add('board-frame');
      var stale = host.querySelector('.board-canvas');
      if (stale) stale.parentNode.removeChild(stale);
      S.board = wireBoard(new window.Board(svg, skins, { theme: theme }));
      S.board.is3d=false;
      window.CXDisplay.set('2d',false);
    }
    // Remember the built board only when there is one, so a pending module
    // load is retried instead of leaving the screen without a map.
    if (S.board) { S.boardTheme = theme; S.boardSkinSig = skinSig; applyDiceSkin(); if (S.board.setDiceSkin) S.board.setDiceSkin.apply(S.board, diceSkinColors()); }
    // With the 3D table the die itself is on the board; the dock keeps the turn
    // line and the roll button instead of a second die.
    var scr = $('#screen-game');
    if (scr) scr.classList.toggle('gl-live', !!(S.board && S.board.is3d));
    if (!S.diceBuilt) { buildDice(); S.diceBuilt = true; }
  }
  window.cxDisplayBusy = () => S.screen==='game' && (boardBusy() || !!S.board?._building ||
    !!S.diceAnim || !!S.moving || !!S.room?.scene || !!stateWait);
  window.CrownixSetRenderMode = function(mode) {
    if(window.cxDisplayBusy()||!['2d','3d'].includes(mode))return;
    if(mode==='3d'&&!GLBoard&&!window.CXDisplay.forced){
      if(!glLoading)loadGLBoard(true);
      return glLoading?.then(()=>{if(GLBoard)window.CrownixSetRenderMode(mode)});
    }
    window.CXDisplay.set(mode);
    if(S.screen!=='game'||!S.lastState)return;
    ensureBoard(true);
    if(!S.board)return;
    S.board.setRotation(S.rot,false);
    S.board.setDice?.(S.lastState.dice);
    renderGame(S.lastState,true);
    window.dispatchEvent(new Event('resize'));
  };

  function enterGame(st) {
    S.lastState = st;
    ensureBoard();
    buildChips();
    passFor = null;
    S.rot = rotationFor();
    if (S.board) S.board.setRotation(S.rot, false);
    placeChips(S.rot);
    $('#g-code-text').textContent = '#' + st.code;
    paintRoomTitle(st);
    S.lastRollId = st.rollId;
    S.lastActionId = st.action ? st.action.id : null;
    S.prevTurn = null;
    S.diceAnim = false;
    setDiceFace(st.dice || 1);
    // The table die starts on the value the server last rolled, or off the table.
    if (S.board && S.board.setDiceSkin) S.board.setDiceSkin.apply(S.board, diceSkinColors());
    if (S.board && S.board.setDice) S.board.setDice(st.dice);
    show('game');
    scheduleChipYards();
  }

  /* 3D dice */
  function buildDice() {
    var cube = $('#cube');
    cube.innerHTML = '';
    for (var v = 1; v <= 6; v++) {
      var f = document.createElement('div');
      f.className = 'face f' + v;
      for (var i = 0; i < 9; i++) { var p = document.createElement('i'); if (PIPS[v].indexOf(i) >= 0) p.className = 'on'; f.appendChild(p); }
      cube.appendChild(f);
    }
    applyDiceSkin();
  }
  // The dice shows the skin of the player who rolled it (server-broadcast skin).
  function applyDiceSkin(forceId) {
    var r = rollerSkin(); if (!r || !DICE_SW[r]) r = null;
    var id = forceId || r || profile.style.dice || 'ivory';
    var sw = DICE_SW[id] || DICE_SW.ivory;
    var dice = $('#dice');
    if (dice) {
      dice.style.setProperty('--dice-face', sw[0]);
      dice.style.setProperty('--dice-pip', sw[1]);
      dice.setAttribute('data-dice', id);
    }
    if (S.board && S.board.setDiceSkin) S.board.setDiceSkin(sw[0], sw[1]);
  }
  function orient(v, spin) {
    var cube = $('#cube'), o = ORI[v] || ORI[1];
    if (spin) S.spin++;
    cube.style.transition = spin ? 'transform .95s cubic-bezier(.15,.7,.25,1)' : 'none';
    cube.style.transform = 'rotateX(' + (o[0] + 720 * S.spin) + 'deg) rotateY(' + (o[1] + 1080 * S.spin) + 'deg)';
  }
  function rollerSkin() { var p = S.room && S.room.turn ? playerOf(S.room, S.room.turn) : null; return p && p.skin ? p.skin.dice : null; }
  /* [face, pip] colours of the die about to be thrown: the roller's own skin. */
  function diceSkinColors() {
    var r = rollerSkin(); if (!r || !DICE_SW[r]) r = null;
    var id = r || profile.style.dice || 'ivory';
    return DICE_SW[id] || DICE_SW.ivory;
  }
  function setDiceLabel(v) {
    var d = $('#dice'), label = v == null ? T('diceLabel') : T('diceValue', { n: v });
    if (d) d.setAttribute('aria-label', label);
    var live = $('#dice-announce');
    if (live) live.textContent = v == null ? '' : label;
  }
  function setDiceFace(v) { applyDiceSkin(); orient(v, false); setDiceLabel(v); }
  function animateDice(value) {
    var dice = $('#dice');
    clearTimeout(S.diceTimer);
    S.diceAnim = true;
    dice.classList.add('rolling');
    window.Sound.dice();
    orient(value, true);
    S.diceTimer = setTimeout(function () {
      S.diceAnim = false;
      dice.classList.remove('rolling');
      setDiceLabel(value);
      renderControls();
    }, 1000);
  }

  // The room state has no level for the other seats, so bots and remote players
  // get a stable, name-based level (1..15) for their profile card.
  function seatLevel(p, c) {
    var s = String((p && p.name) || ''), h = 0;
    for (var i = 0; i < s.length; i++) h = (h * 131 + s.charCodeAt(i)) % 9973;
    var seat = Math.max(0, L.COLORS.indexOf(c));
    return 1 + ((h + seat * 4) % 15);
  }
  function renderChips(st) {
    L.COLORS.forEach(function (c) {
      var chip = S.chips[c], p = playerOf(st, c);
      chip.classList.toggle('empty', !p);
      chip.classList.toggle('gone', !!(p && p.left));
      chip.classList.toggle('off', !!(p && !p.connected && !p.left));
      chip.classList.toggle('me', !!(p && c === actColor(st)));
      chip.classList.toggle('auto', !!(p && p.auto && !p.bot));
      chip.classList.toggle('ghost', !!(p && p.ghost));
      chip.setAttribute('data-tag', p && p.ghost ? T('echoGhostTag') : T('autoBadge'));
      var active = st.phase === 'playing' && st.turn === c;
      chip.classList.toggle('active', active);
      var av = $('.avatar', chip), nm = $('.chip-name', chip), stt = $('.chip-state', chip);
      if (!p) { av.textContent = '·'; av.style.setProperty('--ac', 'rgba(255,255,255,.15)'); nm.textContent = '—'; }
      else { setAvatar(av, p.avatar, c, p); paintName(nm, nameOf(st, p), c); }
      var lvl = $('.chip-level', chip);
      if (lvl) {
        if (p) {
          var lv = p.card?.level || (c === actColor(st)
            ? ((window.Menu && window.Menu.levelOf) ? window.Menu.levelOf(profile) : 1 + Math.floor((profile.games || 0) / 3))
            : seatLevel(p, c));
          lvl.textContent = T('levelWord') + ' ' + lv;
          lvl.hidden = false;
        } else { lvl.textContent = ''; lvl.hidden = true; }
      }
      if (stt) {
        stt.className = 'chip-state' + (active ? '' : ' wait');
        stt.innerHTML = '<i class="dot"></i><span></span>';
        stt.lastChild.textContent = !p ? '' : active ? T('nowTurn') : (p.left ? '—' : T('waitingTurn'));
      }
      $$('.chip-pips i', chip).forEach(function (pip, i) { pip.classList.toggle('on', !!p && i < p.done); });
      // turn timer ring
      if (active && st.deadline && st.turnMs) {
        if (chip.getAttribute('data-dl') !== String(st.deadline)) {
          chip.setAttribute('data-dl', st.deadline);
          chip.classList.remove('counting', 'urgent');
          void chip.offsetWidth;
          var elapsed = Math.max(0, (Date.now() + S.clockOffset) - (st.deadline - st.turnMs));
          chip.style.setProperty('--dur', st.turnMs + 'ms');
          chip.style.setProperty('--delay', (-elapsed) + 'ms');
          chip.classList.add('counting');
        }
      } else { chip.classList.remove('counting', 'urgent'); chip.removeAttribute('data-dl'); }
    });
  }
  function tick() {
    var st = S.room;
    if (!st || S.screen !== 'game' || st.phase !== 'playing' || !st.deadline || !S.chips) return;
    var rem = st.deadline - (Date.now() + S.clockOffset);
    S.chips[st.turn].classList.toggle('urgent', rem < 6000 && rem > 0);
    if (S.me && st.turn === S.me.color && rem > 0 && rem <= 3200) {
      var sec = Math.ceil(rem / 1000);
      if (sec !== S.lastTick) { S.lastTick = sec; window.Sound.tick(); vibrate(15); }
    }
  }
  setInterval(tick, 300);

  function renderGame(st, isEnter) {
    S.lastState = st;
    var board = S.board;
    // The 3D module can still be in flight on a very first entry. The board is
    // rebuilt and re-rendered from S.lastState as soon as it lands.
    if (!board) return;
    var k = rotationFor();
    if (k !== S.rot) {
      S.rot = k; board.setRotation(k, !isEnter); placeChips(k);
      // The table turns for 620 ms; the plates must land on the new corners.
      if (!isEnter) setTimeout(scheduleChipYards, 660);
    }
    applyDiceSkin();
    if (st.phase === 'playing' && !S.matchStart) S.matchStart = Date.now();
    board.update(snapshot(st), isEnter);
    board.setTurn(st.phase === 'playing' ? st.turn : null);
    renderChips(st);
    scheduleChipYards();
    $('#g-code-text').textContent = '#' + st.code;
    paintRoomTitle(st);
    var gc = $('#g-count');
    if (gc) {
      var seated = 0;
      st.players.forEach(function (p) { if (p && !p.left) seated++; });
      gc.textContent = seated + '/4';
    }
    // Keep the board's accessible name in sync with the live game state.
    var bEl = $('#board');
    if (bEl) {
      var bp = st.phase === 'playing' ? playerOf(st, st.turn) : null;
      bEl.setAttribute('aria-label', !bp ? T('boardStateIdle')
        : st.dice === null ? T('boardStateRoll', { name: decoratedText(nameOf(st, bp)) })
          : T('boardState', { name: decoratedText(nameOf(st, bp)), dice: st.dice }));
      // A spoken snapshot of the pawns, so the board is not a purely visual object.
      var alt = $('#board-alt');
      if (alt && bp) {
        var home = 0, track = 0;
        (bp.tokens || []).forEach(function (v) {
          if (v === L.FINISH) home++;
          else if (v >= 0) track++;
        });
        alt.textContent = T('boardTokens', { name: nameOf(st, bp), home: home, track: track });
      } else if (alt) alt.textContent = '';
    }
    $('#screen-game').style.setProperty('--pc', st.turn ? PAL[st.turn].main : '#fff');
    if(st.memoryMs){board.setDice?.(null);S.lastRollId=st.rollId}
    else if (st.rollId !== S.lastRollId) {
      S.lastRollId = st.rollId;
      if (st.dice !== null) {
        animateDice(st.dice);
        // The throw happens on the table, and it lands on the server's number.
        if (board.setDiceSkin) board.setDiceSkin.apply(board, diceSkinColors());
        if (board.rollDice) board.rollDice(st.dice);
      }
    } else if (board.setDice && st.dice === null && !st.rollId) {
      // A fresh game: nothing has been thrown yet, so the table is clear.
      board.setDice(null);
    }
    if (st.action && st.action.id !== S.lastActionId) S.lastActionId = st.action.id;
    var acting = actColor(st);
    var myTurnNow = st.phase === 'playing' && acting && st.turn === acting && st.dice === null;
    if (myTurnNow && S.prevTurn !== st.turn) { setTimeout(function () { window.Sound.turn(); vibrate(35); }, 350); }
    S.prevTurn = st.phase === 'playing' ? st.turn : null;
    // A fresh hotseat game starts behind the pass-the-device gate again.
    if (st.local && st.phase === 'playing' && !st.rollId) passFor = null;
    passGate(st);
    renderControls();
  }

  function actColor(st) {
    // Hotseat rooms act for whichever seat is on turn; online rooms only for mine.
    if (!st) return null;
    if (st.local) return st.turn;
    return S.me ? S.me.color : null;
  }
  function gateOpen() {
    var g = $('#pass-gate');
    return !!(g && !g.hidden);
  }
  /* The table owns the fight. While a move plays or the combat scene runs, no
     input is accepted and the die does not move. busy covers the queued moves;
     duelState covers the combat scene itself. */
  function boardBusy() {
    var b = S.board;
    return !!(b && (b.busy > 0 || (b.duelState && b.duelState !== 'IDLE')));
  }
  /* A state that lands during the fight waits for it. Only the newest state is
     used: the table is redrawn once, from S.room, as soon as it is idle. */
  var stateWait = 0;
  function deferState() {
    if (stateWait) return;
    (function wait() {
      if (!S.room || S.screen !== 'game' || !S.board) { stateWait = 0; return; }
      if (boardBusy()) { stateWait = setTimeout(wait, 120); return; }
      stateWait = 0;
      renderGame(S.room, false);
    })();
  }
  /* The shared device shows one seat at a time: the board stays covered until the
     player whose turn it is takes the phone. Presentation only — the server has
     already decided whose turn it is and validates the roll and the move. */
  function passGate(st) {
    var gate = $('#pass-gate');
    if (!gate) return;
    if (!st.local || st.phase !== 'playing' || !st.turn || passFor === st.turn) { gate.hidden = true; return; }
    var p = playerOf(st, st.turn);
    if (!p) { gate.hidden = true; return; }
    var nm = nameOf(st, p);
    gate.hidden = false;
    gate.style.setProperty('--c', PAL[st.turn].main);
    setAvatar($('#pass-avatar'), p.avatar, st.turn, p);
    $('#pass-title').textContent = T('localPassTitle', { name: nm });
    $('#pass-sub').textContent = T('localPassSub', { name: nm });
    $('#btn-pass-go').textContent = T('localPassBtn', { name: nm });
  }

  function renderControls() {
    var st = S.room, board = S.board;
    if (!st || !board || S.screen !== 'game' || !S.me) return;
    var acting = actColor(st);
    var playing = st.phase === 'playing', mine = playing && st.turn === acting;
    var busy = boardBusy() || gateOpen() || !!st.scene;
    if(st.scene && S.chips)Object.values(S.chips).forEach(chip=>{chip.classList.remove('counting','urgent');chip.removeAttribute('data-dl')});
    if(st.scene && S.lastState?.scene?.id===st.scene.id && !boardBusy() && (st.local||st.turn===S.me.color||st.host===S.me.color&&playerOf(st,st.turn)?.bot) && S.sceneAck!==st.scene.id){
      S.sceneAck=st.scene.id;socket.emit("game:scene-done",{id:st.scene.id});
    }
    var canRoll = mine && st.dice === null && !S.rolling && !S.diceAnim && !busy && socket.connected;
    var btn = $('#btn-roll');
    btn.disabled = !canRoll;
    btn.classList.toggle('pulse', canRoll);
    btn.setAttribute('aria-busy', String(S.rolling || S.diceAnim));
    $('#dice').disabled = !canRoll;
    $('#dice').classList.toggle('idle', st.dice === null);
    $('#dice').classList.toggle('mine', mine);
    var canPick = mine && st.dice !== null && st.legal.length > 0 && !S.diceAnim && !busy && !S.moving;
    clearTimeout(S.autoPick);
    if (canPick) {
      board.setLegal(acting, st.legal, st.dice);
      // single meaningful choice (or identical tokens): optionally play it automatically
      var mp = playerOf(st, acting), same = st.legal.every(function (ti) { return mp.tokens[ti] === mp.tokens[st.legal[0]]; });
      if (prefs.autoMove && same) {
        var roll = st.rollId;
        S.autoPick = setTimeout(function () { if (S.room && S.room.rollId === roll && S.room.dice !== null && !S.moving) pick(S.me.color, st.legal[0]); }, 600);
      }
    } else board.clearLegal();

    var tp = playing ? playerOf(st, st.turn) : null, name = tp ? decoratedText(nameOf(st, tp)) : '', msg;
    var a = st.action || {};
    if (!playing) msg = T('gameEnded');
    else if(st.scene)msg=localText('جارٍ القتال…','Combat in progress…');
    else if (S.diceAnim) msg = T('rolling');
    else if (st.dice === null) {
      if (a.bonus && a.color === st.turn && mine) msg = st.memoryMs?localText('دور إضافي','Extra turn'):T('sixBonus');
      else if (mine) msg = st.memoryMs?localText('دورك الآن','Your turn'):T('yourTurn');
      else if (tp && !tp.connected) msg = T('offlineTurn', { name: name });
      else msg = T('turnOf', { name: name });
    } else if (a.type === 'triple') msg = T('tripleSix');
    else if (!st.legal.length) msg = T('noMove');
    else if (mine) msg = T('pickToken');
    else msg = T('turnOf', { name: name });
    var statusEl = $('#status');
    statusEl.textContent = msg;
    statusEl.setAttribute('data-state', S.diceAnim ? 'rolling' : mine ? 'turn' : playing ? 'wait' : 'ended');
    statusEl.classList.toggle('mine', mine);
  }

  function roll() {
    if(S.room?.memoryMs)return;
    if ($('#btn-roll').disabled || boardBusy()) return;
    S.rolling = true; renderControls();
    request('game:roll', {}, { noLoader: true }).then(function (r) {
      S.rolling = false;
      if (!r.ok) { window.Sound.error(); toast(errText(r.error), 'bad'); }
      renderControls();
    });
  }
  function pick(color, i) {
    var acting = actColor(S.room);
    if (!S.me || !acting || color !== acting || S.moving || S.room?.scene || boardBusy() || gateOpen()) return;
    S.moving = true;
    clearTimeout(S.autoPick);
    S.board.clearLegal();
    window.Sound.click();
    request('game:move', { token: i }, { noLoader: true }).then(function (r) {
      if (!r.ok) { S.moving = false; window.Sound.error(); toast(errText(r.error), 'bad'); renderControls(); }
    });
  }

  /* ---------- result & celebration ---------- */
  function confetti() {
    var box = $('#confetti'), cols = ['#ef4444', '#22c55e', '#fbbf24', '#3b82f6', '#fff', '#c084fc'];
    box.innerHTML = '';
    for (var i = 0; i < 70; i++) {
      var s = document.createElement('i');
      s.style.left = Math.random() * 100 + '%';
      s.style.background = cols[i % cols.length];
      s.style.animationDuration = (2.4 + Math.random() * 2.2) + 's';
      s.style.animationDelay = Math.random() * 0.8 + 's';
      s.style.setProperty('--dx', (Math.random() * 120 - 60) + 'px');
      s.style.setProperty('--rot', (360 + Math.random() * 720) + 'deg');
      box.appendChild(s);
    }
    setTimeout(function () { box.innerHTML = ''; }, 6000);
  }
  function scheduleResult(st) {
    if (S.resultShown) return;
    S.resultShown = true;
    (function wait() {
      if (!S.room || S.room.phase !== 'ended' || S.screen !== 'game') return;
      if (S.board && S.board.busy) return setTimeout(wait, 200);
      if(S.room.presentationId!==st.presentationId)return;
      const duration=S.board?.castle?.active?RoyalMemory.present?.(st,'victory'):0;
      setTimeout(function () { if (S.room && S.room.presentationId===st.presentationId && S.room.phase === 'ended' && S.screen === 'game') showResult(S.room); }, duration||500);
    })();
    void st;
  }
  function progress(p) { return p.tokens.reduce(function (s, x) { return s + x + 1; }, 0); }
  function showResult(st) {
    var w = playerOf(st, st.winner);
    if (!w) return;
    var won = S.me && st.winner === S.me.color;
    setAvatar($('#res-avatar'), w.avatar, w.color, w);
    $('#res-title').textContent = T('winTitle', { name: decoratedText(nameOf(st, w)) });
    $('#res-sub').textContent = won ? T('youWon') : (st.action && st.action.forfeit ? T('forfeitWin') : T('someoneWon'));
    $('#modal-result .sheet').style.setProperty('--c', PAL[w.color].main);
    // A plain W/L word first: the player reads the outcome before any number.
    var outcome = $('#res-outcome');
    if (outcome) {
      outcome.textContent = won ? T('resWin') : T('resLose');
      outcome.className = 'res-outcome ' + (won ? 'win' : 'lose');
      outcome.hidden = false;
    }
    // One line from a character: the winner celebrates, the loser answers.
    var myP = S.me ? playerOf(st, S.me.color) : null;
    var winCh = CHARS ? CHARS.of(w.avatar) : null;
    var myCh = CHARS && myP ? CHARS.of(myP.avatar) : null;
    var speaker = won ? winCh : myCh;
    var quote = speaker ? CHARS.line(speaker, won ? 'win' : 'lose') : '';
    var lineEl = $('#res-line');
    if (lineEl) {
      lineEl.hidden = !quote;
      if (quote) {
        var speakerName = (won && w) ? nameOf(st, w) : (myP ? nameOf(st, myP) : CHARS.name(speaker));
        $('#res-line-name').textContent = speakerName;
        $('#res-line-text').textContent = quote;
      }
    }
    if (speaker && !won) setTimeout(function () { CHARS.voice(speaker, 'lose'); }, 420);
    if (speaker && won) setTimeout(function () { CHARS.voice(speaker, 'win'); }, 260);
    var rows = st.players.filter(Boolean).sort(function (a, b) {
      return (b.color === st.winner ? 1e6 : 0) + progress(b) - ((a.color === st.winner ? 1e6 : 0) + progress(a));
    });
    var place = $('#res-place');
    if (place) place.textContent = String(Math.max(1, rows.indexOf(w) + 1));
    var tbl = $('#res-table');
    tbl.innerHTML = '';
    rows.forEach(function (p, i) {
      var r = document.createElement('div'), av = document.createElement('span'), nm = document.createElement('span'), stt = document.createElement('span'), rk = document.createElement('span');
      r.className = 'res-row' + (p.color === st.winner ? ' win' : '');
      rk.className = 'res-rank'; rk.textContent = String(i + 1);
      av.className = 'avatar'; setAvatar(av, p.avatar, p.color, p);
      nm.className = 'res-name'; paintName(nm, nameOf(st, p), p.color);
      stt.className = 'res-stat';
      [['🏠', p.done + '/4', T('stHome')], ['⚔', p.stats.captures, T('stCaps')], ['🎲', p.stats.sixes, T('stSixes')]].forEach(function (x) {
        var s = document.createElement('span'); s.title = x[2]; s.appendChild(document.createTextNode(x[0] + ' ')); var b = document.createElement('b'); b.textContent = x[1]; s.appendChild(b); stt.appendChild(s);
      });
      r.appendChild(rk); r.appendChild(av); r.appendChild(nm); r.appendChild(stt);
      // reference sheet shows the coin prize per rank; the same economy pays it
      var cn = document.createElement('span');
      cn.className = 'res-coins';
      cn.textContent = st.local?'+'+(p.color===st.winner?15:6):'#'+(i+1);
      r.appendChild(cn);
      tbl.appendChild(r);
    });
    // A short round summary: what this player did, in one line.
    var sum = $('#res-summary');
    if (sum && myP) {
      var secs = S.matchStart ? Math.max(1, Math.round((Date.now() - S.matchStart) / 1000)) : 0;
      var caps = (myP.stats && myP.stats.captures) || 0, sixes = (myP.stats && myP.stats.sixes) || 0;
      var chips = [
        ['⚔', T('sumCaps', { n: caps })],
        ['🏠', T('sumHome', { n: myP.done || 0 })],
        ['🎲', T('sumSixes', { n: sixes })]
      ];
      if (secs) chips.push(['⏱', T('sumTime', { m: Math.floor(secs / 60), s: ('0' + (secs % 60)).slice(-2) })]);
      sum.innerHTML = '';
      chips.forEach(function (c) {
        var chip = document.createElement('span');
        chip.className = 'sum-chip';
        chip.textContent = c[0] + ' ' + c[1];
        sum.appendChild(chip);
      });
      sum.hidden = false;
    }
    S.matchStart = 0;
    var lvBefore = 1 + Math.floor((profile.games || 0) / 3);
    window.PartyProgress.finish(profile,won,st.echo && st.echo.mode === "echo" ? "echo" : "classic");
    // slow local coin economy (no purchases): a win pays more than a loss
    var earned = st.local ? (won ? 15 : 6) : 0;
    profile.coins = (profile.coins || 0) + earned;
    save('ludo.profile', profile); renderMenuStats(); if (window.syncHeader) window.syncHeader();
    var lvAfter = 1 + Math.floor((profile.games || 0) / 3);
    var prize = $('#res-prize');
    if (prize) {
      prize.innerHTML = '';
      var pc = document.createElement('span');
      pc.className = 'prize-chip';
      if(st.local)pc.textContent=T('coinsEarned',{n:earned});
      else{
        pc.classList.add('online-award');
        pc.textContent=st.onlineAward||localText('مكافآت الإنترنت في المحفظة','Online rewards in wallet');
      }
      prize.appendChild(pc);
      if (lvAfter > lvBefore) {
        var pl = document.createElement('span');
        pl.className = 'prize-chip level';
        pl.textContent = T('levelUp', { n: lvAfter });
        prize.appendChild(pl);
      }
      prize.hidden = false;
    }
    var recapBtn = $('#btn-recap');
    if (recapBtn) recapBtn.hidden = false; // every game is recorded; Echo games are also seed-verified
    if (window.Menu) {
      var paid = window.Menu.bump('games', 1);
      if (won) paid += window.Menu.bump('wins', 1);
      if (paid) toast(T('questDone', { n: paid }), 'good');
      window.Menu.refresh();
    }
    if (S.board && S.board.celebrate) S.board.celebrate(st.winner);
    openModal('modal-result');
    var sheet = $('#modal-result .sheet');
    if (sheet) sheet.scrollTop = 0;
    confetti();
    window.Sound.win();
    vibrate([80, 40, 80]);
  }

  /* ---------- Ludo Echo: replay card + weekly board ----------
     The replay only drives a second Board instance for display. It never emits
     socket events and never writes to S.room, so it cannot influence a match. */
  function roomTitleText(id) {
    return id === 'triple' ? T('roomTitleTriple') : id === 'swing' ? T('roomTitleSwing') : '';
  }
  function paintRoomTitle(st) {
    var text = st && st.echo ? roomTitleText(st.echo.title) : '';
    ['#lobby-room-title', '#g-room-title'].forEach(function (id) {
      var el = $(id);
      if (!el) return;
      el.hidden = !text;
      el.textContent = text;
    });
  }
  function storyColor(replay) {
    return replay.winner || (S.room && S.room.winner) || (replay.players[0] && replay.players[0].c) || 'red';
  }
  function ordinalOf(n) {
    if (prefs.lang !== 'ar') return String(n);
    var words = ['', 'الأول', 'الثاني', 'الثالث', 'الرابع', 'الخامس', 'السادس', 'السابع', 'الثامن', 'التاسع', 'العاشر'];
    return words[n] || String(n);
  }
  function storyPhrase(replay) {
    var color = storyColor(replay), h = E.highlight(replay, color);
    if (!h) return T('echoVerified');
    var sec = h.moment && h.moment.at ? Math.max(1, E.seconds(h.moment.at)) : 0;
    var phrase = h.moment && h.moment.type === 'capture'
      ? T('echoMomentCaptureTime', { who: T('echoColor.' + color), n: h.moment.n, sec: sec })
      : T('echoMomentWinTime', { who: T('echoColor.' + color), n: h.actions, sec: sec });
    if (h.swing > 1) phrase += ' · ' + T('echoMomentSwing', { ord: ordinalOf(h.swing) });
    return phrase;
  }
  function storyText(replay) {
    var seal = replay.mode !== 'echo' ? T('echoRecord')
      : E.verifySeed(replay) ? T('echoVerified') : T('echoPractice');
    // Seasonal stamp: the same sealed card wears the season it was played in.
    var season = CAT.seasonOf ? CAT.seasonOf(new Date()) : null;
    return storyPhrase(replay) + ' · ' + seal + (season ? ' · ' + T('season.' + season) : '');
  }
  function cssToken(name, fallback) {
    var v = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
    return v || fallback;
  }
  function wrapText(ctx, text, x, y, maxWidth, lineHeight, maxLines) {
    var words = String(text || '').split(/\s+/), lines = [], line = '';
    words.forEach(function (word) {
      var next = line ? line + ' ' + word : word;
      if (ctx.measureText(next).width > maxWidth && line) { lines.push(line); line = word; }
      else line = next;
    });
    if (line) lines.push(line);
    lines.slice(0, maxLines).forEach(function (l, i) { ctx.fillText(l, x, y + i * lineHeight); });
  }
  function cardToDataUrl(canvas) {
    S.echo.card = canvas.toDataURL('image/png');
    var img = $('#recap-card-img');
    if (img) img.src = S.echo.card;
  }
  function drawStoryCard(replay, snapshot) {
    var canvas = document.createElement('canvas');
    canvas.width = 720; canvas.height = 900;
    var ctx = canvas.getContext('2d');
    if (!ctx) return;
    var panel = cssToken('--panel', '#10233b'), felt = cssToken('--felt', '#0b1c30');
    var gold = cssToken('--gold-1', '#d19b25'), text = cssToken('--text', '#f4f7fb');
    var muted = cssToken('--muted', '#bfd0e4'), line = cssToken('--line', '#2a4564');
    var bg = ctx.createLinearGradient(0, 0, 0, 900);
    bg.addColorStop(0, panel); bg.addColorStop(1, felt);
    ctx.fillStyle = bg; ctx.fillRect(0, 0, 720, 900);
    ctx.strokeStyle = gold; ctx.lineWidth = 6; ctx.strokeRect(14, 14, 692, 872);
    ctx.direction = prefs.lang === 'ar' ? 'rtl' : 'ltr';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = gold; ctx.font = '800 54px "Baloo Bhaijaan 2", system-ui, sans-serif';
    ctx.fillText(T('echoTitle'), 360, 86);
    var title = roomTitleText(E.roomTitle(replay));
    if (title) { ctx.fillStyle = muted; ctx.font = '600 30px "Baloo Bhaijaan 2", system-ui, sans-serif'; ctx.fillText(title, 360, 142); }
    ctx.strokeStyle = line; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(360, 405, 226, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = '#ffffff'; ctx.fillRect(134, 179, 452, 452);
    var finish = function () {
      ctx.fillStyle = text; ctx.font = '700 40px "Baloo Bhaijaan 2", system-ui, sans-serif';
      wrapText(ctx, storyPhrase(replay), 360, 690, 600, 54, 3);
      ctx.fillStyle = muted; ctx.font = '600 26px "Baloo Bhaijaan 2", system-ui, sans-serif';
      ctx.fillText(storyText(replay).split(' · ').pop(), 360, 820);
      cardToDataUrl(canvas);
    };
    if (snapshot) {
      var image = new Image();
      image.onload = function () { ctx.drawImage(image, 134, 179, 452, 452); finish(); };
      image.onerror = finish;
      image.src = snapshot;
    } else finish();
  }
  /* A throwaway board renders the winning frame with the real pawn layer.
     It is off-screen, emits nothing and is disposed immediately; the card is
     the only output, produced locally from the sealed replay. */
  function snapshotFrame(replay, frame) {
    if (!window.Board || !window.Pawns3D || !frame) return null;
    var host = document.createElement('div');
    host.style.cssText = 'position:fixed;left:-9999px;top:0;width:452px;height:452px;pointer-events:none';
    var svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 150 150');
    host.appendChild(svg);
    document.body.appendChild(host);
    var board = null, url = null;
    try {
      var snap = {};
      E.COLORS.forEach(function (c) {
        snap[c] = [0, 1, 2, 3].map(function (i) { return frame.snap[c + i]; });
      });
      board = new window.Board(svg, S.room ? skinMap(S.room) : {}, { theme: profile.style.theme });
      board.update(snap, true);
      if (window.Pawns3D.attach(board)) url = board.p3d.snapshot();
    } catch (e) { url = null; }
    if (board && board.dispose) board.dispose();
    document.body.removeChild(host);
    return url;
  }
  function buildStoryCard(replay) {
    var card = $('#recap-card'), text = $('#recap-card-text'), img = $('#recap-card-img');
    if (text) text.textContent = storyText(replay);
    if (img) img.removeAttribute('src');
    if (card && CAT.seasonOf) card.setAttribute('data-season', CAT.seasonOf(new Date()));
    S.echo.card = null;
    if (!card) return;
    card.hidden = false;
    var winIndex = replay.actions.length - 1;
    for (var i = 0; i < replay.actions.length; i++) {
      if (replay.actions[i] && replay.actions[i].type === 'win') { winIndex = i; break; }
    }
    drawStoryCard(replay, snapshotFrame(replay, E.frameAt(replay, winIndex)));
  }
  function openRecap() {
    if (!S.room) return;
    request('echo:replay', {}, { noLoader: true }).then(function (r) {
      if (!r.ok || !window.EchoPlayer) { toast(errText(r.error || 'BAD_STATE'), 'bad'); return; }
      var replay = r.replay;
      if (S.echo.player) { S.echo.player.destroy(); S.echo.player = null; }
      S.echo.replay = replay; S.echo.verified = !!r.verified;
      var count = $('#recap-count'), play = $('#recap-play');
      try {
        S.echo.player = new window.EchoPlayer($('#recap-board'), replay, {
          theme: profile.style.theme,
          skins: S.room ? skinMap(S.room) : {},
          use3d: true,
          onFrame: function (i, n) { if (count) count.textContent = (i + 1) + ' / ' + n; },
          onState: function (on) { if (play) play.textContent = on ? T('echoPause') : T('echoPlay'); }
        });
      } catch (e) { toast(errText('BAD_STATE'), 'bad'); return; }
      $('#recap-sub').textContent = T('echoRecapSub');
      $('#recap-story').textContent = storyText(replay);
      if (count) count.textContent = '1 / ' + replay.actions.length;
      if (play) play.textContent = T('echoPlay');
      closeModals();
      openModal('modal-recap');
      buildStoryCard(replay);
    });
  }
  function toggleRecap() {
    var p = S.echo.player;
    if (!p) return;
    if (p.playing) p.pause(); else p.play();
  }
  function stepRecap(delta) {
    if (S.echo.player) S.echo.player.step(delta);
    var play = $('#recap-play'); if (play) play.textContent = T('echoPlay');
  }
  function cardFile(url) {
    try {
      var head = url.slice(0, url.indexOf(',')), mime = (head.match(/data:([^;]+)/) || [])[1] || 'image/png';
      var raw = atob(url.slice(url.indexOf(',') + 1)), bytes = new Uint8Array(raw.length);
      for (var i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
      return new File([bytes], 'ludo-echo.png', { type: mime });
    } catch (e) { return null; }
  }
  function shareRecap() {
    var replay = S.echo.replay;
    if (!replay) return;
    var text = T('echoShareText', {
      story: storyText(replay),
      seed: replay.mode === 'echo' ? (replay.meta && replay.meta.key) || 'echo' : 'classic'
    });
    var url = S.room ? inviteLink(S.room.code) : location.origin;
    var file = S.echo.card ? cardFile(S.echo.card) : null;
    if (file && navigator.share && navigator.canShare && navigator.canShare({ files: [file] })) {
      navigator.share({ title: 'Royal Memory', text: text, url: url, files: [file] }).catch(function () { /* cancelled */ });
    } else if (navigator.share) {
      navigator.share({ title: 'Royal Memory', text: text, url: url }).catch(function () { /* cancelled */ });
    } else copyText(text + ' ' + url).then(function () { toast(T('linkCopied'), 'good'); }, function () { toast(text); });
  }
  function saveRecapCard() {
    if (!S.echo.card) { toast(T('echoCardWait'), 'bad'); return; }
    var a = document.createElement('a');
    a.href = S.echo.card;
    a.download = 'ludo-echo-' + (S.room ? S.room.code : 'card') + '.png';
    document.body.appendChild(a); a.click(); a.remove();
    toast(T('echoCardSaved'), 'good');
  }
  // ISO week label (2026-W49) for the weekly tournament heading.
  function isoWeek(d) {
    var t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
    var day = t.getUTCDay() || 7;
    t.setUTCDate(t.getUTCDate() + 4 - day);
    var y0 = new Date(Date.UTC(t.getUTCFullYear(), 0, 1));
    var w = Math.ceil(((t - y0) / 86400000 + 1) / 7);
    return t.getUTCFullYear() + '-W' + (w < 10 ? '0' + w : w);
  }
  function leagueState(list, text, kind) {
    if (!list) return;
    list.innerHTML = '';
    var p = document.createElement('p');
    p.className = 'league-state' + (kind ? ' ' + kind : '');
    p.textContent = text;
    list.appendChild(p);
  }
  function openLeague(key) {
    S.echo.key = key === 'weekly' ? 'weekly' : 'daily';
    $$('#league-tabs button').forEach(function (b) {
      var on = b.getAttribute('data-key') === S.echo.key;
      b.classList.toggle('on', on);
      b.setAttribute('aria-pressed', String(on));
    });
    var list = $('#league-list'), metric = $('#echo-metrics');
    var tour = $('#league-tour');
    if (tour) {
      var weekly = key === 'weekly';
      tour.hidden = !weekly;
      tour.textContent = weekly ? T('echoTournament', { week: isoWeek(new Date()) }) : '';
    }
    leagueState(list, T('loadingFiles'), 'loading');
    if (list) list.setAttribute('aria-busy', 'true');
    if (metric) metric.textContent = '';
    request('echo:metrics', {}, { noLoader: true }).then(function (m) {
      if (!metric) return;
      if (!m.ok || !m.metrics) { metric.textContent = T('echoLeagueError'); return; }
      metric.textContent = T('echoMetrics', {
        starts: m.metrics.daily.starts, completes: m.metrics.daily.completes,
        rate: m.metrics.daily.completion, returning: m.metrics.returning.players,
        back: m.metrics.returning.returned
      });
    });
    request('echo:leaderboard', { key: S.echo.key }, { noLoader: true }).then(function (r) {
      if (!list) return;
      list.removeAttribute('aria-busy');
      list.innerHTML = '';
      if (!r.ok) { leagueState(list, T('echoLeagueError'), 'error'); return; }
      if (!r.list.length) { leagueState(list, T('echoEmptyLeague'), 'empty'); return; }
      r.list.forEach(function (row, i) {
        var div = document.createElement('div'); div.className = 'league-row';
        var rank = document.createElement('b'); rank.className = 'league-rank'; rank.textContent = String(i + 1);
        var who = document.createElement('span'); who.className = 'league-who'; paintName(who, row.name, row.color);
        var score = document.createElement('span'); score.className = 'league-score';
        score.textContent = T('echoScoreLine', {
          score: row.score, steps: row.steps == null ? row.score : row.steps, sec: E.seconds(row.duration)
        });
        var seal = document.createElement('span'); seal.className = 'league-seal'; seal.textContent = T('echoVerified');
        div.appendChild(rank); div.appendChild(who); div.appendChild(score); div.appendChild(seal);
        list.appendChild(div);
      });
    });
    openModal('modal-league');
  }

  /* ---------- private chat (room chat + whispers, free: plain Socket.IO, nothing stored on disk) ---------- */
  var CH = { list: [], unread: 0, to: null, muted: {} };
  function chatOn() { return !S.room || !S.room.settings || S.room.settings.chat !== false; }
  function chatOpen() {
    if (isDocked()) return !$('#chat-dock').hidden;
    return !$('#modal-chat').hidden || !$('#chat-sheet-mobile').hidden;
  }
  var sheetReturnFocus = null, sheetTimer = null;
  function isSheetOpen() { return $('#chat-sheet-mobile').classList.contains('open'); }
  function isSheetEmojiTab() { return $('#chat-sheet-emoji-panel') && !$('#chat-sheet-emoji-panel').hidden; }
  function openSheet() {
    var sheet = $('#chat-sheet-mobile'), scrim = $('#chat-sheet-scrim');
    if (!sheet.hidden && sheet.classList.contains('open')) return;
    clearTimeout(sheetTimer);
    sheetReturnFocus = document.activeElement;
    if (scrim) scrim.hidden = false;
    sheet.hidden = false;
    requestAnimationFrame(function () {
      sheet.classList.add('open');
      if (scrim) scrim.classList.add('open');
    });
    renderSheetChat();
    placeChat(); // Reposition feed
    requestAnimationFrame(function () { var f = $('#chat-sheet-input'); if (f && !f.disabled) f.focus(); });
  }
  function closeSheet() {
    var sheet = $('#chat-sheet-mobile'), scrim = $('#chat-sheet-scrim');
    var wasOpen = !sheet.hidden && sheet.classList.contains('open');
    sheet.classList.remove('open');
    if (scrim) scrim.classList.remove('open');
    clearTimeout(sheetTimer);
    sheetTimer = setTimeout(function () {
      sheet.hidden = true;
      if (scrim) scrim.hidden = true;
      placeChat();
    }, 300);
    if (wasOpen && sheetReturnFocus && document.contains(sheetReturnFocus)) sheetReturnFocus.focus();
    sheetReturnFocus = null;
  }
  function renderChatBadges() {
    $$('.chat-badge').forEach(function (b) { b.textContent = CH.unread > 9 ? '9+' : String(CH.unread); b.hidden = !CH.unread; });
  }
  function resetChat() { CH.list = []; CH.unread = 0; CH.to = null; CH.muted = {}; renderChatBadges(); if (chatOpen()) renderChat(); }
  function toggleMute(color, name) {
    CH.muted[color] = !CH.muted[color];
    toast(T(CH.muted[color] ? 'chatMuteOn' : 'chatMuteOff', { name: decoratedText(name) }));
    renderChat();
  }
  function msgNode(m) {
    var mine = m._mine !== undefined ? m._mine : !!(S.me && m.from === S.me.color), muted = !mine && !!CH.muted[m.from];
    var d = document.createElement('div'), who = document.createElement(mine ? 'span' : 'button'), tx = document.createElement('div');
    d.className = 'msg' + (mine ? ' me' : '') + (m.to ? ' priv' : '') + (muted ? ' muted' : '');
    who.className = 'msg-who';
    paintName(who, m.name, m.from);
    if (m.to) who.appendChild(document.createTextNode(' · ' + (mine ? T('chatPrivTo', { name: m.toName }) : T('chatPrivFrom'))));
    if (!mine) { who.type = 'button'; who.addEventListener('click', function () { toggleMute(m.from, m.name); }); }
    tx.className = 'msg-text'; tx.setAttribute('dir', 'auto');
    tx.textContent = muted ? T('chatMuted') : m.text; // textContent only: messages can never inject HTML
    d.appendChild(who); d.appendChild(tx);
    return d;
  }
  function renderChatTo() {
    var box = $('#chat-to'), st = S.room;
    box.innerHTML = '';
    var targets = [];
    if (st && S.me) st.players.forEach(function (p) { if (p && !p.bot && !p.left && p.color !== S.me.color) targets.push(p); });
    if (CH.to && !targets.some(function (p) { return p.color === CH.to; })) CH.to = null; // whisper target left
    var mk = function (label, color) {
      var b = document.createElement('button');
      b.type = 'button'; b.textContent = label;
      b.className = 'chip-to' + (CH.to === color ? ' on' : '') + (color ? ' priv' : '');
      b.addEventListener('click', function () { window.Sound.click(); CH.to = color; renderChat(); });
      box.appendChild(b);
    };
    mk(T('chatAll'), null);
    targets.forEach(function (p) { mk(decoratedText(nameOf(st, p)), p.color); });
    box.hidden = !targets.length;
  }
  function renderChat() {
    var box = $('#chat-list'), st = S.room, on = chatOn();
    box.innerHTML = '';
    if (!CH.list.length) { var e = document.createElement('div'); e.className = 'chat-empty'; e.textContent = T('chatEmpty'); box.appendChild(e); }
    CH.list.forEach(function (m) { box.appendChild(msgNode(m)); });
    box.scrollTop = box.scrollHeight;
    $('#chat-input').disabled = !on; $('#btn-chat-send').disabled = !on; $('#chat-off').hidden = on;
    renderChatTo();
    var tp = CH.to && st ? playerOf(st, CH.to) : null;
    $('#chat-input').placeholder = tp ? T('chatWhisperTo', { name: decoratedText(nameOf(st, tp)) }) : T('chatPh');
    // Also render sheet if open
    if (isSheetOpen()) renderSheetChat();
  }

  function renderSheetChat() {
    var box = $('#chat-sheet-list'), st = S.room, on = chatOn();
    box.innerHTML = '';
    if (!CH.list.length) { var e = document.createElement('div'); e.className = 'chat-empty'; e.textContent = T('chatEmpty'); box.appendChild(e); }
    CH.list.forEach(function (m) { box.appendChild(msgNode(m)); });
    box.scrollTop = box.scrollHeight;
    $('#chat-sheet-input').disabled = !on; $('#btn-chat-sheet-send').disabled = !on; $('#chat-sheet-off').hidden = on;
    renderSheetChatTo();
    var tp = CH.to && st ? playerOf(st, CH.to) : null;
    $('#chat-sheet-input').placeholder = tp ? T('chatWhisperTo', { name: decoratedText(nameOf(st, tp)) }) : T('chatPh');
  }

  function renderSheetChatTo() {
    var box = $('#chat-sheet-to'), st = S.room;
    box.innerHTML = '';
    var targets = [];
    if (st && S.me) st.players.forEach(function (p) { if (p && !p.bot && !p.left && p.color !== S.me.color) targets.push(p); });
    if (CH.to && !targets.some(function (p) { return p.color === CH.to; })) CH.to = null;
    var mk = function (label, color) {
      var b = document.createElement('button');
      b.type = 'button'; b.textContent = label;
      b.className = 'chip-to' + (CH.to === color ? ' on' : '') + (color ? ' priv' : '');
      b.addEventListener('click', function () { window.Sound.click(); CH.to = color; renderSheetChat(); });
      box.appendChild(b);
    };
    mk(T('chatAll'), null);
    targets.forEach(function (p) { mk(decoratedText(nameOf(st, p)), p.color); });
    box.hidden = !targets.length;
  }

  function openChat() {
    if (!S.me) return;
    CH.unread = 0; renderChatBadges();
    $('#emoji-panel').hidden = true;
    if (isDocked()) {
      // Already visible in dock
    } else if ('ontouchstart' in window || window.innerWidth < 700) {
      // Mobile: open bottom sheet
      openSheet();
    } else {
      // Desktop: open modal
      openModal('modal-chat');
    }
    renderChat();
    if (!('ontouchstart' in window) && chatOn() && !isSheetOpen()) setTimeout(function () { $('#chat-input').focus(); }, 250);
  }

  function sendSheetChat() {
    var inp = $('#chat-sheet-input'), text = inp.value.trim();
    if (!text || !chatOn()) return;
    var d = { text: text };
    if (CH.to) d.to = CH.to;
    request('chat:send', d, { noLoader: true }).then(function (r) {
      if (r.ok) inp.value = '';
      else { window.Sound.error(); toast(errText(r.error), 'bad'); }
    });
  }
  function sendChat() {
    var inp = $('#chat-input'), text = inp.value.trim();
    if (!text || !chatOn()) return;
    var d = { text: text };
    if (CH.to) d.to = CH.to;
    request('chat:send', d, { noLoader: true }).then(function (r) {
      if (r.ok) inp.value = '';
      else { window.Sound.error(); toast(errText(r.error), 'bad'); }
    });
  }
  function onChatMsg(m) {
    if (!S.me || CH.list.some(function (x) { return x.id === m.id; })) return;
    m._mine = m.from === S.me.color;
    CH.list.push(m);
    if (CH.list.length > 80) CH.list.shift();
    var muted = !m._mine && CH.muted[m.from];
    if (chatOpen()) { renderChat(); return; }
    if (m._mine || muted) return;
    CH.unread++; renderChatBadges();
    if (!(prefs.feed && showFeed(m))) toast(m.name + (m.to ? ' (' + T('chatPrivFrom') + ')' : '') + ': ' + (m.text.length > 46 ? m.text.slice(0, 46) + '…' : m.text), 'chat');
    window.Sound.pop();
    placeChat(); // Update feed position
  }

  /* ---------- reactions & quick chat ---------- */
  var EMO_TAB = 'faces';
  function sendEmoji(e) {
    $('#emoji-panel').hidden = true;
    request('game:emoji', { emoji: e }, { noLoader: true }).then(function (r) { if (!r.ok && r.error !== 'RATE') toast(errText(r.error), 'bad'); });
  }
  function sendPhrase(id) {
    $('#emoji-panel').hidden = true;
    request('game:chat', { id: id }, { noLoader: true }).then(function (r) { if (!r.ok && r.error !== 'RATE') toast(errText(r.error), 'bad'); });
  }
  function buildEmojiPanel() {
    var p = $('#emoji-panel'), tabs = document.createElement('div'), body = document.createElement('div');
    p.innerHTML = '';
    tabs.className = 'emo-tabs';
    var showTab = function (id) {
      EMO_TAB = id;
      $$('.emo-tab', tabs).forEach(function (b) { b.classList.toggle('on', b.getAttribute('data-cat') === id); });
      body.innerHTML = '';
      if (id === 'phrases') {
        body.className = 'emo-phrases';
        for (var i = 0; i < CAT.QUICK_CHAT; i++) (function (cid) {
          var b = document.createElement('button');
          b.type = 'button'; b.textContent = T('chat' + cid);
          b.addEventListener('click', function () { sendPhrase(cid); });
          body.appendChild(b);
        })(i);
      } else {
        body.className = 'emo-grid';
        CAT.EMOJI_CATS.filter(function (c) { return c.id === id; })[0].list.forEach(function (e) {
          var b = document.createElement('button');
          b.type = 'button'; b.textContent = e; b.setAttribute('aria-label', e);
          b.addEventListener('click', function () { sendEmoji(e); });
          body.appendChild(b);
        });
      }
    };
    CAT.EMOJI_CATS.concat([{ id: 'phrases', icon: '💬' }]).forEach(function (c) {
      var b = document.createElement('button');
      b.type = 'button'; b.className = 'emo-tab'; b.setAttribute('data-cat', c.id); b.textContent = c.icon;
      b.setAttribute('aria-label', c.id === 'phrases' ? T('phrasesTab') : c.id);
      b.addEventListener('click', function () { window.Sound.click(); showTab(c.id); });
      tabs.appendChild(b);
    });
    p.appendChild(tabs); p.appendChild(body);
    var co = document.createElement('button');
    co.type = 'button'; co.className = 'chat-open';
    co.innerHTML = '<img class="ic" src="/assets/icons/with/speech_balloon.svg" alt="" draggable="false"><span></span><span class="chat-badge" hidden></span>';
    co.children[1].textContent = T('chatOpen');
    co.addEventListener('click', function () { window.Sound.click(); openChat(); });
    p.appendChild(co);
    showTab(EMO_TAB);
    renderChatBadges();
  }
  function buildSheetEmojiPanel() {
    var p = $('#chat-sheet-emoji-panel');
    if (p.dataset.built === '1') return;
    p.dataset.built = '1';
    var tabs = document.createElement('div'), body = document.createElement('div');
    p.innerHTML = '';
    tabs.className = 'emo-tabs';
    var showTab = function (id) {
      $$('.emo-tab', tabs).forEach(function (b) { b.classList.toggle('on', b.getAttribute('data-cat') === id); });
      body.innerHTML = '';
      if (id === 'phrases') {
        body.className = 'emo-phrases';
        for (var i = 0; i < CAT.QUICK_CHAT; i++) (function (cid) {
          var b = document.createElement('button');
          b.type = 'button'; b.textContent = T('chat' + cid);
          b.addEventListener('click', function () { sendPhrase(cid); closeSheet(); });
          body.appendChild(b);
        })(i);
      } else {
        body.className = 'emo-grid';
        CAT.EMOJI_CATS.filter(function (c) { return c.id === id; })[0].list.forEach(function (e) {
          var b = document.createElement('button');
          b.type = 'button'; b.textContent = e; b.setAttribute('aria-label', e);
          b.addEventListener('click', function () { sendEmoji(e); closeSheet(); });
          body.appendChild(b);
        });
      }
    };
    CAT.EMOJI_CATS.concat([{ id: 'phrases', icon: '💬' }]).forEach(function (c) {
      var b = document.createElement('button');
      b.type = 'button'; b.className = 'emo-tab'; b.setAttribute('data-cat', c.id); b.textContent = c.icon;
      b.setAttribute('aria-label', c.id === 'phrases' ? T('phrasesTab') : c.id);
      b.addEventListener('click', function () { window.Sound.click(); showTab(c.id); });
      tabs.appendChild(b);
    });
    p.appendChild(tabs); p.appendChild(body);
    showTab(EMO_TAB);
  }
  function anchorRect(color) {
    var a = S.screen === 'game' && S.chips ? S.chips[color] : $('.slot[data-color="' + color + '"]');
    return a ? a.getBoundingClientRect() : null;
  }
  // Burst / rain effects: a shower of copies of the emoji around the sender
  function particles(text, cx, cy, kind) {
    var layer = $('#reaction-layer'), n = kind === 'burst' ? 10 : 12;
    for (var i = 0; i < n; i++) {
      var sp = document.createElement('span'), a = i * Math.PI * 2 / n + Math.random() * 0.4, dx, dy;
      sp.className = 'fxp ' + kind; sp.textContent = text;
      sp.style.left = cx + 'px'; sp.style.top = cy + 'px';
      if (kind === 'burst') { var rad = 70 + Math.random() * 60; dx = Math.cos(a) * rad; dy = Math.sin(a) * rad; }
      else { dx = (Math.random() - 0.5) * 170; dy = 120 + Math.random() * 200; }
      sp.style.setProperty('--dx', dx + 'px'); sp.style.setProperty('--dy', dy + 'px'); sp.style.setProperty('--rot', (Math.random() * 360 - 180) + 'deg');
      sp.style.animationDelay = (kind === 'rain' ? Math.random() * 0.5 : 0) + 's';
      layer.appendChild(sp);
      (function (n2) { setTimeout(function () { if (n2.parentNode) n2.parentNode.removeChild(n2); }, 2600); })(sp);
    }
  }
  function floatBubble(color, text, chat, effect) {
    var r = anchorRect(color);
    if (!r) return;
    var layer = $('#reaction-layer');
    while (layer.children.length >= 40) layer.removeChild(layer.firstChild);
    var b = document.createElement('div'), isTop = r.top < window.innerHeight / 2;
    var cx = Math.min(Math.max(r.left + r.width / 2, 60), window.innerWidth - 60), cy = isTop ? r.top : r.bottom;
    // float away from the board: top chips drift up, bottom chips drift down
    b.className = 'react ' + (chat ? 'chatb ' : '') + (effect === 'shake' ? 'shake ' : '') + (effect === 'burst' || effect === 'rain' ? 'big ' : '') + (isTop ? 'up' : 'down');
    if (effect === 'spin') { var em = document.createElement('span'); em.className = 'em'; em.textContent = text; b.classList.add('spin'); b.appendChild(em); }
    else b.textContent = text;
    b.style.left = cx + 'px'; b.style.top = cy + 'px';
    layer.appendChild(b);
    if (effect === 'burst' || effect === 'rain') particles(text, cx, cy, effect);
    window.Sound.pop();
    setTimeout(function () { if (b.parentNode) b.parentNode.removeChild(b); }, 2300);
  }

  /* ---------- live chat on screen: feed (phones), bottom sheet (mobile), docked panel (wide screens) ---------- */
  var WIDE = window.matchMedia ? window.matchMedia('(min-width: 1180px) and (min-height: 620px)') : null;
  function isDocked() { return !!(WIDE && WIDE.matches); }
  var CHAT_MODE = 'auto'; // 'feed' | 'sheet' | 'docked' | 'auto'
  function placeChat() {
    var dock = $('#chat-dock'), sheet = $('.chat-sheet'), modal = $('#modal-chat'), feed = $('#chat-feed');
    if (!dock || !sheet || !feed) return;

    var inGameOrLobby = S.me && (S.screen === 'game' || S.screen === 'lobby');

    if (isDocked()) {
      // Wide screen: docked panel
      if (sheet.parentNode !== dock) dock.appendChild(sheet);
      dock.hidden = !inGameOrLobby;
      feed.hidden = true; // Hide feed when docked
      if (!modal.hidden) { modal.classList.remove('open'); modal.hidden = true; }
      if (!dock.hidden) renderChat();
      $('#screen-game').classList.add('chat-docked');
      $('#screen-lobby').classList.add('chat-docked');
    } else {
      // Mobile/normal: feed + optional bottom sheet
      dock.hidden = true;
      if (sheet.parentNode !== modal) modal.appendChild(sheet);
      feed.hidden = !inGameOrLobby;
      $('#screen-game').classList.remove('chat-docked');
      $('#screen-lobby').classList.remove('chat-docked');
    }
    // Feed position: lower when sheet is open
    if ($('#chat-sheet-mobile').classList.contains('open')) {
      feed.style.top = 'calc(8px + var(--st) + var(--off))';
    } else {
      feed.style.top = 'calc(58px + var(--st) + var(--off))';
    }
  }
  function showFeed(m) {
    if (isDocked() || chatOpen() || (S.screen !== 'game' && S.screen !== 'lobby')) return false;
    var box = $('#chat-feed'), st = S.room, p = st ? playerOf(st, m.from) : null;
    while (box.children.length >= 3) box.removeChild(box.firstChild);
    var d = document.createElement('div'), av = document.createElement('span'), body = document.createElement('div'), who = document.createElement('span'), tx = document.createElement('span');
    var life = 4 + Math.min(5, m.text.length * 0.06);
    d.className = 'feed-item' + (m.to ? ' priv' : '');
    d.style.setProperty('--c', PAL[m.from] ? PAL[m.from].main : '#fff'); d.style.setProperty('--life', life + 's');
    av.className = 'avatar'; setAvatar(av, p ? p.avatar : 0, m.from, p);
    body.className = 'feed-body'; who.className = 'feed-who'; tx.className = 'feed-text'; tx.setAttribute('dir', 'auto');
    paintName(who, m.name, m.from);
    if (m.to) who.appendChild(document.createTextNode(' · ' + T('chatPrivFrom')));
    tx.textContent = m.text;
    body.appendChild(who); body.appendChild(tx); d.appendChild(av); d.appendChild(body);
    d.addEventListener('click', function () { openChat(); });
    box.appendChild(d);
    setTimeout(function () { if (d.parentNode) d.parentNode.removeChild(d); }, life * 1000 + 600);
    return true;
  }
  function buildChatEmoji() {
    var box = $('#chat-emoji');
    box.innerHTML = '';
    CAT.EMOJIS.forEach(function (e) {
      var b = document.createElement('button');
      b.type = 'button'; b.textContent = e; b.setAttribute('aria-label', e);
      b.addEventListener('click', function () {
        var inp = $('#chat-input');
        if (inp.disabled) return;
        inp.setRangeText(e, inp.selectionStart == null ? inp.value.length : inp.selectionStart, inp.selectionEnd == null ? inp.value.length : inp.selectionEnd, 'end');
        inp.focus();
      });
      box.appendChild(b);
    });
  }

  /* ---------- customize: board themes, pawn skins, dice skins (live 2D preview) ---------- */
  var ST = { tab: 'board', from: 'menu', timer: null, preview: null };
  var atelier={
    classic:['#f6e2b6','#73452e'],wood:['#bb7541','#402116'],neon:['#39ebf6','#141343'],royal:['#f8c962','#521e53'],
    ocean:['#65e4ff','#09446c'],desert:['#ffc575','#92441f'],ivory:['#fff1cb','#926736'],ember:['#ffa339','#921a14'],
    iraq:['#ed4345','#172b25','🇮🇶'],saudi:['#38c694','#004e37','🇸🇦'],turkey:['#ff5263','#831328','🇹🇷'],
    uae:['#35be8a','#501526','🇦🇪'],egypt:['#e04933','#513018','🇪🇬'],morocco:['#ef4249','#01573b','🇲🇦'],
    snow:['#b3efff','#3572ad'],bloom:['#ffbddb','#a43977'],sun:['#fff290','#b05010'],leaf:['#fac563','#983814']
  };
  function decorate(node,id){
    const [light,dark,flag]=atelier[id]||['#aab9cd','#283349'];
    node.style.setProperty('--enamel',light);node.style.setProperty('--shade',dark);
    node.dataset.design=id;
    if(flag)node.dataset.flag=flag;
    else delete node.dataset.flag;
  }
  function miniature(id){
    const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');
    canvas.width=canvas.height=210;
    const [light,dark]=atelier[id],colors=['#e54046','#19ac77','#ebb12f','#3183ec'];
    const gradient=ctx.createLinearGradient(0,0,160,210);
    gradient.addColorStop(0,light);gradient.addColorStop(.35,dark);gradient.addColorStop(1,light);
    ctx.fillStyle=gradient;ctx.fillRect(0,0,210,210);
    ctx.translate(105,105);
    for(const color of colors){
      ctx.fillStyle=dark;ctx.fillRect(-100,-100,77,77);
      ctx.strokeStyle=light;ctx.lineWidth=3;ctx.strokeRect(-94,-94,65,65);
      for(const x of [-77,-46])for(const y of [-77,-46]){
        ctx.beginPath();ctx.arc(x,y,11,0,Math.PI*2);ctx.fillStyle=color;ctx.fill();ctx.stroke();
      }
      for(let i=0;i<6;i++)for(let j=0;j<3;j++){
        ctx.fillStyle=j===1&&i>0?color:'#fff0d7';ctx.fillRect(-20+j*14,-104+i*14,12,12);
      }
      ctx.beginPath();ctx.moveTo(-20,-20);ctx.lineTo(20,-20);ctx.lineTo(0,0);ctx.fillStyle=color;ctx.fill();
      ctx.rotate(Math.PI/2);
    }
    return canvas;
  }
  function exhibit(kind,id){
    const item=document.createElement('span');
    item.className='exhibit display-'+kind;decorate(item,id);
    item.setAttribute('aria-hidden','true');
    if(kind==='theme')item.append(miniature(id));
    if(kind==='frame'){
      const portrait=document.createElement('span');
      setAvatar(portrait,profile.avatar,profile.color);
      if(['dragon-frame','royal-gold-frame'].includes(id))portrait.dataset.royalFrame=id;
      item.append(portrait);
    }
    if(kind==='dice'){
      const [face,pip]=DICE_SW[id];
      item.style.setProperty('--face',id==='ivory'?'#f8e7be':face);item.style.setProperty('--dot',pip);
      const cube=document.createElement('span');item.append(cube);
      for(const dots of [[1,3,5,7,9],[1,3,4,6,7,9],[1,5,9],[1,3,7,9],[5],[1,9]]){
        const side=document.createElement('span');cube.append(side);
        for(const n of dots){
          const dot=document.createElement('i');
          dot.style.gridArea=Math.ceil(n/3)+' / '+((n-1)%3+1);side.append(dot);
        }
      }
    }
    return item;
  }
  function displayPiece(host,kind,id){
    const button=document.createElement('button'),item=exhibit(kind,id);
    button.className='turntable';button.type='button';button.append(item);
    button.setAttribute('aria-label',kind==='dice'?localText('تدوير النرد','Rotate die'):localText('استعراض الإطار','Inspect frame'));
    let angle=-32,last,drag=false;
    function rotate(){
      item.style.setProperty('--turn',angle+'deg');
    }
    if(kind==='dice'){
      button.onpointerdown=e=>{button.setPointerCapture(e.pointerId);last=e.clientX;drag=false};
      button.onpointermove=e=>{
        if(!button.hasPointerCapture(e.pointerId))return;
        const dx=e.clientX-last;if(!drag&&Math.abs(dx)<4)return;
        drag=true;last=e.clientX;angle+=dx;rotate();
      };
      button.onclick=e=>{if(!drag||!e.detail){angle+=90;rotate()}drag=false};
    }else button.onclick=()=>button.classList.toggle('magnify');
    host.replaceChildren(button);
  }
  var DICE_SW = { ivory: ['#ffffff', '#0f172a'], neon: ['#0a0a22', '#7df9ff'], wood: ['#a66a2f', '#fff2d2'], iraq: ['#c41e3a', '#ffffff'], saudi: ['#1a7a3d', '#ffffff'], turkey: ['#c41e3a', '#ffffff'], uae: ['#00732f', '#ffffff'], egypt: ['#ce1126', '#ffffff'], morocco: ['#c1272d', '#006233'] };
  var PAWN_GLYPH = {
    classic: '\u265F\uFE0E', crown: '\u265B\uFE0E', gem: '\u25C6', orb: '\u25CF', rook: '\u265C\uFE0E',
    king: '\uD83D\uDC51', cat: '\uD83D\uDC31', bird: '\uD83D\uDC26', car: '\uD83D\uDE97', robot: '\uD83E\uDD16', fox: '\uD83E\uDD8A'
  };
  var DEMO_SNAP = { red: [-1, 5, 12, 20], green: [-1, -1, 18, 30], yellow: [3, -1, 40, 26], blue: [-1, 51, 16, 33] };
  function mySkin() { return { pawn: profile.style.pawn, finish: profile.style.finish, dice: profile.style.dice, frame: profile.style.frame }; }
  function skinMap(st) {
    var m = {};
    const seat = st.local ? (st.host || S.me?.color) : S.me?.color;
    st.players.forEach(function (p) {
      if (p) m[p.color] = Object.assign({}, p.skin || CAT.DEFAULT_SKIN, { ghost: !!p.ghost });
      if (p && !p.ghost && p.color === seat) {
        const mount = window.CrownixStable?.trial();
        if (mount) m[p.color].trialMount = mount;
      }
    });
    return m;
  }
  function syncSkin() { if (S.me && S.room) request('room:skin', { skin: mySkin() }, { noLoader: true }); }
  function optCard(label, sw, on, fn) {
    var b = document.createElement('button'), l = document.createElement('span');
    b.type = 'button'; b.className = 'opt' + (on ? ' on' : '');
    l.textContent = label; b.appendChild(sw); b.appendChild(l);
    b.addEventListener('click', function () { window.Sound.click(); fn(); });
    return b;
  }
  function mkSwatch(cls, text, vars) {
    var s = document.createElement('span');
    s.className = 'swatch ' + cls;
    if (text) s.textContent = text;
    Object.keys(vars || {}).forEach(function (k) { s.style.setProperty(k, vars[k]); });
    return s;
  }
  const halls={
    palace:['القصر الملكي','Royal Palace','أساسي','Classic','#eed7a1'],
    ice:['قصر الجليد','Ice Palace','نادر','Rare','#6cdfff'],
    cloud:['قصر السحاب','Cloud Palace','ملحمي','Epic','#ed9aff'],
    babylon:['حدائق بابل','Gardens of Babylon','أسطوري','Legendary','#ffbe41']
  };
  const localText=(ar,en)=>prefs.lang==='en'?en:ar;
  const palaceArt=id=>'/assets/king/'+id+'.webp';
  const shopUI={wallet:null,prices:{},busy:false,ready:false};
  const selectionKey=()=>ST.tab==='board'?'theme':ST.tab;
  const royalSlot=()=>ST.tab==='board'?'board':ST.tab==='frame'?'frame':ST.tab==='dice'?'memory-card':null;
  const activeRoyal=()=>shopUI.royalInventory?.equipped?.[royalSlot()];
  const equipped=()=>activeRoyal()||(ST.tab==='palace'?shopUI.wallet?.equipped||'palace':profile.style[selectionKey()]);
  const treasure=$('#modal-rewards'),claim=$('#chest-claim');
  const sections=[...treasure.querySelectorAll('[data-panel]')];
  const rewardLink=$('#k-home [data-open=btn-rewards]');
  let gift,resetAt,collecting=false,chestTimer,claimError='';
  function panel(active){
    sections.forEach(button=>{
      const selected=button===active;
      button.setAttribute('aria-pressed',String(selected));
      $('#'+button.dataset.panel).hidden=!selected;
    });
    $('.rewards-sheet').scrollTop=0;
  }
  sections.forEach(button=>button.onclick=()=>{panel(button);updateClock()});
  function updateClock(){
    clearTimeout(chestTimer);
    if(!gift||!shopUI.ready||!socket.connected)return;
    const left=Math.ceil((resetAt-performance.now())/1000);
    if(left<=0){
      gift=null;drawChest();walletRead();return;
    }
    const show=gift.claimed&&!treasure.hidden&&!$('#treasure').hidden;
    if(show){
      const time=[Math.floor(left/3600),Math.floor(left/60)%60,left%60].map(n=>String(n).padStart(2,'0')).join(':');
      claim.textContent=localText('الصندوق التالي ','Next chest ')+'⁦'+time+'⁩';
    }
    chestTimer=setTimeout(updateClock,show?1000:left*1000);
  }
  function drawChest(){
    const ready=shopUI.ready&&gift&&socket.connected;
    rewardLink.classList.toggle('gift-ready',!!ready&&!gift.claimed);
    claim.disabled=collecting||!socket.connected||!!(ready&&gift.claimed);
    claim.textContent=collecting?'…':localText('تحديث المحفظة','Refresh wallet');
    $('#chest-note').textContent=claimError;
    if(!ready){
      $('#chest-title').textContent=localText('بانتظار الاتصال','Waiting for connection');
      clearTimeout(chestTimer);return;
    }
    const {claimed,index,rewards,earned,limit}=gift;
    const currency=gift.currency==='gold'?' 🪙':' 💎';
    $('#chest-art').src=palaceArt(claimed?'open':'closed');
    $('#chest-title').textContent=localText('اليوم ','Day ')+(index+1)+' · '+localText('رصيدك ','Balance ')+(gift.currency==='gold'?(shopUI.wallet.gold||0):shopUI.wallet.gems)+currency;
    $('#chest-week').replaceChildren(...rewards.map((value,i)=>{
      const item=document.createElement('span'),num=document.createElement('b');
      item.className=i===index?'today':'';
      item.textContent=i<index||i===index&&claimed?'✓':localText('يوم ','Day ')+(i+1);
      num.textContent='+'+value;item.append(num);return item;
    }));
    if(!claimed&&!collecting)claim.textContent=localText('افتح الصندوق','Open chest')+'  ·  '+rewards[index]+currency;
    if(!claimError)$('#chest-note').textContent=claimed?localText('استلمت '+rewards[index]+currency+' اليوم','Collected '+rewards[index]+currency+' today'):localText('إذا فاتك يوم، تكمل من نفس المكان','Miss a day? Your progress stays.');
    $('.match-income span').textContent=gift.currency==='gold'?localText('ذهب مباريات اليوم','Today’s match gold'):localText('جواهر مباريات اليوم','Today’s match gems');
    $('.match-income b').textContent=earned+' / '+limit;
    $('#match-progress').max=limit;$('#match-progress').value=earned;
    $('#match-progress').setAttribute('aria-label',$('.match-income span').textContent);
    updateClock();
  }
  $('#btn-rewards').addEventListener('click',()=>{
    sections[0].textContent=localText('الكنز اليومي','Daily chest');
    sections[1].textContent=localText('المهام','Quests');
    sections[2].textContent=localText('الإنجازات','Achievements');
    panel(sections[0]);claimError='';drawChest();
    if(socket.connected)walletRead();
  });
  claim.onclick=async()=>{
    if(collecting||claim.disabled)return;
    collecting=true;claimError='';drawChest();
    try{
      const op=gift&&shopUI.ready?'daily':'read';
      const res=await request('shop:action',{op},{noLoader:true});
      if(res.wallet)acceptWallet(res);
      if(res.ok&&op==='daily'&&!matchMedia('(prefers-reduced-motion: reduce)').matches)
        $('#chest-art').animate([{transform:'scale(.78)',filter:'brightness(2)'},{transform:'scale(1.08)'},{transform:'scale(1)'}],{duration:560});
      if(!res.ok&&res.error!=='CLAIMED')claimError=localText('تعذّر التأكيد، حاول مجدداً','Could not confirm. Try again.');
    }finally{collecting=false;drawChest()}
  };
  const goalLabels={
    daily:['تحديات اليوم','Daily challenges'],weekly:['تحديات الأسبوع','Weekly challenges'],career:['إنجازات دائمة','Lifetime achievements'],
    memory:['حركات الذاكرة الصحيحة','Correct memory moves'],complete:['إكمال المهمات اليومية','Complete daily challenges'],games:['إكمال المباريات','Complete matches'],captures:['أسر الفرسان','Capture riders'],wins:['الفوز بالمباريات','Win matches'],
    powers:['استخدام قدرات البتل','Use Battle powers'],together:['العب مع لاعب آخر','Play with another player'],streak:['انتصارات متتالية','Consecutive wins']
  };
  let claimingGoal=false;
  let seasonBusy=false,seasonExpanded=false;
  function drawSeason(tasks,s){
    if(!s)return;
    const el=(tag,label)=>{
      const node=document.createElement(tag);
      if(label!=null)node.textContent=label;
      return node;
    };
    const panel=el('details');
    panel.style.cssText='background:linear-gradient(135deg,#481727,#181323);border:1px solid #be9459;color:#ffe7b3;border-radius:14px;padding:12px;margin:8px 0;box-sizing:border-box;width:100%';
    const available=s.rewards.filter(r=>r.unlocked&&!r.claimed).length;
    const title=el('summary','♛ Royal Pass · '+localText('مملكة التنين','Dragon Kingdom')+' · '+s.level+'/'+s.maxLevel);
    title.style.cssText='cursor:pointer;font-weight:bold;line-height:1.7';
    const bar=el('progress');
    bar.max=s.maxLevel*s.xpPerLevel;bar.value=s.xp;
    bar.style.cssText='width:100%;accent-color:#e9b96d;display:block;margin:8px 0';
    bar.setAttribute('aria-label',localText('خبرة الموسم','Season XP'));
    const status=s.active?localText('جاهز للاستلام ','Ready to claim ')+available:
      s.remainingMs?localText('لم يبدأ الموسم','Upcoming'):localText('انتهى الموسم','Season ended');
    title.append(bar,el('small',s.xp+' XP · '+status));
    panel.append(title);
    panel.open=seasonExpanded;
    panel.ontoggle=()=>{if(panel.isConnected)seasonExpanded=panel.open};
    panel.append(el('p',localText('المسار المجاني · استلم مهمات اليوم لتحصل على 100 XP لكل مهمة والأسبوع على 250 XP لكل مهمة','Free track · Claim 100 XP per daily mission and 250 XP per weekly mission')));
    const notice=el('small');
    notice.setAttribute('role','status');panel.append(notice);
    for(const r of s.rewards){
      const row=el('div');row.className='royal-goal';
      const b=el('button',r.claimed?localText('✓ استلمت','✓ Claimed'):r.unlocked&&s.active?localText('استلم','Claim'):localText('مغلق','Locked'));
      b.type='button';b.disabled=r.claimed||!r.unlocked||!s.active;
      b.onclick=async()=>{
        if(seasonBusy)return;
        seasonBusy=true;seasonExpanded=true;b.disabled=true;
        try{
          const result=await request('shop:action',{op:'royal-season-claim',id:r.id},{noLoader:true});
          if(result.wallet)acceptWallet(result);
          if(!result.ok)throw Error();
        }catch{
          b.disabled=false;toast(localText('تعذّر الاستلام، حدّث المكافآت','Could not claim. Refresh rewards'));
        }finally{seasonBusy=false}
      };
      row.append(el('span',localText('مستوى ','Level ')+r.level+' · '+r.amount+(r.currency==='gold'?' 🪙':' 💎')),b);
      panel.append(row);
    }
    tasks.append(panel);
  }
  function drawGoals(goals,season){
    const tasks=$('#goal-tasks'),medals=$('#goal-medals');
    tasks.replaceChildren();medals.replaceChildren();
    drawSeason(tasks,season);
    for(const period of ['daily','weekly','career']){
      const box=period==='career'?medals:tasks;
      const heading=document.createElement('h4');
      heading.textContent=localText(...goalLabels[period]);box.append(heading);
      const entries=goals.filter(g=>g.period===period);
      const ready=entries.filter(g=>!g.claimed&&g.count>=g.target).length;
      if(ready)heading.textContent+=localText(' · جاهز للاستلام ',' · Ready to claim ')+ready;
      if(entries[0]?.endsAt){
        const reset=document.createElement('small');
        reset.textContent=localText('التجديد ','Resets ')+new Date(entries[0].endsAt).toLocaleString(prefs.lang==='en'?'en':'ar-IQ',{weekday:'short',hour:'numeric',minute:'2-digit'});
        box.append(reset);
      }
      for(const goal of entries){
        const row=document.createElement('div'),label=document.createElement('span'),button=document.createElement('button');
        row.className='royal-goal';
        label.textContent=localText(...(goalLabels[goal.metric]||[goal.metric,goal.metric]))+' · ⁦'+goal.count+'/'+goal.target+'⁩';
        const progress=document.createElement('progress');
        progress.max=goal.target;progress.value=goal.count;
        progress.setAttribute('aria-label',label.textContent);
        progress.style.cssText='display:block;width:100%;height:7px;margin-top:5px;accent-color:#e7b35d';
        label.append(progress);
        const eligible=goal.count>=goal.target&&!goal.claimed;
        button.disabled=!eligible;
        button.textContent=goal.claimed?localText('✓ استلمت','✓ Claimed'):(eligible?localText('استلم ','Claim '):'')+(goal.reward??goal.gems)+(goal.currency==='gold'?' 🪙':' 💎');
        button.onclick=async()=>{
          if(claimingGoal)return;
          claimingGoal=true;button.disabled=true;button.textContent='…';
          try{
            const res=await request('shop:action',{op:'mission',id:goal.id},{noLoader:true});
            if(res.wallet)acceptWallet(res);
            else {button.disabled=false;button.textContent=localText('حاول مجدداً','Retry')}
          }finally{claimingGoal=false}
        };
        row.append(label,button);box.append(row);
      }
    }
  }
  const walletLog=(()=>{
    const el=(tag,label='',css='')=>{
      const n=document.createElement(tag);
      n.textContent=label;n.style.cssText=css;return n;
    };
    const button=(label,fn)=>{
      const b=el('button',label,'background:linear-gradient(#623a30,#391a22);border:1px solid #be9459;color:#ffe7b3;font:700 14px system-ui;padding:9px 14px;border-radius:12px;cursor:pointer');
      b.type='button';b.onclick=fn;return b;
    };
    const names={
      'daily-login':['الدخول اليومي','Daily login'],'classic-login':['الدخول اليومي','Daily login'],
      'daily-mission':['مهمة يومية','Daily mission'],'weekly-mission':['مهمة أسبوعية','Weekly mission'],
      achievement:['إنجاز دائم','Lifetime achievement'],'classic-mission':['مهمة','Mission'],match:['مباراة','Match'],
      'classic-match-gold':['ذهب المباراة','Match gold'],'classic-match-gems':['جواهر المباراة','Match gems'],
      'season-gold':['ذهب الموسم','Season gold'],'season-gems':['جواهر الموسم','Season gems'],
      'store-gold':['شراء','Purchase'],'store-gems':['شراء','Purchase'],developer:['منحة','Grant']
    };
    const dialog=el('dialog','','width:min(92vw,440px);max-height:84dvh;box-sizing:border-box;padding:16px;border-radius:20px;border:1px solid #c3995d;background:linear-gradient(145deg,#481727,#171222 55%);color:#ffe7bc;font:15px/1.6 system-ui;box-shadow:0 15px 80px #000b;overflow:auto;overscroll-behavior:contain');
    const head=el('div','','display:flex;align-items:center;justify-content:space-between;gap:8px');
    const title=el('strong'),balance=el('div','','font-weight:bold;padding:12px 0;color:#ffdc80');
    const close=button('×',()=>dialog.close()),list=el('div'),note=el('p'),more=button('',()=>load(next));
    note.setAttribute('role','status');
    head.append(title,close);dialog.append(head,balance,list,note,more);document.body.append(dialog);
    let next=null,epoch=0,revision=-1;
    function clear(){
      epoch++;revision=-1;next=null;list.replaceChildren();balance.textContent='';note.textContent='';more.hidden=true;
    }
    dialog.onclose=clear;
    socket.on('disconnect',()=>{if(dialog.open)dialog.close();clear()});
    async function load(before=null){
      const seq=++epoch;
      more.hidden=true;note.textContent=localText('جارٍ التحميل…','Loading…');
      const r=await request('shop:action',{op:'history',before},{noLoader:true});
      if(seq!==epoch||!dialog.open)return;
      if(!r.ok||!Array.isArray(r.rows)){
        note.textContent=localText('تعذر تحميل السجل','History unavailable');
        more.textContent=localText('إعادة المحاولة','Retry');more.hidden=false;return;
      }
      if(before!==null&&revision!==r.revision)return load();
      if(before===null)list.replaceChildren();
      revision=r.revision;
      balance.textContent='🪙 '+r.gold+'  ·  💎 '+r.gems;
      for(const entry of r.rows){
        const unit=entry.currency==='gold'?' 🪙':' 💎';
        const row=el('div','','border-top:1px solid #ffc77744;padding:10px 0');
        const line=el('div','','display:flex;justify-content:space-between;gap:8px;overflow-wrap:anywhere');
        const label=localText(...(names[entry.reason]||['معاملة','Transaction']));
        const amount=el('bdi',(entry.delta>0?'+':'')+entry.delta+unit,'direction:ltr;white-space:nowrap;color:'+(entry.delta>0?'#97e9be':'#ffb5a1'));
        line.append(el('span',label+(entry.item?' · '+entry.item:'')),amount);
        const date=new Date(entry.createdAt).toLocaleString(prefs.lang==='en'?'en':'ar-IQ',{dateStyle:'short',timeStyle:'short'});
        row.append(line,el('small',date+' · '+localText('الرصيد ','Balance ')+entry.after+unit,'color:#d8bca7'));
        list.append(row);
      }
      next=r.next;more.hidden=next===null;more.textContent=localText('عرض الأقدم','Older transactions');
      note.textContent=list.childElementCount?'':localText('لا توجد معاملات مسجلة بعد','No transactions recorded yet');
    }
    const open=button('',()=>{
      clear();dialog.dir=prefs.lang==='en'?'ltr':'rtl';
      title.textContent=open.textContent;dialog.setAttribute('aria-label',title.textContent);
      close.setAttribute('aria-label',localText('إغلاق','Close'));
      dialog.showModal();dialog.scrollTop=0;load();
    });
    $('#match-progress').after(open);
    const translate=()=>{open.textContent=localText('المحفظة وسجل المعاملات','Wallet & history')};
    translate();$('#btn-rewards').addEventListener('click',translate);
    return rev=>{if(dialog.open&&rev>revision)load()};
  })();
  function acceptWallet(res){
    if(!res.wallet||res.wallet.revision<(shopUI.wallet?.revision||0))return;
    const w=shopUI.wallet=res.wallet;
    walletLog(w.revision);
    if(w.identity&&profile.name!==w.identity.name){
      profile.name=w.identity.name;
      save('ludo.profile',profile);
    }
    syncProfileUI();
    RoyalMemory.profile(w);
    shopUI.prices=res.prices;shopUI.ready=true;
    shopUI.royalCatalog=Array.isArray(res.royalCatalog)?res.royalCatalog:[];
    shopUI.royalInventory=res.royalInventory||null;
    RoyalMemory.inventory?.(shopUI.royalInventory);
    $$('[data-avatar-view]').forEach(node=>{
      const frame=shopUI.royalInventory?.equipped?.frame;
      if(frame)node.dataset.royalFrame=frame;
      else delete node.dataset.royalFrame;
    });
    drawGoals(res.goals||[],res.royalSeason);
    gift=res.daily;
    if(gift)resetAt=performance.now()+gift.remaining;
    drawChest();
    window.PalaceWallet.balance=w.gems;
    window.PalaceWallet.gold=w.gold||0;
    window.PalaceWallet.xp=w.xp||0;
    window.dispatchEvent(new Event('party-wallet'));
    if(res.award){
      const award=res.award;
      const label=award.gold?'+'+award.gold+' 🪙 · +'+award.xp+' XP':localText('بلغت حد مكافآت اليوم','Daily reward limit reached');
      if(S.room?.winner&&!S.room.local){
        S.room.onlineAward=label;
        const chip=$('#res-prize .online-award');
        if(chip)chip.textContent=label;
      }
      toast(label,'good');
    }
    if($('#hudCoins'))$('#hudCoins').textContent=String(w.gold||0);
    window.PalaceWallet.cloud=res.cloud;
    window.PalaceWallet.persistent=res.persistent;
    $('#k-backup').hidden=!res.persistent;
    if ($('#hudGems')) $('#hudGems').textContent=w.gems;
    $('#k-gems').textContent='💎 '+w.gems;
    $('#king').style.setProperty('--palace-art','url('+palaceArt(w.equipped)+')');
    if(S.screen==='style')renderStyle();
  }
  async function walletRead(){
    const res=await request('shop:action',{op:'read'},{noLoader:true});
    if(res.ok)acceptWallet(res);
    else if(S.screen==='style'&&ST.tab==='palace')$('#store-notice').textContent=localText('تعذّر تحميل المحفظة. اضغط تحديث المحفظة','Wallet unavailable. Tap to retry.');
  }
  socket.on('disconnect',()=>{shopUI.ready=false;drawChest();if(S.screen==='style')renderStyle()});
  
  const royalNames={'four-kingdoms':['جزيرة الممالك الأربع','Four Kingdoms Island'],'dragon-board':['مملكة التنين','Dragon Kingdom'],'dragon-frame':['إطار التنين','Dragon Frame'],'royal-gold-frame':['الإطار الذهبي','Royal Gold Frame'],'dragon-card':['بطاقة مملكة التنين','Dragon Kingdom'],'royal-crimson-card':['القرمزي الملكي','Royal Crimson']};
  const royalItem=id=>shopUI.royalCatalog?.find(x=>x.id===id&&x.assetReady&&x.category===royalSlot()&&royalNames[id]);
  const hasRoyal=id=>shopUI.royalInventory?.owned.some(x=>x.id===id);
  const priceTag=item=>item.price===0?localText('مجانية','Free'):item.price+(item.currency==='gold'?' 🪙':' 💎');
  async function royalAction(op,id){
    if(shopUI.busy||!shopUI.ready)return;
    const tab=ST.tab;
    shopUI.busy=true;refreshOffer();
    const res=await request('shop:action',{op,id:op==='royal-unequip'?royalSlot():id},{noLoader:true});
    shopUI.busy=false;
    if(res.wallet)acceptWallet(res);
    if(!res.ok){
      toast(res.error==='FUNDS'?localText('الرصيد غير كافٍ','Insufficient balance'):localText('راجع المحفظة قبل المحاولة مجدداً','Check your wallet before retrying'));
      await walletRead();return;
    }
    if(op==='royal-buy'){toast(localText('تم الشراء، يمكنك تجهيز المقتنى','Purchased. Ready to equip'),'good');return}
    if(op==='royal-unequip')setStyle(tab==='board'?'theme':tab,id);
    if(S.screen==='style'&&ST.tab===tab&&ST.choice===id){renderStyle();startPreview()}
  }
  function confirmRoyal(item){
    const dialog=$('#purchase'),balance=shopUI.wallet[item.currency]||0;
    if(balance<item.price)return;
    dialog.querySelector('h3').textContent=localText(...royalNames[item.id]);
    dialog.querySelector('p').textContent=priceTag(item)+' · '+localText('الرصيد بعد الشراء ','Remaining balance ')+priceTag({...item,price:balance-item.price});
    dialog.querySelector('small').textContent=localText('مقتنى تجميلي فقط','Cosmetic only');
    const cancel=$('#cancel-purchase'),confirm=$('#confirm-purchase');
    cancel.textContent=localText('إلغاء','Cancel');cancel.onclick=()=>dialog.close();
    confirm.textContent=localText('تأكيد الشراء','Confirm purchase');
    confirm.onclick=()=>{
      dialog.close();
      const current=royalItem(item.id);
      if(current&&current.price===item.price&&current.currency===item.currency&&!hasRoyal(item.id))
        royalAction('royal-buy',item.id);
    };
    dialog.showModal();cancel.focus();
  }
  function refreshOffer(){
    const apply=$('#btn-style-apply'),note=$('#store-notice'),id=ST.choice;
    const isHall=ST.tab==='palace',owned=shopUI.wallet?.owned.includes(id),price=shopUI.prices[id];
    const itemName=$('#style-options .opt.on')?.title||'';
    $('#product-name').textContent=itemName;
    apply.disabled=shopUI.busy||id===equipped();
    if(royalSlot()&&royalNames[id]){
      const item=royalItem(id),owned=hasRoyal(id);
      const short=item?item.price-(shopUI.wallet[item.currency]||0):0;
      apply.disabled=shopUI.busy||id===equipped()||!shopUI.ready||!item||(!owned&&short>0);
      note.textContent=!item?localText('غير متاحة','Unavailable'):!owned&&short>0?localText('ينقصك ','You need ')+priceTag({...item,price:short}):'';
      apply.textContent=!item?'—':id===equipped()?localText('مجهّزة','Equipped'):owned||item.price===0?localText('تجهيز','Equip'):localText('شراء ','Buy ')+priceTag(item);
      return;
    }
    if(!isHall){
      note.textContent='';
      apply.textContent=id===equipped()?localText('مجهّز','Equipped'):localText('تجهيز','Equip');
      return;
    }
    note.textContent=localText('الفوز +5 💎 · الخسارة +2 💎 · الحد اليومي 30','Win +5 💎 · Loss +2 💎 · Daily limit 30');
    if(!shopUI.ready){
      apply.textContent=localText('تحديث المحفظة','Refresh wallet');return;
    }
    if(owned)apply.textContent=id===equipped()?localText('مجهّز · رجوع','Equipped · Back'):localText('تجهيز القصر','Equip palace');
    else if(shopUI.wallet.gems<price){
      apply.disabled=true;apply.textContent=localText('ينقصك ','Need ')+(price-shopUI.wallet.gems)+' 💎';
    }else apply.textContent=localText('شراء مقابل ','Buy for ')+price+' 💎';
  }
  async function commitHall(op,id){
    if(shopUI.busy)return;
    shopUI.busy=true;refreshOffer();
    const res=await request('shop:action',{op,id},{noLoader:true});
    shopUI.busy=false;
    if(res.wallet)acceptWallet(res);
    if(S.screen!=='style'||ST.tab!=='palace'||ST.choice!==id)return;
    refreshOffer();
    if(!res.ok){
      $('#store-notice').textContent=res.error==='OWNED'?localText('القصر ضمن مقتنياتك','Already owned'):localText('لم نتأكد من العملية. حدّث المحفظة.','Check your wallet and try again.');
      walletRead();return;
    }
    if(op==='equip')closeStyle();
    else $('#store-notice').textContent=localText('تم الشراء! يمكنك الآن تجهيز القصر','Purchased! Ready to equip.');
  }
  function applyOffer(){
    if(shopUI.busy)return;
    const id=ST.choice;
    if(royalSlot()){
      if(royalNames[id]){
        const item=royalItem(id);
        if(!item||!shopUI.ready)return;
        if(id===equipped())return closeStyle();
        return hasRoyal(id)||item.price===0?royalAction('royal-equip',id):confirmRoyal(item);
      }
      if(activeRoyal())return royalAction('royal-unequip',id);
    }
    if(ST.tab!=='palace'){if(ST.tab!=='stable')setStyle(selectionKey(),id);return}
    if(!shopUI.ready)return walletRead();
    if(id===equipped())return closeStyle();
    if(shopUI.wallet.owned.includes(id))return commitHall('equip',id);
    const dialog=$('#purchase'),price=shopUI.prices[id],balance=shopUI.wallet.gems;
    dialog.querySelector('h3').textContent=localText('تأكيد الشراء','Confirm purchase');
    dialog.querySelector('p').textContent=localText(...halls[id])+' · '+price+' 💎\n'+localText('الرصيد بعد الشراء ','Remaining balance ')+(balance-price)+' 💎';
    dialog.querySelector('small').textContent=localText('خلفية للقائمة فقط · مرتبطة بهذا المتصفح وغير متزامنة سحابياً','Menu background · This browser only');
    $('#cancel-purchase').textContent=localText('إلغاء','Cancel');
    $('#confirm-purchase').textContent=localText('تأكيد الشراء','Confirm purchase');
    $('#cancel-purchase').onclick=()=>dialog.close();
    $('#confirm-purchase').onclick=()=>{dialog.close();commitHall('buy',id)};
    dialog.showModal();$('#cancel-purchase').focus();
  }
  function mapArt(id){
    const i=CAT.THEMES.indexOf(id),tile=document.createElement('span');
    tile.className='realm-art';
    
    if(id==='four-kingdoms'){
      tile.style.background='url(/assets/royal-economy/four-kingdoms-preview.webp) center/contain no-repeat';
      tile.setAttribute('aria-label',localText(...royalNames[id]));tile.setAttribute('role','img');
      return tile;
    }
    if(id==='dragon-board'){
      tile.style.background='url(/assets/royal-economy/dragon-board.webp) center/100% 100% no-repeat';
      tile.setAttribute('aria-label',localText(...royalNames[id]));tile.setAttribute('role','img');
      return tile;
    }
    if(id==='classic')tile.classList.add('throne-art');
    tile.style.backgroundPosition=(20*i)+'% 50%';
    tile.setAttribute('aria-label',T('t.'+id));tile.setAttribute('role','img');
    return tile;
  }
  function renderStyle(){
    if(!ST.choice)ST.choice=equipped();
    const selected=ST.choice,key=selectionKey();
    const screen=$('#screen-style');
    screen.dataset.collection=key;
    screen.classList.toggle('shop-halls',key==='palace');
    $('#style-tabs [data-tab=stable] span').textContent=localText('الإسطبل','Stable');
    $('#style-tabs [data-tab=board] span').textContent=localText('اللوحات','Boards');
    $('#style-tabs [data-tab=frame] span').textContent=localText('الإطارات','Frames');
    $('#style-tabs [data-tab=dice] span').textContent=localText('البطاقات','Cards');
    $$('#style-tabs button[data-tab]').forEach(b=>{
      const on=b.dataset.tab===ST.tab;
      b.classList.toggle('on',on);b.setAttribute('aria-pressed',String(on));
    });
    $('#store-coins').textContent=shopUI.royalCatalog?.length?(shopUI.wallet.gold??0):window.Menu.coinsOf(profile);
    $('#store-gems').textContent=shopUI.wallet?.gems??'—';
    if(key==='stable')return;
    const box=$('#style-options'),grid=document.createElement('div');
    grid.className='opt-grid';box.replaceChildren(grid);
    const choose=id=>{
      ST.choice=id;
      for(const b of grid.children){
        b.classList.toggle('on',b.dataset.item===id);
        b.setAttribute('aria-pressed',String(b.dataset.item===id));
      }
      grid.querySelector('.on')?.scrollIntoView({block:'nearest',inline:'center',behavior:'smooth'});
      startPreview();refreshOffer();
    };
    function card(id,label,sw,caption){
      const b=optCard(label,sw,id===selected,()=>choose(id));
      if(key!=='palace'&&key!=='dice')decorate(b,id);
      b.title=label;b.setAttribute('aria-label',label);b.dataset.item=id;b.setAttribute('aria-pressed',String(id===selected));
      const status=document.createElement('small');
      status.textContent=id===equipped()?localText('✓ مجهّز','✓ Equipped'):caption||localText('مملوك','Owned');
      status.classList.add('market-ownership');
      b.classList.add('market-product');
      const tag=document.createElement('span');
      tag.className='market-edition';
      tag.textContent=localText('المجموعة الأصلية','Original collection');
      b.append(tag,status);grid.append(b);
    }
    if(key==='palace'){
      for(const [id,info] of Object.entries(halls)){
        const sw=mkSwatch('hall-art','',{'--art':'url('+palaceArt(id)+')'});
        const owned=shopUI.wallet?.owned.includes(id);
        card(id,localText(...info),sw,owned?'':shopUI.ready?shopUI.prices[id]+' 💎':'…');
        grid.lastChild.style.setProperty('--rare',info[4]);
      }
    }else if(key==='theme'){
      CAT.THEMES.forEach(id=>card(id,T('t.'+id),mapArt(id)));
    }else if(key==='frame'){
      const seasonal=Object.values(CAT.SEASONAL_FRAMES||{});
      CAT.FRAMES.filter(id=>!seasonal.includes(id)||id===CAT.seasonalFrame(new Date())||id===equipped()).forEach(id=>card(id,T('frame.'+id),exhibit('frame',id)));
    }else RoyalMemory.backs.forEach(id=>card(id,localText(...RoyalMemory.styles[id]),RoyalMemory.card(id)));
    
if(royalSlot()&&RoyalMemory.inventory){
      for(const item of shopUI.royalCatalog||[]){
        if(!royalItem(item.id))continue;
        card(item.id,localText(...royalNames[item.id]),key==='theme'?mapArt(item.id):key==='frame'?exhibit('frame',item.id):RoyalMemory.card(item.id),hasRoyal(item.id)?localText('مملوكة','Owned'):priceTag(item));
        grid.lastChild.querySelector('.market-edition').textContent=item.rarity==='legendary'?localText('أسطورية','Legendary'):item.rarity==='rare'?localText('نادرة','Rare'):localText('ملكية','Royal');
      }
    }
    refreshOffer();
    grid.querySelector('.on')?.scrollIntoView({block:'nearest',inline:'center'});
  }
  function setStyle(key, val) {
    if (profile.style[key] === val) return;
    profile.style[key] = val;
    save('ludo.profile', profile);
    renderStyle();
    schedulePreview();
    if(key==='frame')$$('[data-avatar-view]').forEach(n=>decorate(n,val));
    if (key === 'theme') {
      S.boardTheme = val;
      if (S.board && S.board.setTheme) S.board.setTheme(val);
    } else {
      syncSkin();
      if (key === 'dice') applyDiceSkin(profile.style.dice);
    }
  }
  function stopPreview() {
    clearTimeout(ST.timer);
    ST.mountToken=null;
    if (!ST.preview) return;
    if (ST.preview.dispose) ST.preview.dispose();
    else if (ST.preview.svg) ST.preview.svg.innerHTML = '';
    ST.preview = null;
  }
  async function showHorses(){
    const token=ST.mountToken={};
    const body=$('#screen-style .store-body');
    const message=document.createElement('button');
    message.className='mount-progress';message.disabled=true;
    message.textContent=localText('جارٍ التحميل…','Loading…');
    body.append(message);
    ST.preview={dispose:()=>message.remove()};
    try{
      const {openStable}=await import('./stable.js?stable=17');
      if(ST.mountToken!==token)return;
      message.remove();
      ST.preview=openStable(window.CrownixStable,body);
    }catch(error){
      if(ST.mountToken!==token)return;
      body.querySelector('#cx-stable')?.remove();
      body.append(message);message.disabled=false;
      message.textContent=localText('إعادة المحاولة','Retry');message.onclick=startPreview;
      console.warn('Stable preview',error);
    }
  }
  function startPreview() {
    stopPreview();
    var fb = $('#style-fallback'), host = $('#style-preview');
    if (!host || S.screen !== 'style') { if (fb) fb.hidden = true; return; }
    if(ST.tab==='stable'){host.replaceChildren();showHorses();return}
    decorate(host,ST.choice);
    if(ST.tab==='board'){host.replaceChildren(mapArt(ST.choice));return}
    if(ST.tab==='dice')delete host.dataset.flag;
    if(ST.tab==='palace'){
      const info=halls[ST.choice],image=document.createElement('img'),badge=document.createElement('b');
      image.src=palaceArt(ST.choice);image.alt=localText(...info);
      badge.textContent=image.alt+'  ·  '+localText(info[2],info[3]);badge.style.color=info[4];
      host.replaceChildren(image,badge);return;
    }
    if(ST.tab==='dice'){host.replaceChildren(RoyalMemory.card(ST.choice));return}
    if (ST.tab === 'frame') {
      displayPiece(host,ST.tab,ST.choice);return;
    }
    var sk = { pawn: profile.style.pawn, finish: profile.style.finish, frame: profile.style.frame };
    var skins = { red: sk, green: sk, yellow: sk, blue: sk };
    try {
      host.innerHTML = '<div class="style-board-frame"><svg viewBox="0 0 150 150" aria-hidden="true"></svg></div>';
      var b = new window.Board(host.querySelector('svg'), skins, { theme: ST.choice });
      if (b.draw) b.draw();
      b.update(DEMO_SNAP, true);
      b.setTurn('red');
      ST.preview = b;
      if (fb) fb.hidden = true;
    } catch (e) { ST.preview = null; if (fb) fb.hidden = false; }
  }
  function schedulePreview() { clearTimeout(ST.timer); ST.timer = setTimeout(startPreview, 140); }
  function openStyle(from, tab) {
    ST.from = from;
    // Pawn pieces are switched off: the store offers boards, dice and frames, so a
    // stale 'pawn' request opens the board tab instead of an empty sheet.
    if (tab && ['stable','board', 'dice', 'frame'].indexOf(tab) >= 0) ST.tab = tab;
    if (ST.tab === 'pawn' || ST.tab === 'palace') ST.tab = 'board';
    ST.choice=equipped();
    show('style');
    renderStyle();
    startPreview();
  }
  function closeStyle() {
    stopPreview();
    if (ST.from === 'lobby' && S.room && S.me && S.room.phase === 'lobby') { show('lobby'); renderLobby(); }
    else if (ST.from === 'game' && S.room && S.me) { show('game'); renderGame(S.room, true); }
    else show('menu');
  }

  /* ---------- settings ---------- */
  function syncSettingsUI() {
    ['#btn-sound img.ic', '#btn-g-sound img.ic'].forEach(function (s) { var el = $(s); if (el) el.setAttribute('src', '/assets/icons/with/' + (prefs.sfx ? 'speaker_high_volume' : 'muted_speaker') + '.svg'); });
    $('#tg-sfx').setAttribute('aria-checked', String(prefs.sfx));
    $('#tg-music').setAttribute('aria-checked', String(prefs.ambience));
    $('#tg-auto').setAttribute('aria-checked', String(prefs.autoMove));
    $('#tg-rot').setAttribute('aria-checked', String(prefs.rotate));
    $('#tg-feed').setAttribute('aria-checked', String(prefs.feed));
    $('#dev-grant').hidden=!(profile.dev||profile.admin);
    $('#tg-dev').setAttribute('aria-checked', String(!!(profile.dev || profile.admin)));
    var delBtn = $('#btn-data-delete');
    if (delBtn && !deleteArmed) { delBtn.textContent = T('dataDelete'); delBtn.classList.add('secondary'); delBtn.classList.remove('danger'); }
    $('#lang-ar').classList.toggle('on', prefs.lang === 'ar');
    $('#lang-en').classList.toggle('on', prefs.lang === 'en');
    $('#lang-ar').setAttribute('aria-pressed', String(prefs.lang === 'ar'));
    $('#lang-en').setAttribute('aria-pressed', String(prefs.lang === 'en'));
  }
  function applyLang() {
    window.I18N.setLang(prefs.lang);
    syncInstallBar();
    syncSettingsUI(); renderMenuStats(); buildEmojiPanel();
    if (window.Menu) window.Menu.refresh();
    if (S.screen === 'style') renderStyle();
    if (chatOpen()) renderChat();
    renderCreateColors(); renderJoinColors();
    if ($('#inp-code').value.trim().length === 5) peekCode();
    if (S.room && S.me) {
      if (S.screen === 'lobby') renderLobby();
      if (S.screen === 'game') { renderChips(S.room); renderControls(); }
    }
  }
  function togglePref(key, after) {
    prefs[key] = !prefs[key]; save('ludo.prefs', prefs); syncSettingsUI();
    if (after) after();
    window.Sound.click();
  }
  function toggleSfx() { togglePref('sfx', function () { window.Sound.setSfx(prefs.sfx); }); }
  /* Developer profile is a local cosmetic mode: it opens the whole catalog and
     shows a full wallet. It never changes game state or talks to the server. */
  $('#dev-grant').onsubmit=async e=>{
    e.preventDefault();
    const form=e.currentTarget,input=form.querySelector('input'),button=form.querySelector('button'),out=form.querySelector('output');
    if(button.disabled||!(profile.dev||profile.admin))return;
    const id=input.value.trim().toLowerCase();
    input.value='';button.disabled=true;out.textContent='…';
    try{
      const res=await request('shop:action',{op:'developer',id},{noLoader:true});
      if(res.wallet)acceptWallet(res);
      out.textContent=res.ok?localText('تمت إضافة 100,000 جوهرة','100,000 gems credited'):
        res.error==='CLAIMED'?localText('سبق استلام المنحة','Already claimed'):localText('تحقق من الرمز والاتصال','Check code and connection');
    }finally{button.disabled=false}
  };
  function toggleDev() {
    // One effective switch: turning it off also ends a local admin session.
    var on = !(profile.dev || profile.admin);
    profile.dev = on; profile.admin = false;
    save('ludo.profile', profile);
    refreshUnlockUI();
    syncProfileUI();
    if (S.screen === 'style') renderStyle();
    toast(T(on ? 'devOn' : 'devOff'), 'good');
    window.Sound.click();
  }

  /* ---------- hidden local admin panel ----------
     The panel is local-only and cosmetic: it saves ornaments and progress in
     localStorage, but never sends a socket event and never touches game state. */
  function adminRoute() { return /#ludo-admin-2026\b/.test(location.hash); }
  function syncAdminEntry() {
    var btn = $('#btn-admin');
    if (btn) btn.hidden = !adminRoute();
  }
  function fillAdminPickers() {
    var color = $('#member-color'), badge = $('#member-badge'), titles = $('#title-suggestions');
    if (color && !color.options.length) CAT.NAME_COLORS.forEach(function (c) {
      var o = document.createElement('option'); o.value = c; o.textContent = c; color.appendChild(o);
    });
    if (badge && !badge.options.length) {
      var none = document.createElement('option'); none.value = ''; none.textContent = '—'; badge.appendChild(none);
      CAT.NAME_BADGES.forEach(function (b) {
        var o = document.createElement('option'); o.value = b; o.textContent = b; badge.appendChild(o);
      });
    }
    if (titles && !titles.options.length) CAT.NAME_TITLES.forEach(function (x) {
      var o = document.createElement('option'); o.value = x; titles.appendChild(o);
    });
  }
  function fillProgressForm() {
    var max = { games: 99999, wins: 99999, coins: 999999, gems: 99999 };
    Object.keys(max).forEach(function (k) {
      var el = $('#prog-' + k);
      if (!el) return;
      var v = parseInt(profile[k], 10);
      el.value = String(isFinite(v) && v >= 0 ? Math.min(v, max[k]) : 0);
    });
  }
  function clearMemberForm() {
    memberEdit = -1;
    $('#member-name').value = '';
    $('#member-title').value = '';
    $('#member-badge').value = '';
    $('#member-color').value = CAT.NAME_COLORS[0];
  }
  function buildMemberPanel() {
    var list = $('#member-list');
    if (!list) return;
    list.innerHTML = '';
    if (!members.length) {
      var empty = document.createElement('p');
      empty.className = 'member-empty'; empty.textContent = T('membersEmpty');
      list.appendChild(empty);
      return;
    }
    members.forEach(function (m, i) {
      var row = document.createElement('div');
      row.className = 'member-row' + (i === memberEdit ? ' on' : '');
      var tag = document.createElement('span');
      tag.className = 'member-tag';
      tag.style.setProperty('--name-ac', m.color);
      tag.textContent = (m.badge ? m.badge + ' ' : '') + m.name + (m.title ? ' ' + m.title : '');
      var edit = document.createElement('button');
      edit.type = 'button'; edit.textContent = T('memberEdit');
      edit.addEventListener('click', function () {
        memberEdit = i;
        $('#member-name').value = m.name;
        $('#member-title').value = m.title;
        $('#member-badge').value = m.badge;
        $('#member-color').value = m.color;
        buildMemberPanel(); window.Sound.click();
      });
      var del = document.createElement('button');
      del.type = 'button'; del.textContent = T('memberRemove');
      del.addEventListener('click', function () {
        members.splice(i, 1); memberEdit = -1;
        saveMembers(); buildMemberPanel(); refreshNames(); toast(T('memberRemoved'), 'good');
        window.Sound.click();
      });
      row.appendChild(tag); row.appendChild(edit); row.appendChild(del);
      list.appendChild(row);
    });
  }
  function saveMember() {
    var m = cleanMember({
      name: $('#member-name').value, title: $('#member-title').value,
      badge: $('#member-badge').value, color: $('#member-color').value
    });
    if (!m || !m.name) return toast(T('memberName'), 'warn');
    if (memberEdit >= 0 && members[memberEdit]) members[memberEdit] = m;
    else members.push(m);
    members = members.slice(0, 24);
    saveMembers(); clearMemberForm(); buildMemberPanel(); refreshNames();
    toast(T('memberSaved'), 'good'); window.Sound.click();
  }
  function resetMembers() {
    members = []; memberEdit = -1;
    saveMembers(); clearMemberForm(); buildMemberPanel(); refreshNames();
    toast(T('membersReset'), 'good'); window.Sound.click();
  }
  function saveProgressFromPanel() {
    var max = { games: 99999, wins: 99999, coins: 999999, gems: 99999 };
    Object.keys(max).forEach(function (k) {
      var el = $('#prog-' + k), v = el ? parseInt(el.value, 10) : NaN;
      profile[k] = isFinite(v) && v >= 0 ? Math.min(v, max[k]) : (profile[k] || 0);
      if (el) el.value = String(profile[k]);
    });
    save('ludo.profile', profile);
    syncProfileUI(); if (window.Menu) window.Menu.refresh();
    toast(T('progressSaved'), 'good'); window.Sound.click();
  }

  /* One unlock flag for the local shortcuts; gifts stay cosmetic on the wire. */
  function refreshUnlockUI() {
    var on = !!(profile.dev || profile.admin);
    var login = $('#admin-login'), panel = $('#admin-panel'), btn = $('#btn-admin');
    if (login) login.hidden = on;
    if (panel) panel.hidden = !on;
    if (btn) btn.classList.toggle('on', !!profile.admin);
    $$('#btn-gift, #btn-lobby-gift').forEach(function (b) { b.hidden = !on; });
    if (on) { fillAdminPickers(); fillProgressForm(); buildMemberPanel(); }
    if (window.Menu) window.Menu.refresh();
    syncSettingsUI();
  }
  function loginAdmin() {
    var u = ($('#admin-user').value || '').trim().toLowerCase(), c = ($('#admin-code').value || '').trim();
    if (u !== ADMIN.user || c !== ADMIN.code) { toast(T('adminWrong'), 'bad'); return; }
    profile.admin = true; profile.dev = true;
    save('ludo.profile', profile);
    $('#admin-code').value = '';
    refreshUnlockUI();
    toast(T('adminOn'), 'good');
    window.Sound.click();
  }
  function logoutAdmin() {
    profile.admin = false; profile.dev = false;
    save('ludo.profile', profile);
    refreshUnlockUI(); syncAdminEntry();
    toast(T('adminOff'), 'good');
    window.Sound.click();
  }
  function openAdmin() {
    syncAdminEntry(); fillAdminPickers(); fillProgressForm(); buildMemberPanel();
    refreshUnlockUI(); openModal('modal-admin');
  }
  function giftEmoji(id) { var g = CAT.GIFTS.filter(function (x) { return x.id === id; })[0]; return g ? g.emoji : '🎁'; }
  function buildGiftPanel() {
    var targets = $('#gift-targets'), grid = $('#gift-grid'), list = [{ color: null, label: T('chatAll') }];
    if (!targets || !grid) return;
    if (S.room) L.COLORS.forEach(function (c) {
      var p = playerOf(S.room, c);
      if (p && !p.left && c !== (S.me && S.me.color)) list.push({ color: c, label: decoratedText(nameOf(S.room, p)) || c });
    });
    targets.innerHTML = '';
    list.forEach(function (o) {
      var b = document.createElement('button');
      b.type = 'button'; b.className = 'gift-target' + (o.color === giftTo ? ' on' : '');
      b.textContent = o.label; b.setAttribute('aria-pressed', String(o.color === giftTo));
      b.addEventListener('click', function () { giftTo = o.color; buildGiftPanel(); window.Sound.click(); });
      targets.appendChild(b);
    });
    grid.innerHTML = '';
    CAT.GIFTS.forEach(function (g) {
      var b = document.createElement('button');
      b.type = 'button'; b.className = 'gift-opt'; b.textContent = g.emoji;
      b.setAttribute('aria-label', T('gift.' + g.id));
      b.addEventListener('click', function () { sendGift(g.id); });
      grid.appendChild(b);
    });
  }
  function sendGift(id) {
    if (!S.room) { toast(T('giftNeedRoom'), 'warn'); closeModals(); return; }
    request('game:gift', { gift: id, to: giftTo }, { noLoader: true }).then(function (r) {
      if (r.ok) { toast(T('giftSent'), 'good'); closeModals(); }
      else if (r.error !== 'RATE') toast(errText(r.error), 'bad');
    });
  }

  /* ---------- wiring ---------- */
  function wire() {
    document.addEventListener('pointerdown', function once() { window.Sound.unlock(); document.removeEventListener('pointerdown', once); });
    $$('[data-nav]').forEach(function (b) { b.addEventListener('click', function () { window.Sound.click(); show(b.getAttribute('data-nav')); }); });
    $$('[data-close]').forEach(function (b) { b.addEventListener('click', function () { window.Sound.click(); closeModals(); }); });
    $$('.modal').forEach(function (m) { m.addEventListener('pointerdown', function (e) { if (e.target === m) closeModals(); }); });

    $$('#inp-name, .name-input:not(.local-seat-name)').forEach(function (i) {
      i.readOnly=true;
      i.onclick=()=>PlayerCard.edit();
      i.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();PlayerCard.edit()}};
    });
    var grid = $('#avatar-grid');
    grid.classList.add('many');
    AVATARS.forEach(function (a, i) {
      if (i === CAT.BOT_AVATAR) return;
      var b = document.createElement('button'); b.type = 'button'; b.className = 'avatar-opt'; b.textContent = a;
      b.addEventListener('click', function () { if(PlayerCard.own?.photo){closeModals();PlayerCard.edit();return} profile.avatar = i; profile.avatarUrl = null; save('ludo.profile', profile); syncProfileUI(); window.Sound.click(); closeModals(); });
      grid.appendChild(b);
    });
    $$('#btn-avatar-menu, [data-avatar-open]').forEach(function (b) { b.addEventListener('click', function () { window.Sound.click(); openModal('modal-avatar'); }); });
    var avatarUpload = $('#avatar-upload');
    if (avatarUpload) avatarUpload.addEventListener('change', function (e) {
      const file=e.target.files?.[0];
      if(file){closeModals();PlayerCard.edit(file)}
      e.target.value = '';
    });
    renderModeAvatars();

    var modeLocal = $('#mode-local');
    if (modeLocal) modeLocal.addEventListener('click', function () {
      window.Sound.click(); syncLocalSeg(); renderLocalSetup(); show('local');
    });
    $$('#seg-local button').forEach(function (b) {
      b.addEventListener('click', function () {
        window.Sound.click();
        LOCAL.n = +b.getAttribute('data-n');
        syncLocalSeg(); renderLocalSetup();
      });
    });
    var localGo = $('#btn-local-go');
    if (localGo) localGo.addEventListener('click', function (e) { startLocal(e.currentTarget); });
    var passGo = $('#btn-pass-go');
    if (passGo) passGo.addEventListener('click', function () {
      window.Sound.click();
      passFor = S.room ? S.room.turn : null;
      $('#pass-gate').hidden = true;
      renderControls();
    });

    var classicBtn = $('#btn-quick');
    if (classicBtn) classicBtn.addEventListener('click', function () { window.Sound.click(); renderModeAvatars(); show('mode'); });
    var homeBtn = $('#btn-home');
    if (homeBtn) homeBtn.addEventListener('click', function () {
      window.Sound.click(); closeModals(); show('menu');
      homeBtn.classList.remove('rm-tap'); void homeBtn.offsetWidth; homeBtn.classList.add('rm-tap');
    });
    $$('.hdr-player-info').forEach(function (el) {
      el.addEventListener('click', function () { window.Sound.click(); openModal('modal-avatar'); });
      el.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); el.click(); } });
    });
    $$('.hdr-coins, .hdr-gems').forEach(function (el) {
      el.addEventListener('click', function () { var s = $('#btn-style'); if (s) s.click(); });
      el.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); el.click(); } });
    });
    $$('.rm-crown, .rm-title').forEach(function (el) {
      el.addEventListener('click', function () {
        window.Sound.click();
        el.classList.remove('rm-tap'); void el.offsetWidth; el.classList.add('rm-tap');
      });
      el.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); el.click(); } });
    });
    $("#king-rank").addEventListener("click", function () { openLeague("weekly"); });
    $("#hall-join").onclick = function () { $("#btn-join").click(); };
    $("#hall-bot").onclick = function () { $("#btn-addbot").click(); };
    window.CrownixMatchmaking?.install(socket,{
      mode:'classic',button:$('#mode-online'),profile:()=>({name:currentName(),avatar:profile.avatar,color:profile.color,skin:mySkin(),clientId:clientPrefs.id}),
      enter:afterEnterRoom,notice:msg=>toast(msg)
    });
    var modeQuick = $('#mode-quick');
    if (modeQuick) modeQuick.addEventListener('click', function (e) { quickPlay(e.currentTarget); });
    $$('#league-tabs button').forEach(function (b) {
      b.addEventListener('click', function () { window.Sound.click(); openLeague(b.getAttribute('data-key')); });
    });
    $('#btn-create').addEventListener('click', function (e) { renderCreateColors(); createRoom(e.currentTarget); });
    $('#btn-join').addEventListener('click', function () { window.Sound.click(); S.joinTaken = []; renderJoinColors(); show('join'); });
    var bell = $('#btn-bell');
    if (bell) bell.addEventListener('click', function () { window.Sound.click(); location.href = '/battle.html'; });
    var battleBtn = $('#btn-battle');
    if (battleBtn) battleBtn.addEventListener('click', function () { window.Sound.click(); location.href = '/battle.html'; });
    var gChat = $('#btn-g-chat');
    if (gChat) gChat.addEventListener('click', function () { window.Sound.click(); openChat(); });
    var avNext = $('#av-next'), avPrev = $('#av-prev');
    if (avNext) avNext.addEventListener('click', function () { window.Sound.click(); modeAvatarStep(4); });
    if (avPrev) avPrev.addEventListener('click', function () { window.Sound.click(); modeAvatarStep(-4); });
    $('#btn-create-go').addEventListener('click', function (e) { createRoom(e.currentTarget); });
    $('#btn-join-go').addEventListener('click', function (e) { joinRoom(e.currentTarget); });
    $('#inp-code').addEventListener('input', function (e) {
      e.target.value = e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 5);
      peekCode();
    });
    $('#inp-code').addEventListener('keydown', function (e) { if (e.key === 'Enter') joinRoom($('#btn-join-go')); });

    $('#btn-lobby-leave').addEventListener('click', function () { window.Sound.click(); leaveRoom(); });
    $('#btn-copy').addEventListener('click', function () { copyText(S.room.code).then(function () { toast(T('copied'), 'good'); }, function () { toast(S.room.code); }); });
    $('#lobby-code').addEventListener('click', function () { $('#btn-copy').click(); });
    $('#g-code').addEventListener('click', function () { copyText(S.room.code).then(function () { toast(T('copied'), 'good'); }, function () { toast(S.room.code); }); });
    $('#btn-share').addEventListener('click', function () {
      var code = S.room.code, link = inviteLink(code);
      if (navigator.share) navigator.share({ title: 'Royal Memory', text: T('shareText', { code: code }), url: link }).catch(function () { /* cancelled */ });
      else copyText(link).then(function () { toast(T('linkCopied'), 'good'); }, function () { toast(link); });
    });
    $('#btn-ready').addEventListener('click', function () {
      window.Sound.click();
      var p = playerOf(S.room, S.me.color);
      request('room:ready', { ready: !(p && p.ready) }, { noLoader: true }).then(function (r) { if (!r.ok) toast(errText(r.error), 'bad'); });
    });
    $('#btn-start').addEventListener('click', function (e) {
      window.Sound.click();
      runBusy(e.currentTarget, 'game:start', {}, {}, function (r) {
        if (!r.ok) { window.Sound.error(); toast(errText(r.error), 'bad'); }
      });
    });
    $('#btn-addbot').addEventListener('click', function () {
      window.Sound.click();
      request('room:addBot', {}, { noLoader: true }).then(function (r) { if (!r.ok) toast(errText(r.error), 'bad'); });
    });
    $$('#seg-timer button').forEach(function (b) {
      b.addEventListener('click', function () { window.Sound.click(); request('room:settings', { timer: +b.getAttribute('data-t') }, { noLoader: true }).then(function (r) { if (!r.ok) toast(errText(r.error), 'bad'); }); });
    });
    $$('#seg-bot button').forEach(function (b) {
      b.addEventListener('click', function () { window.Sound.click(); request('room:settings', { botLevel: b.getAttribute('data-l') }, { noLoader: true }).then(function (r) { if (!r.ok) toast(errText(r.error), 'bad'); }); });
    });
    [['#rs-cap', 'bonusCapture'], ['#rs-home', 'bonusHome'], ['#rs-chat', 'chat']].forEach(function (x) {
      $(x[0]).addEventListener('click', function () {
        if (!S.room) return;
        var d = {}; d[x[1]] = x[1] === 'chat' ? !chatOn() : !S.room.settings[x[1]];
        window.Sound.click();
        request('room:settings', d, { noLoader: true }).then(function (r) { if (!r.ok) toast(errText(r.error), 'bad'); });
      });
    });

    $('#btn-lobby-chat').addEventListener('click', function () { window.Sound.click(); openChat(); });
    $('#btn-chat-send').addEventListener('click', sendChat);
    $('#chat-input').addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); sendChat(); } });
    $('#btn-roll').addEventListener('click', roll);
    $('#dice').addEventListener('click', roll);
    // Faces open the same chat rectangle on the faces tab.
    $('#btn-emoji').addEventListener('click', function (e) {
      e.stopPropagation(); window.Sound.click();
      var p = $('#emoji-panel'); p.hidden = true;
      if (isSheetOpen() && isSheetEmojiTab()) { closeSheet(); return; }
      openChat();
      setSheetTab('emoji');
    });
    document.addEventListener('pointerdown', function (e) {
      var p = $('#emoji-panel');
      if (!p.hidden && !p.contains(e.target) && !$('#btn-emoji').contains(e.target)) p.hidden = true;
    });
    $('#btn-g-exit').addEventListener('click', function () { window.Sound.click(); openModal('modal-exit'); });
    var surrender = $('#btn-surrender');
    if (surrender) surrender.addEventListener('click', function () { window.Sound.click(); openModal('modal-exit'); });
    var gRew = $('#btn-g-rewards');
    if (gRew) gRew.addEventListener('click', function () { window.Sound.click(); if (window.Menu && window.Menu.openRewards) window.Menu.openRewards(); });
    var gSkins = $('#btn-g-skins');
    if (gSkins) gSkins.addEventListener('click', function () { window.Sound.click(); openStyle('game', 'pawn'); });
    var gThemes = $('#btn-g-themes');
    if (gThemes) gThemes.addEventListener('click', function () { window.Sound.click(); openStyle('game', 'board'); });

    $('#btn-exit-yes').addEventListener('click', leaveRoom);
    $('#btn-res-exit').addEventListener('click', leaveRoom);
    $('#btn-again').addEventListener('click', function () {
      window.Sound.click();
      $('#modal-result').classList.remove('open'); $('#modal-result').hidden = true;
      request('game:again', {}, { noLoader: true });
    });
    var recapBtn = $('#btn-recap');
    if (recapBtn) recapBtn.addEventListener('click', openRecap);
    var recapPlay = $('#recap-play');
    if (recapPlay) recapPlay.addEventListener('click', toggleRecap);
    var recapPrev = $('#recap-prev'), recapNext = $('#recap-next');
    if (recapPrev) recapPrev.addEventListener('click', function () { window.Sound.click(); stepRecap(-1); });
    if (recapNext) recapNext.addEventListener('click', function () { window.Sound.click(); stepRecap(1); });
    var recapShare = $('#recap-share');
    if (recapShare) recapShare.addEventListener('click', shareRecap);
    var recapSave = $('#recap-save');
    if (recapSave) recapSave.addEventListener('click', saveRecapCard);

    ['#btn-settings', '#btn-g-settings'].forEach(function (s) { $(s).addEventListener('click', function () { window.Sound.click(); syncSettingsUI(); openModal('modal-settings'); }); });
    (function () {
      var scrim = $('#lobby-settings-scrim'), sheet = $('#lobby-settings-sheet');
      function open() { if (scrim) scrim.hidden = false; if (sheet) sheet.hidden = false; document.addEventListener('click', onDoc, true); }
      function close() { if (scrim) scrim.hidden = true; if (sheet) sheet.hidden = true; document.removeEventListener('click', onDoc, true); }
      function onDoc(e) { if (sheet && !sheet.contains(e.target) && !(btn && btn.contains(e.target))) { close(); } }
      var btn = $('#btn-lobby-settings');
      if (btn) btn.addEventListener('click', function () { window.Sound.click(); open(); });
      var cb = $('#btn-lobby-settings-close');
      if (cb) cb.addEventListener('click', function () { window.Sound.click(); close(); });
      if (scrim) scrim.addEventListener('click', close);
      var appBtn = $('#btn-lobby-app-settings');
      if (appBtn) appBtn.addEventListener('click', function () { window.Sound.click(); close(); syncSettingsUI(); openModal('modal-settings'); });
    })();
    $('#btn-data-export').addEventListener('click', function () { window.Sound.click(); exportData(); });
    $('#btn-data-delete').addEventListener('click', function () { window.Sound.click(); deleteData(); });
    $('#btn-help').addEventListener('click', function () { window.Sound.click(); openModal('modal-help'); });
    $('#btn-sound').addEventListener('click', toggleSfx);
    $('#btn-g-sound').addEventListener('click', toggleSfx);
    $('#tg-sfx').addEventListener('click', toggleSfx);
    $('#tg-music').addEventListener('click', function () { togglePref('ambience', function () { window.Sound.setAmbience(prefs.ambience); }); });
    $('#tg-auto').addEventListener('click', function () { togglePref('autoMove', function () { renderControls(); }); });
    $('#tg-rot').addEventListener('click', function () { togglePref('rotate', function () { if (S.screen === 'game' && S.room) renderGame(S.room, false); }); });
    $('#tg-feed').addEventListener('click', function () { togglePref('feed'); });
    $('#tg-dev').addEventListener('click', toggleDev);
    $('#btn-admin').addEventListener('click', function () { window.Sound.click(); openAdmin(); });
    $('#btn-admin-login').addEventListener('click', loginAdmin);
    $('#admin-code').addEventListener('keydown', function (e) { if (e.key === 'Enter') loginAdmin(); });
    $('#btn-admin-logout').addEventListener('click', logoutAdmin);
    $('#btn-member-save').addEventListener('click', saveMember);
    $('#btn-member-clear').addEventListener('click', function () { clearMemberForm(); buildMemberPanel(); window.Sound.click(); });
    $('#btn-member-reset').addEventListener('click', resetMembers);
    $('#btn-progress-save').addEventListener('click', saveProgressFromPanel);
    var showGifts = function () {
      window.Sound.click();
      if (!S.room) { toast(T('giftNeedRoom'), 'warn'); closeModals(); return; }
      buildGiftPanel(); openModal('modal-gifts');
    };
    $('#btn-admin-gifts').addEventListener('click', function () { closeModals(); showGifts(); });
    $$('#btn-gift, #btn-lobby-gift').forEach(function (b) { b.addEventListener('click', showGifts); });
    window.addEventListener('crownix:open-stable',()=>openStyle('menu','stable'));
    $('#btn-style').addEventListener('click', function () { window.Sound.click(); openStyle('menu','stable'); });
    $('#btn-lobby-style').addEventListener('click', function () { window.Sound.click(); openStyle('lobby'); });
    $('#btn-style-back').addEventListener('click', function () { window.Sound.click(); closeStyle(); });
    $$('#style-tabs button[data-tab]').forEach(function (b) {
      b.setAttribute('aria-pressed', String(b.getAttribute('data-tab') === ST.tab));
      b.addEventListener('click', function () { if(ST.tab===b.dataset.tab)return; window.Sound.click(); ST.tab = b.getAttribute('data-tab'); ST.choice=equipped(); renderStyle(); startPreview(); });
    });
    var styleApply = $('#btn-style-apply');
    if (styleApply) styleApply.addEventListener('click', function () { window.Sound.click(); applyOffer(); });
    var styleCoins = $('#store-coins');
    if (styleCoins) styleCoins.textContent = String(window.Menu && window.Menu.coinsOf ? window.Menu.coinsOf(profile) : (profile.coins || 0));
    // In-game chat bar: arrow button + message field send a chat message.
    function sendGameChat() {
      var inp = $('#chat-g-input'), text = inp.value.trim();
      if (!text || !chatOn()) return;
      var d = { text: text };
      if (CH.to) d.to = CH.to;
      request('chat:send', d, { noLoader: true }).then(function (r) {
        if (r.ok) inp.value = '';
        else { window.Sound.error(); toast(errText(r.error), 'bad'); }
      });
    }
    $('#btn-chat-send-g').addEventListener('click', function () { window.Sound.click(); sendGameChat(); });
    $('#chat-g-input').addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); sendGameChat(); } });
    $('#btn-chat-emoji').addEventListener('click', function () { window.Sound.click(); var ce = $('#chat-emoji'); ce.hidden = !ce.hidden; });
    // Chat sheet mobile events
    $('#btn-chat-sheet-close').addEventListener('click', function () { window.Sound.click(); closeSheet(); });
    $('#btn-chat-sheet-send').addEventListener('click', sendSheetChat);
    $('#chat-sheet-input').addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); sendSheetChat(); } });
    function setSheetTab(tab) {
      $$('.chat-sheet-tab').forEach(function (b) {
        var on = b.getAttribute('data-tab') === tab;
        b.classList.toggle('active', on);
        b.setAttribute('aria-pressed', String(on));
      });
      $('#chat-sheet-chat').hidden = tab !== 'chat';
      $('#chat-sheet-emoji-panel').hidden = tab !== 'emoji';
      if (tab === 'emoji') buildSheetEmojiPanel();
    }
    $('#btn-chat-sheet-emoji').addEventListener('click', function () { window.Sound.click(); setSheetTab('emoji'); });
    $$('.chat-sheet-tab').forEach(function (b) {
      b.setAttribute('aria-pressed', String(b.classList.contains('active')));
      b.addEventListener('click', function () { window.Sound.click(); setSheetTab(b.getAttribute('data-tab')); });
    });
    // A real backdrop: the scrim covers the screen behind the dialog.
    var sheetScrim = $('#chat-sheet-scrim');
    if (sheetScrim) sheetScrim.addEventListener('pointerdown', function () { window.Sound.click(); closeSheet(); });
    window.addEventListener('resize', placeChat);
    window.addEventListener('resize', scheduleChipYards);
    window.addEventListener('hashchange', function () { syncAdminEntry(); if (adminRoute()) openAdmin(); });
    $$('[data-lang]').forEach(function (b) { b.addEventListener('click', function () { prefs.lang = b.getAttribute('data-lang'); save('ludo.prefs', prefs); applyLang(); window.Sound.click(); }); });

    document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible' && !socket.connected) socket.connect(); });
  }

  /* ---------- socket events ---------- */
  function banner(text, on) { $('#net-text').textContent = text; $('#net-banner').hidden = !on; $('#app').classList.toggle('offline', !!on); }
  socket.on('connect', function () {
    S.connected = true;
    var was = S.wasDown;
    S.wasDown = false;
    banner('', false);
    if (was) toast(T('netBack'), 'good');
    S.everConnected = true;
    tryRejoin();
    renderControls();
    if (typeof battleMode === 'function' && battleMode()) {
      socket.emit('battle:ping', {}, function (r) { if (r && r.ok) console.log('[battle] pong', r.version); });
    }
  });
  socket.on('disconnect', function () {
    S.connected = false; S.wasDown = true; S.moving = false; S.rolling = false;
    banner(T('netLost'), true);
    renderControls();
  });
  socket.on('connect_error', function () { banner(S.everConnected ? T('netLost') : T('connecting'), true); });
  // Browser-level network state: react even when socket.io has not fired yet.
  window.addEventListener('offline', function () {
    S.connected = false; S.wasDown = true; S.moving = false; S.rolling = false;
    banner(T('netLost'), true); renderControls();
  });
  window.addEventListener('online', function () {
    banner(T('connecting'), true);
    if (!socket.connected) try { socket.connect(); } catch (e) { /* ignore */ }
  });
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    S.connected = false; S.wasDown = true;
    banner(T('netLost'), true);
  }
  socket.on('room:state', handleState);
  socket.on('room:notice', function (n) {
    if (S.me && n.color === S.me.color && (n.key === 'joined' || n.key === 'back')) return;
    var nm = decoratedText(n.bot && S.room ? nameOf(S.room, playerOf(S.room, n.color)) || n.name : n.name);
    toast(T('n.' + n.key, { name: nm }), n.key === 'disc' || n.key === 'left' || n.key === 'autopilot' ? 'warn' : 'good');
  });
  socket.on('game:emoji', function (e) { floatBubble(e.color, e.emoji, false, CAT.effectOf(e.emoji)); });
  socket.on('game:gift', function (g) {
    var emoji = giftEmoji(g.gift);
    var to = g.to ? [g.to] : (S.room ? L.COLORS.filter(function (c) { var p = playerOf(S.room, c); return p && !p.left; }) : [g.from]);
    to.forEach(function (c) { floatBubble(c, emoji, false, 'rain'); });
    toast(T('giftReceived', { name: decoratedText(g.fromName) }), 'good');
  });
  socket.on('chat:msg', onChatMsg);
  socket.on('chat:history', function (list) {
    if (!S.me || !Array.isArray(list)) return;
    CH.list = list.map(function (m) { m._mine = m.from === S.me.color; return m; });
    if (chatOpen()) renderChat();
  });
  socket.on('game:chat', function (m) { floatBubble(m.color, T('chat' + m.id), true); });

  // Small public surface for sibling UI modules so every dialog uses one path.
  window.App = { openModal: openModal, closeModals: closeModals, show: show, toast: toast };

  // Fetch the 3D table while the player is still in the menu, so the first
  // game opens on the engine board instead of flickering through the fallback.
  loadGLBoard();

  // test hook (only with ?debug=1): lets automated tests find on-screen positions of 3D objects
  if (/[?&]debug=1/.test(location.search)) window.__ludo = { S: S, showResult: showResult };

  /* ---------- boot ---------- */
  window.Sound.setSfx(prefs.sfx);
  window.Sound.setAmbience(prefs.ambience);
  window.I18N.setLang(prefs.lang);
  buildEmojiPanel();
  buildChatEmoji();
  syncProfileUI();
  refreshUnlockUI();
  renderCreateColors();
  renderJoinColors();
  syncSettingsUI();
  wire();
  wireInstall();
  syncAdminEntry();
  if (adminRoute()) openAdmin();
  banner(T('connecting'), true);

  var params = new URLSearchParams(location.search), linkCode = (params.get('room') || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 5);
  if (linkCode.length === 5 && !loadSession()) {
    $('#inp-code').value = linkCode;
    show('join');
    peekCode();
    try { history.replaceState(null, '', location.pathname); } catch (e) { /* ignore */ }
  }
})();