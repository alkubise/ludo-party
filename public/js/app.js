/* Ludo Party – client application. All game state comes from the server. */
(function () {
  'use strict';
  var L = window.Ludo, T = window.I18N.t, PAL = window.Board.PAL;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

  var CAT = window.Catalog;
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
  function loadSession() { try { return JSON.parse(sessionStorage.getItem('ludo.session')); } catch (e) { return null; } }
  function saveSession() { try { if (S.me) sessionStorage.setItem('ludo.session', JSON.stringify(S.me)); } catch (e) { /* ignore */ } }
  function clearSession() { try { sessionStorage.removeItem('ludo.session'); } catch (e) { /* ignore */ } }

  var prefs = load('ludo.prefs', { lang: 'ar', sfx: true, music: false, autoMove: true, rotate: true, feed: true });
  var profile = load('ludo.profile', { name: '', avatar: randAvatar(), color: 'red', games: 0, wins: 0, coins: 0, gems: 0, dev: false });
  if (!(profile.avatar >= 0 && profile.avatar < AVATARS.length && profile.avatar !== CAT.BOT_AVATAR)) profile.avatar = 0;
  profile.style = (function (st) {
    var d = CAT.DEFAULT_STYLE, ok = function (list, v, def) { return list.indexOf(v) >= 0 ? v : def; };
    st = st || {};
    return { theme: ok(CAT.THEMES, st.theme, d.theme), pawn: ok(CAT.PAWNS, st.pawn, d.pawn), finish: ok(CAT.FINISHES, st.finish, d.finish), dice: ok(CAT.DICES, st.dice, d.dice) };
  })(profile.style);
  if (L.COLORS.indexOf(profile.color) < 0) profile.color = 'red';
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
    chips: null, rot: 0, spin: 0, clockOffset: 0, autoPick: null, lastTick: 0,
    diceBuilt: false, boardTheme: null
  };

  var socket = io({ reconnectionDelayMax: 3000 });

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
  function nameOf(st, p) {
    if (!p) return '';
    if (!p.bot) return p.name;
    var n = 0;
    for (var i = 0; i < 4; i++) { var q = st.players[i]; if (q && q.bot) { n++; if (q.color === p.color) return T('botName', { n: n }); } }
    return p.name;
  }
  function setAvatar(node, idx, color) {
    node.textContent = AVATARS[idx] || AVATARS[0];
    node.style.setProperty('--ac', PAL[color || profile.color].main);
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
  function errText(code) { return T('err.' + code) === 'err.' + code ? T('err.BAD_INPUT') : T('err.' + code); }
  function setLoader(on) { $('#loader').hidden = !on; }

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
    document.body.setAttribute('data-screen', name);
    $$('.screen').forEach(function (s) { s.classList.toggle('active', s.id === 'screen-' + name); });
    closeModals();
    $('#emoji-panel').hidden = true;
    placeChat();
    if (name === 'menu' && window.Menu) window.Menu.refresh();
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
      var f = modalFocusable(m)[0];
      if (f) f.focus();
    });
  }
  function closeModals() {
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
    if (e.key === 'Escape' && isSheetOpen()) { e.preventDefault(); closeSheet(); }
  });

  function request(ev, data, opts) {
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
  function defaultName() { return (window.I18N.lang === 'ar' ? 'لاعب ' : 'Player ') + (10 + Math.floor(Math.random() * 90)); }
  function currentName() {
    if (!profile.name.trim()) { profile.name = defaultName(); save('ludo.profile', profile); syncProfileUI(); }
    return profile.name.trim();
  }
  function renderMenuStats() {
    var box = $('#menu-stats');
    box.innerHTML = '';
    [[profile.wins || 0, T('stWins')], [profile.games || 0, T('stGames')]].forEach(function (x) {
      var s = document.createElement('span'), b = document.createElement('b');
      b.textContent = x[0]; s.appendChild(b); s.appendChild(document.createTextNode(' ' + x[1])); box.appendChild(s);
    });
  }
  function syncProfileUI() {
    $$('#inp-name, .name-input').forEach(function (i) { if (i.value !== profile.name) i.value = profile.name; });
    setAvatar($('#menu-avatar'), profile.avatar, profile.color);
    $$('[data-avatar-view]').forEach(function (n) { setAvatar(n, profile.avatar, profile.color); });
    var badge = $('#dev-badge');
    if (badge) badge.hidden = !profile.dev;
    renderMenuStats();
  }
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
      b.innerHTML = '<svg class="ic"><use href="#i-check"/></svg>';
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
  function createRoom() {
    window.Sound.click();
    request('room:create', { name: currentName(), avatar: profile.avatar, color: profile.color, skin: mySkin() }).then(function (r) {
      if (!r.ok) return toast(errText(r.error), 'bad');
      afterEnterRoom(r);
    });
  }
  // Quick play: create our own room and fill it with bots so a match starts at once.
  function quickPlay() {
    window.Sound.click();
    request('room:create', { name: currentName(), avatar: profile.avatar, color: profile.color, skin: mySkin() }).then(function (r) {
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

  function joinRoom() {
    window.Sound.click();
    var code = $('#inp-code').value.trim().toUpperCase();
    if (code.length !== 5) { toast(errText('ROOM_NOT_FOUND'), 'bad'); return; }
    request('room:join', { code: code, name: currentName(), avatar: profile.avatar, color: S.joinColor, skin: mySkin() }).then(function (r) {
      if (!r.ok) { window.Sound.error(); if (r.error === 'COLOR_TAKEN' || r.error === 'ROOM_NOT_FOUND') peekCode(); return toast(errText(r.error), 'bad'); }
      afterEnterRoom(r);
    });
  }
  function leaveRoom() {
    request('room:leave', {}, { noLoader: true });
    clearSession();
    S.me = null; S.room = null; S.resultShown = false;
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

  function tryRejoin() {
    var ses = loadSession();
    if (!ses || !ses.code || !ses.pid) return;
    request('room:rejoin', { code: ses.code, pid: ses.pid }, { noLoader: true }).then(function (r) {
      if (r.ok) return afterEnterRoom(r);
      if (r.error === 'NETWORK') return;
      clearSession(); S.me = null; S.room = null;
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
      if (S.screen !== 'lobby') { S.resultShown = false; $('#modal-result').classList.remove('open'); $('#modal-result').hidden = true; if (S.board) S.board.snap = null; show('lobby'); }
      renderLobby();
      return;
    }
    var enter = S.screen !== 'game';
    if (enter) enterGame(st);
    renderGame(st, enter);
    if (st.phase === 'ended') scheduleResult(st);
    else { S.resultShown = false; }
  }

  /* ---------- lobby ---------- */
  function renderLobby() {
    var st = S.room, me = S.me, iAmHost = st.host === me.color;
    $('#lobby-code').textContent = st.code;
    var box = $('#lobby-slots');
    box.innerHTML = '';
    var others = [], allReady = true, count = 0;
    L.COLORS.forEach(function (c, i) {
      var p = st.players[i], slot = document.createElement('div');
      slot.className = 'slot' + (p ? '' : ' empty') + (p && c === me.color ? ' me' : '');
      slot.setAttribute('data-color', c);
      slot.style.setProperty('--c', PAL[c].main);
      if (!p) {
        slot.innerHTML = '<span class="slot-dot"></span><span class="muted"></span>';
        slot.lastChild.textContent = T('waitingSeat');
      } else {
        count++; others.push(c);
        if (c !== st.host && (!p.ready || !p.connected)) allReady = false;
        var av = document.createElement('span'); av.className = 'avatar'; setAvatar(av, p.avatar, c);
        var info = document.createElement('div'); info.className = 'slot-info';
        var nm = document.createElement('b'); paintName(nm, nameOf(st, p), c); info.appendChild(nm);
        if (c === st.host) { var h = document.createElement('span'); h.className = 'tag'; h.innerHTML = '<svg class="ic"><use href="#i-crown"/></svg>'; h.appendChild(document.createTextNode(T('host'))); info.appendChild(h); }
        slot.appendChild(av); slot.appendChild(info);
        if (p.bot && iAmHost) {
          var x = document.createElement('button'); x.className = 'slot-x'; x.type = 'button'; x.textContent = '×'; x.setAttribute('aria-label', T('removeBot'));
          x.addEventListener('click', function () { window.Sound.click(); request('room:removeBot', { color: c }, { noLoader: true }).then(function (r) { if (!r.ok) toast(errText(r.error), 'bad'); }); });
          slot.appendChild(x);
        } else {
          var bd = document.createElement('span');
          bd.className = 'badge ' + (!p.connected ? 'off' : p.ready ? 'ok' : 'wait');
          bd.textContent = !p.connected ? '⚠' : p.ready ? '✓ ' + T('ready') : '…';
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
    $$('#seg-timer button').forEach(function (b) { b.classList.toggle('on', +b.getAttribute('data-t') === s.timer); b.disabled = !iAmHost; });
    [['#rs-cap', s.bonusCapture], ['#rs-home', s.bonusHome], ['#rs-chat', s.chat !== false]].forEach(function (x) { var sw = $(x[0]); sw.setAttribute('aria-checked', String(x[1])); sw.disabled = !iAmHost; });
    $('#btn-addbot').hidden = !iAmHost || count >= 4;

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
  }

  /* ---------- game screen ---------- */
  function buildChips() {
    if (S.chips) return;
    S.chips = {};
    L.COLORS.forEach(function (c) {
      var d = document.createElement('div');
      d.className = 'chip'; d.setAttribute('data-color', c);
      d.style.setProperty('--c', PAL[c].main);
      d.innerHTML = '<svg class="chip-crown" aria-hidden="true"><use href="#i-crown"/></svg>' +
        '<div class="av"><svg class="ring" viewBox="0 0 44 44"><circle class="rt" cx="22" cy="22" r="19.5"/><circle class="rf" cx="22" cy="22" r="19.5" pathLength="100"/></svg><span class="avatar sm"></span></div>' +
        '<div class="chip-info"><div class="chip-name"></div><div class="chip-state"></div><div class="chip-pips"><i></i><i></i><i></i><i></i></div></div><svg class="ic chip-off"><use href="#i-wifi-off"/></svg>';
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
  }
  function rotationFor() {
    if (!prefs.rotate || !S.me) return 0;
    return (3 - L.COLORS.indexOf(S.me.color) + 4) % 4; // put the local colour at the bottom-left corner
  }
  function snapshot(st) {
    var o = {};
    st.players.forEach(function (p) { if (p && !p.left) o[p.color] = p.tokens.slice(); });
    return o;
  }
  function wireBoard(b) {
    b.onPick = pick;
    b.onStep = function () { window.Sound.step(); };
    b.onCapture = function (caps, att) {
      window.Sound.capture(); vibrate(60);
      if (att && S.me && att.c === S.me.color && window.Menu) {
        var paid = window.Menu.bump('caps', (caps && caps.length) || 1);
        if (paid) toast(T('questDone', { n: paid }), 'good');
      }
    };
    b.onFinish = function () { window.Sound.home(); };
    b.onIdle = renderControls;
    b.onDiceTap = function () { roll(); };
    return b;
  }
  /* ---------- board renderer: one flat 2D SVG board ----------
     The map is always the SVG board. WebGL is used only for the pawn meshes on
     top of it; the adder reads the very same Board tokens and timings, so no
     GPU path can diverge from the server-authoritative state. */
  function attachPawns3D(b) {
    if (!b || b.p3d) return;
    if (window.Pawns3D) { window.Pawns3D.attach(b); return; }
    import('/js/pawns3d.js?v=7.4.7').then(function (m) {
      if (S.board === b && !b.p3d) m.Pawns3D.attach(b);
    }).catch(function () { /* SVG pawns remain when WebGL is unavailable */ });
  }
  function ensureBoard(force) {
    var theme = profile.style.theme;
    var skins = S.room ? skinMap(S.room) : {};
    var skinSig = JSON.stringify(skins);
    if (!force && S.board && S.boardTheme === theme && S.boardSkinSig === skinSig) return;
    if (S.board && S.board.dispose) S.board.dispose();
    S.board = wireBoard(new window.Board($('#board'), skins, { theme: theme }));
    attachPawns3D(S.board);
    S.boardTheme = theme; S.boardSkinSig = skinSig;
    if (!S.diceBuilt) { buildDice(); S.diceBuilt = true; }
  }

  function enterGame(st) {
    ensureBoard();
    buildChips();
    S.rot = rotationFor();
    S.board.setRotation(S.rot, false);
    placeChips(S.rot);
    $('#g-code-text').textContent = '#' + st.code;
    S.lastRollId = st.rollId;
    S.lastActionId = st.action ? st.action.id : null;
    S.prevTurn = null;
    S.diceAnim = false;
    setDiceFace(st.dice || 1);
    show('game');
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
  function applyDiceSkin() {
    var id = (rollerSkin() || profile.style.dice || 'ivory');
    var sw = DICE_SW[id] || DICE_SW.ivory;
    var dice = $('#dice');
    if (!dice) return;
    dice.style.setProperty('--dice-face', sw[0]);
    dice.style.setProperty('--dice-pip', sw[1]);
    dice.setAttribute('data-dice', id);
  }
  function orient(v, spin) {
    var cube = $('#cube'), o = ORI[v] || ORI[1];
    if (spin) S.spin++;
    cube.style.transition = spin ? 'transform .95s cubic-bezier(.15,.7,.25,1)' : 'none';
    cube.style.transform = 'rotateX(' + (o[0] + 720 * S.spin) + 'deg) rotateY(' + (o[1] + 1080 * S.spin) + 'deg)';
  }
  function rollerSkin() { var p = S.room && S.room.turn ? playerOf(S.room, S.room.turn) : null; return p && p.skin ? p.skin.dice : null; }
  function setDiceFace(v) { applyDiceSkin(); orient(v, false); }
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
      renderControls();
    }, 1000);
  }

  function renderChips(st) {
    L.COLORS.forEach(function (c) {
      var chip = S.chips[c], p = playerOf(st, c);
      chip.classList.toggle('empty', !p);
      chip.classList.toggle('gone', !!(p && p.left));
      chip.classList.toggle('off', !!(p && !p.connected && !p.left));
      chip.classList.toggle('me', !!(p && S.me && c === S.me.color));
      chip.classList.toggle('auto', !!(p && p.auto && !p.bot));
      chip.setAttribute('data-tag', T('autoBadge'));
      var active = st.phase === 'playing' && st.turn === c;
      chip.classList.toggle('active', active);
      var av = $('.avatar', chip), nm = $('.chip-name', chip), stt = $('.chip-state', chip);
      if (!p) { av.textContent = '·'; av.style.setProperty('--ac', 'rgba(255,255,255,.15)'); nm.textContent = '—'; }
      else { setAvatar(av, p.avatar, c); paintName(nm, nameOf(st, p), c); }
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
    var board = S.board;
    var k = rotationFor();
    if (k !== S.rot) { S.rot = k; board.setRotation(k, !isEnter); placeChips(k); }
    applyDiceSkin();
    board.update(snapshot(st), isEnter);
    board.setTurn(st.phase === 'playing' ? st.turn : null);
    renderChips(st);
    $('#g-code-text').textContent = '#' + st.code;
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
    }
    $('#screen-game').style.setProperty('--pc', st.turn ? PAL[st.turn].main : '#fff');
    if (st.rollId !== S.lastRollId) {
      S.lastRollId = st.rollId;
      if (st.dice !== null) animateDice(st.dice);
    }
    if (st.action && st.action.id !== S.lastActionId) S.lastActionId = st.action.id;
    var myTurnNow = st.phase === 'playing' && S.me && st.turn === S.me.color && st.dice === null;
    if (myTurnNow && S.prevTurn !== S.me.color) { setTimeout(function () { window.Sound.turn(); vibrate(35); }, 350); }
    S.prevTurn = st.phase === 'playing' ? st.turn : null;
    renderControls();
  }

  function renderControls() {
    var st = S.room, board = S.board;
    if (!st || !board || S.screen !== 'game' || !S.me) return;
    var playing = st.phase === 'playing', mine = playing && st.turn === S.me.color;
    var busy = board.busy > 0;
    var canRoll = mine && st.dice === null && !S.rolling && !S.diceAnim && !busy && socket.connected;
    var btn = $('#btn-roll');
    btn.disabled = !canRoll;
    btn.classList.toggle('pulse', canRoll);
    $('#dice').disabled = !canRoll;
    $('#dice').classList.toggle('idle', st.dice === null);
    $('#dice').classList.toggle('mine', mine);
    var canPick = mine && st.dice !== null && st.legal.length > 0 && !S.diceAnim && !busy && !S.moving;
    clearTimeout(S.autoPick);
    if (canPick) {
      board.setLegal(S.me.color, st.legal, st.dice);
      // single meaningful choice (or identical tokens): optionally play it automatically
      var mp = playerOf(st, S.me.color), same = st.legal.every(function (ti) { return mp.tokens[ti] === mp.tokens[st.legal[0]]; });
      if (prefs.autoMove && same) {
        var roll = st.rollId;
        S.autoPick = setTimeout(function () { if (S.room && S.room.rollId === roll && S.room.dice !== null && !S.moving) pick(S.me.color, st.legal[0]); }, 600);
      }
    } else board.clearLegal();

    var tp = playing ? playerOf(st, st.turn) : null, name = tp ? decoratedText(nameOf(st, tp)) : '', msg;
    var a = st.action || {};
    if (!playing) msg = T('gameEnded');
    else if (S.diceAnim) msg = T('rolling');
    else if (st.dice === null) {
      if (a.bonus && a.color === st.turn && mine) msg = T('sixBonus');
      else if (mine) msg = T('yourTurn');
      else if (tp && !tp.connected) msg = T('offlineTurn', { name: name });
      else msg = T('turnOf', { name: name });
    } else if (a.type === 'triple') msg = T('tripleSix');
    else if (!st.legal.length) msg = T('noMove');
    else if (mine) msg = T('pickToken');
    else msg = T('turnOf', { name: name });
    $('#status').textContent = msg;
    $('#status').classList.toggle('mine', mine);
  }

  function roll() {
    if ($('#btn-roll').disabled) return;
    S.rolling = true; renderControls();
    request('game:roll', {}, { noLoader: true }).then(function (r) {
      S.rolling = false;
      if (!r.ok) { window.Sound.error(); toast(errText(r.error), 'bad'); }
      renderControls();
    });
  }
  function pick(color, i) {
    if (!S.me || color !== S.me.color || S.moving) return;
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
      setTimeout(function () { if (S.room && S.room.phase === 'ended' && S.screen === 'game') showResult(S.room); }, 500);
    })();
    void st;
  }
  function progress(p) { return p.tokens.reduce(function (s, x) { return s + x + 1; }, 0); }
  function showResult(st) {
    var w = playerOf(st, st.winner);
    if (!w) return;
    var won = S.me && st.winner === S.me.color;
    setAvatar($('#res-avatar'), w.avatar, w.color);
    $('#res-title').textContent = T('winTitle', { name: decoratedText(nameOf(st, w)) });
    $('#res-sub').textContent = won ? T('youWon') : (st.action && st.action.forfeit ? T('forfeitWin') : T('someoneWon'));
    $('#modal-result .sheet').style.setProperty('--c', PAL[w.color].main);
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
      av.className = 'avatar'; setAvatar(av, p.avatar, p.color);
      nm.className = 'res-name'; paintName(nm, nameOf(st, p), p.color);
      stt.className = 'res-stat';
      [['🏠', p.done + '/4', T('stHome')], ['⚔', p.stats.captures, T('stCaps')], ['🎲', p.stats.sixes, T('stSixes')]].forEach(function (x) {
        var s = document.createElement('span'); s.title = x[2]; s.appendChild(document.createTextNode(x[0] + ' ')); var b = document.createElement('b'); b.textContent = x[1]; s.appendChild(b); stt.appendChild(s);
      });
      r.appendChild(rk); r.appendChild(av); r.appendChild(nm); r.appendChild(stt);
      // reference sheet shows the coin prize per rank; the same economy pays it
      var cn = document.createElement('span');
      cn.className = 'res-coins';
      cn.textContent = '+' + (p.color === st.winner ? 15 : 6);
      r.appendChild(cn);
      tbl.appendChild(r);
    });
    var lvBefore = 1 + Math.floor((profile.games || 0) / 3);
    profile.games = (profile.games || 0) + 1;
    if (won) profile.wins = (profile.wins || 0) + 1;
    // slow local coin economy (no purchases): a win pays more than a loss
    var earned = won ? 15 : 6;
    profile.coins = (profile.coins || 0) + earned;
    save('ludo.profile', profile); renderMenuStats();
    var lvAfter = 1 + Math.floor((profile.games || 0) / 3);
    var prize = $('#res-prize');
    if (prize) {
      prize.innerHTML = '';
      var pc = document.createElement('span');
      pc.className = 'prize-chip';
      pc.textContent = T('coinsEarned', { n: earned });
      prize.appendChild(pc);
      if (lvAfter > lvBefore) {
        var pl = document.createElement('span');
        pl.className = 'prize-chip level';
        pl.textContent = T('levelUp', { n: lvAfter });
        prize.appendChild(pl);
      }
      prize.hidden = false;
    }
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

  /* ---------- private chat (room chat + whispers, free: plain Socket.IO, nothing stored on disk) ---------- */
  var CH = { list: [], unread: 0, to: null, muted: {} };
  function chatOn() { return !S.room || !S.room.settings || S.room.settings.chat !== false; }
  function chatOpen() {
    if (isDocked()) return !$('#chat-dock').hidden;
    return !$('#modal-chat').hidden || !$('#chat-sheet-mobile').hidden;
  }
  function isSheetOpen() { return $('#chat-sheet-mobile').classList.contains('open'); }
  function openSheet() {
    var sheet = $('#chat-sheet-mobile');
    sheet.hidden = false;
    requestAnimationFrame(function () { sheet.classList.add('open'); });
    renderSheetChat();
    placeChat(); // Reposition feed
  }
  function closeSheet() {
    var sheet = $('#chat-sheet-mobile');
    sheet.classList.remove('open');
    setTimeout(function () { sheet.hidden = true; placeChat(); }, 300);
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
    co.innerHTML = '<svg class="ic"><use href="#i-chat"/></svg><span></span><span class="chat-badge" hidden></span>';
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
    av.className = 'avatar'; setAvatar(av, p ? p.avatar : 0, m.from);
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
  var THEME_SW = {
    classic: ['#0f172a', '#ffffff'],
    wood: ['#7c4a1e', '#fffaf2'],
    neon: ['#00e5ff', '#070b1c'],
    royal: ['#b8860b', '#ffffff'],
    ocean: ['#0e7490', '#f0f9ff'],
    desert: ['#92400e', '#fff8ed'],
    cyberpunk: ['#ff2f92', '#160b2e'],
    sunset: ['#9a3412', '#fff5ee'],
    forest: ['#166534', '#f2f8f3'],
    space: ['#8b5cf6', '#0f0b2a'],
    halloween: ['#9a3412', '#fff6eb'],
    ice: ['#0369a1', '#f5fcff']
  };
  var DICE_SW = { ivory: ['#ffffff', '#0f172a'], ruby: ['#c91f33', '#ffffff'], onyx: ['#17171f', '#ffd36a'], ice: ['#bfe6ff', '#2d6fa8'], neon: ['#0a0a22', '#7df9ff'], wood: ['#a66a2f', '#fff2d2'] };
  var PAWN_GLYPH = {
    classic: '\u265F\uFE0E', crown: '\u265B\uFE0E', gem: '\u25C6', orb: '\u25CF', rook: '\u265C\uFE0E',
    king: '\uD83D\uDC51', cat: '\uD83D\uDC31', bird: '\uD83D\uDC26', car: '\uD83D\uDE97', robot: '\uD83E\uDD16', fox: '\uD83E\uDD8A'
  };
  var DEMO_SNAP = { red: [-1, 5, 12, 20], green: [-1, -1, 18, 30], yellow: [3, -1, 40, 26], blue: [-1, 51, 16, 33] };
  function mySkin() { return { pawn: profile.style.pawn, finish: profile.style.finish, dice: profile.style.dice }; }
  function skinMap(st) {
    var m = {};
    st.players.forEach(function (p) { if (p) m[p.color] = p.skin || CAT.DEFAULT_SKIN; });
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
  // Cosmetics unlock with the local level: locked cards stay visible but cannot be picked.
  function optCardL(label, sw, on, fn, level) {
    var card = optCard(label, sw, on, fn);
    var lv = window.Menu ? window.Menu.levelOf(profile) : 1;
    if (level && lv < level) {
      card.classList.add('locked');
      card.disabled = true;
      card.title = T('lockedAt', { n: level });
      var lock = document.createElement('span');
      lock.className = 'opt-lock';
      lock.textContent = String(level);
      card.appendChild(lock);
    }
    return card;
  }
  function mkSwatch(cls, text, vars) {
    var s = document.createElement('span');
    s.className = 'swatch ' + cls;
    if (text) s.textContent = text;
    Object.keys(vars || {}).forEach(function (k) { s.style.setProperty(k, vars[k]); });
    return s;
  }
  function renderStyle() {
    $$('#style-tabs button').forEach(function (b) { b.classList.toggle('on', b.getAttribute('data-tab') === ST.tab); });
    var menu = window.Menu;
    var wallet = String(menu && menu.coinsOf ? menu.coinsOf(profile) : (profile.coins || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    var gems = menu && menu.gemsOf ? menu.gemsOf(profile) : (profile.gems || 0);
    var sc = $('#store-coins'), sp = $('#store-price-num'), sg = $('#store-gems');
    if (sc) sc.textContent = wallet;
    if (sp) sp.textContent = wallet;
    if (sg) sg.textContent = String(gems);
    var box = $('#style-options'), grid, label;
    box.innerHTML = '';
    var group = function (title) { if (title) { label = document.createElement('div'); label.className = 'opt-group'; label.textContent = title; box.appendChild(label); } grid = document.createElement('div'); grid.className = 'opt-grid'; box.appendChild(grid); };
    if (ST.tab === 'board') {
      group(null);
      CAT.THEMES.forEach(function (id) { grid.appendChild(optCardL(T('t.' + id), mkSwatch('sw-theme', '', { '--a': THEME_SW[id][0], '--b': THEME_SW[id][1] }), profile.style.theme === id, function () { setStyle('theme', id); }, CAT.UNLOCK.theme[id])); });
    } else if (ST.tab === 'pawn') {
      [
        { title: T('groupShape'), ids: CAT.CLASSIC_PAWNS },
        { title: T('groupChar'), ids: CAT.CHARACTERS }
      ].forEach(function (section) {
        group(section.title);
        section.ids.forEach(function (id) { grid.appendChild(optCardL(T('p.' + id), mkSwatch('sw-pawn', PAWN_GLYPH[id]), profile.style.pawn === id, function () { setStyle('pawn', id); }, CAT.UNLOCK.pawn[id])); });
      });
      group(T('groupFinish'));
      CAT.FINISHES.forEach(function (id) { grid.appendChild(optCardL(T('f.' + id), mkSwatch('circle fin-' + id), profile.style.finish === id, function () { setStyle('finish', id); }, CAT.UNLOCK.finish[id])); });
    } else {
      group(null);
      CAT.DICES.forEach(function (id) { grid.appendChild(optCardL(T('d.' + id), mkSwatch('sw-dice', '\u2685', { '--b': DICE_SW[id][0], '--p': DICE_SW[id][1] }), profile.style.dice === id, function () { setStyle('dice', id); }, CAT.UNLOCK.dice[id])); });
    }
  }
  function setStyle(key, val) {
    if (profile.style[key] === val) return;
    profile.style[key] = val;
    save('ludo.profile', profile);
    renderStyle();
    schedulePreview();
    if (key === 'theme') {
      S.boardTheme = val;
      if (S.board && S.board.setTheme) S.board.setTheme(val);
    } else {
      syncSkin();
      if (key === 'dice') applyDiceSkin();
    }
  }
  function stopPreview() {
    clearTimeout(ST.timer);
    if (!ST.preview) return;
    if (ST.preview.dispose) ST.preview.dispose();
    else if (ST.preview.svg) ST.preview.svg.innerHTML = '';
    ST.preview = null;
  }
  function startPreview() {
    stopPreview();
    var fb = $('#style-fallback'), host = $('#style-preview');
    if (!host || S.screen !== 'style') { if (fb) fb.hidden = true; return; }
    var sk = { pawn: profile.style.pawn, finish: profile.style.finish };
    var skins = { red: sk, green: sk, yellow: sk, blue: sk };
    try {
      host.innerHTML = '<div class="style-board-frame"><svg viewBox="0 0 150 150" aria-hidden="true"></svg></div>';
      var b = new window.Board(host.querySelector('svg'), skins, { theme: profile.style.theme });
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
    if (tab && CAT.THEMES && (tab === 'board' || tab === 'pawn' || tab === 'dice')) ST.tab = tab;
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
    ['#btn-sound use', '#btn-g-sound use'].forEach(function (s) { $(s).setAttribute('href', prefs.sfx ? '#i-sound' : '#i-mute'); });
    $('#tg-sfx').setAttribute('aria-checked', String(prefs.sfx));
    $('#tg-music').setAttribute('aria-checked', String(prefs.music));
    $('#tg-auto').setAttribute('aria-checked', String(prefs.autoMove));
    $('#tg-rot').setAttribute('aria-checked', String(prefs.rotate));
    $('#tg-feed').setAttribute('aria-checked', String(prefs.feed));
    $('#tg-dev').setAttribute('aria-checked', String(!!(profile.dev || profile.admin)));
    $('#lang-ar').classList.toggle('on', prefs.lang === 'ar');
    $('#lang-en').classList.toggle('on', prefs.lang === 'en');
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
    $$('.modal').forEach(function (m) { m.addEventListener('pointerdown', function (e) { if (e.target === m && m.id !== 'modal-result') closeModals(); }); });

    $$('#inp-name, .name-input').forEach(function (i) {
      i.addEventListener('input', function () { profile.name = i.value.slice(0, 14); save('ludo.profile', profile); $$('#inp-name, .name-input').forEach(function (o) { if (o !== i) o.value = profile.name; }); });
    });
    var grid = $('#avatar-grid');
    grid.classList.add('many');
    AVATARS.forEach(function (a, i) {
      if (i === CAT.BOT_AVATAR) return;
      var b = document.createElement('button'); b.type = 'button'; b.className = 'avatar-opt'; b.textContent = a;
      b.addEventListener('click', function () { profile.avatar = i; save('ludo.profile', profile); syncProfileUI(); window.Sound.click(); closeModals(); });
      grid.appendChild(b);
    });
    $$('#btn-avatar-menu, [data-avatar-open]').forEach(function (b) { b.addEventListener('click', function () { window.Sound.click(); openModal('modal-avatar'); }); });
    renderModeAvatars();

    $('#btn-play').addEventListener('click', function () { window.Sound.click(); renderModeAvatars(); show('mode'); });
    var quickBtn = $('#btn-quick');
    if (quickBtn) quickBtn.addEventListener('click', quickPlay);
    var modeQuick = $('#mode-quick');
    if (modeQuick) modeQuick.addEventListener('click', quickPlay);
    $('#btn-create').addEventListener('click', function () { window.Sound.click(); renderCreateColors(); show('create'); });
    $('#btn-join').addEventListener('click', function () { window.Sound.click(); S.joinTaken = []; renderJoinColors(); show('join'); });
    var modeJoin = $('#mode-join');
    if (modeJoin) modeJoin.addEventListener('click', function () {
      var v = ($('#mode-code').value || '').trim().toUpperCase();
      $('#inp-code').value = v;
      if (!S.joinColor) S.joinColor = profile.color;
      renderJoinColors();
      if (v.length === 5) { joinRoom(); return; }
      window.Sound.click(); show('join');
    });
    var modeCode = $('#mode-code');
    if (modeCode) {
      modeCode.addEventListener('input', function (e) {
        e.target.value = e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 5);
      });
      modeCode.addEventListener('keydown', function (e) { if (e.key === 'Enter' && modeJoin) modeJoin.click(); });
    }
    var bell = $('#btn-bell');
    if (bell) bell.addEventListener('click', function () { window.Sound.click(); if (window.Menu) window.Menu.openRewards(); });
    var gChat = $('#btn-g-chat');
    if (gChat) gChat.addEventListener('click', function () { window.Sound.click(); openChat(); });
    var avNext = $('#av-next'), avPrev = $('#av-prev');
    if (avNext) avNext.addEventListener('click', function () { window.Sound.click(); modeAvatarStep(4); });
    if (avPrev) avPrev.addEventListener('click', function () { window.Sound.click(); modeAvatarStep(-4); });
    $('#btn-create-go').addEventListener('click', createRoom);
    $('#btn-join-go').addEventListener('click', joinRoom);
    $('#inp-code').addEventListener('input', function (e) {
      e.target.value = e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 5);
      peekCode();
    });
    $('#inp-code').addEventListener('keydown', function (e) { if (e.key === 'Enter') joinRoom(); });

    $('#btn-lobby-leave').addEventListener('click', function () { window.Sound.click(); leaveRoom(); });
    $('#btn-copy').addEventListener('click', function () { copyText(S.room.code).then(function () { toast(T('copied'), 'good'); }, function () { toast(S.room.code); }); });
    $('#lobby-code').addEventListener('click', function () { $('#btn-copy').click(); });
    $('#g-code').addEventListener('click', function () { copyText(S.room.code).then(function () { toast(T('copied'), 'good'); }, function () { toast(S.room.code); }); });
    $('#btn-share').addEventListener('click', function () {
      var code = S.room.code, link = inviteLink(code);
      if (navigator.share) navigator.share({ title: 'Ludo Party', text: T('shareText', { code: code }), url: link }).catch(function () { /* cancelled */ });
      else copyText(link).then(function () { toast(T('linkCopied'), 'good'); }, function () { toast(link); });
    });
    $('#btn-ready').addEventListener('click', function () {
      window.Sound.click();
      var p = playerOf(S.room, S.me.color);
      request('room:ready', { ready: !(p && p.ready) }, { noLoader: true }).then(function (r) { if (!r.ok) toast(errText(r.error), 'bad'); });
    });
    $('#btn-start').addEventListener('click', function () {
      window.Sound.click();
      request('game:start', {}).then(function (r) { if (!r.ok) { window.Sound.error(); toast(errText(r.error), 'bad'); } });
    });
    $('#btn-addbot').addEventListener('click', function () {
      window.Sound.click();
      request('room:addBot', {}, { noLoader: true }).then(function (r) { if (!r.ok) toast(errText(r.error), 'bad'); });
    });
    $$('#seg-timer button').forEach(function (b) {
      b.addEventListener('click', function () { window.Sound.click(); request('room:settings', { timer: +b.getAttribute('data-t') }, { noLoader: true }).then(function (r) { if (!r.ok) toast(errText(r.error), 'bad'); }); });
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
    $('#btn-emoji').addEventListener('click', function (e) { e.stopPropagation(); window.Sound.click(); var p = $('#emoji-panel'); p.hidden = !p.hidden; });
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

    ['#btn-settings', '#btn-g-settings', '#btn-lobby-settings'].forEach(function (s) { $(s).addEventListener('click', function () { window.Sound.click(); syncSettingsUI(); openModal('modal-settings'); }); });
    $('#btn-help').addEventListener('click', function () { window.Sound.click(); openModal('modal-help'); });
    $('#btn-sound').addEventListener('click', toggleSfx);
    $('#btn-g-sound').addEventListener('click', toggleSfx);
    $('#tg-sfx').addEventListener('click', toggleSfx);
    $('#tg-music').addEventListener('click', function () { togglePref('music', function () { window.Sound.setMusic(prefs.music); }); });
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
    $('#btn-style').addEventListener('click', function () { window.Sound.click(); openStyle('menu'); });
    $('#btn-lobby-style').addEventListener('click', function () { window.Sound.click(); openStyle('lobby'); });
    $('#btn-style-back').addEventListener('click', function () { window.Sound.click(); closeStyle(); });
    $$('#style-tabs button').forEach(function (b) { b.addEventListener('click', function () { window.Sound.click(); ST.tab = b.getAttribute('data-tab'); renderStyle(); }); });
    var styleApply = $('#btn-style-apply');
    if (styleApply) styleApply.addEventListener('click', function () { window.Sound.click(); closeStyle(); });
    var styleCoins = $('#store-coins');
    if (styleCoins) styleCoins.textContent = String(window.Menu && window.Menu.coinsOf ? window.Menu.coinsOf(profile) : (profile.coins || 0));
    $('#btn-chat-g').addEventListener('click', function () { window.Sound.click(); openChat(); });
    $('#btn-chat-emoji').addEventListener('click', function () { window.Sound.click(); var ce = $('#chat-emoji'); ce.hidden = !ce.hidden; });
    // Chat sheet mobile events
    $('#btn-chat-sheet-send').addEventListener('click', sendSheetChat);
    $('#chat-sheet-input').addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); sendSheetChat(); } });
    $('#btn-chat-sheet-emoji').addEventListener('click', function () {
      window.Sound.click();
      $$('.chat-sheet-tab').forEach(function (b) { b.classList.toggle('active', b.getAttribute('data-tab') === 'emoji'); });
      $('#chat-sheet-chat').hidden = true;
      $('#chat-sheet-emoji-panel').hidden = false;
      buildSheetEmojiPanel();
    });
    $$('.chat-sheet-tab').forEach(function (b) {
      b.addEventListener('click', function () {
        window.Sound.click();
        var tab = b.getAttribute('data-tab');
        $$('.chat-sheet-tab').forEach(function (tb) { tb.classList.toggle('active', tb === b); });
        $('#chat-sheet-chat').hidden = tab !== 'chat';
        $('#chat-sheet-emoji-panel').hidden = tab !== 'emoji';
        if (tab === 'emoji') buildSheetEmojiPanel();
      });
    });
    // Close sheet on backdrop click
    $('#chat-sheet-mobile').addEventListener('pointerdown', function (e) {
      if (e.target === this) closeSheet();
    });
    window.addEventListener('resize', placeChat);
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
  });
  socket.on('disconnect', function () {
    S.connected = false; S.wasDown = true; S.moving = false; S.rolling = false;
    banner(T('netLost'), true);
    renderControls();
  });
  socket.on('connect_error', function () { banner(S.everConnected ? T('netLost') : T('connecting'), true); });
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

  // test hook (only with ?debug=1): lets automated tests find on-screen positions of 3D objects
  if (/[?&]debug=1/.test(location.search)) window.__ludo = { S: S, showResult: showResult };

  /* ---------- boot ---------- */
  window.Sound.setSfx(prefs.sfx);
  window.Sound.setMusic(prefs.music);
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
