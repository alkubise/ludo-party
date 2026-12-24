/* Public online matchmaking UI, shared by Classic and Battle. */
(()=>{
  'use strict';
  const tr=(ar,en)=>document.documentElement.lang==='en'?en:ar;
  function element(tag,cls,text){
    const el=document.createElement(tag);if(cls)el.className=cls;if(text)el.textContent=text;return el;
  }
  window.CrownixMatchmaking={install(socket,{mode,button,profile,enter,notice}){
    const classic=mode==='classic';
    const dialog=element('dialog','cx-match');
    const title=element('h2','','');title.id='cx-match-title';
    dialog.setAttribute('aria-labelledby',title.id);
    const description=element('p','cx-match-desc','');
    const choices=element('div','cx-match-choices');
    const status=element('div','cx-match-status','');status.setAttribute('role','status');status.setAttribute('aria-live','polite');
    const seats=element('div','cx-match-seats');
    const clock=element('p','cx-match-clock','');
    const cancel=element('button','cx-match-cancel','');cancel.type='button';
    dialog.append(title,description,choices,seats,status,clock,cancel);
    document.body.append(dialog);
    let searching=false,remaining=null,started=0,count=0,found=0,ticket=0;
    function render(){
      dialog.dir=document.documentElement.lang==='en'?'ltr':'rtl';
      title.textContent=tr('اللعب أونلاين','Play online');
      description.textContent=classic?tr('نبحث عن لاعبين حقيقيين أولاً. بعد 20 ثانية نكمل المقاعد بالبوتات.','Real players first. After 20 seconds, bots fill empty seats.'):
        tr('البحث عن لاعبين حقيقيين فقط.','Find real players only.');
      choices.hidden=searching;seats.hidden=!searching;status.hidden=!searching;clock.hidden=!searching;
      cancel.textContent=searching?tr('إلغاء البحث','Cancel search'):tr('رجوع','Back');
      if(searching){
        status.textContent=tr('جاري البحث عن خصوم…','Finding opponents…')+' '+found+'/'+count;
        seats.replaceChildren();
        for(let i=0;i<count;i++){
          const p=element('span',i<found?'filled':'',i<found?'✓':'·');
          p.setAttribute('aria-hidden','true');seats.append(p);
        }
      }
    }
    function apply(s){
      if(!searching||s.mode!==mode||s.count!==count)return;
      found=s.found;remaining=s.remaining===null?null:performance.now()+s.remaining;
      render();tick();
    }
    function tick(){
      if(!searching)return;
      const elapsed=Math.floor((performance.now()-started)/1000);
      clock.textContent=remaining===null?tr('وقت الانتظار: ','Waiting: ')+elapsed+'s':
        tr('إكمال المقاعد بالبوتات بعد ','Bot fill in ')+Math.max(0,Math.ceil((remaining-performance.now())/1000))+'s';
    }
    const timer=setInterval(tick,250);
    function stop(){
      ticket++;searching=false;remaining=null;cancel.disabled=false;
      if(dialog.open)dialog.close();
    }
    function cancelSearch(){
      if(!searching){stop();return;}
      cancel.disabled=true;
      socket.timeout(5000).emit('match:cancel',{},(err,r)=>{
        if(!searching)return;
        if(err||!r?.ok){cancel.disabled=false;notice(tr('تعذّر إلغاء البحث. تحقق من الاتصال.','Could not cancel. Check connection.'));return;}
        stop();
      });
    }
    function find(n){
      if(searching)return;
      if(!socket.connected){notice(tr('الاتصال غير متاح','Not connected'));return;}
      searching=true;count=n;found=1;started=performance.now();remaining=null;
      const id=++ticket;render();tick();
      socket.timeout(5000).emit('match:find',{...profile(),mode,count:n},(err,r)=>{
        if(ticket!==id||!searching)return;
        if(err||!r?.ok){
          socket.emit('match:cancel',{});stop();
          notice(r?.error==='MATCH_ACTIVE'?tr('لديك مباراة جارية','You have an active match'):
            tr('تعذّر بدء البحث، حاول مجدداً','Could not start search. Try again.'));
          return;
        }
        apply(r);
      });
    }
    for(const n of [2,4]){
      const b=element('button','',n===2?'1 VS 1':'4 PLAYERS');b.type='button';
      b.onclick=()=>find(n);choices.append(b);
    }
    button.onclick=()=>{
      if(searching)return;
      choices.children[0].textContent=tr('لاعب ضد لاعب','1 vs 1');
      choices.children[1].textContent=tr('أربعة لاعبين','4 players');
      render();dialog.showModal();
    };
    cancel.onclick=cancelSearch;
    dialog.addEventListener('cancel',e=>{e.preventDefault();cancelSearch();});
    socket.on('match:status',apply);
    socket.on('match:found',r=>{
      if(r.mode!==mode)return;
      stop();enter(r);
      if(r.bots)notice(tr('بدأت المباراة · البوتات: ','Match started · Bots: ')+r.bots);
    });
    socket.on('disconnect',()=>{
      if(searching){stop();notice(tr('انقطع الاتصال، أُلغي البحث','Connection lost. Search cancelled.'));}
    });
    window.addEventListener('pagehide',()=>{if(searching){socket.emit('match:cancel',{});stop();}});
    return {destroy(){clearInterval(timer);dialog.remove();}};
  }};
})();
