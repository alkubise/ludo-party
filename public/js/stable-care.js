// Preview only. A horse's mixer, shared geometry and mounted animations stay intact.
import * as T from '/vendor/three.module.js';

const foods = {
  carrot: '<path fill="#76c844" d="M29 17Q22 1 31 4L33 11Q38 -1 42 5L37 12Q50 9 45 16L33 20Z"/><path fill="#ff9029" d="M5 42Q16 10 26 12Q37 13 36 23Q33 32 8 44Z"/><path stroke="#ffd077" stroke-width="3" d="M18 18l6 4M12 29l5 3M28 26l4 2"/>',
  apple: '<path fill="#83c842" d="M23 13Q26 1 40 4Q35 15 23 13Z"/><path stroke="#b47136" stroke-width="4" d="M24 19Q23 8 17 5"/><path fill="#ed4345" d="M24 16C5 5 0 28 13 42Q17 46 24 43Q32 46 36 41C49 23 41 6 24 16Z"/><path fill="none" stroke="#ffa499" stroke-width="4" stroke-linecap="round" d="M12 28Q12 22 17 21"/>'
};
const icon = id => '<svg viewBox="0 0 48 48" aria-hidden="true">'+foods[id]+'</svg>';
const clamp = T.MathUtils.clamp;
const V = T.Vector3;

