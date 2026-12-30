(()=>{
  'use strict';
  const tr=(ar,en)=>document.documentElement.lang==='en'?en:ar;
  // Keep legacy entitlement IDs for older player profiles.
  const backs=['ivory','uae','wood','saudi','egypt','neon'];
  const styles={
    ivory:['التاج الملكي','Royal Crown','#8d1421','♛'],uae:['حصان الفرسان','Royal Steed','#1d3970','♞'],
    wood:['لهيب التنين','Dragon Flame','#7d1c0c','♞'],saudi:['جوهرة الزمرد','Emerald','#00634d','✥'],
    egypt:['بلورة الجليد','Ice Crystal','#216e9e','❄'],neon:['اللوتس السماوي','Celestial Lotus','#702b87','✧']
  };
  function back(id){return backs.includes(id)?id:({turkey:'ivory',iraq:'wood',morocco:'saudi'}[id]||'ivory')}
  function el(tag,cls,text){
    const n=document.createElement(tag);n.className=cls;if(text!=null)n.textContent=text;return n;
  }
  function btn(text,fn,cls=''){
    const n=el('button',cls,text);n.type='button';n.onclick=fn;return n;
  }
  function read(key,fallback){
    try{return JSON.parse(localStorage.getItem(key))??fallback}catch{return fallback}
  }
  function save(key,value){try{localStorage.setItem(key,JSON.stringify(value))}catch{}}
  const duration=()=>2000;
  const practiceDuration=()=>read('rm.seconds',2000);
  let equippedBack=null,boardSkin=null;
  function inventory(items){
    const idBoard=items?.equipped?.board;
    const board=['dragon-board','four-kingdoms'].includes(idBoard)&&items.owned?.some(x=>x.id===idBoard&&x.category==='board')?idBoard:null;
    if(board!==boardSkin){boardSkin=board;window.dispatchEvent(new Event('royal-board-change'))}
    const id=items?.equipped?.['memory-card'];
    equippedBack=items?.owned?.some(x=>x.id===id)?id:null;
  }
  const skin=()=>equippedBack||read('ludo.profile',{}).style?.dice||'ivory';
  function card(id){
    const royal=['dragon-card','royal-crimson-card'].includes(id)?id:null;
    id=back(id);
    const design=styles[id];

    const n=el('span','rm-tile');
    if(royal)n.dataset.royal=royal;
    n.style.setProperty('--velvet',design[2]);
    n.style.setProperty('--back-x',(100*[5,153,298,442,586,731][backs.indexOf(id)]/737)+'%');
    n.append(el('span','rm-seal',design[3]));
    const trim=document.createElementNS('http://www.w3.org/2000/svg','svg');
    trim.setAttribute('viewBox','0 0 80 104');trim.setAttribute('aria-hidden','true');
    trim.innerHTML='<path d="M7 19 Q19 19 19 7 H61 Q61 19 73 19 V85 Q61 85 61 97 H19 Q19 85 7 85 Z M10 10l4 1-3 3z M70 10l-4 1 3 3z M10 94l4-1-3-3z M70 94l-4-1 3-3z"/><path fill="currentColor" d="M40 10l5 7-5 7-5-7z M40 94l5-7-5-7-5 7z M12 52l3-5 3 5-3 5z M68 52l-3-5-3 5 3 5z"/><path d="M20 14Q25 21 34 17 M60 14Q55 21 46 17 M20 90Q25 83 34 87 M60 90Q55 83 46 87"/>';
    n.append(trim);return n;
  }
  function controls(host,socket,battle,practice){
    const hint=el('div','rm-hint'),message=el('span',''),clock=el('b',''),bar=el('progress','');
    const cards=el('div','rm-cards'),actions=el('div','rm-actions'),summary=el('div','rm-score');
    const feedback=el('div','rm-answer');feedback.setAttribute('role','status');
    hint.append(message,clock);host.append(hint,bar,cards,actions,summary,feedback);
    let state=null,visible=null,until=0,end=0,lock=false,epoch=0,hideTimer,noticeTimer,playing=false;
    function erase(){
      if(visible)visible.fill(null);
      visible=null;clearTimeout(hideTimer);
      cards.replaceChildren();actions.replaceChildren();
    }
    function reset(){
      epoch++;lock=false;erase();state=null;playing=false;host.hidden=true;readySince=0;
      clearTimeout(noticeTimer);feedback.textContent='';
    }
    function notice(text,bad){
      feedback.textContent=text;feedback.classList.toggle('miss',bad);
      clearTimeout(noticeTimer);noticeTimer=setTimeout(()=>{feedback.textContent=''},1900);
      if(!matchMedia('(prefers-reduced-motion: reduce)').matches)
        host.animate(bad?[{translate:'-5px'},{translate:'5px'},{translate:'0px'}]:[{filter:'brightness(1.65)'},{filter:'brightness(1)'}],{duration:300});
      if(bad)window.Sound?.error?.();else window.Sound?.select?.();
    }
    function updateClock(){
      if(!state||host.hidden)return;
      const ms=(visible?until:end)-performance.now();
      clock.textContent=state.scene?'':visible?Math.max(0,ms/1000).toFixed(1)+'s':end?Math.max(0,Math.min(state.clockCap||Infinity,Math.ceil(ms/1000)))+'s':'';
      bar.hidden=!visible;
      if(visible)bar.value=Math.max(0,ms/state.duration);
    }
    setInterval(updateClock,100);
    // CX_P08R2_READY_GATE
    let readySince=0;
    function classicReady(){
      if(!socket.connected||document.hidden)return false;
      const screen=document.getElementById('screen-game');
      if(!screen||!screen.getClientRects().length)return false;
      const rect=screen.getBoundingClientRect();
      if(rect.width<1||rect.height<1)return false;
      const canvas=screen.querySelector('canvas.board-canvas, canvas[data-cx-gpu-state]');
      if(canvas){
        const r=canvas.getBoundingClientRect();
        if(canvas.dataset.cxGpuState!=='ready'||r.width<1||r.height<1)return false;
        const scene=document.getElementById('keep-scene');
        if(!scene||!scene.dataset.realm)return false;
        const selected=window.RoyalMemory?.boardSkin?.();
        if(selected==='four-kingdoms'&&scene.dataset.realm!==selected)return false;
        if(screen.querySelector('[data-island-error]'))return false;
      }else{
        if(!/(?:\?|&)webgl=0(?:&|$)/.test(location.search))return false;
        const svg=screen.querySelector('#board');
        if(!svg||!svg.getClientRects().length)return false;
      }
      return true;
    }
    function tryClassicReveal(){
      if(battle||practice||!state||lock||!socket.connected||
         state.scene||state.phase!=='INITIALIZE')return;
      if(state.cycleId===1){
        if(!classicReady()){readySince=0;return;}
        if(!readySince){readySince=performance.now();return;}
        if(performance.now()-readySince<350)return;
      }
      send('reveal');
    }
    if(!battle&&!practice)setInterval(tryClassicReveal,250);

    function draw(){
      const s=state;if(!s)return;
      host.hidden=false;
      const init=s.phase==='INITIALIZE',shown=!!visible;
      const usable=!s.scene&&s.turn&&!shown&&!init&&s.phase!=='MEMORIZING';
      const waiting=!s.turn&&!shown&&!init;
      host.classList.toggle('rm-small',waiting&&!practice);
      cards.replaceChildren();actions.replaceChildren();
      const stats=s.stats;
      summary.textContent=tr('دورة ','Cycle ')+s.cycleId+' · '+s.used.length+'/6';
      if(practice&&stats.total)summary.textContent+=' · '+(stats.ms/stats.total/1000).toFixed(1)+'s';
      message.textContent=shown?tr('احفظ مواقع الأرقام','Remember the positions'):init?tr('ست بطاقات · مشاهدة واحدة','Six cards · one look'):
        waiting?tr('بطاقاتك','Your cards'):
        s.phase==='MEMORIZING'?tr('انتهى العرض','Reveal closed'):
        tr('اختر بطاقة','Pick a card');
      if(s.used.length===6)message.textContent=tr('اكتملت الدورة','Cycle complete');
      if(practice&&s.used.length===6){
        message.textContent=tr('اكتمل التدريب','Practice complete');
        actions.append(btn(tr('تدرّب مجدداً','Try again'),()=>send('start'),'rm-wide'));
      }
      if(init){
        // Show six backs immediately. No slot value is available until reveal.
        if(!practice){
          for(let i=0;i<6;i++){
            const back=el('span','rm-slot');
            back.setAttribute('aria-hidden','true');back.append(card(skin()));cards.append(back);
          }
        }
         // CX_P08_INSTANT_MEMORY
        if (!battle && !practice) {
          queueMicrotask(tryClassicReveal);
        } else {
          actions.append(btn(tr('ابدأ الحفظ','Memorize')+' · '+s.duration/1000+'s',()=>send('reveal'),'rm-wide'));
        }
      }else{
        for(let i=0;i<6;i++){
          const used=s.used.includes(i),b=btn('',()=>send('card',{slot:i}),'rm-slot');
          const face=card(skin());b.append(face);
          if(shown){face.firstChild.textContent=visible[i];face.classList.add('front')}
          if(used){face.firstChild.textContent=s.spent[i];face.classList.add('front','spent')}
          b.disabled=used||!usable;
          b.setAttribute('aria-label',used?s.spent[i]+tr(' · مستخدمة',' · used'):shown?String(visible[i]):tr('الموقع ','Slot ')+(i+1));
          cards.append(b);
        }
      }
      if(s.scene)message.textContent=tr('انتظر انتهاء القتال','Wait for combat to finish');
      host.inert=lock||!!s.scene;updateClock();
    }
    function ingest(next){
      if(!next)return;
      if(state&&(state.matchId!==next.matchId||state.playerId!==next.playerId||state.cycleId!==next.cycleId))erase();
      if(state&&state.matchId===next.matchId&&state.playerId===next.playerId&&
        (next.turnId<state.turnId||next.stateVersion<state.stateVersion))return;
      state=next;end=next.seconds?performance.now()+next.seconds*1000:0;
      if(next.phase==='MEMORIZING'&&!visible){
        clearTimeout(hideTimer);hideTimer=setTimeout(()=>send('sync'),next.remaining+60);
      }
      draw();
    }
    async function send(op,data={}){
      if(lock||!socket.connected||state?.scene&&op!=='sync')return;
      const ticket=epoch;
      lock=true;host.inert=true;
      const {turnId,cycleId,playerId,matchId,stateVersion}=state||{};
      try{
        const res=await socket.timeout(6000).emitWithAck(practice?'memory:practice':'memory:action',
          {op,battle,duration:practice?practiceDuration():duration(),turnId,cycleId,playerId,matchId,stateVersion,requestId:Date.now()+'-'+(++sequence),...data});
        if(ticket!==epoch)return;
        if(res.deck){
          window.Sound?.card?.();
          visible=res.deck;
          until=performance.now()+res.duration;
          clearTimeout(hideTimer);
          hideTimer=setTimeout(()=>{
            window.Sound?.card?.();
            erase();
            if(state){state.phase=state.turn?'HIDDEN':'WAITING_FOR_TURN';draw();host.classList.add('flipping');setTimeout(()=>host.classList.remove('flipping'),390)}
          },res.duration);
        }
        if(res.state)ingest(res.state);
        if(res.outcome)notice(res.value+(res.outcome==='pass'?tr(' · لا حركة',' · No move'):''),false);
        if(!res.ok)notice(tr('تغيّرت الحالة، راجع دورك','Check current turn'),true);
      }catch{
        if(ticket===epoch){notice(tr('تعذّر الاتصال','Connection lost'),true);if(op!=='sync')setTimeout(()=>{if(ticket===epoch)send('sync')},300)}
      }finally{if(ticket===epoch){lock=false;host.inert=!!state?.scene}}
    }
    if(!practice){
      socket.on('memory:sync',s=>{if(s.battle===battle&&playing===s.code)ingest(s)});
      socket.on('disconnect',reset);
    }
    document.addEventListener('visibilitychange',()=>{if(visible&&performance.now()>=until){erase();draw();send('sync')}});
    return {reset,start:()=>{reset();send('start')},stamp:()=>({turnId:state?.turnId,matchId:state?.matchId}),
      room(st){
        const on=!!st.memoryMs&&(battle?st.started&&st.game&&!st.game.winner:st.phase==='playing');
        document.body.classList.toggle('royal-memory',!!on);
        if(!on||playing!==st.code)reset();
        if(on)playing=st.code;
      }};
  }
  let sequence=0;
  function install(socket,battle=false){
    const host=el('section','rm-pad');host.hidden=true;
    document.getElementById('screen-game').append(host);
    const live=controls(host,socket,battle,false);
    socket.on(battle?'battle:state':'room:state',s=>live.room(s));
    if(!battle){
      const dialog=el('dialog','rm-training'),select=el('select',''),pad=el('section','rm-pad');
      const practice=controls(pad,socket,false,true);
      const open=btn(tr('تدريب الذاكرة','Memory training'),'','rm-practice');
      open.onclick=()=>dialog.showModal();document.getElementById('pr-options').append(open);
      for(const [ms,ar,en] of [[5000,'مبتدئ','Beginner'],[4000,'متوسط','Intermediate'],[3000,'متقدم','Advanced'],[2000,'محترف','Expert'],[1500,'أسطوري','Legend'],[8000,'وقت إضافي','Extra time'],[12000,'وقت ممتد','Extended']]){
        select.add(new Option(tr(ar,en)+' · '+ms/1000+'s',ms));
      }
      select.value=practiceDuration();select.onchange=()=>{save('rm.seconds',Number(select.value));practice.reset()};
      select.setAttribute('aria-label',tr('مدة الحفظ','Reveal duration'));
      dialog.append(el('h2','',tr('الذاكرة الملكية','Royal Memory')),
        el('p','',tr('احفظ مواقع الأرقام ثم المس بطاقة لكشفها واستخدامها. المدة تسري على التدريب والغرف التي تنشئها.','Remember the positions, then tap a card to use it. Duration applies to training and rooms you host.')),
        el('p','rm-career'),select,btn(tr('تدريب جديد','New practice'),practice.start),pad,btn(tr('رجوع','Back'),()=>dialog.close()));
      pad.hidden=true;dialog.onclose=practice.reset;document.body.append(dialog);
    }
    return live;
  }
  function profile(w){
    const field=document.querySelector('.rm-career');
    if(!field)return;
    const labels={master:tr('سيد الذاكرة','Memory Master'),cycle:tr('دورة كاملة','Perfect Cycle'),
      genius:tr('عبقري ملكي','Royal Genius'),capture:tr('أسر استراتيجي','Strategic Capture'),
      escape:tr('هروب ملكي','Royal Escape'),streak:tr('سلسلة الذاكرة','Memory Streak')};
    field.textContent=[tr('أفضل تقييم للعب بالبطاقات ','Best card play score ')+(w.memoryBest||0)+'/1000',
      ...(w.memoryBadges||[]).map(k=>labels[k])].join(' · ');
  }
  let cue=null;
  const seen=new Set();
  function present(st,kind){
    const match=st.presentationId,winner=st.game?.winner||st.winner;
    if(cue?.match!==match)cue=null;
    if(!match||st.local||document.hidden||window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)return 0;
    const victory=kind==='victory';
    if(victory?!winner:(!st.opening||winner||st.scene))return 0;
    const actor=st.players.find(p=>p&&!p.bot&&!p.left&&(victory?p.color===winner&&p.skin?.dragonVictory:p.skin?.dragonEntrance));
    if(!actor)return 0;
    const key='crownix.fx.'+kind;
    if(seen.has(match+kind))return 0;
    try{
      if(sessionStorage.getItem(key)===match)return 0;
      sessionStorage.setItem(key,match);
    }catch{}
    seen.add(match+kind);
    if(seen.size>32)seen.delete(seen.values().next().value);
    const duration= victory?1550:1800;
    cue={match,kind,color:actor.color,start:performance.now(),duration};
    return duration;
  }
  window.RoyalMemory={present,cue:()=>cue,boardSkin:()=>boardSkin,inventory,profile,install,duration,styles,card,backs,back};
})();


