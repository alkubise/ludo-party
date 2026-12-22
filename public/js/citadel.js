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
  await art.decode();
  if(b.disposed) return;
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
  control(831,1564,108,'btn-emoji');
  control(470,243,94,'btn-g-settings',()=>{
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
  // Composite once per map. Keep the board's projection and gameplay coordinates.
  const realms={
    royal:[0,'#192440','#ffca6e',0,'♜'],
    ocean:[1,'#006b77','#ffdd8d',-24,'⚓'],
    wood:[2,'#550f13','#ff7944',-28,'♞'],
    neon:[3,'#36157a','#83f5ff',190,'✧'],
    desert:[4,'#8b461b','#ffdb79',9,'☥']
  };
  const worlds=new Image(),layer=document.createElement('canvas');
  layer.width=W;layer.height=H;
  let painted=null,ready=false;
  function landscape(){
    const spec=realms[b.theme];
    scene.dataset.realm=b.theme;
    if(!spec)return art;
    if(!worlds.src){
      worlds.onload=()=>{ready=true;if(!b.disposed&&api.active)cards()};
      worlds.src='/assets/realms/worlds.webp';
    }
    if(!ready)return art;
    if(painted===b.theme)return layer;
    const [row,ink,metal,hue,sigil]=spec,g=layer.getContext('2d');
    const sy=[1,308,614,922,1229][row];
    g.save();
    g.filter='hue-rotate('+hue+'deg) saturate(1.18)';
    g.drawImage(art,0,0);g.filter='none';
    g.drawImage(worlds,0,sy,1024,303,0,0,W,336);
    // The profile capsules and interactive settings stay aligned with the HUD.
    for(const [x,y,w,h] of [[59,190,334,114],[547,190,334,114],[438,211,65,65],[64,1244,347,119],[525,1244,349,119],[51,1504,120,120],[771,1504,120,120]]){
      g.save();g.beginPath();g.roundRect(x,y,w,h,h/2);g.clip();g.drawImage(art,0,0);g.restore();
    }
    // Protect all lane colours and start markers from the metal finish.
    g.save();g.beginPath();g.rect(391,340,159,750);g.rect(83,625,775,154);g.clip();g.drawImage(art,0,0);g.restore();
    const courts=[
      [77,349,353,349,380,372,381,596,353,618,89,618,47,586,63,369],
      [588,349,862,349,883,370,895,584,860,618,590,618,560,590,560,373],
      [87,791,350,791,379,815,378,1055,351,1082,66,1082,25,1044,42,830],
      [592,791,855,791,901,832,917,1045,877,1082,594,1082,563,1057,563,817]
    ];
    courts.forEach((points,i)=>{
      const x=i%2?730:210,y=i<2?480:935;
      g.save();g.beginPath();
      for(let j=0;j<points.length;j+=2)g.lineTo(points[j],points[j+1]);
      g.closePath();g.clip();
      g.fillStyle=ink;g.fillRect(x-200,y-170,400,340);
      g.globalAlpha=.32;g.drawImage(worlds,i%2?645:0,sy,379,303,x-186,y-148,372,300);
      const glow=g.createRadialGradient(x,y,8,x,y,175);
      glow.addColorStop(0,metal);glow.addColorStop(1,'#020310');
      g.fillStyle=glow;g.globalAlpha=.48;g.fillRect(x-200,y-170,400,340);
      g.fillStyle=metal;g.font='bold 82px serif';g.textAlign='center';g.fillText(sigil,x,y+26);
      g.strokeStyle=metal;g.lineWidth=6;g.globalAlpha=.82;g.stroke();g.restore();
    });
    g.restore();painted=b.theme;
    return layer;
  }
  function cards(){
    ctx.drawImage(landscape(),0,0,W,H);
    lanes(ctx,art,b.k);
    document.querySelectorAll('#pods .pod').forEach((slot,i)=>{
      const chip=slot.querySelector('.chip');
      if(!chip) return;
      const color=chip.dataset.color;
      const [x,y,label]=seats[i], [sx,sy]=seats[portraits[color]];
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
    tilt.setFromAxisAngle(side,-.61);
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
      disc.scale.z=.54;
      const [x,z]=window.Ludo.coord(t.c,-1,t.i);
      const p=disc.position.set(x-7.5,0,z-7.5).applyAxisAngle(up,b.root.rotation.y);
      // Quaternion -> Euler round trips can flip X/Z by pi for right-hand
      // seats. Keep the logical yaw separate from the presentation tilt.
      if(!t.turning)t.g.rotation.set(0,(p.x<0?.97:-.97)-b.root.rotation.y,0);
      p.z+=.60;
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
  stoneCtx.drawImage(art,102,372,236,226,0,0,256,256);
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
  const api=b.castle={
    active:false, refresh:toggle,
    resize(){
      w=scene.clientWidth; h=scene.clientHeight;
      if(!w||!h)return;
      b.renderer.setSize(w,h,false);
      // Long lens, with the optical axis passing through the board, above screen centre.
      const cam=b.camera, d=73, slope=.88, fy=50*d/slope;
      cam.position.set(0,.075+d*slope,d*Math.sqrt(1-slope*slope));cam.lookAt(0,.075,0);
      cam.fov=2*Math.atan(H/(2*fy))*180/Math.PI;
      cam.setViewOffset(W,H,0,H/2-700,W,H);
      cam.aspect=W/H*fy/(52*d);cam.updateProjectionMatrix();
      b.cine.aspect=w/h;b.cine.updateProjectionMatrix();b.dirty=true;
    },
    render(cam){
      if(!w||!h)return;
      if(rotation!==b.k){rotation=b.k;cards();}
      const cine=cam===b.cine;
      b.staticGroup.visible=false;
      scene.classList.toggle('keep-duel',cine);
      if(b.turnRing)b.turnRing.visible=false;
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
    if(!reduced.matches)flames.forEach((draw,i)=>{if(i<2||b.theme==='classic')draw(performance.now())});
    const second=Math.floor(Date.now()/1000);
    if(second!==previous){previous=second;if(document.querySelector('#pods .counting'))cards();}
  }
  function unmount(){
    if(!api.active)return;
    api.active=false; clearInterval(interval);
    observer.disconnect();resizeObserver.disconnect();
    menu.close();frame.remove();b.viewport.classList.remove('keep-live');
    b.host.append(b.canvas); b.root.add(b.die,b.dieShadow);
    for(const disc of bases.values())b.root.remove(disc);
    bases.clear();
    for(const light of lights.values())light.removeFromParent();
    lights.clear();
    scene.classList.remove('keep-duel');
    b.staticGroup.visible=true;b.camera.clearViewOffset();
    b.viewport.querySelector('.stage').inert=false;
    b.viewport.querySelector('.game-bar').inert=false;
    b._resize();if(!b.busy)b.layout();
  }
  function toggle(){
    if(!portrait.matches&&b.theme==='classic')return unmount();
    if(api.active&&!b.disposed){cards();return}
    if(api.active||b.disposed)return;
    api.active=true;b.viewport.append(frame);scene.append(b.canvas);
    b.viewport.classList.add('keep-live');
    b.viewport.querySelector('.stage').inert=true;
    b.viewport.querySelector('.game-bar').inert=true;
    cup.add(b.die,b.dieShadow);
    for(const id of ['pods','dice','status','btn-g-chat'])observer.observe($(id),{attributes:true,childList:true,characterData:true,subtree:true});
    resizeObserver.observe(scene);api.resize();sync();
    interval=setInterval(tick,reduced.matches?1000:50);
  }
  toggle();
  portrait.addEventListener('change',toggle);
}