export function horseCare(stage, model, camera, pivot, rest, tr) {
  const canvas = stage.querySelector('canvas');
  const hint = stage.querySelector('.st-label span');
  const initial = hint.textContent;
  const controls = document.createElement('div');
  controls.className = 'st-care';
  controls.innerHTML = '<div class="st-treats"></div><i class="st-mouth" hidden></i><i class="st-food" hidden></i>';
  stage.append(controls);
  const tray = controls.firstChild, ring = tray.nextSibling, food = controls.lastChild;
  const events = new AbortController();
  const on = (el,type,fn) => el.addEventListener(type,fn,{signal:events.signal});
  const bone = key => model.getObjectByName('Pony_'+key);
  const head = bone('Head'), blink = bone('Blink'), neck = bone('Neck');
  const body = bone('Body'), ears = [bone('Ear_L'),bone('Ear_R')];
  const tail = [bone('Tail_01'),bone('Tail_02'),bone('Tail_03')];
  // Measured front lip in the bind mesh, transformed into the head joint frame.
  const skeleton = body.skeleton;
  const lip = new V(0,.56,.40).applyMatrix4(body.bindMatrix)
    .applyMatrix4(skeleton.boneInverses[skeleton.bones.indexOf(head)]);
  const ray = new T.Raycaster();
  const point = e => {
    const r=canvas.getBoundingClientRect();
    return new T.Vector2(e.clientX-r.left,e.clientY-r.top);
  };
  function mouth() {
    const p=head.localToWorld(lip.clone()).project(camera);
    return new T.Vector2((1+p.x)*canvas.clientWidth/2,(1-p.y)*canvas.clientHeight/2);
  }
  function part(p) {
    ray.setFromCamera({x:2*p.x/canvas.clientWidth-1,y:1-2*p.y/canvas.clientHeight},camera);
    // Use the current skinned surface, including the crown and tack. Pick
    // only at the start of a gesture, never on every pointer move.
    model.updateWorldMatrix(true,true);
    model.traverse(m=>{if(m.isSkinnedMesh)m.boundingSphere=null;});
    const hit=ray.intersectObject(model,true)[0];
    if(!hit)return null;
    const spot=model.worldToLocal(hit.point.clone());
    if(hit.point.distanceTo(head.getWorldPosition(new V()))<.235 || spot.y>.62)
      return p.distanceTo(mouth())<28 ? 'nose':'pet';
    return spot.y<.21 ? 'hoof':'pat';
  }
  const position=(el,p)=>{el.style.left=p.x+'px';el.style.top=p.y+'px';};
  let gesture, reaction, target, yaw=0, pitch=0;
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
  function finish() {
    target=reaction=gesture=null;
    ring.hidden=food.hidden=true;
    hint.textContent=initial;
    delete controls.dataset.reaction;
  }
  function heart() {
    const el=document.createElement('i');
    el.className='st-heart';
    el.textContent='♥';
    el.setAttribute('aria-hidden','true');
    position(el,mouth().add(new T.Vector2(0,-36)));
    controls.append(el);
    el.animate([{opacity:0},{opacity:1,offset:.2},{opacity:0,transform:reduced?'none':'translateY(-48px) scale(1.3)'}],
      {duration:950}).onfinish=()=>el.remove();
  }
  function react(kind,id) {
    finish();
    controls.dataset.reaction=kind;
    reaction={kind,t:0};
    if(id) {
      food.innerHTML=icon(id);
      food.hidden=false;
      position(food,mouth());
      food.style.transform='translate(-50%,-50%)';
      hint.textContent=tr('صحة وعافية!','Enjoy your treat!');
    } else {
      hint.textContent=kind==='nose'?tr('شمّ يدك!','A curious sniff!'):tr('أحبّ لمستك!','Your horse loves that!');
      heart();
    }
  }
  function down(e,id) {
    if(!e.isPrimary || e.button!==0 || gesture || reaction?.kind==='eat')return;
    const p=point(e);
    e.currentTarget.setPointerCapture(e.pointerId);
    finish();
    gesture={pointer:e.pointerId,from:p,zone:id?null:part(p),angle:pivot.rotation.y,id};
    if(id){
      rest();
      food.innerHTML=icon(id);
      food.hidden=ring.hidden=false;
      food.style.transform='translate(-50%,-50%)';
      position(food,p);
      position(ring,mouth());
      hint.textContent=tr('قرّب الطعام من فمه','Bring the treat to the muzzle');
    }
    target=p;
  }
  function move(e) {
    const p=point(e);
    if(!gesture){
      if(e.pointerType==='mouse' && !reaction)target=p;
      return;
    }
    if(gesture.pointer!==e.pointerId)return;
    const g=gesture, dx=p.x-g.from.x;
    if(p.distanceTo(g.from)>9)g.moved=true;
    if(g.id)position(food,p);
    else if(g.moved&&!g.mode)g.mode=g.zone==='pet'&&Math.abs(p.y-g.from.y)>Math.abs(dx)?'stroke':'turn';
    if(g.mode==='turn')pivot.rotation.y=g.angle+5*dx/canvas.clientWidth;
    target=g.mode==='turn'?null:p;
  }
  function up(e) {
    const g=gesture;
    if(!g || g.pointer!==e.pointerId)return;
    const p=point(e);
    finish();
    if(g.id){
      if(!g.moved || p.distanceTo(mouth())<48)react('eat',g.id);
    } else if(g.zone && g.mode!=='turn')react(g.zone);
  }
  function bind(el,id) {
    on(el,'pointerdown',e=>down(e,id));
    on(el,'pointermove',move);
    on(el,'pointerup',up);
    for(const name of ['pointercancel','lostpointercapture'])on(el,name,e=>{
      if(gesture?.pointer===e.pointerId)finish();
    });
  }
  bind(canvas);
  on(canvas,'pointerleave',()=>{if(!gesture)target=null;});
  for(const id in foods){
    const b=document.createElement('button');
    b.type='button';
    b.className='st-'+id;
    b.innerHTML=icon(id);
    b.title=id==='apple'?tr('أطعمه تفاحة','Feed apple'):tr('أطعمه جزرة','Feed carrot');
    b.setAttribute('aria-label',b.title);
    tray.append(b);
    bind(b,id);
    on(b,'click',e=>{
      if(e.detail===0 && !gesture && reaction?.kind!=='eat'){rest();react('eat',id);}
    });
  }

  // Restore the exact mixer pose before its next sample, even when paused.
  const joints=[neck,head,...ears,...tail];
  const base=joints.map(b=>b.quaternion.clone()), lid=blink.position.clone();
  let applied=false;
  function restore(){
    if(!applied)return;
    joints.forEach((b,i)=>b.quaternion.copy(base[i]));
    blink.position.copy(lid);
    applied=false;
  }
  const axis=new V(), q=new T.Quaternion();
  function tilt(b,x,y,z){
    b.parent.getWorldQuaternion(q).invert();
    axis.set(x,y,z);
    const angle=axis.length();
    if(angle)b.quaternion.premultiply(q.setFromAxisAngle(axis.normalize().applyQuaternion(q),angle));
  }
  function update(dt){
    const delta=target?target.clone().sub(mouth()):null;
    const follow=1-Math.exp(-10*dt);
    yaw+=((delta?clamp(delta.x/canvas.clientWidth,-.5,.5)*.44:0)-yaw)*follow;
    pitch+=((delta?clamp(delta.y/canvas.clientHeight,-.5,.5)*.32:0)-pitch)*follow;
    if(!reaction&&!target&&Math.abs(yaw)+Math.abs(pitch)<.001)return;
    joints.forEach((b,i)=>base[i].copy(b.quaternion));
    lid.copy(blink.position);
    applied=true;
    const kind=reaction?.kind, eat=kind==='eat', stroke=gesture?.mode==='stroke';
    const t=reaction?(reaction.t+=dt):0;
    const u=clamp(t/(eat?1.65:1.25),0,1);
    const wave=stroke?.85:Math.sin(Math.PI*u);
    const chew=Math.sin(6*Math.PI*u);
    const nod=eat?.14+.095*chew:kind==='nose'?-.09+.08*chew:kind==='hoof'?-.16:.13;
    const gain=reduced?.25:1;
    tilt(neck,gain*(pitch*.38+nod*wave*.32),gain*yaw*.35,0);
    tilt(head,gain*(pitch*.62+nod*wave*.68),gain*yaw*.65,gain*wave*(kind==='pet'?.11:.035));
    ears.forEach((b,i)=>tilt(b,gain*wave*.15*Math.sin(13*t+i),0,0));
    tail.forEach((b,i)=>tilt(b,0,gain*wave*.22*Math.sin(10*t-i*.52),0));
    if(stroke||kind==='pet'||eat){
      const closed=clamp(wave*1.65,0,1);
      blink.position.lerp(new V(0,.0697276,-.0103911),closed);
    }
    if(gesture?.id){
      position(ring,mouth());
      ring.classList.toggle('near',target.distanceTo(mouth())<48);
    }
    if(eat){
      position(food,mouth());
      food.style.transform='translate(-50%,-50%) scale('+Math.max(0,1-Math.floor(u*3.4)/3)+')';
      if(u>.8 && !reaction.liked){reaction.liked=true;heart();}
    }
    if(u===1)finish();
  }
  return {restore,update,reset:finish,dispose(){
    events.abort();restore();finish();controls.remove();
  }};
}
