(function () {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const $$ = (sel) => Array.prototype.slice.call(document.querySelectorAll(sel));
  const log = (msg) => { const p = $('ba-logtext'); if (p) { p.textContent += msg + '\n'; p.scrollTop = p.scrollHeight; } };

  const socket = io({ transports: ['websocket'] });
  // The seat is kept in this browser so a reload returns to the same match.
  const SESSION_KEY = 'ludo.battle.session';
  function saveSession() { try { localStorage.setItem(SESSION_KEY, JSON.stringify(me)); } catch (e) { /* private mode */ } }
  function clearSession() { try { localStorage.removeItem(SESSION_KEY); } catch (e) { /* ignore */ } }
  function loadSession() {
    try {
      const v = JSON.parse(localStorage.getItem(SESSION_KEY) || 'null');
      return v && typeof v.code === 'string' && typeof v.pid === 'string' ? v : null;
    } catch (e) { return null; }
  }
  let me = loadSession();
  let lastState = null;
  let myColor = null;
  let createColor = 'red';
  let joinColor = 'green';
  let lobbyColor = null;

  // The player name comes from the profile saved in the main menu, so the
  // arena never asks for it again.
  const SAVED = (function () { try { return JSON.parse(localStorage.getItem('ludo.profile') || '{}') || {}; } catch (e) { return {}; } })();
  const playerName = (typeof SAVED.name === 'string' && SAVED.name.trim().slice(0, 14)) || 'Player';
  const playerAvatar = (typeof SAVED.avatar === 'number' && SAVED.avatar >= 0 && SAVED.avatar < 40) ? SAVED.avatar : 1;
  const COLORS = ['red', 'green', 'yellow', 'blue'];
  // Same emoji list as Classic (app.js) so a seat avatar looks identical.
  const AVATARS = ['\u{1F981}', '\u{1F42F}', '\u{1F98A}', '\u{1F43C}', '\u{1F438}', '\u{1F419}', '\u{1F984}', '\u{1F432}', '\u{1F985}', '\u{1F42C}', '\u{1F431}', '\u{1F916}',
    '\u{1F436}', '\u{1F43A}', '\u{1F989}', '\u{1F422}', '\u{1F988}', '\u{1F412}', '\u{1F98B}', '\u{1F427}', '\u{1F996}', '\u{1F418}', '\u{1F993}', '\u{1F428}', '\u{1F99C}', '\u{1F41D}', '\u{1F994}', '\u{1F433}',
    '\u{1F920}', '\u{1F977}', '\u{1F9D9}', '\u{1F9DB}', '\u{1F9DC}', '\u{1F9B8}', '\u{1F478}', '\u{1F934}', '\u{1F47E}', '\u{1F987}', '\u{1F385}', '\u{1F47B}'];
  if (COLORS.indexOf(SAVED.color) >= 0) { createColor = SAVED.color; joinColor = SAVED.color; }
  ['create-name', 'join-name'].forEach(function (id) { var el = $(id); if (el) el.value = playerName; });
  function T(k) { return (window.I18N && window.I18N.t) ? window.I18N.t(k) : k; }
  function EN() { return !!(window.I18N && window.I18N.lang === 'en'); }
  function bi(ar, en) { return EN() ? en : ar; }
  function toast(msg) {
    const box = $('toasts');
    if (!box) return;
    while (box.children.length >= 3) box.removeChild(box.firstChild);
    const d = document.createElement('div');
    d.className = 'toast';
    d.textContent = msg;
    box.appendChild(d);
    setTimeout(function () { if (d.parentNode) d.parentNode.removeChild(d); }, 2700);
  }
  // Seat colour comes from the same palette Classic uses, so the notch and the
  // avatar ring match to the pixel.
  function palMain(c) {
    try {
      const P = (window.Board && window.Board.PAL) || (window.LudoPalette && window.LudoPalette.pawns('jewel'));
      if (P && P[c] && P[c].main) return P[c].main;
    } catch (e) { /* fall through */ }
    return colorHex(c);
  }

  function show(name) {
    document.body.setAttribute('data-screen', name);
    $$('.screen').forEach(function (s) {
      var on = s.id === 'screen-' + name;
      s.classList.toggle('active', on);
    });
  }

  function setStatus(s) { /* no status element in classic shell; keep quiet */ }

  function isDeepLinked() {
    try {
      const p = new URLSearchParams(location.search);
      return !!(p.get('room') || p.get('code'));
    } catch (e) { return false; }
  }
  let quickStarting = false;
  // Battle opens straight into a match against bots, with the saved name.
  function quickStartBattle() {
    if (me || quickStarting || isDeepLinked()) return;
    quickStarting = true;
    socket.emit('battle:create-bot-match', Object.assign(profile(playerName, createColor), { botCount: 3, difficulty: 'normal' }), (r) => {
      quickStarting = false;
      if (!r || !r.ok) {
        log('bot match error: ' + (r && r.error));
        toast(bi('تعذر بدء المباراة', 'Could not start the match'));
        return;
      }
      me = { code: r.code, pid: r.pid, color: r.color };
      saveSession();
      myColor = r.color;
      lobbyColor = r.color;
      if (window.BattleFXController) window.BattleFXController.setMyColor(myColor);
      show('game');
      log('bot match started ' + r.code);
    });
  }
  socket.on('connect', () => {
    log('connected');
    if (!me) { quickStartBattle(); return; }
    socket.emit('battle:rejoin', { code: me.code, pid: me.pid }, (r) => {
      if (r && r.ok) {
        myColor = r.color;
        if (window.BattleFXController) window.BattleFXController.setMyColor(myColor);
        saveSession();
        log('rejoined ' + r.code);
        return;
      }
      log('rejoin err: ' + (r && r.error));
      // The room is gone (or the seat expired): start a fresh match instead of hanging.
      clearSession(); me = null; myColor = null;
      quickStartBattle();
    });
  });
  socket.on('disconnect', () => { log('disconnected'); });
  socket.on('battle:state', (st) => { render(st); lastState = st; });

  function populateColors(containerId, selected, onChange) {
    const el = $(containerId);
    if (!el) return;
    el.innerHTML = '';
    COLORS.forEach((c) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'color-btn' + (c === selected ? ' on' : '');
      b.setAttribute('data-color', c);
      b.style.cssText = 'width:36px;height:36px;border-radius:50%;border:2px solid #fff;margin:4px;background:' + colorHex(c) + ';cursor:pointer;';
      b.onclick = () => { onChange(c); populateColors(containerId, c, onChange); };
      el.appendChild(b);
    });
  }
  function colorHex(c) { return { red: '#d30d1c', green: '#25aa4d', yellow: '#f2b81e', blue: '#2f7ce0' }[c] || '#888'; }

  populateColors('create-colors', createColor, (c) => { createColor = c; });
  populateColors('join-colors', joinColor, (c) => { joinColor = c; });

  function profile(name, color) {
    return { name: name || playerName, avatar: playerAvatar, color: color || null };
  }

  // navigation back buttons
  document.addEventListener('click', (e) => {
    const t = e.target.closest('[data-nav]');
    if (t) {
      const target = t.getAttribute('data-nav');
      if (target === 'menu' || target === 'mode') location.href = '/';
    }
  });

  // create
  const btnCreateGo = $('btn-create-go');
  if (btnCreateGo) btnCreateGo.onclick = () => {
    const name = playerName;
    socket.emit('battle:create-room', profile(name, createColor), (r) => {
      if (!r || !r.ok) { log('create error: ' + (r && r.error)); return; }
      me = { code: r.code, pid: r.pid, color: r.color };
      saveSession();
      myColor = r.color;
      lobbyColor = r.color;
      if (window.BattleFXController) window.BattleFXController.setMyColor(myColor);
      const lc = $('lobby-code'); if (lc) lc.textContent = r.code;
      show('lobby');
      // The Battle server wants every seat ready, the host included, and the
      // host's ready button is hidden — so the host is ready from the start.
      socket.emit('battle:ready', { ready: true }, function () {});
      log('created room ' + r.code);
    });
  };

  // join
  const btnJoinGo = $('btn-join-go');
  if (btnJoinGo) btnJoinGo.onclick = () => {
    const code = ($('inp-code') && $('inp-code').value || '').trim().toUpperCase();
    const name = (($('join-name') && $('join-name').value.trim()) || playerName);
    socket.emit('battle:join-room', Object.assign(profile(name, joinColor), { code: code }), (r) => {
      if (!r || !r.ok) { log('join error: ' + (r && r.error)); return; }
      me = { code: r.code, pid: r.pid, color: r.color };
      saveSession();
      myColor = r.color;
      lobbyColor = r.color;
      if (window.BattleFXController) window.BattleFXController.setMyColor(myColor);
      const lc = $('lobby-code'); if (lc) lc.textContent = r.code;
      show('lobby');
      log('joined ' + r.code);
    });
  };

  // lobby controls
  const btnLobbyLeave = $('btn-lobby-leave');
  if (btnLobbyLeave) btnLobbyLeave.onclick = () => {
    socket.emit('battle:leave-room', {}, (r) => { log('leave: ' + JSON.stringify(r)); me = null; myColor = null; clearSession(); disposeBoard(); location.href = '/'; });
  };
  // The lobby keeps the Classic buttons. Battle has no chat, settings, style
  // editor or in-room bot on the server, so those say so instead of pretending.
  function notAvailable() {
    return (window.I18N && window.I18N.lang === 'en') ? 'Not available in Battle Arena yet' : 'غير متاح في Battle Arena حالياً';
  }
  function playerOf(color) {
    const list = (lastState && lastState.players) || [];
    for (let i = 0; i < list.length; i++) if (list[i] && list[i].color === color) return list[i];
    return null;
  }
  function palDark(c) {
    try {
      const P = (window.Board && window.Board.PAL) || (window.LudoPalette && window.LudoPalette.pawns('jewel'));
      if (P && P[c] && P[c].dark) return P[c].dark;
    } catch (e) { /* fall through */ }
    return colorHex(c);
  }
  // Same four colour dots as Classic: mine is selected, taken seats are disabled.
  function renderLobbyColors(byColor) {
    const box = $('lobby-colors');
    if (!box) return;
    box.innerHTML = '';
    COLORS.forEach((c) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'color-dot' + (c === myColor ? ' sel' : '');
      b.style.setProperty('--c', palMain(c));
      b.style.setProperty('--cd', palDark(c));
      b.disabled = !!(byColor && byColor[c] && c !== myColor);
      b.setAttribute('aria-label', T('c.' + c));
      b.setAttribute('aria-pressed', String(c === myColor));
      b.innerHTML = '<img class="ic" src="/assets/icons/with/check_mark.svg" alt="" draggable="false">';
      b.onclick = function () { toast(notAvailable()); };
      box.appendChild(b);
    });
  }

  const btnReady = $('btn-ready');
  if (btnReady) btnReady.onclick = () => {
    const mine = playerOf(myColor);
    socket.emit('battle:ready', { ready: !(mine && mine.ready) }, (r) => { if (!r || !r.ok) log('ready err: ' + (r && r.error)); });
  };
  const btnStart = $('btn-start');
  if (btnStart) btnStart.onclick = () => { socket.emit('battle:start', {}, (r) => { if (!r || !r.ok) log('start err: ' + (r && r.error)); }); };
  ['btn-lobby-chat', 'btn-lobby-settings', 'btn-lobby-style'].forEach((id) => {
    const b = $(id);
    if (b) b.onclick = () => toast(notAvailable());
  });

  // share/copy
  function inviteLink() {
    const code = (me && me.code) ? me.code : (($('inp-code') && $('inp-code').value || '').trim().toUpperCase());
    return location.origin + '/battle.html?room=' + encodeURIComponent(code);
  }
  function copyText(t) {
    if (navigator.clipboard && navigator.clipboard.writeText) return navigator.clipboard.writeText(t);
    return new Promise((resolve, reject) => {
      const ta = document.createElement('textarea'); ta.value = t; document.body.appendChild(ta); ta.select();
      try { document.execCommand('copy'); resolve(); } catch (e) { reject(e); }
      document.body.removeChild(ta);
    });
  }
  const btnCopy = $('btn-copy');
  if (btnCopy) btnCopy.onclick = async () => { try { await copyText(inviteLink()); log('link copied'); } catch (e) { log('copy failed'); } };
  const btnShare = $('btn-share');
  if (btnShare) btnShare.onclick = async () => {
    const link = inviteLink();
    if (navigator.share) { try { await navigator.share({ title: 'Battle Arena', text: 'انضم إلى غرفتي', url: link }); log('shared'); return; } catch (e) {} }
    window.open('https://wa.me/?text=' + encodeURIComponent('انضم إلى غرفتي: ' + link), '_blank');
  };
  const lobbyCodeBtn = $('lobby-code');
  if (lobbyCodeBtn) lobbyCodeBtn.onclick = async () => { try { await copyText(me ? me.code : ''); log('code copied'); } catch (e) {} };

  const botModal = $('ba-bot-modal');
  const btnBotOpen = $('btn-bot-open');
  if (btnBotOpen && botModal) btnBotOpen.onclick = () => { botModal.style.display = 'flex'; };
  // The server has no add-bot-to-room event. The lobby keeps the Classic button,
  // but a new match would drop the player out of the room, so it only tells you.
  const btnAddBot = $('btn-addbot');
  if (btnAddBot) btnAddBot.onclick = () => toast(notAvailable());
  const botCancel = $('ba-bot-cancel');
  if (botCancel && botModal) botCancel.onclick = () => { botModal.style.display = 'none'; };
  const botStart = $('ba-bot-start');
  if (botStart) botStart.onclick = () => {
    const botCount = parseInt(($('ba-bot-count') && $('ba-bot-count').value) || '1', 10);
    const difficulty = ($('ba-bot-diff') && $('ba-bot-diff').value) || 'normal';
    const name = playerName;
    socket.emit('battle:create-bot-match', Object.assign(profile(name, createColor), { botCount: botCount, difficulty: difficulty }), (r) => {
      if (!r || !r.ok) { log('bot match error: ' + (r && r.error)); return; }
      me = { code: r.code, pid: r.pid, color: r.color };
      saveSession();
      myColor = r.color;
      lobbyColor = r.color;
      if (window.BattleFXController) window.BattleFXController.setMyColor(myColor);
      if (botModal) botModal.style.display = 'none';
      show('game');
      log('bot match started ' + r.code);
    });
  };

  let deepLinked = false;
  // deep link
  (function deepLink() {
    try {
      const params = new URLSearchParams(location.search);
      const code = params.get('room') || params.get('code');
      if (code) {
        const inp = $('inp-code'); if (inp) inp.value = code.toUpperCase();
        deepLinked = true;
        log('deep link room: ' + code.toUpperCase());
      }
    } catch (e) {}
  })();

  // --- 3D board integration ---
  var board = null;
  var boardLoading = null;
  var GLBoardCls = null;
  var lastRollSig = null;

  function rollIfMine() {
    var st = lastState;
    if (!st || !st.game || !myColor) return;
    var g = st.game;
    if (g.players[g.turnIndex] !== myColor) return;
    if (g.turnPhase !== 'roll') return;
    emit('battle:roll-dice', { opId: 'roll-' + Date.now() }, function (r) { if (r && r.ok) log('rolled ' + r.roll); });
  }

  // Power-up targeting sits in front of the normal piece tap: tap a power-up,
  // then tap the piece it should hit.
  function onBoardPick(color, piece) {
    var st = lastState;
    if (!st || !st.game) return;
    var g = st.game;
    if (g.winner) return;
    if (puTarget) {
      if (puTarget === 'shield') {
        if (color === myColor) return usePowerup('shield', { piece: piece });
        return;
      }
      if (puTarget === 'freeze' || puTarget === 'magnet' || puTarget === 'steal') {
        if (color !== myColor) return usePowerup(puTarget, { targetColor: color, targetPiece: piece });
        return;
      }
      if (puTarget === 'teleport') {
        if (color === myColor) return usePowerup('teleport', { piece: piece });
        return;
      }
      if (puTarget === 'swap') {
        if (color !== myColor) {
          if (puSwapFrom == null) { setPowerupHint(bi('اختر قطعتك أولاً', 'Pick your piece first')); return; }
          return usePowerup('swap', { piece: puSwapFrom, targetColor: color, targetPiece: piece });
        }
        puSwapFrom = piece;
        setPowerupHint(bi('الآن اضغط قطعة الخصم', 'Now tap the enemy piece'));
        return;
      }
      return;
    }
    if (color !== myColor) return;
    if (g.players[g.turnIndex] !== myColor) return;
    if (g.turnPhase !== 'move') return;
    emit('battle:move-piece', { piece: piece, opId: 'mv-' + Date.now() });
  }

  // The 3D table fires these callbacks itself (dice tap / pawn tap).
  function wireBoard(b) {
    if (!b) return b;
    b.onDiceTap = function () { rollIfMine(); };
    b.onPick = onBoardPick;
    return b;
  }

  function skinsFromState(st) {
    var m = {};
    var players = (st && st.game && st.game.players) ? st.game.players : (st && st.players ? st.players : []);
    players.forEach(function (p) {
      if (!p) return;
      var def = (window.CAT && window.CAT.DEFAULT_SKIN) || { pawn: 'classic', finish: 'glossy', dice: 'ivory', frame: 'none' };
      m[p.color] = Object.assign({}, def);
    });
    return m;
  }

  function ensureDep(src, check) {
    if (check()) return Promise.resolve(true);
    return new Promise(function (res) {
      var s = document.createElement('script');
      s.src = src;
      s.onload = function () { res(check()); };
      s.onerror = function () { res(false); };
      document.head.appendChild(s);
    });
  }
  function loadGLBoardCls() {
    if (GLBoardCls) return Promise.resolve(GLBoardCls);
    if (boardLoading) return boardLoading;
    boardLoading = ensureDep('/js/palette.js?v=8.14.02b7', function(){ return !!window.LudoPalette; })
      .then(function(){ return ensureDep('/js/board-adapter.js?v=8.14.02b7', function(){ return !!window.BoardAdapter; }); })
      .then(function(){ return ensureDep('/js/board-art-battle.js?v=8.14.06', function(){ return !!window.LumenArtBattle; }); })
      .then(function(){ return import('/js/board3d-battle.js?v=8.14.56'); })
      .then(function (m) {
        GLBoardCls = (m && (m.Board3D || m.default)) || window.Board3D || null;
        return GLBoardCls;
      }).catch(function (e) { boardLoading = null; log('gl load err: ' + e); return null; });
    return boardLoading;
  }

  function loadScript(src) {
    return new Promise(function (res) {
      var s = document.createElement('script');
      s.src = src;
      s.onload = function () { res(true); };
      s.onerror = function () { res(false); };
      document.head.appendChild(s);
    });
  }

  function createSvgBoard(host, skins) {
    var svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('width', '100%');
    svg.setAttribute('height', '100%');
    svg.id = 'ba-board-svg';
    host.appendChild(svg);
    var b = new window.BoardBattle(svg, skins, { theme: 'castle' });
    if (window.Pawns3DBattle && window.Pawns3DBattle.attach) { window.Pawns3DBattle.attach(b); }
    else {
      import('/js/pawns3d-battle.js?v=8.14.02b7').then(function (m) {
        var P = (m && m.Pawns3D) || window.Pawns3DBattle;
        if (P && P.attach && b && !b.p3d) P.attach(b);
      }).catch(function () {});
    }
    board = wireBoard(b);
    return board;
  }

  function ensureBoard(st) {
    if (board) return Promise.resolve(board);
    var host = $('board-frame');
    if (!host) return Promise.resolve(null);
    host.innerHTML = '';
    return loadGLBoardCls().then(function (cls) {
      var skins = skinsFromState(st || lastState);
      if (cls) {
        try {
                     board = wireBoard(new cls(host, skins, { theme: 'castle', cameraMap: '2' }));
          return board;
        } catch (e) { board = null; log('gl board err: ' + e); }
      }
      if (!window.BoardBattle) {
        return ensureDep('/js/palette.js?v=8.14.02b7', function(){ return !!window.LudoPalette; })
          .then(function(){ return ensureDep('/js/board-adapter.js?v=8.14.02b7', function(){ return !!window.BoardAdapter; }); })
          .then(function(){ return ensureDep('/js/board-art-battle.js?v=8.14.06', function(){ return !!window.LumenArtBattle; }); })
          .then(function(){ return loadScript('/js/board-battle.js?v=8.14.02b7'); })
          .then(function (ok) {
            if (!ok || !window.BoardBattle) return null;
            return createSvgBoard(host, skins);
          });
      }
      return createSvgBoard(host, skins);
    });
  }

  function updateBoard(st) {
    if (!st || !st.game) return;
    var g = st.game;
    ensureBoard(st).then(function (b) {
      if (!b) return;
      var snap = {};
      if (g.pieces) {
        Object.keys(g.pieces).forEach(function (c) { snap[c] = (g.pieces[c] || []).slice(); });
      }
      try { b.update(snap, false); } catch (e) { log('board update err: ' + e); }
      // Power-up markers and live bombs on the table.
      try { if (typeof b.setPickups === 'function') b.setPickups(g.powerCells || {}, g.bombs || [], g.frozen || {}); } catch (e) {}
      try { if (typeof b.setTurn === 'function') b.setTurn(g.players[g.turnIndex]); } catch (e) {}
      // Animate the table dice once per authoritative roll.
      var sig = (g.opLog ? g.opLog.length : 0) + '|' + g.dice;
      if (g.dice != null && sig !== lastRollSig) {
        lastRollSig = sig;
        try { if (typeof b.rollDice === 'function') b.rollDice(g.dice); } catch (e) {}
      }
      // Highlight the pieces the server will accept for this roll.
      try {
        var mine = me && g.players[g.turnIndex] === myColor;
        if (mine && g.turnPhase === 'move' && g.dice != null && window.Battle && window.Battle.legalPieces) {
          b.setLegal(myColor, window.Battle.legalPieces(g, myColor), g.dice);
        } else if (typeof b.clearLegal === 'function') {
          b.clearLegal();
        }
      } catch (e) {}
    });
  }

  function disposeBoard() {
    if (board && typeof board.dispose === 'function') { try { board.dispose(); } catch (e) {} }
    board = null;
    var host = $('board-frame');
    if (host) host.innerHTML = '';
  }

  // emit helper
  function emit(ev, data, cb) {
    socket.emit(ev, data || {}, (r) => {
      if (cb) cb(r);
      if (r && !r.ok) log(ev + ' error: ' + r.error);
    });
  }

  // ---------- Power-up bar ----------
  const PU = {
    shield: { icon: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="M9 12l2 2 4-4"/></svg>', ar: 'درع', en: 'Shield' },
    freeze: { icon: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2v20M2 12h20M4.93 4.93l14.14 14.14M19.07 4.93L4.93 19.07"/><circle cx="12" cy="12" r="2" fill="currentColor"/></svg>', ar: 'تجميد', en: 'Freeze' },
    swap: { icon: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M7 16l-4-4 4-4M17 8l4 4-4 4M3 12h18"/></svg>', ar: 'تبديل', en: 'Swap' },
    magnet: { icon: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 3v10a6 6 0 0 0 12 0V3M6 3H4M18 3h2M6 8h4M18 8h-4"/></svg>', ar: 'مغناطيس', en: 'Magnet' },
    steal: { icon: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2l3 7h7l-5.5 4 2 7L12 16l-6.5 4 2-7L2 9h7z"/></svg>', ar: 'سرقة', en: 'Steal' },
    teleport: { icon: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14M12 5l7 7-7 7"/><circle cx="5" cy="12" r="2"/></svg>', ar: 'انتقال', en: 'Teleport' }
  };
  const RARITY = { shield: 'common', freeze: 'common', magnet: 'rare', swap: 'rare', steal: 'epic', teleport: 'epic' };
  let puTarget = null;
  let puSwapFrom = null;
  let puHint = '';

  function puLabel(kind) { const p = PU[kind]; return p ? bi(p.ar, p.en) : kind; }
  // Targeting guidance reuses the Classic status line in the dock.
  function setPowerupHint(msg) {
    puHint = msg || '';
    const el = $('status');
    if (el && puHint) el.textContent = puHint;
  }
  function resetPowerupTarget() {
    puTarget = null; puSwapFrom = null; puHint = '';
    if (board) board.powerupMode = false;
  }

  function powerupTargets(kind, g) {
    const L = window.Ludo; const out = [];
    if (!g || !myColor) return out;
    const colors = g.players || [];
    if (kind === 'shield' || kind === 'teleport') {
      for (let i = 0; i < 4; i++) {
        const pos = (g.pieces[myColor] || [])[i];
        if (pos == null || pos < 0) continue;
        if (kind === 'shield' && (g.shields && g.shields[myColor] && g.shields[myColor][i])) continue;
        out.push({ color: myColor, piece: i, label: bi('قطعتك ' + (i + 1), 'Your piece ' + (i + 1)) });
      }
    } else if (kind === 'freeze' || kind === 'magnet' || kind === 'steal') {
      colors.forEach(function (tc) {
        if (tc === myColor) return;
        for (let ti = 0; ti < 4; ti++) {
          const pos = (g.pieces[tc] || [])[ti];
          if (pos == null || pos < 0) continue;
          // range check for magnet/steal
          if (kind === 'magnet' || kind === 'steal') {
            let inRange = false;
            for (let i = 0; i < 4; i++) {
              const own = (g.pieces[myColor] || [])[i];
              if (own == null || own < 0) continue;
              const d = (L.trackIndex(tc, pos) - L.trackIndex(myColor, own) + L.TRACK_LEN) % L.TRACK_LEN;
              const limit = (kind === 'steal') ? 3 : 8;
              if (d >= 1 && d <= limit) inRange = true;
            }
            if (!inRange) continue;
          }
          if (kind === 'steal') {
            const cell = L.trackIndex(tc, pos);
            // safe cell protection
            if (L.SAFE && L.SAFE.indexOf(cell) >= 0) continue;
          }
          out.push({ color: tc, piece: ti, label: tc + ' ' + (ti + 1) });
        }
      });
    } else if (kind === 'swap') {
      // show enemy pieces; own piece selection handled first tap
      colors.forEach(function (tc) {
        if (tc === myColor) return;
        for (let ti = 0; ti < 4; ti++) {
          const pos = (g.pieces[tc] || [])[ti];
          if (pos == null || pos < 0) continue;
          out.push({ color: tc, piece: ti, label: tc + ' ' + (ti + 1) });
        }
      });
    }
    return out;
  }

  function powerupError(err) {
    const map = {
      ACTION_USED: [bi('استخدمت قدرة هذا الدور', 'One power-up per turn'), 'One power-up per turn'],
      NO_POWERUP: ['—', '—'],
      NOT_YOUR_TURN: [bi('ليس دورك', 'Not your turn'), 'Not your turn'],
      BAD_TARGET: [bi('هدف غير صالح', 'Invalid target'), 'Invalid target'],
      BAD_PIECE: [bi('قطعة غير صالحة', 'Invalid piece'), 'Invalid piece'],
      TARGET_SAFE: [bi('الخانة آمنة', 'Safe cell'), 'Safe cell'],
      ALREADY_SHIELDED: [bi('القطعة محمية', 'Already shielded'), 'Already shielded'],
      OUT_OF_RANGE: [bi('بعيد جداً', 'Too far'), 'Too far'],
      CELL_OCCUPIED: [bi('الخانة مشغولة', 'Cell is busy'), 'Cell is busy'],
      BAD_PHASE: [bi('استخدم البرق بعد الحركة', 'Use Lightning after your move'), 'Use Lightning after your move'],
      NO_EFFECT: [bi('لا أثر لهذه القدرة', 'No effect'), 'No effect'],
      GAME_OVER: [bi('انتهت المباراة', 'Game over'), 'Game over']
    };
    const m = map[err];
    return m ? m[EN() ? 1 : 0] : (err || bi('خطأ', 'Error'));
  }

  function usePowerup(kind, extra) {
    // Apply instantly: drop targeting UI right away, server state follows.
    resetPowerupTarget();
    if (lastState) render(lastState);
    const data = Object.assign({ kind: kind, opId: 'pu-' + Date.now() }, extra || {});
    socket.emit('battle:use-powerup', data, function (r) {
      if (!r || !r.ok) toast(powerupError(r && r.error));
      if (lastState) render(lastState);
    });
  }

  // A bomb needs a cell; the player does not pick cells in this UI, so the
  // nearest free cell ahead of a pawn is used.
  function bombNodeFor(g) {
    const L = window.Ludo;
    if (!L || !g.pieces) return null;
    const mine = g.pieces[myColor] || [];
    for (let step = 2; step <= 6; step++) {
      for (let i = 0; i < 4; i++) {
        const pos = mine[i];
        if (pos < 0 || pos > L.LAST_TRACK) continue;
        const p = pos + step;
        if (p > L.LAST_TRACK) continue;
        const node = (L.START[myColor] + p) % 52;
        if (L.SAFE.has(node)) continue;
        if ((g.bombs || []).some(function (b) { return b.node === node; })) continue;
        let busy = false;
        (g.players || []).forEach(function (c) {
          (g.pieces[c] || []).forEach(function (q) {
            if (q >= 0 && q <= L.LAST_TRACK && (L.START[c] + q) % 52 === node) busy = true;
          });
        });
        if (!busy) return node;
      }
    }
    return null;
  }

  function tapPowerup(kind, canUse) {
    if (!canUse) { toast(bi('انتظر دورك', 'Wait for your turn')); return; }
    if (puTarget === kind) { resetPowerupTarget(); render(lastState); return; }
    puTarget = kind; puSwapFrom = null;
    if (board) board.powerupMode = true;
    if (kind === 'shield' || kind === 'teleport') setPowerupHint(bi('اضغط إحدى قطعك', 'Tap one of your pieces'));
    else if (kind === 'swap') setPowerupHint(bi('اضغط قطعتك', 'Tap your piece'));
    else setPowerupHint(bi('اضغط قطعة خصم', 'Tap an enemy piece'));
    render(lastState);
  }

  function renderPowerups(g, host) {
    const bar = $('pu-bar');
    if (!bar) return;
    bar.innerHTML = '';
    bar.hidden = true;
    return;
    if (!g) { bar.hidden = true; return; }
    bar.hidden = false;
    // After a win the host can deal a new match on the same table.
    if (g.winner && host === myColor) {
      const again = document.createElement('button');
      again.type = 'button';
      again.className = 'pu-slot on';
      again.innerHTML = '<span class="pu-ico" aria-hidden="true">\u21bb</span><span class="pu-name"></span>';
      again.lastChild.textContent = bi('مباراة جديدة', 'New match');
      again.onclick = function () {
        socket.emit('battle:restart', {}, function (r) {
          if (!r || !r.ok) toast(powerupError(r && r.error));
        });
      };
      bar.appendChild(again);
      return;
    }
    const mine = (g.inventory && g.inventory[myColor]) || [];
    const isMyTurn = (g.players[g.turnIndex] === myColor) && !g.winner;
    const canUse = isMyTurn && !g.turnActionUsed;

    if (!mine.length) {
      const s = document.createElement('span');
      s.className = 'pu-empty';
      s.textContent = bi('لا توجد قدرات — اجمعها من الخانات المعلّمة', 'No power-ups yet — collect them on marked cells');
      bar.appendChild(s);
    }
    mine.forEach(function (kind) {
      const meta = PU[kind] || { icon: '?', ar: kind, en: kind };
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'pu-slot' + (puTarget === kind ? ' on' : '') + ' rarity-' + (RARITY[kind] || 'common');
      b.setAttribute('data-kind', kind);
      b.setAttribute('data-rarity', RARITY[kind] || 'common');
      b.setAttribute('aria-pressed', String(puTarget === kind));
      b.setAttribute('aria-label', puLabel(kind));
      b.title = puLabel(kind) + ' — ' + (RARITY[kind] || 'common');
      b.disabled = !canUse;
      // cooldown status
      const cd = (g.lastPowerup && g.lastPowerup[myColor] === kind);
      if (cd) b.setAttribute('data-status', 'cooldown');
      else if (!canUse) b.setAttribute('data-status', 'wait');
      else b.setAttribute('data-status', 'ready');
      b.innerHTML = '<span class="pu-ico" aria-hidden="true">' + meta.icon + '</span><span class="pu-name"></span>';
      b.lastChild.textContent = puLabel(kind);
      b.onclick = function () { tapPowerup(kind, canUse); };
      bar.appendChild(b);
    });

    // Cancel button while targeting.
    if (puTarget) {
      const cb = document.createElement('button');
      cb.type = 'button';
      cb.className = 'pu-slot pu-cancel';
      cb.setAttribute('aria-label', bi('إلغاء', 'Cancel'));
      cb.innerHTML = '<span class="pu-ico" aria-hidden="true">×</span><span class="pu-name"></span>';
      cb.lastChild.textContent = bi('إلغاء', 'Cancel');
      cb.onclick = function () { resetPowerupTarget(); render(lastState); };
      bar.appendChild(cb);

      // Target chips: explicit, tappable targets so the user sees what to press.
      const targets = powerupTargets(puTarget, g);
      if (targets.length) {
        const wrap = document.createElement('div');
        wrap.className = 'pu-targets';
        targets.forEach(function (t) {
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'pu-target-btn';
          btn.textContent = t.label;
          btn.onclick = function () { onBoardPick(t.color, t.piece); };
          wrap.appendChild(btn);
        });
        bar.appendChild(wrap);
      }
    }

    // Shielded pieces get a small mark so the effect is visible.
    const shields = (g.shields && g.shields[myColor]) || {};
    const frozen = (g.frozen && g.frozen[myColor]) || {};
    const notes = [];
    if (Object.keys(shields).length) notes.push(bi('درع على قطعة', 'Shield active'));
    if (Object.keys(frozen).length) notes.push(bi('قطعة مجمّدة', 'A piece is frozen'));
    if (notes.length) {
      const s = document.createElement('span');
      s.className = 'pu-note';
      s.textContent = notes.join(' · ');
      bar.appendChild(s);
    }

    // Dim the board while targeting an enemy piece.
    const stage = document.querySelector('#screen-game .stage');
    if (stage) stage.classList.toggle('pu-targeting', !!puTarget);
  }

  // wire Classic roll controls
  const baRoll = $('ba-roll'); if (baRoll) baRoll.onclick = rollIfMine;
  // Classic dice: the big cube and the roll button must both throw.
  const diceBtn = $('dice'); if (diceBtn) diceBtn.onclick = rollIfMine;
  const classicRoll = $('btn-roll'); if (classicRoll) classicRoll.onclick = rollIfMine;

  function render(st) {
    if (!st) return;
    if (window.BattleFXController) {
      const changed = !lastState || (lastState.version !== st.version) || (lastState.game && st.game && lastState.game.version !== st.game.version);
      if (changed) window.BattleFXController.onState(lastState, st);
      if (myColor) window.BattleFXController.setMyColor(myColor);
    }
    if (!me) { show('game'); return; }
    if (!st.started) { show('lobby'); }
    else { show('game'); }

    // lobby seats (always four, like Classic)
    const slots = $('lobby-slots');
    const byColor = {};
    (st.players || []).forEach((p) => { if (p) byColor[p.color] = p; });
    if (slots && st.players) {
      slots.innerHTML = '';
      COLORS.forEach((c) => {
        const p = byColor[c];
        const d = document.createElement('div');
        d.className = 'slot' + (p ? '' : ' empty') + (myColor === c ? ' me' : '');
        d.setAttribute('data-color', c);
        d.style.setProperty('--c', palMain(c));
        const notch = document.createElement('span');
        notch.className = 'seat-notch'; notch.setAttribute('aria-hidden', 'true');
        d.appendChild(notch);
        if (!p) {
          d.insertAdjacentHTML('beforeend', '<span class="slot-dot"><svg viewBox="0 0 48 48" aria-hidden="true"><use href="#i-crest"/></svg></span><span class="muted"></span>');
          d.lastChild.textContent = T('waitingSeat');
        } else {
          const crest = document.createElement('span');
          crest.className = 'seat-crest'; crest.setAttribute('aria-hidden', 'true');
          crest.innerHTML = '<svg viewBox="0 0 48 48"><use href="#i-crest"/></svg>';
          d.appendChild(crest);
          const av = document.createElement('span');
          av.className = 'avatar';
          av.textContent = AVATARS[p.avatar] || AVATARS[0];
          av.style.setProperty('--ac', palMain(c));
          const info = document.createElement('div'); info.className = 'slot-info';
          const nm = document.createElement('b'); nm.textContent = p.name; info.appendChild(nm);
          if (st.host === c) {
            const h = document.createElement('span'); h.className = 'tag';
            h.innerHTML = '<img class="ic" src="/assets/icons/with/crown.svg" alt="" draggable="false">';
            h.appendChild(document.createTextNode(T('host')));
            info.appendChild(h);
          }
          d.appendChild(av); d.appendChild(info);
          const state = !p.connected ? 'off' : p.ready ? 'ok' : 'wait';
          const bd = document.createElement('span');
          bd.className = 'badge ' + state;
          bd.innerHTML = '<img class="ic" aria-hidden="true" src="/assets/icons/with/' + (state === 'off' ? 'warning' : state === 'ok' ? 'check_mark' : 'hourglass_not_done') + '.svg" alt="" draggable="false"><span></span>';
          bd.lastChild.textContent = !p.connected ? '\u2014' : p.ready ? T('ready') : '\u2026';
          d.appendChild(bd);
        }
        slots.appendChild(d);
      });
    }
    const lc = $('lobby-code'); if (lc && me) lc.textContent = me.code;

    // lobby actions: same rules as Classic — the host starts, a guest marks
    // ready, and the hint says what is missing.
    if (!st.started) {
      const present = (st.players || []).filter(Boolean);
      const count = present.length;
      const allReady = present.every((p) => p.ready || !p.connected || p.color === st.host);
      const iAmHost = st.host === myColor;
      const rb = $('btn-ready'), sb = $('btn-start'), hint = $('lobby-hint');
      if (rb) rb.hidden = iAmHost;
      if (sb) { sb.hidden = !iAmHost; sb.disabled = !(count >= 2 && allReady); }
      if (iAmHost) {
        if (hint) hint.textContent = count < 2 ? T('hintNeed') : allReady ? T('hintHost') : T('hintWaitReady');
      } else {
        const mine = byColor[myColor];
        const ready = !!(mine && mine.ready);
        if (rb) {
          rb.textContent = ready ? T('cancelReady') : T('imReady');
          rb.className = 'btn xl ' + (ready ? 'secondary' : 'primary');
        }
        if (hint) hint.textContent = ready ? T('hintGuestReady') : T('hintGuest');
      }
    }

    // Battle keeps no room rules on the server. The card matches Classic pixel
    // for pixel; a click says why nothing changes instead of failing silently.
    const rulesCard = $('room-rules');
    if (rulesCard && !rulesCard.dataset.wired) {
      rulesCard.dataset.wired = '1';
      rulesCard.addEventListener('click', function (e) {
        if (e.target.closest('button')) toast(notAvailable());
      });
      // The same defaults Classic shows: a 30s timer and a normal bot.
      const t30 = rulesCard.querySelector('#seg-timer button[data-t="30"]');
      if (t30) { t30.classList.add('on'); t30.setAttribute('aria-pressed', 'true'); }
      const bNormal = rulesCard.querySelector('#seg-bot button[data-l="normal"]');
      if (bNormal) { bNormal.classList.add('on'); bNormal.setAttribute('aria-pressed', 'true'); }
    }
    renderLobbyColors(byColor);

    const g = st.game;
    if (!g) return;

    if (g.winner && !window.__puWinnerAnnounced) {
      window.__puWinnerAnnounced = true;
      toast(bi('الفائز: ', 'Winner: ') + g.winner);
    }
    if (!g.winner) window.__puWinnerAnnounced = false;

    renderPowerups(g, st.host);

    // g-code display
    const gCodeText = $('g-code-text'); if (gCodeText && me) gCodeText.textContent = me.code;
    const gCount = $('g-count'); if (gCount) gCount.textContent = (g.players ? g.players.length : 0) + '/4';

    // status text
    const statusEl = $('status');
    if (statusEl && puTarget && puHint) {
      statusEl.textContent = puHint;
    } else if (statusEl) {
      const turnColor = g.players[g.turnIndex];
      const turnName = bi(turnColor === 'red' ? 'أحمر' : turnColor === 'green' ? 'أخضر' : turnColor === 'yellow' ? 'أصفر' : 'أزرق',
        turnColor);
      let msg = turnColor === myColor ? bi('دورك', 'Your turn') : bi('دور ', 'Turn: ') + turnName;
      if (g.turnPhase === 'roll') msg += bi(' — ارمِ النرد', ' — roll the dice');
      else if (g.turnPhase === 'move') msg += bi(' — حرّك قطعة', ' — move a piece');
      else if (g.dice != null) msg += ' — ' + g.dice;
      statusEl.textContent = msg;
    }

    updateBoard(st);

    const isMyTurn = (g.players[g.turnIndex] === myColor);
    const canRoll = isMyTurn && g.turnPhase === 'roll' && !g.winner;
    if (diceBtn) { diceBtn.disabled = !canRoll; diceBtn.classList.toggle('mine', canRoll); }
    if (classicRoll) { classicRoll.disabled = !canRoll; classicRoll.classList.toggle('pulse', canRoll); }
    if (!isMyTurn || g.turnPhase !== 'move') { if (puTarget) resetPowerupTarget(); }
  }

  const btnGExit = $('btn-g-exit'); if (btnGExit) btnGExit.onclick = () => { socket.emit('battle:leave-room', {}, (r) => { me = null; myColor = null; clearSession(); disposeBoard(); location.href = '/'; }); };
  const btnGCode = $('g-code'); if (btnGCode) btnGCode.onclick = async () => { try { await copyText(me ? me.code : ''); log('code copied'); } catch (e) {} };

  // fill all data-i18n labels (i18n.js only exposes I18N; it does not auto-apply)
  function applyI18n() { try { if (window.I18N && window.I18N.apply) window.I18N.apply(); } catch (e) {} }
  document.addEventListener('DOMContentLoaded', applyI18n);
  window.addEventListener('load', applyI18n);
  setTimeout(applyI18n, 300);
  setTimeout(applyI18n, 1200);

  // initial screen
  if (deepLinked) show('join'); else show('game');
})();
