(()=>{
  'use strict';
  const tr=(ar,en)=>document.documentElement.lang==='en'?en:ar;
  const el=(tag,txt,cl)=>{
    const n=document.createElement(tag);
    if(txt)n.textContent=txt;
    if(cl)n.className=cl;
    return n;
  };
  function btn(label,click,cl){
    const n=el('button',label,cl);n.type='button';n.onclick=click;return n;
  }
  const ranks=[['مجند','Recruit'],['محارب','Warrior'],['فارس','Knight'],['قائد','Captain'],['أمير','Prince'],['ملك','King'],['إمبراطور','Emperor'],['أسطورة','Legend']];
  const rank=lv=>tr(...ranks[Math.min(7,Math.floor((lv-1)/5))]);
  const medals={master:['سيد الذاكرة','Memory Master'],cycle:['دورة كاملة','Perfect Cycle'],genius:['عبقري ملكي','Royal Genius'],capture:['أسر استراتيجي','Strategic Capture'],escape:['هروب ملكي','Royal Escape'],streak:['سلسلة الذاكرة','Memory Streak']};
  let socket,battle,avatars,apply,gift,own,players=[],contacts=[],revision=-1;
  const images=new Map(),pending=new Set();
  const player=color=>players.find(p=>p?.color===color);
  const image=color=>images.get(player(color)?.card?.photoId);
  const emoji=p=>avatars[p?.avatar]||'♞';
  const ask=(event,d)=>socket.connected?socket.timeout(9000).emitWithAck(event,d).catch(()=>({ok:false})) : Promise.resolve({ok:false});
  function avatar(node,p){
    if(p?.card?.royalFrame)node.dataset.royalFrame=p.card.royalFrame;
    else delete node.dataset.royalFrame;
    delete node.dataset.portrait;
    node.textContent=emoji(p);
    const key=p?.card?.photoId;
    if(!key)return;
    node.dataset.portrait=key;
    if(images.has(key))node.replaceChildren(images.get(key).cloneNode());
  }
  async function fetchImage(p){
    const key=p?.card?.photoId;
    if(!key||images.has(key)||pending.has(key))return;
    pending.add(key);
    try{
      const r=await ask('profile:photo',{battle,color:p.color,photoId:key});
      if(!r.ok||!r.photo)return;
      const img=new Image();img.alt='';img.className='pc-photo';img.src=r.photo;
      await img.decode();
      if(!players.some(q=>q?.card?.photoId===key))return;
      images.set(key,img);
      for(const n of document.querySelectorAll('[data-portrait]')){
        if(n.dataset.portrait===key)n.replaceChildren(img.cloneNode());
      }
      window.dispatchEvent(new Event('portrait-ready'));
    }catch{}finally{pending.delete(key)}
  }
  function sync(res){
    const w=res?.wallet;
    if(!w||w.revision<revision)return;
    revision=w.revision;
    own=w.identity;contacts=w.contacts||[];
    apply(res);
  }
  function bind(io,opts){
    socket=io;({battle,avatars,apply,gift}=opts);
    socket.on(battle?'battle:state':'room:state',st=>{
      players=st.players||[];
      for(const key of images.keys())if(!players.some(p=>p?.card?.photoId===key)){
        images.delete(key);
        for(const n of document.querySelectorAll("[data-portrait]")){
          if(n.dataset.portrait===key){delete n.dataset.portrait;n.textContent="♞"}
        }
      }
      players.forEach(fetchImage);
    });
    socket.on('shop:wallet',sync);
    socket.on('connect',async()=>sync(await ask('shop:action',{op:'read'})));
  }
  function sheet(title){
    document.querySelector('.pc-sheet')?.close();
    const d=el('dialog',null,'pc-sheet');
    d.dir=document.documentElement.dir||'rtl';
    d.setAttribute('aria-label',title);
    const h=el('h2',title);
    const back=btn('×',()=>d.close(),'pc-close');
    back.setAttribute('aria-label',tr('إغلاق','Close'));
    d.append(back,h);d.onclose=()=>d.remove();
    d.onclick=e=>{
      const b=d.getBoundingClientRect();
      if(e.target===d&&(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom))d.close();
    };
    d.onkeydown=e=>e.stopPropagation();
    document.body.append(d);d.showModal();
    return d;
  }
  const problem=()=>tr('تعذّر الحفظ. تحقق من الاتصال وحاول مجدداً.','Could not save. Reconnect and try again.');
  async function edit(file){
    const d=sheet(tr('هوية الفارس','Knight identity'));
    const note=el('small',tr('جارٍ تحميل الحساب…','Loading…'));
    note.setAttribute('role','status');d.append(note);
    const r=await ask('shop:action',{op:'read'});
    if(!d.open)return;
    if(!r.ok){note.textContent=problem();return}
    sync(r);
    const prev=own?.name||'';
    let base={};
    try{base=JSON.parse(localStorage.getItem('ludo.profile')||'{}')||{}}catch{}
    const name=el('input');name.type='text';name.dir='auto';name.maxLength=14;
    name.value=prev||base.name||'';name.readOnly=!!own?.renamed;
    name.setAttribute('aria-label',tr('اسم اللاعب','Player name'));
    const canvas=el('canvas');canvas.width=canvas.height=256;
    const ctx=canvas.getContext('2d');
    const zoom=el('input');zoom.type='range';zoom.min=1;zoom.max=4;zoom.step=.01;zoom.value=1;
    zoom.setAttribute('aria-label',tr('تكبير الصورة','Photo zoom'));
    const input=el('input');input.type='file';input.accept='image/jpeg,image/png,image/webp';input.hidden=true;
    const remove=btn(tr('إزالة','Remove'),()=>{photo=null;changed=true;draw()});
    let photo=null,changed=false,x=0,y=0,drag,serial=0;
    function draw(){
      ctx.fillStyle='#190f20';ctx.fillRect(0,0,256,256);
      remove.disabled=!photo;zoom.hidden=!photo;
      if(!photo){
        ctx.textAlign='center';ctx.font='138px system-ui';ctx.fillStyle='#ffce79';
        ctx.fillText(avatars[base.avatar||0]||'♞',128,174);return;
      }
      const scale=256*Number(zoom.value)/Math.min(photo.width,photo.height);
      const w=photo.width*scale,h=photo.height*scale;
      const limit=(v,n)=>Math.max(128-n/2,Math.min(n/2-128,v));
      x=limit(x,w);y=limit(y,h);
      ctx.drawImage(photo,(256-w)/2+x,(256-h)/2+y,w,h);
    }
    async function load(source,fresh){
      const id=++serial;
      const img=new Image();
      const url=fresh?URL.createObjectURL(source):source;
      save.disabled=true;
      try{
        if(fresh&&(!/^image\/(jpeg|png|webp)$/.test(source.type)||source.size>12*1024*1024))throw Error();
        img.src=url;await img.decode();
        if(id!==serial||!d.open)return;
        x=y=0;zoom.value=1;photo=img;changed=fresh;draw();note.textContent='';
      }catch{note.textContent=tr('اختر صورة JPG أو PNG أو WebP حتى 12 ميغابايت.','Choose a JPG, PNG or WebP up to 12 MB.')}
      finally{if(fresh)URL.revokeObjectURL(url);if(id===serial)save.disabled=false}
    }
    zoom.oninput=()=>{changed=true;draw()};
    canvas.onpointerdown=e=>{if(photo){canvas.setPointerCapture(e.pointerId);drag=[e.clientX,e.clientY,x,y]}};
    canvas.onpointermove=e=>{
      if(!drag||!canvas.hasPointerCapture(e.pointerId))return;
      const ratio=256/canvas.clientWidth;
      x=drag[2]+ratio*(e.clientX-drag[0]);y=drag[3]+ratio*(e.clientY-drag[1]);changed=true;draw();
    };
    canvas.onlostpointercapture=()=>drag=null;
    input.onchange=()=>{if(input.files[0])load(input.files[0],true);input.value=''};
    const actions=el('div',null,'pc-row');
    actions.append(btn(tr('رفع صورة','Upload photo'),()=>input.click()),remove);
    const save=btn(tr('حفظ','Save'),async()=>{
      if(save.disabled)return;
      const value=name.value.trim().normalize('NFC').replace(/\s+/g,' ');
      const rename=!!prev&&value!==prev;
      if(!value){name.focus();return}
      if(rename&&!confirm(tr('تغيير الاسم من «'+prev+'» إلى «'+value+'»؟ هذه فرصتك الوحيدة ولن تستطيع تغييره مرة أخرى.','Change '+prev+' to '+value+'? This is your only rename.')))return;
      const id={name:value,previous:prev,confirm:rename};
      if(changed){
        id.pixels=null;
        if(photo){
          const out=el('canvas');out.width=out.height=128;
          const g=out.getContext('2d');g.drawImage(canvas,0,0,128,128);
          const rgba=g.getImageData(0,0,128,128).data;
          id.pixels=new Uint8Array(128*128*3);
          for(let i=0,j=0;i<rgba.length;i++)if(i%4!==3)id.pixels[j++]=rgba[i];
        }
      }
      save.disabled=true;
      const response=await ask('shop:action',{op:'profile',id});
      save.disabled=false;
      if(response.ok){sync(response);d.close();return}
      note.textContent=({NAME_LOCKED:tr('استُخدم تغيير الاسم الوحيد.','Rename already used.'),
        BAD_NAME:tr('أدخل اسماً من ١ إلى ١٤ حرفاً.','Enter a name up to 14 characters.'),
        STALE:tr('تغير الاسم على جهاز آخر. افتح التحرير من جديد.','Name changed elsewhere. Reopen the editor.'),
        RATE:tr('انتظر قليلاً ثم حاول مجدداً.','Try again shortly.')})[response.error]||problem();
    },'pc-primary');
    note.textContent='';
    d.append(canvas,zoom,input,actions,el('small',tr('اسحب لضبط الصورة. تظهر للاعبي الغرفة.','Drag to crop. Room players can see your photo.')),
      name,el('small',name.readOnly?tr('تم تغيير الاسم مرة واحدة. يمكنك تعديل الصورة دائماً.','Name locked. Your photo can still be changed.'):
        prev?tr('متبقٍ تغيير واحد للاسم.','One name change left.'):tr('اختر اسمك الأول. يمكنك تغييره مرة واحدة لاحقاً.','Choose your name. You can rename once later.')),
      save,note);
    draw();
    if(file)load(file,true);else if(own?.photo)load(own.photo,false);
  }
  function view(color,label){
    const p=player(color);
    if(!p)return;
    const card=p.card,d=sheet(label||p.name);
    const head=el('div',null,'pc-head');
    avatar(head,p);head.style.borderColor=window.Catalog.FRAME_COLORS[p.skin?.frame]||'#ecb352';
    d.append(head);
    if(!card){d.append(el('p',p.bot?tr('فارس آلي','Bot knight'):tr('لاعب محلي','Local player')));return}
    d.append(el('small',card.id),el('strong',rank(card.level)+'  ·  '+tr('المستوى ','Level ')+card.level),
      el('p',tr('مباريات الإنترنت ','Online matches ')+card.games+'   ·   '+tr('نسبة الفوز ','Win rate ')+(card.games?Math.round(card.wins/card.games*100)+'%':'—')));
    const awards=card.badges.filter(k=>medals[k]).map(k=>'✦ '+tr(...medals[k])).join('   ');
    if(awards)d.append(el('small',awards));
    if(card.id===own?.id)d.append(btn(tr('تعديل الملف','Edit profile'),()=>edit(),'pc-primary'));
    else{
      const saved=contacts.some(c=>c.id===card.id);
      const add=btn(saved?tr('إزالة من قائمتي','Unsave'):tr('إضافة لقائمة الأصدقاء','Save to friends'),async()=>{
        add.disabled=true;
        const r=await ask('profile:contact',{battle,color,id:card.id,remove:saved});
        if(r.ok)d.close();else{add.disabled=false;add.textContent=problem()}
      });
      d.append(add,btn(tr('إرسال هدية','Send gift'),()=>{
        if(player(color)?.card?.id!==card.id)return d.close();
        d.close();gift(color);
      },'pc-primary'));
    }
  }
  function list(play){
    const d=sheet(tr('قائمة الأصدقاء','Saved friends'));
    d.append(el('small',tr('قائمتك الخاصة. أضف لاعباً من بطاقته أثناء المباراة.','Private list. Save a player from their match card.')));
    for(const c of contacts){
      const row=el('div',null,'pc-row'),text=el('span',c.name);
      text.append(el('small',c.id));
      row.append(text,btn(tr('إزالة','Remove'),async()=>{
        const r=await ask('profile:contact',{id:c.id,remove:true});
        if(r.ok)row.remove();else row.append(el('small',problem()));
      }));d.append(row);
    }
    d.append(btn(tr('اللعب مع الأصدقاء','Play with friends'),()=>{d.close();play()},'pc-primary'));
  }
  window.PlayerCard={bind,avatar,player,image,emoji,view,rank,edit,list,get own(){return own}};
})();
