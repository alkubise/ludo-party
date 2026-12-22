(()=>{
  'use strict';
  const tr=(ar,en)=>document.documentElement.lang==='en'?en:ar;
  const styles={
    ivory:['الذهب الملكي','Royal Gold','#8c4a0c','♛'],neon:['المملكة السماوية','Celestial Kingdom','#4039a6','✧'],
    wood:['مملكة التنين','Dragon Kingdom','#832310','♞'],iraq:['التاج الأسطوري','Legendary Crown','#9d2237','♛'],
    saudi:['إمبراطورية الزمرد','Emerald Empire','#08694f','✥'],turkey:['المخمل القرمزي','Crimson Royal','#ab1336','✦'],
    uae:['الفارس الداكن','Dark Knight','#25344b','♞'],egypt:['القلعة الجليدية','Frozen Castle','#216e9e','❄'],
    morocco:['حصن الأطلس','Atlas Fortress','#35554a','⚜']
  };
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
  const duration=()=>read('rm.seconds',5000);
  const skin=()=>read('ludo.profile',{}).style?.dice||'ivory';
  function card(id){
    const design=styles[id]||styles.ivory;
    const n=el('span','rm-tile');
    n.style.setProperty('--velvet',design[2]);
    n.append(el('span','rm-seal',design[3]));
    const trim=document.createElementNS('http://www.w3.org/2000/svg','svg');
    trim.setAttribute('viewBox','0 0 80 104');trim.setAttribute('aria-hidden','true');
    trim.innerHTML='<path d="M7 19 Q19 19 19 7 H61 Q61 19 73 19 V85 Q61 85 61 97 H19 Q19 85 7 85 Z M10 10l4 1-3 3z M70 10l-4 1 3 3z M10 94l4-1-3-3z M70 94l-4-1 3-3z"/><path fill="currentColor" d="M40 10l5 7-5 7-5-7z M40 94l5-7-5-7-5 7z M12 52l3-5 3 5-3 5z M68 52l-3-5-3 5 3 5z"/><path d="M20 14Q25 21 34 17 M60 14Q55 21 46 17 M20 90Q25 83 34 87 M60 90Q55 83 46 87"/>';
    n.append(trim);return n;
  }
  function controls(host,socket,battle,practice){
    const hint=el('div','rm-hint'),message=el('span',''),clock=el('b',''),bar=el('progress','');
    const cards=el('div','rm-cards'),targets=el('div','rm-targets'),summary=el('div','rm-score');
    const feedback=el('div','rm-answer');feedback.setAttribute('role','status');
    hint.append(message,clock);host.append(hint,bar,cards,targets,summary,feedback);
    let state=null,visible=null,until=0,end=0,lock=false,epoch=0,hideTimer,noticeTimer,playing=false;
    function erase(){
      if(visible)visible.fill(null);
      visible=null;clearTimeout(hideTimer);
      cards.replaceChildren();targets.replaceChildren();
    }
    function reset(){
      epoch++;lock=false;erase();state=null;playing=false;host.hidden=true;
      clearTimeout(noticeTimer);feedback.textContent='';
    }
    function notice(text,bad){
      feedback.textContent=text;feedback.classList.toggle('miss',bad);
      clearTimeout(noticeTimer);noticeTimer=setTimeout(()=>{feedback.textContent=''},1900);
      if(!matchMedia('(prefers-reduced-motion: reduce)').matches)
        host.animate(bad?[{translate:'-5px'},{translate:'5px'},{translate:'0px'}]:[{filter:'brightness(1.65)'},{filter:'brightness(1)'}],{duration:300});
      if(bad)window.Sound?.error?.();else window.Sound?.click?.();
    }
    function updateClock(){
      if(!state||host.hidden)return;
      const ms=(visible?until:end)-performance.now();
      clock.textContent=visible?Math.max(0,ms/1000).toFixed(1)+'s':end?Math.max(0,Math.ceil(ms/1000))+'s':'';
      bar.hidden=!visible;
      if(visible)bar.value=Math.max(0,ms/state.duration);
    }
    setInterval(updateClock,100);
    function draw(){
      const s=state;if(!s)return;
      host.hidden=false;
      const init=s.phase==='INITIALIZE',shown=!!visible;
      const usable=s.turn&&!shown&&!init&&s.phase!=='MEMORIZING';
      const waiting=!s.turn&&!shown&&!init;
      host.classList.toggle('rm-small',waiting&&!practice);
      cards.replaceChildren();targets.replaceChildren();
      const stats=s.stats,acc=stats.total?Math.round(stats.correct*100/stats.total):0;
      summary.textContent=tr('دورة ','Cycle ')+s.cycleId+' · '+s.used.length+'/6 · ✓ '+stats.correct+' · ✗ '+stats.incorrect+' · '+acc+'%';
      if(practice&&stats.total)summary.textContent+=' · '+(stats.ms/stats.total/1000).toFixed(1)+'s';
      message.textContent=shown?tr('احفظ مواقع الأرقام','Remember the positions'):init?tr('ست بطاقات · مشاهدة واحدة','Six cards · one look'):
        waiting?tr('بطاقاتك','Your cards'):
        s.phase==='MEMORIZING'?tr('انتهى العرض','Reveal closed'):
        s.discard?tr('لا حركة متاحة · اختر رقماً للتخلص منه','No moves · discard a number'):
        s.selected?tr('أين البطاقة ','Find card ')+s.selected+'؟':tr('حدّد عدد الخطوات أولاً','Choose your target first');
      if(s.used.length===6)message.textContent=tr('اكتملت الدورة','Cycle complete');
      if(practice&&s.used.length===6){
        message.textContent=tr('اكتمل التدريب','Practice complete');
        const best=Math.max(acc,read('rm.best.'+s.duration,0));save('rm.best.'+s.duration,best);
        summary.textContent+=tr(' · أفضل دقة ',' · Best ')+best+'%';
        targets.append(btn(tr('تدرّب مجدداً','Try again'),()=>send('start'),'rm-wide'));
      }
      if(init){
        targets.append(btn(tr('ابدأ الحفظ','Memorize')+' · '+s.duration/1000+'s',()=>send('reveal'),'rm-wide'));
      }else{
        for(let i=0;i<6;i++){
          const used=s.used.includes(i),b=btn('',()=>send('card',{slot:i,target:s.selected}),'rm-slot');
          const face=card(skin());b.append(face);
          if(shown){face.firstChild.textContent=visible[i];face.classList.add('front')}
          if(used){face.firstChild.textContent=s.spent[i];face.classList.add('front','spent')}
          b.disabled=used||!usable||!s.selected;
          b.setAttribute('aria-label',used?s.spent[i]+tr(' · مستخدمة',' · used'):shown?String(visible[i]):tr('الموقع ','Slot ')+(i+1));
          cards.append(b);
        }
        if(usable)for(let n=1;n<=6;n++){
          const b=btn(n,()=>send(s.discard?'discard':'target',{target:n}));
          b.disabled=!!s.selected||!(s.discard?s.available:s.choices).includes(n);
          b.setAttribute('aria-pressed',String(s.selected===n));targets.append(b);
        }
      }
      host.inert=lock;updateClock();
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
      if(lock||!socket.connected)return;
      const ticket=epoch;
      lock=true;host.inert=true;
      const {turnId,cycleId,playerId,matchId,stateVersion}=state||{};
      try{
        const res=await socket.timeout(6000).emitWithAck(practice?'memory:practice':'memory:action',
          {op,battle,duration:duration(),turnId,cycleId,playerId,matchId,stateVersion,requestId:Date.now()+'-'+(++sequence),...data});
        if(ticket!==epoch)return;
        if(res.deck){
          visible=res.deck;
          until=performance.now()+res.duration;
          clearTimeout(hideTimer);
          hideTimer=setTimeout(()=>{
            erase();
            if(state){state.phase=state.turn?'HIDDEN':'WAITING_FOR_TURN';draw();host.classList.add('flipping');setTimeout(()=>host.classList.remove('flipping'),390)}
          },res.duration);
        }
        if(res.state)ingest(res.state);
        if(res.outcome)notice(res.outcome==='failure'?tr('اختيار خاطئ · بلا حركة','Miss · no move'):
          res.outcome==='discard'?tr('تم التخلص من البطاقة','Discarded'):tr('اختيار صحيح','Correct')+' · '+res.value,res.outcome==='failure');
        if(!res.ok)notice(tr('تغيّرت الحالة، راجع دورك','Check current turn'),true);
      }catch{
        if(ticket===epoch){notice(tr('تعذّر الاتصال','Connection lost'),true);if(op!=='sync')setTimeout(()=>{if(ticket===epoch)send('sync')},300)}
      }finally{if(ticket===epoch){lock=false;host.inert=false}}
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
      open.onclick=()=>dialog.showModal();document.getElementById('k-home').append(open);
      for(const [ms,ar,en] of [[5000,'مبتدئ','Beginner'],[4000,'متوسط','Intermediate'],[3000,'متقدم','Advanced'],[2000,'محترف','Expert'],[1500,'أسطوري','Legend'],[8000,'وقت إضافي','Extra time'],[12000,'وقت ممتد','Extended']]){
        select.add(new Option(tr(ar,en)+' · '+ms/1000+'s',ms));
      }
      select.value=duration();select.onchange=()=>{save('rm.seconds',Number(select.value));practice.reset()};
      select.setAttribute('aria-label',tr('مدة الحفظ','Reveal duration'));
      dialog.append(el('h2','',tr('الذاكرة الملكية','Royal Memory')),
        el('p','',tr('احفظ مواقع الأرقام ثم اختر الرقم وموقعه. المدة تسري على التدريب والغرف التي تنشئها.','Remember positions, then pick a number and its slot. Duration applies to training and rooms you host.')),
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
    field.textContent=[tr('أفضل تقييم للذاكرة ','Best memory score ')+(w.memoryBest||0)+'/1000',
      ...(w.memoryBadges||[]).map(k=>labels[k])].join(' · ');
  }
  window.RoyalMemory={profile,install,duration,styles,card};
})();
