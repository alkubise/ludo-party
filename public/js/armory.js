import {liveries,tint} from './liveries.js?v=8.17.0';
import * as T from '/vendor/three.module.js';
import {GLTFLoader} from '/vendor/GLTFLoader-187.js';

export async function mount(dialog,signal,tr,shop,commit){
  const stage=dialog.querySelector('#arm-stage');
  if(signal.aborted)return;
  const response=await fetch('/assets/models/royal-knight-red-v2.glb',{signal});
  if(!response.ok)throw Error('model');
  const {scene:model,animations}=await new GLTFLoader().parseAsync(await response.arrayBuffer(),'');
  if(signal.aborted)return;
  const renderer=new T.WebGLRenderer({alpha:true,antialias:true});
  const canvas=renderer.domElement,scene=new T.Scene(),camera=new T.PerspectiveCamera(32,1,.01,100);
  const mixer=new T.AnimationMixer(model),pivot=new T.Group();
  let riderKit,arms,flightPreview,flightStart;
  let frame,observer,angle=.77,zoom=1,active,dirty=true;
  signal.addEventListener('abort',()=>{
    flightPreview?.dispose();arms?.dispose();riderKit?.dispose();
    cancelAnimationFrame(frame);observer?.disconnect();mixer.stopAllAction();mixer.uncacheRoot(model);
    scene.traverse(o=>{o.geometry?.dispose();o.material?.dispose();o.skeleton?.dispose()});
    renderer.dispose();renderer.forceContextLoss();canvas.remove();
  },{once:true});
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.7));
  stage.replaceChildren(canvas);
  scene.add(pivot);pivot.add(model);
  const bounds=new T.Box3().setFromObject(model,true),size=bounds.getSize(new T.Vector3());
  const center=bounds.getCenter(new T.Vector3());
  pivot.scale.setScalar(2/size.y);model.position.sub(center);
  scene.add(new T.HemisphereLight(0xfff3db,0x859bc7,1.7));
  for(const [x,z,color] of [[4,5,0xffe7bf],[-3,-3,0xa9ccff]]){
    const lamp=new T.DirectionalLight(color,2.6);lamp.position.set(x,4,z);scene.add(lamp);
  }
  for(const [r,y,c] of [[1.38,-1.095,0xb98236],[1.34,-1.055,0x293450]]){
    const base=new T.Mesh(new T.CylinderGeometry(r,r,.1,64),new T.MeshStandardMaterial({color:c}));
    base.position.y=y;scene.add(base);
  }
  function fit(){
    const w=stage.clientWidth,h=stage.clientHeight;
    if(!w||!h)return;
    renderer.setSize(w,h,false);camera.aspect=w/h;
    camera.position.set(0,.43,Math.max(4.8,5.2/camera.aspect)/zoom);
    camera.lookAt(0,0,0);camera.updateProjectionMatrix();dirty=true;
  }
  observer=new ResizeObserver(fit);observer.observe(stage);fit();
  function button(group,text,fn){
    const b=document.createElement('button');b.type='button';b.textContent=text;
    b.onclick=()=>{fn();dirty=true};dialog.querySelector(group).append(b);return b;
  }
  const original=new Map(),styles=new Map(),note=dialog.querySelector('small');
  model.traverse(o=>{
    if(o.material?.color&&o.material.name!=='Team')original.set(o.material,o.material.color.clone());
  });
  const dragon=shop.royalCatalog?.find(x=>x.id==='dragon-horse'&&x.assetReady);
  const rider=shop.royalCatalog?.find(x=>x.id==='dragon-rider'&&x.assetReady);
  const riding=()=>shop.royalInventory?.equipped?.rider==='dragon-rider';
  const wornId=()=>shop.royalInventory?.equipped?.horse||shop.wallet?.livery||'standard';
  const royal=id=>shop.royalCatalog?.find(x=>x.id===id&&x.assetReady);
  const wornPart=id=>royal(id)&&id!=='dragon-horse'&&shop.royalInventory?.equipped?.[royal(id).category]===id;
  function previewArms(id){
    arms?.show(id==='dragon-sword'||wornPart('dragon-sword'),id==='dragon-armor'||wornPart('dragon-armor'));
  }
  const owns=id=>royal(id)?shop.royalInventory?.owned.some(x=>x.id===id):id==='standard'||shop.wallet?.owned.includes(id);
  let choice=wornId(),confirming=false,pending=false;
  if(choice==='dragon-horse')choice='standard';
  let mountChoice=choice;
  const balance=document.createElement('strong');
  dialog.querySelector('#arm-pay').append(balance);
  const pay=button('#arm-pay','',async()=>{
    if(pending)return;
    const id=choice,op=!shop.ready?'read':wornPart(id)?'unequip':owns(id)?'equip':'buy';
    if(op==='buy'&&!confirming){confirming=true;refresh();return}
    confirming=false;pending=true;refresh();
    const product=royal(id);
    const ok=await commit(product&&op!=='read'?'royal-'+op:op,op==='unequip'?product.category:id);
    if(ok&&op==='unequip'){riderKit?.toggle(riding());previewArms();choice=mountChoice;dirty=true}
    if(signal.aborted)return;
    pending=false;refresh();
    if(!ok)note.textContent=tr('تعذّر التأكيد، حدّث المحفظة','Check your wallet and retry');
    else if(op==='buy')note.textContent=tr('تم الشراء · اضغط تجهيز لاستخدام الطقم','Purchased · Equip to use');
  });
  function refresh(){
    const w=shop.wallet,price=royal(choice)?.price??shop.prices[choice],owned=owns(choice);
    const worn=choice===wornId(),remove=wornPart(choice);
    balance.textContent='💎 '+(w?.gems??'—');
    pay.disabled=pending||!!(shop.ready&&(worn||!owned&&!(w.gems>=price)));
    pay.textContent=pending?'…':!shop.ready?tr('تحديث','Refresh'):remove?tr('إزالة المقتنى','Unequip'):worn?tr('مجهّز','Equipped'):owned?tr('تجهيز','Equip'):
      (w.gems<price?tr('ينقصك ','Need ')+(price-w.gems):(confirming?tr('تأكيد الشراء ','Confirm '):tr('شراء ','Buy '))+price)+' 💎';
    note.textContent=confirming?tr('اختر طقماً آخر للإلغاء','Select another set to cancel'):tr('اسحب للتدوير · اللون للمعاينة فقط','Drag to rotate · Preview team colours');
    for(const [id,b] of styles){b.disabled=pending;b.setAttribute('aria-pressed',String(choice===id))}
  }
  let showArmor;
  for(const [id,[ar,en]] of Object.entries(liveries)){
    const b=button('#arm-gear',tr(ar,en),()=>{
      choice=mountChoice=id;confirming=false;showArmor?.(false);previewArms();riderKit?.toggle(riding());
      for(const [mat,color] of original){mat.color.copy(color);tint(mat,id)}
      refresh();
    });
    b.dataset.gear=id;styles.set(id,b);
  }
  styles.get(choice)?.click();
  if(dragon){
    const id=dragon.id;
    const selectHorse=async()=>{
      if(pending)return;
      pending=true;refresh();
      try{
        const {dragonArmor}=await import('./dragon-horse.js');
        if(signal.aborted)return;
        showArmor??=await dragonArmor(model,true);
        if(signal.aborted){
          model.traverse(o=>{o.geometry?.dispose();o.material?.dispose()});
          return;
        }
        choice=mountChoice=id;confirming=false;showArmor(true);previewArms();riderKit?.toggle(riding());
        for(const [mat,color] of original){
          mat.color.copy(color);
          if(mat.name==='Coat'||mat.name==='Mane')mat.color.setHex(mat.name==='Coat'?0x382737:0x191521);
        }
      }catch{
        pending=false;
        if(!signal.aborted){refresh();note.textContent=tr('تعذّر تحميل درع التنين','Dragon armour unavailable')}
        return;
      }
      pending=false;dirty=true;refresh();
    };
    const b=button('#arm-gear',tr('حصان التنين','Dragon Horse'),selectHorse);
    b.dataset.gear=id;styles.set(id,b);
    if(wornId()===id)await selectHorse();
    if(signal.aborted)return;
  }
  if(rider){
    const selectRider=async()=>{
      if(pending)return;
      pending=true;confirming=false;refresh();
      try{
        const {dragonRider}=await import('./dragon-rider.js');
        if(signal.aborted)return;
        riderKit??=await dragonRider(model);
        if(signal.aborted){riderKit.dispose();return}
        riderKit.toggle(true);previewArms();choice=rider.id;
        pending=false;dirty=true;refresh();
      }catch{
        pending=false;
        if(!signal.aborted){refresh();note.textContent=tr('تعذّر تحميل الفارس','Rider unavailable')}
      }
    };
    const b=button('#arm-gear',tr('فارس التنين','Dragon Knight'),selectRider);
    b.dataset.gear=rider.id;styles.set(rider.id,b);
    if(riding())await selectRider();
    if(signal.aborted)return;
  }
  async function selectArms(id){
    if(pending)return;
    pending=true;confirming=false;refresh();
    try{
      const {dragonArms}=await import('./dragon-arms.js');
      if(signal.aborted)return;
      arms??=await dragonArms(model);
      if(signal.aborted){arms.dispose();return}
      if(id){choice=id;riderKit?.toggle(riding())}
      previewArms(id);
      pending=false;dirty=true;refresh();
    }catch{
      pending=false;
      if(!signal.aborted){refresh();note.textContent=tr('تعذّر تحميل السلاح','Weapon unavailable')}
    }
  }
  for(const [id,ar,en] of [['dragon-sword','سيف التنين','Dragon Sword'],['dragon-armor','الترس الملكي','Royal Shield']]){
    if(!royal(id))continue;
    const b=button('#arm-gear',tr(ar,en),()=>selectArms(id));
    b.dataset.gear=id;styles.set(id,b);
  }
  if(wornPart('dragon-sword')||wornPart('dragon-armor'))await selectArms();
  if(signal.aborted)return;
  for(const [id,ar,en] of [['dragon-entrance','دخول التنين','Dragon Entrance'],['dragon-victory','انتصار التنين','Dragon Victory']]){
    if(!royal(id))continue;
    const b=button('#arm-gear',tr(ar,en),async()=>{
      if(pending)return;
      pending=true;confirming=false;refresh();
      try{
        const {flight}=await import('./dragon-effects.js?v=8.17.12');
        if(signal.aborted)return;
        flightPreview?.dispose();previewArms();riderKit?.toggle(riding());
        flightPreview=flight(scene,royal(id).category,'red',true);
        flightStart=performance.now();choice=id;dirty=true;
      }finally{pending=false;if(!signal.aborted)refresh()}
    });
    b.dataset.gear=id;styles.set(id,b);
  }
  const gearBar=dialog.querySelector('#arm-gear');
  gearBar.style.flexWrap='wrap';
  gearBar.style.maxHeight='16dvh';gearBar.style.overflowY='auto';
  dialog.addEventListener('wallet',refresh,{signal});
  const colors=[];
  for(const [name,en,color] of [['أحمر','Red','#df2638'],['أزرق','Blue','#1465ea'],['أخضر','Green','#159855'],['أصفر','Yellow','#ffbc0b']]){
    const b=button('#arm-tools','',()=>{
      model.traverse(o=>{if(o.material?.name==='Team')o.material.color.set(color)});
      colors.forEach(el=>el.setAttribute('aria-pressed',String(el===b)));
    });
    b.style.setProperty('--coat',color);b.setAttribute('aria-label',tr(name,en));colors.push(b);
  }
  colors[0].click();
  for(const delta of [-1,1])button('#arm-tools',delta>0?'+':'−',()=>{zoom=T.MathUtils.clamp(zoom+delta*.15,.7,1.75);fit()});
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
  const buttons=[];
  for(const [clip,ar] of [['Idle','انتظار'],['Walk','مشي'],['Run','ركض'],['Attack','هجوم'],['Guard','دفاع'],['Hit','إصابة'],['Victory','نصر']]){
    const action=mixer.clipAction(T.AnimationClip.findByName(animations,clip));
    const b=button('#arm-clips',tr(ar,clip),()=>{
      active?.stop();active=action.reset().play();
      buttons.forEach(el=>el.setAttribute('aria-pressed',String(el===b)));
    });
    buttons.push(b);
  }
  buttons[0].click();active.paused=reduced;
  let x;
  canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);x=e.clientX};
  canvas.onpointermove=e=>{if(canvas.hasPointerCapture(e.pointerId)){angle+=(e.clientX-x)*.015;x=e.clientX;dirty=true}};
  canvas.tabIndex=0;canvas.setAttribute('aria-label',tr('تدوير بالأسهم','Rotate with arrow keys'));
  canvas.onkeydown=e=>{if(['ArrowLeft','ArrowRight'].includes(e.key)){angle+=e.key==='ArrowLeft'?-.25:.25;dirty=true}};
  let previous=0;
  function draw(time){
    frame=requestAnimationFrame(draw);
    if(flightPreview){
      const t=(time-flightStart)/2000;
      if(t>=1||!['dragon-entrance','dragon-victory'].includes(choice)){
        flightPreview.dispose();flightPreview=null;
      }else flightPreview.frame(reduced?.5:Math.max(0,t));
      dirty=true;
    }
    if(active.paused&&!dirty)return;
    pivot.rotation.y=angle;mixer.update(Math.min(.06,(time-previous)/1000));previous=time;
    renderer.render(scene,camera);dirty=false;
  }
  frame=requestAnimationFrame(draw);
}
