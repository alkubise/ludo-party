// Preview only. A horse's mixer, shared geometry and mounted animations stay intact.
import * as T from '/vendor/three.module.js';

import { createBasket } from './stable-basket.js';
const ease=x=>T.MathUtils.smoothstep(x,0,1);
const pulse=(t,a,b,c,d)=>ease((t-a)/(b-a))*(1-ease((t-c)/(d-c)));
const clamp = T.MathUtils.clamp;
const V = T.Vector3;

export function horseCare(stage, model, camera, pivot, rest, tr, focusFood) {
  const canvas = stage.querySelector('canvas');
  const hint = stage.querySelector('.st-label span');
  const initial = hint.textContent;
  const controls = document.createElement('div');
  controls.className = 'st-care';
  const dialog=stage.closest('dialog');
  controls.innerHTML='<button class="st-feed"></button><button class="st-return" hidden></button><div class="st-treats" hidden></div>';
  stage.append(controls);
  const [feed,back,tray]=controls.children;
  feed.textContent=tr('إطعام','Feed');
  back.textContent=tr('رجوع','Back');
  let basket, previousAngle;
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
    // The projected lip is just below the mesh silhouette at some angles.
    if(!hit)return p.distanceTo(mouth())<20 ? 'nose' : null;
    const spot=model.worldToLocal(hit.point.clone());
    if(hit.point.distanceTo(head.getWorldPosition(new V()))<.235 || spot.y>.62)
      return p.distanceTo(mouth())<28 ? 'nose':'pet';
    return spot.y<.21 ? 'hoof':'pat';
  }
  const position=(el,p)=>{el.style.left=p.x+'px';el.style.top=p.y+'px';};
  let gesture, reaction, target, yaw=0, pitch=0;
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
  function feeding(value){
    finish();
    dialog.classList.toggle('st-feeding',value);
    feed.hidden=value;
    back.hidden=tray.hidden=!value;
    if(value){
      rest();
      previousAngle=pivot.rotation.y;
      pivot.rotation.y=-.74;
      controls.querySelectorAll('.st-heart').forEach(el=>el.remove());
      basket=createBasket(pivot.parent,camera,canvas);
    } else {
      pivot.rotation.y=previousAngle;
      basket.dispose();basket=null;
    }
    focusFood(value);
    layout();
    (value?back:feed).focus({preventScroll:true});
  }
  function layout(){
    if(!basket)return;
    const size=basket.layout();
    if(size)tray.style.setProperty('--size',size);
  }
  const resize=new ResizeObserver(layout);
  resize.observe(canvas);
  on(feed,'click',()=>feeding(true));
  on(back,'click',()=>feeding(false));
  on(dialog,'cancel',e=>{if(basket){e.preventDefault();feeding(false);}});
  function finish() {
    target=reaction=gesture=null;
    basket?.reset();
    tray.inert=false;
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
  function react(kind) {
    rest();
    controls.dataset.reaction=kind;
    reaction={kind,t:0};
    hint.textContent=kind==='nose'?tr('شمّ يدك!','A curious sniff!'):tr('أحبّ لمستك!','Your horse loves that!');
  }
  function toss(){
    gesture=target=null;
    reaction={kind:'throw',t:0};
    controls.dataset.reaction='throw';
    tray.inert=true;
  }
  function down(e,id) {
    if(!e.isPrimary || e.button!==0 || gesture || (basket && (!id || reaction)))return;
    const p=point(e);
    e.currentTarget.setPointerCapture(e.pointerId);
    const zone=id?null:part(p);
    gesture={pointer:e.pointerId,from:p,zone,angle:pivot.rotation.y,id};
    if(id)basket.pick(id);
    else gesture.held=0;
    target=p;
  }
  function move(e) {
    const p=point(e);
    if(!gesture){
      if(e.pointerType==='mouse' && !reaction && !basket)target=p;
      return;
    }
    if(gesture.pointer!==e.pointerId)return;
    const g=gesture, dx=p.x-g.from.x;
    if(p.distanceTo(g.from)>9)g.moved=true;
    if(g.id)basket.drag(p);
    else if(g.moved&&!g.mode)g.mode=g.zone==='pet'&&Math.abs(p.y-g.from.y)>Math.abs(dx)?'stroke':'turn';
    if(g.mode==='turn')pivot.rotation.y=g.angle+5*dx/canvas.clientWidth;
    target=g.mode==='turn'?null:p;
  }
  function up(e) {
    const g=gesture;
    if(!g || g.pointer!==e.pointerId)return;
    if(g.id){toss();return;}
    gesture=target=null;
    if(g.mode==='turn'){finish();return;}
    if(g.zone && !reaction)react(g.zone);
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
  for(const [id,ar,en] of [['apple','تفاحة','Apple'],['carrot','جزرة','Carrot'],['pear','كمثرى','Pear']]){
    const b=document.createElement('button');
    b.type='button';
    b.className='st-'+id;
    b.setAttribute('aria-label',tr('ارمِ '+ar,'Toss '+en));
    tray.append(b);
    bind(b,id);
    on(b,'click',e=>{
      if(e.detail===0 && basket && !gesture && !reaction){basket.pick(id);toss();}
    });
  }

  // A preview-only lower lip morph. Only the measured soft underside of
  // the muzzle moves. All source vertices and shared gear remain untouched.
  const source=body.geometry;
  const geometry=source.clone();
  const pos=geometry.attributes.position;
  const offsets=new Float32Array(pos.count*3);
  for(let i=0;i<pos.count;i++){
    const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i);
    const w=ease((z-.30)/.07)*ease((.585-y)/.027)*ease((y-.515)/.022)*ease((.083-Math.abs(x))/.032);
    offsets[3*i+1]=-.009*w;
    offsets[3*i+2]=-.003*w;
  }
  geometry.morphTargetsRelative=true;
  geometry.morphAttributes.position=[new T.BufferAttribute(offsets,3)];
  body.geometry=geometry;
  body.updateMorphTargets();
  // Restore the exact mixer pose before its next sample, even when paused.
  const joints=[neck,head,...ears,...tail];
  const base=joints.map(b=>b.quaternion.clone()), lid=blink.position.clone();
  let applied=false;
  function restore(){
    if(!applied)return;
    joints.forEach((b,i)=>b.quaternion.copy(base[i]));
    blink.position.copy(lid);
    body.morphTargetInfluences[0]=0;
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
    // A horizontal swipe should rotate a running horse without stopping its clip.
    if(gesture?.zone && gesture.mode!=='turn' && !reaction){
      gesture.held+=dt;
      if(gesture.held>.16 || gesture.mode==='stroke')react(gesture.zone);
    }
    const delta=target?target.clone().sub(mouth()):null;
    const follow=1-Math.exp(-10*dt);
    yaw+=((delta?clamp(delta.x/canvas.clientWidth,-.5,.5)*.44:0)-yaw)*follow;
    pitch+=((delta?clamp(delta.y/canvas.clientHeight,-.5,.5)*.32:0)-pitch)*follow;
    if(!reaction&&!target&&Math.abs(yaw)+Math.abs(pitch)<.001)return;
    joints.forEach((b,i)=>base[i].copy(b.quaternion));
    lid.copy(blink.position);
    applied=true;
    const t=reaction?(reaction.t+=dt):0;
    if(reaction?.kind==='throw' && t>=.74){
      reaction.kind='eat';
      controls.dataset.reaction='eat';
    }
    const kind=reaction?.kind, meal=kind==='eat'||kind==='throw';
    const stroke=gesture?.mode==='stroke';
    const gain=reduced?.32:1;
    let nod=0,turn=0,roll=0,eyes=0;
    const envelope=pulse(t,0,.58,4.2,5.6);
    const beats=Math.sin(t*3.9);
    if(meal){
      const bite=t-.74;
      const chomp=pulse(bite,-.18,.02,2.38,2.72)*(.5+.5*Math.cos(2*Math.PI*bite/.65));
      body.morphTargetInfluences[0]=chomp;
      nod=-.20*pulse(t,0,.49,.64,1.08)+.26*pulse(t,.73,1.29,2.92,3.75)
         +.065*chomp-.12*pulse(t,3.51,3.97,4.26,4.94);
      turn=.18*pulse(t,0,.6,1.25,2.95);
      roll=.045*beats*envelope;
      eyes=pulse(t,1.13,1.27,1.44,1.65)+pulse(t,3.41,3.55,3.82,4.09);
    } else if(kind==='pet'||stroke){
      nod=.28*pulse(t,0,.84,3.46,4.9)-.13*pulse(t,3.94,4.55,4.73,5.6);
      turn=.32*envelope;
      roll=.24*pulse(t,.18,1.12,2.66,4.6)+.048*beats*envelope;
      eyes=pulse(t,.43,.76,2.22,2.75)+pulse(t,3.35,3.54,3.81,4.07);
    } else if(kind==='nose'){
      nod=(-.15+.1*Math.sin(t*7))*pulse(t,0,.55,2.1,2.68)+.18*pulse(t,2.45,3.3,4,5.5);
      turn=(.29+.13*beats)*envelope;
      roll=.17*Math.sin(t*3)*envelope;
      eyes=pulse(t,2.32,2.49,2.66,2.9);
    } else if(kind){
      nod=(-.23+.084*beats)*envelope;
      turn=(kind==='hoof'?.24:-.27)*envelope;
      roll=.14*Math.sin(t*2.1)*envelope;
      eyes=pulse(t,3.1,3.31,3.55,3.81);
    }
    tilt(neck,gain*(pitch*.38+nod*.44),gain*(yaw*.35+turn*.45),0);
    tilt(head,gain*(pitch*.62+nod*.56),gain*(yaw*.65+turn*.55),gain*roll);
    ears.forEach((b,i)=>tilt(b,gain*envelope*(.18+.18*Math.sin(9*t+i*2)),0,0));
    tail.forEach((b,i)=>tilt(b,0,gain*envelope*.29*Math.sin(5*t-i*.57),0));
    blink.position.lerp(new V(0,.0697276,-.0103911),eyes);
    if(meal){
      const contact=head.localToWorld(lip.clone());
      basket.animate(contact,clamp(t/.74,0,1),t-.74,reduced);
    }
    if(reaction && t>(meal?3.74:1.3) && !reaction.liked){reaction.liked=true;heart();}
    if(reaction && t>=(meal?5:5.6)){
      // Keep an unfinished stroke or rotation alive until the finger lifts.
      const held=gesture;
      finish();
      gesture=held;
    }
  }
  function playful(){
    if(!reaction||reduced||!['hoof','pat'].includes(reaction.kind))return null;
    const t=reaction.t;
    return {time:Math.min(t/5.6,1),weight:pulse(t,0,.65,4.6,5.58)};
  }
  return {restore,update,playful,reset:finish,dispose(){
    events.abort();resize.disconnect();restore();finish();
    if(basket){basket.dispose();dialog.classList.remove('st-feeding');}
    body.geometry=source;
    geometry.dispose();
    controls.remove();
  }};
}
