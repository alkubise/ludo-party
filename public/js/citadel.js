import {createWorld} from './living-worlds.js?v=8.17.12&dragon=1';
import * as T from '/vendor/three.module.js';

const W = 941, H = 1672;
const $ = id => document.getElementById(id);
const colors = { red:'#fa2438', green:'#0bde61', blue:'#126dff', yellow:'#ffb40a' };
const seats = [[137,247,285],[627,247,775],[610,1302,769],[146,1302,303]];
const portraits = {red:0,blue:1,yellow:2,green:3};
const element = (parent, tag) => parent.appendChild(document.createElement(tag));
const pct = (n,d) => 100*n/d+'%';

// Rotate only the coloured inlays. The bronze rim and the perspective stay fixed.
function lanes(ctx, art, k) {
  if (!k) return;
  const strips = [[135,674,257,52],[444,379,53,245],[550,674,260,52],[445,778,54,258]];
  function stamp([x,y,w,h],[a,b,c,d]) {
    ctx.save();
    ctx.translate(a+c/2,b+d/2);
    ctx.scale(c,d);
    ctx.rotate(k*Math.PI/2);
    ctx.drawImage(art,x,y,w,h,-.5,-.5,1,1);
    ctx.restore();
  }
  strips.forEach((s,i)=>stamp(s,strips[(i+k)%4]));
  const center=[392,624,158,155];
  stamp(center,center);
}

function fire(scene,x,y,size) {
  const box=element(scene,'div');
  box.className='keep-flame';
  Object.assign(box.style,{left:pct(x-size*.75,W),top:pct(y-size*1.55,H),width:pct(size*1.5,W),height:pct(size*1.8,H)});
  const c=element(box,'canvas');
  c.width=120; c.height=144; c.style.cssText='width:100%;height:100%';
  const g=c.getContext('2d');
  const glow=g.createRadialGradient(60,110,0,60,110,61);
  glow.addColorStop(0,'#ffb109'); glow.addColorStop(.5,'#ff56006e'); glow.addColorStop(1,'#ff370000');
  return ms=>{
    const t=ms*.005+x;
    g.clearRect(0,0,120,144);
    g.globalAlpha=.77+.22*Math.sin(t*1.7);
    g.fillStyle=glow; g.fillRect(0,0,120,144);
    for(let i=0;i<6;i++){
      const a=t+i*2.4, u=60+Math.sin(i*4)*19, v=121;
      const h=(i<3?74:43)+15*Math.sin(a*1.3)+9*Math.sin(2*a);
      const w=10+5*Math.cos(a), drift=13*Math.sin(a);
      const f=g.createLinearGradient(u,v,u,v-h);
      f.addColorStop(0,'#ffffba'); f.addColorStop(.53,'#ffae04'); f.addColorStop(1,'#fa360020');
      g.fillStyle=f; g.beginPath(); g.moveTo(u-w,v);
      g.bezierCurveTo(u-2*w,v-h*.38,u+drift+13,v-h*.55,u+drift,v-h);
      g.bezierCurveTo(u+drift+21,v-h*.57,u,v-h*.53,u+w,v);
      g.quadraticCurveTo(u,v+8,u-w,v); g.fill();
    }
    g.fillStyle='#ffbd43';
    for(let i=0;i<9;i++){
      const p=(t*.13+i*.415)%1;
      g.globalAlpha=1-p;
      g.fillRect(60+31*Math.sin(i*3.8+p*2)+7*Math.sin(t+i),117-115*p,2,4);
    }
  };
}

