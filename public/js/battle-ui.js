(function () {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const $$ = (sel) => Array.prototype.slice.call(document.querySelectorAll(sel));
  const log = (msg) => { const p = $('ba-logtext'); if (p) { p.textContent += msg + '\n'; p.scrollTop = p.scrollHeight; } };

  const socket = io({ auth:window.PalaceWallet?.auth()||{}, transports: ['websocket'] });
  const memory=RoyalMemory.install(socket,true);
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
  function arenaTheme(){
    let theme=SAVED.style?.theme;
    try{theme=JSON.parse(localStorage.getItem('ludo.profile')||'{}')?.style?.theme||theme;}catch{}
    return window.Catalog.THEMES.includes(theme)?theme:'classic';
  }
  let playerName = (typeof SAVED.name === 'string' && SAVED.name.trim().slice(0, 14)) || 'Player';
  let playerAvatar = (typeof SAVED.avatar === 'number' && SAVED.avatar >= 0 && SAVED.avatar < 40) ? SAVED.avatar : 1;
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
  socket.on('shop:wallet',({award})=>{
    if(award)toast(award.gold?'+'+award.gold+' 🪙 · +'+award.xp+' XP':bi('بلغت حد مكافآت اليوم','Daily reward limit reached'));
  });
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

  const invitation=(new URLSearchParams(location.search).get('room')||new URLSearchParams(location.search).get('code')||'').toUpperCase();
  if(invitation&&me?.code!==invitation)me=null;
  function home(){show(invitation?'join':'arena');}
  function failure(r){
    toast(({ROOM_FULL:'الغرفة ممتلئة',ROOM_NOT_FOUND:'الرمز غير صحيح أو الغرفة انتهت',ALREADY_STARTED:'المباراة بدأت',NOT_READY:'بانتظار جاهزية اللاعبين',TAKEN:'اللون محجوز',RATE:'انتظر قليلاً'})[r?.error]||'تعذّر إتمام الطلب');
  }
  function enter(r){
    if(!r?.ok)return failure(r);
    me={code:r.code,pid:r.pid,color:r.color};
    myColor=r.color;saveSession();
    history.replaceState(null,'','/battle.html');
  }
  let handed=null;
  $('btn-pass-go').onclick=()=>{$('pass-gate').hidden=true;};
  function pass(st){
    const next=st.game.players[st.game.turnIndex];
    myColor=next;
    if(st.game.winner){$('pass-gate').hidden=true;handed=null;return;}
    if(handed===next)return;
    handed=next;
    const p=playerOf(next);
    $('pass-avatar').textContent=AVATARS[p.avatar];
    $('pass-title').textContent='دور '+p.name;
    $('pass-sub').textContent='سلّم الجهاز للاعب التالي';
    $('btn-pass-go').textContent='أنا جاهز';
    $('pass-gate').hidden=false;
  }
  /* CX_PLATFORM_RECOVERY_111562 */
  let cxLastPlatformWake = -Infinity;

  function cxPlatformWake(){
    if(document.hidden ||
       navigator.onLine===false)return;

    window.CrownixViewport?.refresh();

    if(socket.connected || socket.active===true)return;

    const now=performance.now();

    if(now-cxLastPlatformWake<1000)return;

    cxLastPlatformWake=now;

    try{
      socket.connect();
    }catch(error){
      console.warn(
        '[CROWNIX] Platform reconnect:',
        error
      );
    }
  }

  document.addEventListener(
    'visibilitychange',
    cxPlatformWake
  );

  window.addEventListener(
    'pageshow',
    cxPlatformWake
  );

  window.addEventListener(
    'online',
    cxPlatformWake
  );

  socket.on('connect', () => {
    log('connected');
    if (!me) { home(); return; }
    socket.emit('battle:rejoin', { code: me.code, pid: me.pid }, (r) => {
      if (r && r.ok) {
        myColor = r.color;
        saveSession();
        log('rejoined ' + r.code);
        return;
      }
      log('rejoin err: ' + (r && r.error));

      /* CX_MATCH_RECOVERY_11145 */
      if(!r || !['ROOM_NOT_FOUND','NO_SESSION'].includes(r.error)){
        return;
      }

      clearSession(); me = null; myColor = null;
      home();
    });
  });
  socket.on('disconnect', () => { log('disconnected'); });
  // Show authoritative actions in order. Never let a later bot roll interrupt a duel.
  let stream=Promise.resolve(), pending=0;
  socket.on('battle:clock',msg=>{
    if(lastState?.code!==msg.code||lastState.scene?.id!==msg.id)return;
    lastState.deadline=msg.deadline;lastState.scene=null;
    if(!pending)drawSeats(lastState);
  });
  socket.on('battle:state',st=>{
    if(Number.isFinite(st.scene?.remaining))st.scene.until=Date.now()+st.scene.remaining;
    pending++;
    stream=stream.then(async()=>{
      if(!me||st.code!==me.code)return;
      if(st.game?.winner&&!st.local){
        try{
          const saved=JSON.parse(localStorage.getItem("ludo.profile")||"{}");
          if(window.PartyProgress.recordBattle(saved,st,me.color))localStorage.setItem("ludo.profile",JSON.stringify(saved));
        }catch(e){console.warn("Local result unavailable",e)}
      }
      // A resumed mobile tab can receive a backlog. Play the latest actions only.
      if(pending>4&&st.game&&!st.game.winner)return;
      if(!myColor)myColor=me.color;
      if(!st.game||st.game.winner||st.game.matchId!==lastState?.game?.matchId)planned=null;
      resetPowerupTarget();
      lastState=st;
      if(st.game){
        show('game');
        const b=await ensureBoard(st);
        if(!b)return;
        b.setRotation?.(st.local?0:(3-COLORS.indexOf(myColor)+4)%4,false);
        b.notice=(kind,c)=>toast((playerOf(c)?.name||c)+'  ·  '+puLabel(kind));
        drawSeats(st);
        $('status').textContent=!st.memoryMs&&st.game.event?.type==='roll'?bi('رمي النرد…','Rolling…'):bi('جارٍ اللعب…','Playing…');
        $('dice').disabled=true;
        $('btn-roll').disabled=true;
        $('pu-bar').inert=true;
        if(b.play)await b.play(st.game,st.scene);
        else {b.update(st.game.pieces,true);b.markCells(st.game);}
        RoyalMemory.present?.(st,st.game.winner?'victory':'entrance');
        if(st.local)pass(st);
        if(st.scene&&(st.local||myColor===st.game.players[st.game.turnIndex]||myColor===st.host&&st.players.find(p=>p.color===st.game.players[st.game.turnIndex])?.bot))
          socket.emit('battle:scene-done',{id:st.scene.id});
      }
    }).catch(err=>{console.error(err);if(board?.settle&&st.game)board.settle(st.game);})
    .finally(()=>{
      pending--;
      if(!pending&&lastState&&me){$('pu-bar').inert=!!lastState.scene;render(lastState);}
    });
  });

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
    return { kit,memoryMs:RoyalMemory.duration(),name: name || playerName, avatar: playerAvatar, color: color || null, skin:SAVED.style };
  }

  $('ab-name').value=playerName;
  const identityFields=[$('ab-name'),$('join-name')];
  for(const field of identityFields){
    field.readOnly=true;field.onclick=()=>PlayerCard.edit();
    field.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();PlayerCard.edit()}};
  }
  PlayerCard.bind(socket,{battle:true,avatars:AVATARS,apply:res=>{
    RoyalMemory.inventory?.(res.royalInventory);
    const identity=res.wallet.identity;
    if(!identity)return;
    playerName=identity.name;
    for(const field of identityFields)field.value=playerName;
  },gift:color=>socket.emit('game:gift',{battle:true,gift:'chest',to:color},r=>{if(!r.ok)toast(bi('تعذر الإرسال','Not sent'))})});
  $('inp-code').value=invitation;
  for(const id of ['ab-avatar','join-avatar','seat-avatar']){
    AVATARS.forEach((a,i)=>$(id).add(new Option(a,i)));
    $(id).value=playerAvatar;
    $(id).onchange=()=>{
      playerAvatar=+$(id).value;
      if(id==='seat-avatar')changeSeat(myColor);
    };
  }
  function changeSeat(color){
    socket.emit('battle:seat',{color,avatar:playerAvatar},r=>{
      if(!r?.ok)return failure(r);
      myColor=me.color=r.color;saveSession();
    });
  }
  for(const b of $$('[data-back]'))b.onclick=()=>{history.replaceState(null,'','/battle.html');show('arena');};
  $('ab-join').onclick=()=>{$('join-name').value=$('ab-name').value;$('join-avatar').value=playerAvatar;show('join');};
  $('btn-create-go').onclick=()=>socket.emit('battle:create-room',profile($('ab-name').value,createColor),enter);
  $('ab-quick').onclick=()=>{$('ba-bot-modal').style.display='flex';};
  $('ab-local').onclick=()=>{localSeats();show('local');};
  function localSeats(){
    const n=+$('local-count').value;
    const box=$('local-seats');
    while(box.children.length>n)box.lastChild.remove();
    while(box.children.length<n){
      const i=box.children.length,row=document.createElement('div');row.className='rows';
      const name=document.createElement('input');name.maxLength=14;name.value=i?'لاعب '+(i+1):$('ab-name').value;
      name.style.borderColor=colorHex(COLORS[i]);name.setAttribute('aria-label','لاعب '+(i+1));
      const av=document.createElement('select');av.setAttribute('aria-label','الصورة');
      AVATARS.forEach((a,k)=>av.add(new Option(a,k)));av.value=i||playerAvatar;
      const equip=document.createElement('button');equip.textContent='⚔';
      equip.setAttribute('aria-label',bi('تجهيز اللاعب ','Equip player ')+(i+1));
      row.kit=kit.slice();equip.onclick=()=>editKit(equip,row);
      row.append(name,equip,av);box.append(row);
    }
  }
  $('local-count').onchange=localSeats;
  $('local-start').onclick=()=>socket.emit('battle:local',{memoryMs:RoyalMemory.duration(),mode:'local',seats:$$('#local-seats .rows').map(row=>({kit:row.kit,name:row.firstChild.value,avatar:+row.lastChild.value}))},enter);
  function configure(data){socket.emit('battle:configure',data,r=>{if(!r?.ok)failure(r);});}
  $('room-clock').onchange=()=>configure({timer:+$('room-clock').value});
  // join
  const btnJoinGo = $('btn-join-go');
  if (btnJoinGo) btnJoinGo.onclick = () => {
    const code = ($('inp-code') && $('inp-code').value || '').trim().toUpperCase();
    const name = (($('join-name') && $('join-name').value.trim()) || playerName);
    socket.emit('battle:join-room', Object.assign(profile(name, joinColor), { code: code }), (r) => {
      if(!r?.ok)return failure(r);
      history.replaceState(null,"","/battle.html");
      me = { code: r.code, pid: r.pid, color: r.color };
      saveSession();
      myColor = r.color;
      lobbyColor = r.color;
      const lc = $('lobby-code'); if (lc) lc.textContent = r.code;
      show('lobby');
      log('joined ' + r.code);
    });
  };

  // lobby controls
  const btnLobbyLeave = $('btn-lobby-leave');
  if (btnLobbyLeave) btnLobbyLeave.onclick = () => {
    socket.emit('battle:leave-room', {}, (r) => { log('leave: ' + JSON.stringify(r)); me = null; myColor = null; clearSession(); disposeBoard(); location.href = '/battle.html'; });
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
      b.style.background=colorHex(c);b.textContent=c===myColor?'✓':'';
      b.onclick = ()=>changeSeat(c);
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
  if (btnCopy) btnCopy.onclick = async () => { try { await copyText(inviteLink()); toast('تم نسخ الرابط'); } catch (e) { toast(inviteLink()); } };
  const btnShare = $('btn-share');
  if (btnShare) btnShare.onclick = async () => {
    const link = inviteLink();
    if (navigator.share) { try { await navigator.share({ title: 'Battle Arena', text: 'انضم إلى غرفتي', url: link }); log('shared'); return; } catch (e) {if(e.name==='AbortError')return;} }
    window.open('https://wa.me/?text=' + encodeURIComponent('انضم إلى غرفتي: ' + link), '_blank');
  };
  const lobbyCodeBtn = $('lobby-code');
  if (lobbyCodeBtn) lobbyCodeBtn.onclick = async () => { try { await copyText(me ? me.code : ''); toast('تم نسخ الرمز'); } catch (e) {} };

  const botModal = $('ba-bot-modal');
  const btnBotOpen = $('btn-bot-open');
  if (btnBotOpen && botModal) btnBotOpen.onclick = () => { botModal.style.display = 'flex'; };
  // The server has no add-bot-to-room event. The lobby keeps the Classic button,
  // but a new match would drop the player out of the room, so it only tells you.
  const btnAddBot = $('btn-addbot');
  if (btnAddBot) btnAddBot.onclick = () => configure({add:$('bot-level').value});
  const botCancel = $('ba-bot-cancel');
  if (botCancel && botModal) botCancel.onclick = () => { botModal.style.display = 'none'; };
  const botStart = $('ba-bot-start');
  if (botStart) botStart.onclick = () => {
    const botCount = parseInt(($('ba-bot-count') && $('ba-bot-count').value) || '1', 10);
    const difficulty = ($('ba-bot-diff') && $('ba-bot-diff').value) || 'normal';
    const name = $('ab-name').value||playerName;
    socket.emit('battle:create-bot-match', Object.assign(profile(name, createColor), { botCount: botCount, difficulty: difficulty }), (r) => {
      if(!r?.ok)return failure(r);
      me = { code: r.code, pid: r.pid, color: r.color };
      saveSession();
      myColor = r.color;
      lobbyColor = r.color;
      if (botModal) botModal.style.display = 'none';
      show('game');
      log('bot match started ' + r.code);
    });
  };

  // --- 3D board integration ---
  var board = null;
  var boardLoading = null;
  var GLBoardCls = null;


  function rollIfMine() {
    var st = lastState;
    if (st?.memoryMs||pending||lastState?.scene||puTarget||!st || !st.game || !myColor) return;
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
    if (pending||lastState?.scene||puTarget)return;
    if (color !== myColor) return;
    if (g.players[g.turnIndex] !== myColor) return;
    if (g.turnPhase !== 'move') return;
    emit('battle:move-piece', { ...memory.stamp(),piece: piece, opId: 'mv-' + Date.now() });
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
    // pass() changes myColor on every local turn. The chosen mount stays
    // with the seat that created the match, including on a resumed board.
    const seat = st?.local ? (st.host || me?.color || myColor) : myColor;
    var players = st?.players||[];
    players.forEach(function (p) {
      if (!p) return;
      var def = (window.CAT && window.CAT.DEFAULT_SKIN) || { pawn: 'classic', finish: 'glossy', dice: 'ivory', frame: 'none' };
      m[p.color] = Object.assign({}, def, p.skin||{});
      if (!p.ghost && p.color === seat) {
        const mount = window.CrownixStable?.trial();
        if (mount) m[p.color].trialMount = mount;
      }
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
  function battleRenderMode(){return window.CXDisplay.get()}
  function loadGLBoardCls() {
    if (GLBoardCls) return Promise.resolve(GLBoardCls);
    if (boardLoading) return boardLoading;
    boardLoading = ensureDep('/js/palette.js?v=8.17.62', function(){ return !!window.LudoPalette; })
      .then(function(){ return ensureDep('/js/board-adapter.js?v=8.17.62', function(){ return !!window.BoardAdapter; }); })
      .then(function(){ return import('/js/battle-castle.js?v=8.17.62&p05e=1&arena=3&audio=1&ride=2&steel=1&stable=2'); })
      .then(function (m) {
        GLBoardCls = (m && (m.Board3D || m.default)) || window.Board3D || null;
        return GLBoardCls;
      }).catch(function (e) { boardLoading = null; log('gl load err: ' + e); console.error('[CROWNIX] Battle module',e); document.documentElement.dataset.cxMapError='battle module: '+String(e?.message||e); return null; });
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
    svg.id = 'board';svg.setAttribute('viewBox','0 0 150 150');
    host.appendChild(svg);
    var b = new window.Board(svg, skins, {theme:arenaTheme()});
    b.markCells=g=>{
      svg.querySelectorAll('.battle-marker').forEach(n=>n.remove());
      const marker=(node,icon)=>{
        const [x,y]=Ludo.TRACK[node];
        const el=document.createElementNS(svg.namespaceURI,'text');
        el.setAttribute('class','battle-marker');el.setAttribute('font-size','6');
        el.setAttribute('x',x*10+1);el.setAttribute('y',y*10+7);
        el.setAttribute('pointer-events','none');el.textContent=icon;svg.appendChild(el);
      };
      for(const [node,cell] of Object.entries(g.powerCells))if(cell.available)marker(node,'🎁');
      for(const trap of g.war?.traps||[])marker(trap.node,trap.kind==='wall'?'▥':'⚠');
      for(const c of g.players)for(const i of Object.keys(g.shields[c])){
        const p=g.pieces[c][i];if(p>=0&&p<=Ludo.LAST_TRACK)marker(Ludo.trackIndex(c,p),'🛡');
      }
      for(const c of g.players)g.war?.hp?.[c]?.forEach((hp,i)=>{
        const pos=g.pieces[c][i];
        if(hp===50&&pos>=0&&pos<=Ludo.LAST_TRACK)marker(Ludo.trackIndex(c,pos),'💛');
      });
      for(const bomb of g.bombs)marker(bomb.node,'💣');
    };
    b.aim=options=>{
      svg.querySelectorAll('.war-target').forEach(n=>n.remove());
      if(options.length)b.clearLegal?.();
      for(const o of options){
        const node=o.node??Ludo.trackIndex(o.color,lastState.game.pieces[o.color][o.index]);
        const [x,y]=Ludo.TRACK[node],el=document.createElementNS(svg.namespaceURI,'circle');
        for(const [k,v] of Object.entries({class:'war-target',cx:x*10+5,cy:y*10+5,r:5,stroke:'#ffd854',fill:'#ffbb0040'}))el.setAttribute(k,v);
        el.onclick=e=>{e.stopPropagation();o.action()};svg.append(el);
      }
    };
    board = wireBoard(b);
    board.is3d=false;
    window.CXDisplay.set('2d',false);
    return board;
  }

  function ensureBoard(st, forceRebuild) {
    /* CX_UNIFIED_MAP_RENDERER_P02 */
    var wantMode = battleRenderMode();
    if (board && !forceRebuild && ((wantMode === '2d') === !board.is3d)) {
      const skins = skinsFromState(st || lastState);
      const changed = COLORS.some(c => board.skins?.[c]?.trialMount !== skins[c]?.trialMount);
      if (changed && !st?.scene && !board.busy) board.setSkins?.(skins);
      return Promise.resolve(board);
    }
    var host = $('board-frame');
    if (!host) return Promise.resolve(null);
    if (board && board.dispose) { try { board.dispose(); } catch (e) {} }
    board = null;
    host.innerHTML = '';
    var skins = skinsFromState(st || lastState);
    if (wantMode === '2d') {
      host.replaceChildren();
      host.classList.remove('gl-board');
      var mount2d = function () {
        var b2d = createSvgBoard(host, skins);
        if (b2d) b2d.is3d = false;
        return b2d;
      };
      if (!window.Board) return loadScript('/js/board.js?v=8.17.62').then(function (ok) { return ok ? mount2d() : null; });
      return Promise.resolve(mount2d());
    }
    return loadGLBoardCls().then(function (cls) {
      if (wantMode === '2d') {
        host.replaceChildren();
        host.classList.remove('gl-board');
        if (!window.Board) return loadScript('/js/board.js?v=8.17.62').then(function (ok) { return ok ? createSvgBoard(host, skins) : null; });
        return createSvgBoard(host, skins);
      }
      if (cls) {
        try {
          board = wireBoard(new cls(host, skins, { theme: arenaTheme(), cameraMap: '2' }));
          if (board) {board.is3d = true;delete document.documentElement.dataset.cxMapError;}
          return board;
        } catch (e) { board = null; log('gl board err: ' + e); console.error('[CROWNIX] Battle renderer',e); document.documentElement.dataset.cxMapError='battle renderer: '+String(e?.message||e); }
      }
      host.replaceChildren();
      host.classList.remove('gl-board');
      if (!window.Board) return loadScript('/js/board.js?v=8.17.62').then(function (ok) { return ok ? createSvgBoard(host, skins) : null; });
      return createSvgBoard(host, skins);
    });
  }

  function drawSeats(st){
    const g=st.game, k=st.local?0:(3-COLORS.indexOf(myColor)+4)%4;
    $$('#pods .pod').forEach((slot,j)=>{
      const color=COLORS[(j-k+4)%4],p=st.players.find(x=>x?.color===color);
      const chip=document.createElement('div');
      chip.className='chip'+(g.players[g.turnIndex]===color?' active':'');
      if(st.timer&&st.deadline&&chip.classList.contains('active')){
        chip.classList.add('counting');
        chip.dataset.dl=st.deadline;
        chip.style.setProperty('--dur',st.timer*1000+'ms');
      }
      chip.dataset.color=color;chip.style.setProperty('--c',colorHex(color));
      chip.innerHTML='<div class="chip-info"><div class="chip-name"></div><div class="chip-pips"><i></i><i></i><i></i><i></i></div></div>';
      chip.querySelector('.chip-name').textContent=p?.name||'—';
      const done=(g.pieces[color]||[]).filter(v=>v===Ludo.FINISH).length;
      chip.querySelectorAll('i').forEach((pip,i)=>pip.classList.toggle('on',i<done));
      slot.replaceChildren(chip);
    });
  }
  function updateBoard(st){
    const g=st.game,b=board;
    if(!b||pending||st.scene)return;
    drawSeats(st);
    b.setTurn?.(g.players[g.turnIndex]);
    if(puTarget)return;
    b.aim?.([]);
    if(g.players[g.turnIndex]===myColor&&g.turnPhase==='move'&&!g.winner)
      b.setLegal(myColor,Battle.legalPieces(g,myColor),g.dice);
    else b.clearLegal?.();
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
  const glyph=path=>'<svg width="27" height="27" viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"><path d="'+path+'"/></svg>';
  const PU = {
    sword:{ar:'السيف',en:'Sword',icon:glyph('M7 21L21 4L29 3L28 11L11 25ZM4 17L15 28M9 23L3 29M14 18L24 8')},
    spear:{ar:'الرمح',en:'Spear',icon:glyph('M4 28L22 10M17 10L29 3L22 15ZM13 15L17 19')},
    heal:{ar:'العلاج',en:'Heal',icon:glyph('M12 4H20V12H28V20H20V28H12V20H4V12H12Z')},
    wall:{ar:'الحاجز',en:'Barricade',icon:glyph('M6 29V6L9 3L12 6V29M20 29V6L23 3L26 6V29M3 11H29V15H3ZM3 20H29V24H3Z')},
    horn:{ar:'بوق الحرب',en:'War horn',icon:glyph('M4 7Q5 26 22 9L29 20Q7 34 4 7ZM19 11L25 22M22 8L30 20')},
    bow:{ar:'القوس',en:'Bow',icon:glyph('M4 6Q28 4 26 28L4 6M4 28L28 4M21 5L28 4L27 11M4 24L4 28L8 28')},
    trap:{ar:'الفخ',en:'Trap',icon:glyph('M4 27L8 9L12 27M11 27L16 3L21 27M20 27L24 9L28 27M3 22H29')},
    dash:{ar:'اندفاع',en:'Charge',icon:glyph('M4 9H12M2 16H15M4 23H12M14 5L25 16L14 27M22 7L30 16L22 25')},
    bomb:{icon:'💣',ar:'قنبلة',en:'Bomb'},
    lightning:{icon:'⚡',ar:'برق',en:'Lightning'},
    shield: { icon: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="M9 12l2 2 4-4"/></svg>', ar: 'درع', en: 'Shield' },
    freeze: { icon: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2v20M2 12h20M4.93 4.93l14.14 14.14M19.07 4.93L4.93 19.07"/><circle cx="12" cy="12" r="2" fill="currentColor"/></svg>', ar: 'تجميد', en: 'Freeze' },
    swap: { icon: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M7 16l-4-4 4-4M17 8l4 4-4 4M3 12h18"/></svg>', ar: 'تبديل', en: 'Swap' },
    magnet: { icon: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 3v10a6 6 0 0 0 12 0V3M6 3H4M18 3h2M6 8h4M18 8h-4"/></svg>', ar: 'مغناطيس', en: 'Magnet' },
    steal: { icon: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2l3 7h7l-5.5 4 2 7L12 16l-6.5 4 2-7L2 9h7z"/></svg>', ar: 'سرقة', en: 'Steal' },
    teleport: { icon: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14M12 5l7 7-7 7"/><circle cx="5" cy="12" r="2"/></svg>', ar: 'انتقال', en: 'Teleport' }
  };
  const RARITY = { shield: 'common', freeze: 'common', magnet: 'rare', swap: 'rare', steal: 'epic', teleport: 'epic' };
  let puTarget = null, planned=null;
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
    if(pending||lastState?.scene)return;
    // Apply instantly: drop targeting UI right away, server state follows.
    resetPowerupTarget();
    if (lastState) render(lastState);
    const data = Object.assign({ ...memory.stamp(),kind: kind, opId: 'pu-' + Date.now() }, extra || {});
    socket.emit('battle:use-powerup', data, function (r) {
      if (!r || !r.ok) toast(powerupError(r && r.error));
      if (lastState) render(lastState);
    });
  }

  const help={
    sword:['أسر خصم ملاصق أمامك أو خلفك','Capture an adjacent rival'],
    spear:['رمح قاتل ضمن ٦ خانات، يصدّه الدرع','100 damage within 6 • blocked by shield'],
    heal:['استعد ٥٠ صحة لفارس مصاب','Restore 50 HP to a wounded rider'],
    wall:['أوقف الخصوم قبل الحاجز حتى دورك المقبل','Stop rivals before this tile until your turn'],
    horn:['اترك دورك واستعد طاقتين','Pass your turn to regain 2 energy'],
    shield:['صدّ سهماً أو رمحاً أو ضربة أو أسراً','Block one projectile, strike or capture'],
    bow:['٥٠ ضرراً ضمن ٦ خانات دون إرجاع','50 damage within 6 • no pushback'],
    trap:['أوقف أول خصم وألحق ٥٠ ضرراً عبر الدرع','Stop and deal 50 damage through shields'],
    dash:['خطوتان إضافيتان لهذا الفارس إن اتسع المسار','Move this rider two extra steps if they fit'],
    freeze:['يجمّد فارس الخصم لدور واحد','Freeze one enemy for one turn'],
    lightning:['يكسر درع فارس الخصم','Break a rival shield'],
    bomb:['اختر بلاطة غير آمنة أمامك لوضع فخ','Trap an unprotected tile ahead'],
    magnet:['اجذب صندوقاً أمامك حتى ٨ خانات','Pull a chest up to 8 tiles ahead'],
    swap:['اختر فارسك ثم فارس الخصم لتبديل موقعيهما','Pick your rider then a rival to swap'],
    steal:['اسرق قدرة من خصم قريب أمامك','Take a power from a nearby rival ahead'],
    teleport:['ينقلك إلى أقرب بلاطة آمنة أمامك ضمن المدى','Jump to the next safe tile in range']
  };
  let kit;
  try{kit=Battle.loadout(JSON.parse(localStorage.getItem('battle.kit')))}catch{kit=Battle.loadout()}
  const kitDialog=document.createElement('dialog');
  kitDialog.id='war-kit';kitDialog.dir=EN()?'ltr':'rtl';
  document.body.append(kitDialog);
  function editKit(button,seat){
    const draft=(seat?.kit||kit).slice();
    const panel=kitDialog;
    panel.replaceChildren();
    const title=document.createElement('h2'),grid=document.createElement('div');
    const save=document.createElement('button'),back=document.createElement('button');
    title.textContent=bi('تجهيز الفرسان','Knight loadout');
    grid.className='kit-grid';save.className='kit-save';back.className='kit-back';
    back.textContent=bi('إلغاء','Cancel');back.onclick=()=>panel.close();
    const presets=[
      [bi('هجومي','Offensive'),['bow','sword','dash']],
      [bi('دفاعي','Defensive'),['shield','trap','wall']],
      [bi('استراتيجي','Strategic'),['spear','trap','horn']],
      [bi('متوازن','Balanced'),['bow','shield','trap']]
    ];
    const styles=document.createElement('select');
    styles.setAttribute('aria-label',bi('أسلوب اللعب','Play style'));
    styles.style.cssText='background:#211830;color:#ffe5a0;border:1px solid #a17c42;border-radius:8px;padding:6px 12px;font:inherit;max-width:100%';
    styles.add(new Option(bi('تخصيص','Custom'),''));styles.options[0].disabled=true;
    presets.forEach(([label],i)=>styles.add(new Option(label,String(i))));
    styles.onchange=()=>{
      draft.splice(0,draft.length,...presets[styles.selectedIndex-1][1]);
      refresh();
    };
    function refresh(){
      styles.selectedIndex=1+presets.findIndex(([,skills])=>skills.every(k=>draft.includes(k)));
      for(const b of grid.children)b.setAttribute('aria-pressed',String(draft.includes(b.dataset.kind)));
      save.disabled=draft.length!==3;
      save.textContent=bi('اعتماد القدرات','Equip')+'  '+draft.length+'/3';
    }
    for(const [kind,cost] of Object.entries(Battle.costs)){
      const b=document.createElement('button');b.dataset.kind=kind;
      b.innerHTML=PU[kind].icon;
      const name=document.createElement('b'),desc=document.createElement('small');
      name.textContent=puLabel(kind)+'  ⚡'+cost;
      desc.textContent=bi(...help[kind]);b.append(name,desc);
      b.onclick=()=>{
        const i=draft.indexOf(kind);
        if(i>=0)draft.splice(i,1);
        else if(draft.length<3)draft.push(kind);
        else {save.textContent=bi('ألغِ اختيار قدرة أولاً','Deselect a skill first');return}
        refresh();
      };
      grid.append(b);
    }
    save.onclick=()=>{
      if(draft.length!==3)return;
      if(seat){seat.kit=draft;button.title=draft.map(puLabel).join(' · ')}
      else {
        kit=draft;
        try{localStorage.setItem('battle.kit',JSON.stringify(kit))}catch{}
        updateKit();
      }
      panel.close();
    };
    panel.append(title,styles,grid,save,back);refresh();panel.showModal();
  }
  const kitButtons=['ab-online','btn-join-go'].map(id=>{
    const b=document.createElement('button');b.className='kit-open';
    $(id).before(b);b.onclick=()=>editKit(b);return b;
  });
  function updateKit(){
    for(const b of kitButtons){
      b.textContent=bi('تجهيز','Equip')+'  ·  '+kit.map(puLabel).join('  ·  ');
    }
  }
  updateKit();
  function tapPowerup(kind){
    if(pending||lastState?.scene)return;
    if(kind==='horn'&&puTarget===kind)return usePowerup(kind,{});
    if(puTarget===kind){resetPowerupTarget();render(lastState);return;}
    const g=lastState.game;
    if(g.war&&g.players[g.turnIndex]!==myColor){
      planned=planned===kind?null:kind;
      render(lastState);
      return toast(planned?bi('جاهز لدورك','Queued')+' · '+bi(...help[kind]):bi('أُلغي','Cancelled'));
    }
    if(g.war&&g.turnPhase!=='roll')return toast(bi('استخدم القدرة قبل البطاقة','Use before card'));
    if(g.war&&g.war.energy[myColor]<Battle.costs[kind])return toast(bi('الطاقة غير كافية','Not enough energy'));
    if(g.players[g.turnIndex]!==myColor||g.turnActionUsed)return toast(bi('انتظر دورك التالي','Wait for your turn'));
    const options=Battle.powerChoices(g,myColor,kind);
    if(g.lastPowerup?.[myColor]===kind)return toast(bi('هذه القدرة تستريح لدور واحد','This power rests for one turn'));
    if(!options.length)return toast(bi('لا يوجد هدف متاح','No eligible target')+' · '+bi(...help[kind]));
    if(kind==='horn'){
      puTarget=kind;setPowerupHint(bi('اضغط البوق مجدداً لترك الدور +٢','Tap again to pass +2'));
      render(lastState);toast(puHint);return;
    }
    puTarget=kind;puSwapFrom=null;
    setPowerupHint(bi(...help[kind]));
    render(lastState);
  }
  function aim(g,bar){
    if(puTarget==='horn'){board?.aim?.([]);return}
    const choices=Battle.powerChoices(g,myColor,puTarget);
    const shown=new Map();
    for(const choice of choices){
      const first=puTarget==='swap'&&puSwapFrom==null;
      if(puSwapFrom!=null&&choice.piece!==puSwapFrom)continue;
      const color=first?myColor:choice.targetColor||myColor;
      const index=first?choice.piece:choice.targetPiece??choice.piece;
      const key=choice.node!=null?'n'+choice.node:color+index;
      if(shown.has(key))continue;
      const action=()=>{
        if(pending||lastState?.scene||!puTarget)return;
        if(first){puSwapFrom=index;setPowerupHint(bi('اختر الخصم','Pick a rival'));render(lastState);}
        else usePowerup(puTarget,choice);
      };
      shown.set(key,{color,index,node:choice.node,action,
        guarded:!!choice.targetColor&&!!g.shields?.[color]?.[index],skill:puTarget,archer:['bow','spear','sword'].includes(puTarget)?myColor+choice.piece:null});
    }
    if(g.war&&shown.size){
      const count=bi('الأهداف المتاحة','Legal targets')+' '+shown.size;
      setPowerupHint(count+' · '+bi(...help[puTarget]));
    }
    if(board?.aim)board.aim([...shown.values()]);
    else for(const [key,target] of shown){
      const button=document.createElement('button');button.textContent=key;
      button.onclick=target.action;bar.appendChild(button);
    }
  }
  function renderPowerups(g,host){
    const bar=$('pu-bar');
    bar.replaceChildren();bar.hidden=false;
    if(g.winner){
      if(host===myColor||lastState.local){
        const again=document.createElement('button');again.className='rematch';
        again.textContent=bi('إعادة اللعب','Play again');
        again.onclick=()=>emit('battle:restart',{});bar.append(again);
      }
      return;
    }
    if(g.war){
      if(planned&&g.players[g.turnIndex]===myColor){
        if(Battle.powerChoices(g,myColor,planned).length){
          puTarget=planned;
          setPowerupHint(planned==='horn'?bi('اضغط البوق لتأكيد ترك الدور +٢','Tap horn to confirm pass +2'):bi(...help[planned]));
        }else{
          toast(bi('تعذّر تجهيز القدرة لهذا الدور','Queued skill unavailable this turn'));
        }
        planned=null;
      }
      const power=document.createElement('span');
      power.className='war-energy';
      power.textContent='⚡ '+g.war.energy[myColor]+'/5';
      const level=String(g.war.energy[myColor]);
      if(bar.dataset.energy!==level)power.classList.add('charged');
      bar.dataset.energy=level;
      const meter=document.createElement('i');
      meter.setAttribute('aria-hidden','true');
      for(let j=0;j<5;j++)meter.appendChild(document.createElement('b')).classList.toggle('lit',j<Number(level));
      power.append(meter);
      bar.append(power);
    }
    const inventory=g.inventory[myColor]||[];
    for(let i=0;i<3;i++){
      const kind=inventory[i],b=document.createElement('button');
      b.type='button';bar.appendChild(b);
      if(!kind){b.disabled=true;b.textContent='◇';b.setAttribute('aria-label',bi('فارغة','Empty'));continue;}
      b.innerHTML=PU[kind].icon;b.title=puLabel(kind);b.setAttribute('aria-label',b.title);
      if(g.war){
        b.dataset.skill=kind;b.dataset.cost=Battle.costs[kind];
        b.title+=' · '+b.dataset.cost+' ⚡ · '+bi(...help[kind]);b.setAttribute('aria-label',b.title);
      }
      b.setAttribute('aria-pressed',String(kind===puTarget||kind===planned));
      b.className=RARITY[kind]||'epic';
      if(g.players[g.turnIndex]===myColor&&!g.turnActionUsed&&Battle.powerChoices(g,myColor,kind).length)b.classList.add('ready');
      let timer,held=false;
      b.onpointerdown=()=>{held=false;timer=setTimeout(()=>{held=true;toast(b.title+' · '+bi(...help[kind]));},420);};
      b.onpointerup=b.onpointerleave=b.onpointercancel=()=>clearTimeout(timer);
      b.oncontextmenu=e=>e.preventDefault();
      b.onclick=()=>{if(!held)tapPowerup(kind);held=false;};
    }
    if(puTarget)aim(g,bar);
  }

  // wire Classic roll controls
  const baRoll = $('ba-roll'); if (baRoll) baRoll.onclick = rollIfMine;
  // Classic dice: the big cube and the roll button must both throw.
  const diceBtn = $('dice'); if (diceBtn) diceBtn.onclick = rollIfMine;
  const classicRoll = $('btn-roll'); if (classicRoll) classicRoll.onclick = rollIfMine;

  function render(st) {
    if (!st) return;
    if (!me) { show('game'); return; }
    if (!st.started) { show('lobby'); }
    else { show('game'); }

    if(!st.started){
      const slots=$('lobby-slots'),byColor={};
      slots.replaceChildren();
      for(const p of st.players.filter(Boolean)){
        byColor[p.color]=p;
        const row=document.createElement('div');row.className='seat';
        row.style.borderInlineStartColor=colorHex(p.color);
        const label=document.createElement('span');
        label.textContent=' '+p.name+(p.color===myColor?' (أنت)':'');
        const face=document.createElement('span');face.className='pc-mini';PlayerCard.avatar(face,p);label.prepend(face);
        const flag=document.createElement('span');
        flag.textContent=!p.connected?'غير متصل':p.bot?({normal:'عادي',hard:'صعب',easy:'سهل'})[p.difficulty]:st.host===p.color?'المضيف':p.ready?'جاهز':'بانتظار الجاهزية';
        row.append(label,flag);
        if(st.host===myColor&&(p.bot||!p.connected)){
          const del=document.createElement('button');del.textContent='إزالة';del.onclick=()=>configure({remove:p.color});row.append(del);
        }
        slots.append(row);
      }
      $('lobby-code').textContent=me.code;
      $('bot-controls').hidden=myColor!==st.host||st.players.length>=4;
      $('room-clock').value=st.timer;$('room-clock').disabled=!!st.memoryMs||myColor!==st.host;
      playerAvatar=byColor[myColor]?.avatar??playerAvatar;$('seat-avatar').value=playerAvatar;
      renderLobbyColors(byColor);

      const present = (st.players || []).filter(Boolean);
      const count = present.length;
      $("hall-count").textContent=count+" / 4";
      const allReady = present.every((p) => p.connected&&(p.ready || p.color === st.host));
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
      if (g.turnPhase === 'roll') msg += g.memory?bi(' — اختر بطاقتك',' — choose a card'):bi(' — ارمِ النرد', ' — roll the dice');
      else if (g.turnPhase === 'move') msg += bi(' — حرّك قطعة', ' — move a piece')+' · '+g.dice;
      else if (g.dice != null) msg += ' — ' + g.dice;
      statusEl.textContent = msg;
    }

    updateBoard(st);

    const isMyTurn = (g.players[g.turnIndex] === myColor);
    const canRoll = !pending && !st.scene && !puTarget && isMyTurn && g.turnPhase === 'roll' && !g.winner;
    if (diceBtn) { diceBtn.disabled = !canRoll; diceBtn.classList.toggle('mine', canRoll); }
    if (classicRoll) { classicRoll.disabled = !canRoll; classicRoll.classList.toggle('pulse', canRoll); }
    if(g.winner&&statusEl){
      statusEl.textContent=bi('الفائز ','Winner ')+(playerOf(g.winner)?.name||g.winner);
      const face=document.createElement('span');face.className='pc-mini';PlayerCard.avatar(face,playerOf(g.winner));statusEl.prepend(face);
    }
  }

  const btnGExit = $('btn-g-exit');
  if(btnGExit)btnGExit.onclick=()=>{
    if(!window.confirm(bi(
      'هل تريد مغادرة المباراة نهائياً؟',
      'Leave this match permanently?'
    )))return;
 socket.emit('battle:leave-room', {}, (r) => {
      if(!r?.ok){
        failure(r);
        return;
      }
      me = null; myColor = null; clearSession(); disposeBoard(); location.href = '/battle.html'; }); };
  const btnGCode = $('g-code'); if (btnGCode) btnGCode.onclick = async () => { try { await copyText(me ? me.code : ''); toast('تم نسخ الرمز'); } catch (e) {} };

  // fill all data-i18n labels (i18n.js only exposes I18N; it does not auto-apply)
  function applyI18n() { try { if (window.I18N && window.I18N.apply) window.I18N.apply(); } catch (e) {} }
  document.addEventListener('DOMContentLoaded', applyI18n);
  window.addEventListener('load', applyI18n);
  setTimeout(applyI18n, 300);
  setTimeout(applyI18n, 1200);

  const belt=$('pu-bar'),beltHome=belt.parentNode;
  function placeBelt(){
    const dest=$('keep-scene')||beltHome;
    if(belt.parentNode!==dest)dest.appendChild(belt);
  }
  new MutationObserver(placeBelt).observe($('screen-game'),{childList:true});
  const chat=document.createElement('dialog');chat.id='arena-chat';chat.dir='auto';
  chat.innerHTML='<form method="dialog"><button aria-label="Close">×</button></form><div role="log"></div><div class="faces"></div><form class="write"><input dir="auto" maxlength="200" required><button>➤</button></form>';
  document.body.appendChild(chat);
  const feed=chat.querySelector('[role=log]'),input=chat.querySelector('input');
  input.placeholder=bi('اكتب رسالة…','Message…');
  function send(text){
    emit('battle:chat',{text},r=>{if(r?.ok)input.value='';else toast(bi('تعذر الإرسال','Not sent'));});
  }
  chat.querySelector('.write').onsubmit=e=>{e.preventDefault();send(input.value);};
  for(const face of ['👍','❤️','😂','🔥','😲','👏','🏆','😎']){
    const btn=document.createElement('button');btn.textContent=face;btn.onclick=()=>{send(face);chat.close();};
    chat.querySelector('.faces').appendChild(btn);
  }
  socket.on('game:gift',m=>toast(m.fromName+'  '+m.emoji+'  →  '+(playerOf(m.to)?.name||'')));
  socket.on('battle:message',m=>{
    const row=document.createElement('p');row.textContent=m.name+' · '+m.text;
    const face=document.createElement('span');face.className='pc-mini';PlayerCard.avatar(face,playerOf(m.color));row.prepend(face);
    feed.appendChild(row);if(feed.children.length>60)feed.firstChild.remove();
    feed.scrollTop=feed.scrollHeight;
    if(!chat.open)toast(row.textContent);
  });
  $('btn-g-chat').onclick=()=>{chat.showModal();input.focus();};
  const guide=document.createElement('dialog');guide.id='arena-guide';
  document.body.appendChild(guide);
  $('btn-g-settings').onclick=()=>{
    guide.replaceChildren();
    const close=document.createElement('button');close.textContent='×';close.onclick=()=>guide.close();guide.appendChild(close);
    const title=document.createElement('h3');title.textContent=bi('قدرات البتل','Battle powers');guide.append(title);
    const intro=document.createElement('p');
    intro.textContent=lastState?.game?.war?bi('قدرة واحدة قبل البطاقة. اضغط القدرة ثم الهدف المضيء. تحصل على طاقة عند كل دور عادي بعد الأول وعند الأسر.','One skill before the card. Tap a skill then its highlighted target. Gain energy on regular turns after the first and on capture.'):bi('مرّ على الصناديق لجمع القدرات. استخدم قدرة واحدة في دورك، واضغطها مرة أخرى لإلغاء الاختيار.','Cross chests to collect powers. Use one per turn. Tap the selected power again to cancel.');
    guide.append(intro);
    for(const [kind,desc] of Object.entries(help)){
      if(lastState?.game?.war&&!Object.hasOwn(Battle.costs,kind))continue;
      const row=document.createElement('p'),name=document.createElement('b');
      name.innerHTML=PU[kind].icon;name.append(' '+puLabel(kind));row.append(name,' · '+bi(...desc));guide.append(row);
    }
    guide.showModal();
  };
  document.addEventListener('pointerdown',()=>window.Sound?.unlock(),{once:true});
  let sound=true,ambience=true;
  function audioPrefs(){
    try{return Object.assign({lang:'ar',sfx:true,ambience:true,autoMove:true,rotate:true,feed:true},JSON.parse(localStorage.getItem('ludo.prefs')||'{}'));}catch{return {sfx:true,ambience:true};}
  }
  const savedAudio=audioPrefs();sound=savedAudio.sfx!==false;ambience=savedAudio.ambience!==false;
  window.Sound?.setSfx(sound);window.Sound?.setAmbience(ambience);
  function updateAmbience(){
    $('ab-ambience').textContent=bi('موسيقى القلعة: ','Castle music: ')+(ambience?bi('تشغيل','On'):bi('إيقاف','Off'));
    $('ab-ambience').setAttribute('aria-pressed',String(ambience));
    $('tg-music')?.setAttribute('aria-checked',String(ambience));
  }
  function toggleAmbience(){
    ambience=!ambience;window.Sound?.setAmbience(ambience);
    try{const p=audioPrefs();p.ambience=ambience;localStorage.setItem('ludo.prefs',JSON.stringify(p));}catch{}
    updateAmbience();
  }
  $('ab-ambience').onclick=toggleAmbience;
  if($('tg-music'))$('tg-music').onclick=toggleAmbience;
  updateAmbience();
  $('btn-g-sound').onclick=()=>{
    sound=!sound;window.Sound?.setSfx(sound);
    try{const prefs=audioPrefs();prefs.sfx=sound;localStorage.setItem('ludo.prefs',JSON.stringify(prefs));}catch{}
    toast(sound?'🔊':'🔇');
  };
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&puTarget){resetPowerupTarget();render(lastState);}});

  window.CrownixMatchmaking?.install(socket,{
    mode:'battle',button:$('ab-online'),profile:()=>profile($('ab-name').value,createColor),
    enter,notice:msg=>toast(msg)
  });
  // initial screen
  $('btn-lobby-chat').onclick=$('btn-g-chat').onclick;
  setInterval(()=>{
    if(lastState?.scene){$('status').textContent=bi('انتظر انتهاء الحركة القتالية…','Waiting for combat…');return;}
    if(!lastState?.deadline||!lastState.game||lastState.game.winner)return;
    const el=$('status'),left=Math.min(lastState.timer,Math.max(0,Math.ceil((lastState.deadline-Date.now())/1000)));
    const text=el.textContent.split(' ⏱')[0]+' ⏱ '+left;
    if(el.textContent!==text)el.textContent=text;
  },500);
  window.cxDisplayBusy = () => !!(pending || lastState?.scene || puTarget || board?.busy || board?._building);
  window.CrownixBattleSetRenderMode = function(mode) {
    if(window.cxDisplayBusy()||!['2d','3d'].includes(mode))return;
    if(!lastState?.game||document.body.dataset.screen!=='game'){window.CXDisplay.set(mode);return}
    const st=lastState, seat=me;
    pending++;
    stream=stream.then(async()=>{
      if(!seat||me!==seat||st!==lastState||document.body.dataset.screen!=='game')return;
      if(mode==='3d'&&!await loadGLBoardCls())return;
      if(me!==seat||pending>1||st.scene||puTarget||document.body.dataset.screen!=='game')return;
      window.CXDisplay.set(mode);
      const b=await ensureBoard(st,true);
      if(!b||me!==seat||board!==b)return;
      b.setRotation?.(st.local?0:(3-COLORS.indexOf(myColor)+4)%4,false);
      b.notice=(kind,c)=>toast((playerOf(c)?.name||c)+'  ·  '+puLabel(kind));
      if(b.play)await b.play(st.game,null);
      else {b.update(st.game.pieces,true);b.markCells(st.game)}
    }).catch(err=>console.error('Battle display',err)).finally(()=>{
      pending--;
      if(!pending&&me===seat&&lastState===st&&document.body.dataset.screen==='game'){
        updateBoard(st);window.dispatchEvent(new Event('resize'));
      }
    });
    return stream;
  };
  home();
})();