export async function install(b) {
  const art=new Image();
  art.src='/assets/bg/citadel.webp';
  try { await art.decode(); }
  catch(error){
    if(!document.body.classList.contains('arena'))throw error;
    // The 3D world does not require the decorative portrait atlas.
    art.src='/assets/bg/citadel.webp?retry=1';
    try { await art.decode(); } catch { /* Use text badges until the next load. */ }
  }
  const hasArt=art.naturalWidth>0;
  if(b.disposed) return;
  const originalDpr=b.renderer.getPixelRatio();
  const portrait=matchMedia('(orientation: portrait)');
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const frame=document.createElement('div');
  frame.id='keep-frame';
  const scene=element(frame,'div'); scene.id='keep-scene';
  const plate=element(scene,'canvas'); plate.width=W; plate.height=H;
  const ctx=plate.getContext('2d');
  const flames=[[32,1420,93],[907,1420,95],[187,197,29],[754,197,29],[417,182,19],[523,182,19],[211,78,23],[729,77,20]].map(args=>fire(scene,...args));
  const menu=element(scene,'dialog');
  const status=element(scene,'output'); status.dir='auto';
  function control(x,y,size,id,action) {
    const btn=element(scene,'button'); btn.type='button';
    btn.setAttribute('aria-label',$(id).getAttribute('aria-label')||id);
    Object.assign(btn.style,{left:pct(x,W),top:pct(y,H),width:pct(size,W),height:pct(size,H)});
    btn.onclick=action||(()=>$(id).click());
    return btn;
  }
  const roll=control(466,1495,252,'dice');
  roll.className='keep-roll';
  const chat=control(111,1564,108,'btn-g-chat');
  const reactions=$('btn-emoji')?control(831,1564,108,'btn-emoji'):null;
  const seatsUI=Array.from({length:4},()=>{
    const btn=element(scene,'button');
    btn.type='button';btn.className='pc-hit';btn.hidden=true;
    btn.onclick=()=>window.PlayerCard.view(btn.dataset.color,btn.getAttribute('aria-label'));
    return btn;
  });
  const settings=control(470,243,94,'btn-g-settings',()=>{
    menu.replaceChildren(); menu.dir=document.documentElement.dir;
    for(const id of ['g-code','btn-g-settings','btn-g-sound','btn-gift','btn-g-rewards','btn-g-themes','btn-g-exit']){
      const src=$(id);
      if(!src||src.hidden||src.disabled) continue;
      const item=element(menu,'button');
      item.textContent=id==='g-code' ? '⧉  '+$('g-code-text').textContent : src.getAttribute('aria-label')||src.textContent;
      item.onclick=()=>{menu.close();src.click();};
    }
    const close=element(menu,'button'); close.textContent='×'; close.onclick=()=>menu.close();
    menu.showModal();
  });
  menu.onclick=e=>{if(e.target===menu) menu.close();};

  let world;
  const layout=[[69,71,232],[651,71,814],[651,1290,814],[69,1290,232]];

  function metal(y,h){
    const g=ctx.createLinearGradient(0,y-h/2,0,y+h/2);
    for(const [t,c] of [[0,'#fff2a7'],[.16,'#f9ba50'],[.42,'#9b541b'],[.66,'#ffe395'],[.84,'#b26929'],[1,'#fee194']])g.addColorStop(t,c);
    return g;
  }
  function panel(x,y,w,h){
    ctx.save();
    const fill=ctx.createLinearGradient(0,y-h/2,0,y+h/2);
    fill.addColorStop(0,'#363342');fill.addColorStop(.52,'#14131c');fill.addColorStop(1,'#050712');
    ctx.beginPath();ctx.roundRect(x-w/2,y-h/2,w,h,h/2);
    ctx.shadowColor='#070914cf';ctx.shadowBlur=14;ctx.shadowOffsetY=9;
    ctx.fillStyle=fill;ctx.fill();ctx.shadowColor='transparent';
    ctx.strokeStyle='#331808';ctx.lineWidth=10;ctx.stroke();
    ctx.strokeStyle=metal(y,h);ctx.lineWidth=6;ctx.stroke();
    ctx.beginPath();ctx.roundRect(x-w/2+7,y-h/2+7,w-14,h-14,h/2-7);
    ctx.lineWidth=1.5;ctx.strokeStyle='#ffd28a62';ctx.stroke();ctx.restore();
  }
  function badge(slot,color,x,y,label,sx,sy){
    const active=slot.classList.contains('active');
    const counting=slot.classList.contains('counting');
    const duration=parseFloat(slot.style.getPropertyValue('--dur'));
    const fraction=counting&&duration>0?Math.min(1,Math.max(0,(+slot.dataset.dl-Date.now())/duration)):1;
    const pc=window.PlayerCard,person=pc.player(color),photo=pc.image(color);
    const accent=window.Catalog.FRAME_COLORS[person?.skin?.frame];
    if(active){
      ctx.save();ctx.shadowColor='#ffac27';ctx.shadowBlur=23;ctx.fillStyle='#ffb035';
      ctx.beginPath();ctx.roundRect(x-48,y-46,313,92,46);ctx.fill();ctx.restore();
    }
    panel(x+108,y,311,91);
    ctx.save();
    ctx.beginPath();ctx.arc(x,y,55,0,Math.PI*2);ctx.clip();
    if(photo)ctx.drawImage(photo,x-56,y-56,112,112);
    else if(!hasArt||(person&&!person.bot&&!person.ghost)){
      const fill=ctx.createRadialGradient(x,y,5,x,y,56);
      fill.addColorStop(0,colors[color]);fill.addColorStop(1,'#181324');ctx.fillStyle=fill;
      ctx.fillRect(x-56,y-56,112,112);ctx.font='71px system-ui';ctx.textAlign='center';
      ctx.fillStyle='#ffe2aa';ctx.fillText(person?pc.emoji(person):"♞",x,y+24);
    }else ctx.drawImage(art,sx-63,sy-63,126,126,x-56,y-56,112,112);
    ctx.restore();
    ctx.save();
    ctx.beginPath();ctx.arc(x,y,55,0,Math.PI*2);ctx.lineWidth=6;
    ctx.strokeStyle=accent||metal(y,111);ctx.stroke();
    if(accent){
      for(let n=0;n<8;n++){
        const a=n*Math.PI/4;
        ctx.save();ctx.translate(x+55*Math.cos(a),y+55*Math.sin(a));ctx.rotate(a+.785);
        ctx.fillStyle=metal(0,10);ctx.fillRect(-4,-4,8,8);ctx.restore();
      }
    }
    ctx.beginPath();ctx.arc(x,y,50,0,Math.PI*2);ctx.lineWidth=3;
    ctx.strokeStyle=colors[color];ctx.stroke();
    if(active){
      ctx.save();
      ctx.shadowColor='#ff9c14';ctx.shadowBlur=12;
      ctx.beginPath();ctx.arc(x,y,61,-Math.PI/2,Math.PI*(2*fraction-.5));
      ctx.strokeStyle='#fff4a3';ctx.lineWidth=5;ctx.lineCap='round';ctx.stroke();
      ctx.restore();
    }
    const name=slot.querySelector('.chip-name').textContent.replace(/🤖/gu,'').trim();
    ctx.font='bold 32px system-ui';ctx.fillStyle=active?'#fff2a6':'#fff2d9';ctx.textAlign='center';
    ctx.fillText(name,label,y-7,166);
    const level=person?.card?.level;
    if(level){
      ctx.beginPath();ctx.roundRect(x-24,y+32,48,29,11);ctx.fillStyle=metal(y+46,30);ctx.fill();
      ctx.fillStyle='#251327';ctx.font='900 24px system-ui';ctx.fillText(String(level),x,y+55,42);
      ctx.fillStyle='#f9d394';ctx.font='bold 23px system-ui';ctx.fillText(pc.rank(level),label-45,y+26,82);
    }else{
      ctx.fillStyle='#05040a';ctx.strokeStyle='#966c3a';ctx.lineWidth=1.6;
      ctx.beginPath();ctx.roundRect(label-87,y+9,82,14,7);ctx.fill();ctx.stroke();
      ctx.fillStyle=active?metal(y+16,11):colors[color];
      ctx.beginPath();ctx.roundRect(label-85,y+11,78*fraction,10,5);ctx.fill();
    }
    slot.querySelectorAll('.chip-pips i').forEach((pip,j)=>{
      const on=pip.classList.contains('on');
      const dx=label+12+22*j;
      ctx.beginPath();ctx.moveTo(dx,y+6);ctx.lineTo(dx+8,y+16);ctx.lineTo(dx,y+26);ctx.lineTo(dx-8,y+16);ctx.closePath();
      ctx.fillStyle=on?colors[color]:'#302a32';ctx.fill();
      ctx.strokeStyle=on?'#ffeb94':'#8a734f';ctx.lineWidth=1.7;ctx.stroke();
    });
    ctx.restore();
  }
  function cards(){
    const realm=window.RoyalMemory?.boardSkin?.()||b.theme;
    if(scene.dataset.realm!==realm){
      const next=createWorld(b,realm);
      world?.dispose();
      world=next;
      scene.dataset.realm=realm;
      api.resize();
      settings.style.top=pct(world?71:243,H);
      chat.style.left=pct(world?406:111,W);
      if(reactions)reactions.style.left=pct(world?535:831,W);
      if(reactions)reactions.style.top=pct(world?1290:1564,H);
      chat.style.top=pct(world?1290:1564,H);
      b.dirty=true;
    }
    ctx.clearRect(0,0,W,H);
    if(world){
      for(const [x,y] of [[470,71],[406,1290],[535,1290]]){
        if(!reactions&&x===535)continue;
        panel(x,y,94,94);
        ctx.fillStyle='#ffd37a';ctx.textAlign='center';ctx.font='bold 65px system-ui';
        if(!hasArt){
          ctx.fillText(y===1290?'…':'⚙',x,y+18);
        }else if(y===1290){
          ctx.save();ctx.beginPath();ctx.arc(x,y,44,0,Math.PI*2);ctx.clip();
          ctx.drawImage(art,(x===406?111:831)-46,1518,92,92,x-44,y-44,88,88);ctx.restore();
         }else{
          ctx.save();ctx.beginPath();ctx.arc(x,y,43,0,Math.PI*2);ctx.clip();
          ctx.drawImage(art,427,200,86,86,x-43,y-43,86,86);ctx.restore();
        }
      }
    }else{
      ctx.drawImage(art,0,0,W,H);
      if(!reactions){
        // Cover the baked-in shortcut with adjacent border texture.
        ctx.drawImage(art,758,1498,130,8,766,1499,130,130);
      }
      lanes(ctx,art,b.k);
    }
    document.querySelectorAll('#pods .pod').forEach((slot,i)=>{
      const chip=slot.querySelector('.chip');
      const hit=seatsUI[i];
      if(!chip){hit.hidden=true;return}
      const color=chip.dataset.color;
      const [x,y,label]=(world?layout:seats)[i], [sx,sy]=seats[portraits[color]];
      hit.hidden=!window.PlayerCard.player(color);
      hit.dataset.color=color;
      hit.setAttribute('aria-label',chip.querySelector('.chip-name').textContent.replace(/🤖/gu,'').trim());
      Object.assign(hit.style,{left:pct(x+108,W),top:pct(y,H),width:pct(322,W),height:pct(112,H)});
      if(world)return badge(chip,color,x,y,label,sx,sy);
      ctx.save();
      ctx.beginPath();ctx.arc(x,y,65,0,Math.PI*2);ctx.clip();
      ctx.drawImage(art,sx-66,sy-66,132,132,x-66,y-66,132,132);
      ctx.restore();
      ctx.save();
      ctx.fillStyle=colors[color];ctx.fillRect(x+52,y+51,166,4);
      if(chip.classList.contains('active')){
        ctx.shadowColor='#ff8d00';ctx.shadowBlur=13;
        ctx.strokeStyle='#fff6a5';ctx.lineWidth=6;
        const frac=chip.classList.contains('counting')?Math.min(1,Math.max(.001,(+chip.dataset.dl-Date.now())/parseFloat(chip.style.getPropertyValue('--dur')))):1;
        ctx.beginPath();ctx.arc(x,y,70,-Math.PI/2,Math.PI*(2*frac-.5));ctx.stroke();
      }
      ctx.restore();
      ctx.font='bold 37px system-ui'; ctx.textAlign='center'; ctx.fillStyle='#ffeaca';
      const name=chip.querySelector('.chip-name').textContent.replace(/🤖/gu,'').trim();
      ctx.fillText(name,label,y-7,143);
      chip.querySelectorAll('.chip-pips i').forEach((pip,j)=>{
        ctx.fillStyle=pip.classList.contains('on')?colors[color]:'#59585a';
        ctx.beginPath();ctx.arc(label+29*(j-1.5),y+23,10,0,Math.PI*2);ctx.fill();
      });
    });
  }
  function sync(){
    roll.disabled=$('dice').disabled;
    roll.setAttribute('aria-label',$('dice').getAttribute('aria-label'));
    status.textContent=$('status').textContent;
    chat.toggleAttribute('data-unread',!!document.querySelector('#btn-g-chat .chat-badge:not([hidden])'));
    cards();
  }
  const observer=new MutationObserver(sync);
  const resizeObserver=new ResizeObserver(()=>{if(api.active)api.resize();});
  const cup=new T.Scene();
  cup.environment=b.scene.environment;
  const light=new T.DirectionalLight(0xffeed7,3);
  light.position.set(-3,6,4); cup.add(light,new T.HemisphereLight(0xfff6ea,0xab6540,1.85));
  const lens=new T.OrthographicCamera(-1.15,1.15,1.15,-1.15,.1,30);
  lens.position.set(1,6+b.dieRestY,2.9); lens.lookAt(0,b.dieRestY,0);
  const tilt = new T.Quaternion();
  const side = new T.Vector3();
  const restore = [];
  const up=new T.Vector3(0,1,0);
  const base=new T.CylinderGeometry(.69,.72,.15,40);
  const lip=new T.TorusGeometry(.66,.026,6,40);
  const brass=new T.MeshStandardMaterial({color:0xeab96c,roughness:.36,metalness:.63});
  const highlight=new T.MeshBasicMaterial({color:0xffec8a});
  const mats=Object.fromEntries(Object.entries(colors).map(([c,v])=>[c,new T.MeshStandardMaterial({color:new T.Color(v).multiplyScalar(.42),roughness:.33,metalness:.42})]));
  const bases=new Map();
  let w,h,interval,previous,shown,rotation;
  function yard(){
    side.set(1,0,0).applyAxisAngle(up,-b.root.rotation.y);
    tilt.setFromAxisAngle(side,world?-.55:-.61);
    for(const [key,t] of Object.entries(b.tokens)){
      if(!bases.has(key)){
        const disc=new T.Mesh(base,mats[t.c]);
        const rim=new T.Mesh(lip,brass);
        rim.rotation.x=-Math.PI/2; rim.position.y=.076;
        disc.add(rim); bases.set(key,disc); b.root.add(disc);
      }
      const disc=bases.get(key);
      disc.visible=t.pos===-1 && !b._duelOn && t.g.visible;
      if(!disc.visible) continue;
      disc.children[0].material=b._isLegal(t.c,t.i)?highlight:brass;
      disc.rotation.y=-b.root.rotation.y;
      disc.scale.z=world ? .71 : .54;
      const [x,z]=window.Ludo.coord(t.c,-1,t.i);
      const p=disc.position.set(x-7.5,0,z-7.5).applyAxisAngle(up,b.root.rotation.y);
      // Quaternion -> Euler round trips can flip X/Z by pi for right-hand
      // seats. Keep the logical yaw separate from the presentation tilt.
      if(!t.turning)t.g.rotation.set(0,(p.x<0?.97:-.97)-b.root.rotation.y,0);
      p.z+=world ? .48 : .60;
      restore.push([t.g,t.g.rotation.clone(),t.g.scale.z]);
      t.g.scale.z*=1.18;
      t.g.quaternion.premultiply(tilt);
      p.applyAxisAngle(up,-b.root.rotation.y);
      t.g.position.x=p.x; t.g.position.z=p.z;
      t.shadow.position.x=p.x; t.shadow.position.z=p.z;
      p.y=.005;
    }
    for(const [key,disc] of bases) if(!b.tokens[key])disc.visible=false;
  }
  // A translucent, rounded tile at the actual board coordinate. It inherits
  // board rotation and perspective. Removing it reveals the untouched artwork.
  const tile=document.createElement('canvas');
  tile.width=tile.height=128;
  const paint=tile.getContext('2d');
  paint.fillStyle='#fff';paint.shadowColor='#fff';paint.shadowBlur=9;
  paint.beginPath();paint.roundRect(10,10,108,108,12);paint.fill();
  paint.strokeStyle='#fff';paint.lineWidth=5;paint.stroke();
  const mask=new T.CanvasTexture(tile);
  const tileGeo=new T.PlaneGeometry(1.09,1.09);
  const tints=Object.fromEntries(Object.entries(colors).map(([c,color])=>[c,
    new T.MeshBasicMaterial({map:mask,color,transparent:true,opacity:.78,depthWrite:false,toneMapped:false})]));
  const lights=new Map();
  function illuminate(){
    for(const light of lights.values())light.visible=false;
    for(const [key,t] of Object.entries(b.tokens)){
      if(!t.g.visible||t.pos<0||t.pos>=window.Ludo.FINISH)continue;
      const x=Math.round(t.g.position.x),z=Math.round(t.g.position.z);
      if(Math.min(Math.abs(x),Math.abs(z))>1)continue;
      if(t.pos===0){
        const start=window.Ludo.coord(t.c,0,t.i);
        if(x!==start[0]-7.5||z!==start[1]-7.5)continue;
      }
      if(!lights.has(key)){
        const light=new T.Mesh(tileGeo,tints[t.c]);
        light.rotation.x=-Math.PI/2;
        b.root.add(light);lights.set(key,light);
      }
      const light=lights.get(key);
      light.position.set(x,.074,z);light.visible=true;
    }
  }

  // A separate stone floor, centred on the encounter, with no track or reserve army.
  const stone=document.createElement('canvas');
  stone.width=stone.height=256;
  const stoneCtx=stone.getContext('2d');
  if(hasArt)stoneCtx.drawImage(art,102,372,236,226,0,0,256,256);
  stoneCtx.strokeStyle='#15121a';stoneCtx.lineWidth=3;stoneCtx.strokeRect(0,0,256,256);
  const floorMap=new T.CanvasTexture(stone);
  floorMap.colorSpace=T.SRGBColorSpace;
  floorMap.wrapS=floorMap.wrapT=T.RepeatWrapping;
  floorMap.repeat.set(50,50);
  const floor=new T.Mesh(new T.PlaneGeometry(80,80),new T.MeshStandardMaterial({map:floorMap,roughness:.86}));
  floor.rotation.x=-Math.PI/2;floor.visible=false;floor.receiveShadow=true;
  b.root.add(floor);
  const night=new T.Color(0x111424);
  const mist=new T.Fog(0x111424,9,24);
  const torch=new T.PointLight(0xff9a40,18,8);
  torch.visible=false;b.root.add(torch);
  function duel(cam){
    const pair=b.duelPair;
    if(!pair)return;
    const hidden=[];
    for(const t of Object.values(b.tokens)){
      if(pair.includes(t))continue;
      for(const obj of [t.g,t.shadow])if(obj.visible){obj.visible=false;hidden.push(obj);}
    }
    for(const disc of bases.values())disc.visible=false;
    for(const light of lights.values())light.visible=false;
    const bg=b.scene.background,fog=b.scene.fog;
    floor.position.copy(pair[0].g.position).lerp(pair[1].g.position,.5);
    floor.position.y=.049;
    torch.position.copy(floor.position);torch.position.y+=3;
    floor.visible=torch.visible=true;
    b.scene.background=night;b.scene.fog=mist;
    try {b.renderer.render(b.scene,cam);}
    finally {
      b.scene.background=bg;b.scene.fog=fog;
      floor.visible=torch.visible=false;
      for(const obj of hidden)obj.visible=true;
    }
  }
  let effect,activeCue;
  function stopFlight(){activeCue=null;effect?.dispose();effect=null}
  function updateFlight(cine){
    const cue=window.RoyalMemory?.cue?.();
    const elapsed=cue?(performance.now()-cue.start)/cue.duration:1;
    if(cine||elapsed>=1||reduced.matches){if(activeCue)stopFlight();return}
    if(activeCue!==cue){
      stopFlight();activeCue=cue;
      import('./dragon-effects.js?v=8.17.12').then(({flight})=>{
        if(activeCue===cue&&api.active&&!b.disposed)effect=flight(b.scene,cue.kind,cue.color);
      }).catch(()=>{});
    }
    effect?.frame(elapsed);
  }
  const api=b.castle={
    active:false, refresh:toggle,
    resize(){
      w=scene.clientWidth; h=scene.clientHeight;
      if(!w||!h)return;
      const dpr=world&&!b.low?Math.min(window.devicePixelRatio||1,2,Math.sqrt(1080000/(w*h))):originalDpr;
      if(b.renderer.getPixelRatio()!==dpr)b.renderer.setPixelRatio(dpr);
      b.renderer.setSize(w,h,false);
      // Long lens, with the optical axis passing through the board, above screen centre.
      const cam=b.camera, d=73, slope=.88, fy=(world?54:50)*d/slope;
      cam.position.set(0,.075+d*slope,d*Math.sqrt(1-slope*slope));cam.lookAt(0,.075,0);
      cam.fov=2*Math.atan(H/(2*fy))*180/Math.PI;
      cam.setViewOffset(W,H,0,H/2-700,W,H);
      cam.aspect=W/H*fy/((world?57:52)*d);cam.updateProjectionMatrix();
      b.cine.aspect=w/h;b.cine.updateProjectionMatrix();b.dirty=true;
    },
    render(cam){
      if(!w||!h)return;
      if(rotation!==b.k){rotation=b.k;cards();}
      const cine=cam===b.cine;
      b.staticGroup.visible=false;
      scene.classList.toggle('keep-duel',cine);
      if(b.turnRing)b.turnRing.visible=false;
      world?.frame(cine);updateFlight(cine);
      if(cine)return duel(cam);
      const r=b.renderer;
      try {
        yard();illuminate();
        r.render(b.scene,cam);
      } finally {
        for(const [g,q,z] of restore){g.rotation.copy(q);g.scale.z=z;}
        restore.length=0;
      }
      if(document.body.classList.contains('royal-memory'))return;
      shown=b.die.visible;
      if(!shown){b.die.visible=true;b.die.quaternion.copy(b._dieFaceQuat(5));}
      r.autoClear=false;
      r.clearDepth();
      r.setViewport(331*w/W,(H-1495-135)*h/H,270*w/W,270*h/H);
      r.render(cup,lens);
      r.setViewport(0,0,w,h);r.autoClear=true;
      b.die.visible=shown;
    },
    dispose(){
      portrait.removeEventListener('change',toggle);
      unmount();
      floor.removeFromParent();torch.removeFromParent();
      floor.geometry.dispose();floor.material.dispose();floorMap.dispose();
      tileGeo.dispose();mask.dispose();Object.values(tints).forEach(m=>m.dispose());
      base.dispose();lip.dispose();brass.dispose();highlight.dispose();Object.values(mats).forEach(m=>m.dispose());
    }
  };
  function tick(){
    if(document.hidden||!frame.offsetWidth)return;
    if(world){if(!reduced.matches)b.dirty=true;}
    else if(!reduced.matches)flames.forEach((draw,i)=>{if(i<2||b.theme==='classic')draw(performance.now())});
    const second=Math.floor(Date.now()/1000);
    if(second!==previous){previous=second;if(document.querySelector('#pods .counting'))cards();}
  }
  function unmount(){
    if(!api.active)return;
    stopFlight();api.active=false; clearInterval(interval);
    world?.dispose();world=null;delete scene.dataset.realm;
    window.removeEventListener("portrait-ready",cards);
    window.removeEventListener("royal-board-change",cards);
    observer.disconnect();resizeObserver.disconnect();
    menu.close();frame.remove();b.viewport.classList.remove('keep-live');
    b.host.append(b.canvas); b.root.add(b.die,b.dieShadow);
    for(const disc of bases.values())b.root.remove(disc);
    bases.clear();
    for(const light of lights.values())light.removeFromParent();
    lights.clear();
    scene.classList.remove('keep-duel');
    b.staticGroup.visible=true;b.camera.clearViewOffset();
    if(!b.disposed)b.renderer.setPixelRatio(originalDpr);
    b.viewport.querySelector('.stage').inert=false;
    b.viewport.querySelector('.game-bar').inert=false;
    b._resize();if(!b.busy)b.layout();
  }
  function toggle(){
    if(api.active&&!b.disposed){cards();return}
    if(api.active||b.disposed)return;
    api.active=true;b.viewport.append(frame);scene.append(b.canvas);
    b.viewport.classList.add('keep-live');
    b.viewport.querySelector('.stage').inert=true;
    b.viewport.querySelector('.game-bar').inert=true;
    cup.add(b.die,b.dieShadow);
    for(const id of ['pods','dice','status','btn-g-chat'])observer.observe($(id),{attributes:true,childList:true,characterData:true,subtree:true});
    window.addEventListener("portrait-ready",cards);
    window.addEventListener("royal-board-change",cards);
    resizeObserver.observe(scene);api.resize();sync();
    interval=setInterval(tick,reduced.matches?1000:50);
  }
  toggle();
  portrait.addEventListener('change',toggle);
}
