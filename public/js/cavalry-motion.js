// Coordinates are model units unless explicitly converted to board/world space.
import * as T from '/vendor/three.module.js';
const V = T.Vector3, tau = Math.PI * 2;
const clamp = x => Math.max(0, Math.min(1, x));
const smooth = x => { x = clamp(x); return x*x*(3-2*x); };
const arc = a => Math.atan2(Math.sin(a), Math.cos(a));
const linear = t => t;
const up = new V(0,1,0);
// stride in cells, fraction planted, contact offsets RF/LF/RH/LH, lift, saddle height
const gaits = {
  walk:   [.53, .61, [0,.5,.75,.25], .115, .899],
  trot:   [.78, .46, [0,.5,.5,0], .155, .885],
  canter: [1.01,.36, [0,.22,.45,.22], .20, .865],
  gallop: [1.23,.30, [0,.14,.47,.61], .23, .851]
};
const gaitFor = n => n <= 2 ? 'walk' : n === 3 ? 'trot' : n === 4 ? 'canter' : 'gallop';

export function bindMotion(model, pawn, sample) {
  const bone = name => model.getObjectByName(name);
  const mount=bone('Mount'), rider=bone('Knight'), blade=bone('Sword'), shield=bone('Shield');
  const arm=bone('SwordArm'), elbow=bone('Elbow'), guard=bone('GuardArm');
  const neck=bone('Neck'), bridle=bone('Bridle'), cape=bone('Cape'), crest=bone('Crest');
  const legs=['RightFront','LeftFront','RightHind','LeftHind'].map((id,i)=>({
    hip:bone(id), knee:bone(id+'Knee'), hoof:bone(id+'Hoof'), sign:i<2?1:-1
  }));
  const riderHome=rider.position.clone(), grip=blade.position.clone();
  function reset() {
    mount.rotation.set(0,0,0);
    rider.position.copy(riderHome);
    blade.position.copy(grip);
  }
  function base(name, time) {
    sample(name,time);
    // Gameplay owns the pose until the movement completes.
    pawn.royal.locked=true;
  }
  // Desynchronise breathing and occasional gestures even for matching seats.
  const seed=(['red','green','blue','yellow'].indexOf(pawn.c)*4+pawn.i)*.618034;
  function breathe(ms) {
    const t=ms*.001+seed*13;
    sample('Idle',(t/(3.15+.19*Math.sin(seed*17)))%1);
    const pulse=(span, duration)=>Math.sin(Math.PI*clamp((t%span)/duration))**2;
    const look=pulse(9.3,2.2), paw=pulse(12.7,1.15), flick=pulse(6.8,.9);
    neck.rotation.y+=look*.29;
    bridle.rotation.y+=look*.18;
    bridle.rotation.x+=flick*.10*Math.sin(t*17);
    bone('Helm').rotation.y+=look*.43;
    bone('Tail').rotation.z+=.43*flick*Math.sin(t*11);
    const leg=legs[pawn.i%2];
    leg.hip.rotation.x-=.53*paw;
    leg.knee.rotation.x+=.96*paw;
    leg.hoof.rotation.x+=.14*paw;
    cape.rotation.z+=.065*Math.sin(2*t);
  }
  function stride(distance, gait, weight, bank=0, land, reverse=false) {
    const [length,stance,offset,lift,height]=gaits[gait];
    const cycle=distance/length, angle=cycle*tau, fast=gait==='canter'||gait==='gallop';
    base(fast?'Run':'Walk', cycle%1);
    const bob=(fast?.036:.014)*Math.cos(angle*(fast?1:2));
    mount.position.set(0,.925+(height+bob-.925)*weight,0);
    for(let i=0;i<4;i++){
      const leg=legs[i], phase=(cycle+offset[i])%1;
      const swing=clamp((phase-stance)/(1-stance));
      const rise=Math.sin(Math.PI*swing)**2;
      // During stance the foot travels backwards exactly as fast as the board
      // moves forward. Solve the two bone chain to the sole, not the hip.
      const range=length*stance/(2*.60);
      const strideZ=phase<stance ? 1-2*phase/stance : -Math.cos(Math.PI*swing);
      const z=leg.sign*.045+(reverse?-1:1)*range*strideZ*weight;
      const y=mount.position.y-.076-rise*lift*weight;
      const a=.445,b=.429,d=Math.min(a+b,Math.hypot(z,y)),axis=-Math.atan2(z,y);
      const upper=axis-leg.sign*Math.acos(Math.min(1,(d*d+a*a-b*b)/(2*a*d)));
      const lower=axis+leg.sign*Math.acos(Math.min(1,(d*d+b*b-a*a)/(2*b*d)));
      leg.hip.rotation.x=upper;
      leg.knee.rotation.x=lower-upper;
      leg.hoof.rotation.x=-lower+.36*rise*weight;
      const beat=Math.floor(cycle+offset[i]);
      if(land && leg.beat!=null && beat>leg.beat && weight>.35) land(leg.hoof.getWorldPosition(new V()));
      leg.beat=beat;
    }
    neck.rotation.y=.31*bank;
    bridle.rotation.y=.22*bank;
    rider.rotation.z=.19*bank;
    rider.rotation.x=weight*((fast?.19:.035)+.052*Math.sin(angle-.5));
    cape.rotation.x=(fast?.5:.10)*weight+.09*Math.sin(angle-.7);
    crest.rotation.x=-.14*Math.sin(angle-.9)*weight;
    bone('Tail').rotation.x=(fast?.42:.12)*weight+.11*Math.sin(angle);
  }
  function rear(q) {
    base('Victory',q*.51);
    const k=Math.sin(Math.PI*q)**2;
    // Pivot at the hind feet, folding the front limbs as the chest lifts.
    const a=.47*k;
    mount.rotation.x=-a;
    mount.position.y=.925*Math.cos(a)+.50*Math.sin(a);
    mount.position.z=.50*(Math.cos(a)-1)-.925*Math.sin(a);
    for (const l of legs) {
      if(l.sign>0){l.hip.rotation.x-=.99*k;l.knee.rotation.x+=1.32*k;}
      else l.hoof.rotation.x+=a;
    }
    rider.rotation.x+=.38*k;
    neck.rotation.x+=.24*k;
  }
  function fall(q) {
    base('Hit',.34+.32*q);
    const turn=smooth(q/.84), drop=clamp((q-.21)/.65);
    const bounce=q>.86 ? .068*Math.sin(Math.PI*(q-.86)/.14) : 0;
    rider.position.x+=.94*turn;
    rider.position.z-=.94*turn;
    rider.position.y+=.17*Math.sin(Math.PI*turn)-.91*drop*drop+bounce;
    rider.rotation.z=-1.51*turn;
    rider.rotation.x=-.29*(1-turn);
    neck.rotation.x=-.22*Math.sin(Math.PI*q);
    cape.rotation.x=.52*turn;
    // The sword is a separate rigid bone. Release it into board space.
    const release=smooth((q-.26)/.60);
    if(release>0){
      const point=mount.localToWorld(new V(.85,-.855,-.49));
      blade.position.lerp(blade.parent.worldToLocal(point),release);
      aim(mount.localToWorld(new V(-.14,-.855,-.37)),release);
    }
  }
  function aim(world, mix) {
    const dir=blade.parent.worldToLocal(world.clone()).sub(blade.position).normalize();
    blade.quaternion.slerp(new T.Quaternion().setFromUnitVectors(up,dir),mix);
  }
  function strike(q,style) {
    base('Attack',q*.51);
    const wind=Math.sin(q*Math.PI);
    const tilt=[-.75,.82,-.23,.07][style];
    rider.rotation.y+=tilt*wind;
    arm.rotation.z+=wind*(style===3?-1.38:tilt);
    elbow.rotation.x-=wind*(style===2?.12:.47);
    blade.rotation.z+=wind*tilt;
    if(style===3) rider.rotation.x-=.22*wind;
  }
  function recover(q,style) {
    base('Attack',.51+.49*q);
    const sweep=Math.sin(Math.PI*q);
    arm.rotation.z+=sweep*[.42,-.36,.25,.15][style];
    rider.rotation.y-=sweep*.22;
  }
  function recoil(q,last) {
    const force=last?smooth(q):Math.sin(q*Math.PI);
    rider.rotation.x-=(last?.34:.17)*force;
    neck.rotation.x-=.14*force;
    guard.rotation.z+=.31*force;
    crest.rotation.x+=.32*force;
  }
  function block(q,parry) {
    base('Guard',.5*q);
    if(parry){
      arm.rotation.x-=.52*q;
      blade.rotation.z+=.81*q;
      blade.rotation.x+=.63*q;
    } else {
      guard.rotation.y-=1.18*q;
      rider.rotation.y-=.42*q;
    }
  }
  const edge = h=>blade.localToWorld(new V(0,h,0));
  function target(parry) {
    return parry ? edge(.56) : shield.localToWorld(new V(0,.016,.15));
  }
  function contact(point) {
    const closest=new T.Line3(edge(.20),edge(1.083)).closestPointToPoint(point,true,new V());
    return closest.distanceTo(point)<.038 ? closest : null;
  }
  function finish() {
    legs.forEach(l=>l.beat=null);
    pawn.royal.locked=false;
    sample('Idle',0);
  }
  return {reset,breathe,stride,rear,fall,aim,strike,recover,recoil,block,target,contact,edge,finish,walk,mountedDuel,quick:quickClash};
}

// Keep the exact logical path. Blend heading over the last/first part of
// adjacent segments and integrate gait phase across the entire move.
async function walk(board,t,mv,steps,ep,adapter) {
  const rig=t.royal, exit=mv.from===-1;
  const points=[mv.from,...steps].map(p=>adapter.coord(t.c,p,t.i));
  const castle=board.castle?.active;
  if(castle && exit) points[0]=[t.g.position.x+7.5,t.g.position.z+7.5];
  const heading=points.slice(1).map(([x,z],i)=>Math.atan2(x-points[i][0],z-points[i][1]));
  const valid=()=>!board.disposed&&board.epoch===ep&&t.royal===rig;
  const gait=exit?'canter':gaitFor(steps.length);
  let travelled=0,last=-1;
  if(exit){
    board._sound("horse");
    await board._tween(530,q=>{if(valid())rig.rear(q);},linear);
    if(!valid())return;
    board._sound('hoof');
  }
  const start=t.g.rotation.y;
  for(let i=0;i<steps.length&&valid();i++){
    const a=points[i], b=points[i+1], dx=b[0]-a[0], dz=b[1]-a[1], len=Math.hypot(dx,dz);
    const yaw=heading[i], prev=i?heading[i-1]:start, next=heading[i+1]??yaw;
    const first=i===0, final=i===steps.length-1;
    // Finish the turn on the corner before translating along the next tile.
    if(castle && Math.abs(arc(yaw-prev))>.001){
      t.turning=true;
      try {
        await board._tween(100+50*Math.abs(arc(yaw-prev)),q=>{
          if(valid())t.g.rotation.set(0,prev+arc(yaw-prev)*smooth(q),0);
        },linear);
      } finally {t.turning=false;}
      if(!valid())return;
    }
    board._neonTile?.(b,t.c);
    t.pos=steps[i]; t.yaw=yaw;
    const ms=exit?Math.min(860,350*len):[0,620,465,360,303,263,243][Math.min(6,steps.length)]*Math.min(1.35,Math.max(.85,len));
    await board._tween(ms,q=>{
      if(!valid())return;
      const p=first&&final?smooth(q):first?q*q*(2-q):final?q+q*q*(1-q):q;
      const entry=arc(yaw-prev)*(first?1-smooth(p/.47):.5*(1-smooth(p/.34)));
      const leave=.5*arc(next-yaw)*smooth((p-.66)/.34);
      if(castle)t.g.rotation.set(0,yaw,0);
      else t.g.rotation.y=yaw-entry+leave;
      board._placeAt(t,a[0]+dx*p,a[1]+dz*p,0);
      const weight=Math.min(first?smooth(q/.19):1,final?smooth((1-q)/.23):1);
      rig.stride(travelled+p*len,gait,weight,entry+leave,point=>{
        const d=travelled+p*len;
        if(d-last<.23)return;
        last=d; board._sound('hoof');
        board._hoofTrail(point,yaw,gait==='walk'?.68:1);
      });
    },linear);
    if(!valid())return;
    travelled+=len;
    board.onStep?.(mv,t.pos);
  }
  if(valid())rig.finish();
}

// The blade follows the visible boss or opposing blade. No impact is emitted
// unless the target is actually within reach of the steel.
function cross(a,b,q,style) {
  const parry=style===1;
  a.strike(q,style);
  b.block(smooth(q*1.18),parry);
  const mark=b.target(parry);
  a.aim(mark,smooth((q-.49)/.51));
  return a.contact(mark);
}

function ribbon(root) {
  const data=new T.BufferAttribute(new Float32Array(36),3);
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',data);
  const indices=[];
  for(let i=0;i<10;i+=2)indices.push(i,i+1,i+2,i+1,i+3,i+2);
  geo.setIndex(indices);
  const mat=new T.MeshBasicMaterial({color:0xffdfa1,transparent:true,side:T.DoubleSide,
    depthWrite:false,blending:T.AdditiveBlending,opacity:0});
  const mesh=new T.Mesh(geo,mat);
  mesh.frustumCulled=false;
  root.add(mesh);
  let first=true;
  return {
    draw(rig,q) {
      data.array.copyWithin(6,0,30);
      root.worldToLocal(rig.edge(.31)).toArray(data.array,0);
      root.worldToLocal(rig.edge(1.08)).toArray(data.array,3);
      if(first)for(let i=6;i<36;i+=6)data.array.copyWithin(i,0,6);
      first=false;
      data.needsUpdate=true;
      mat.opacity=.37*Math.sin(Math.PI*q);
    },
    dispose(){mesh.removeFromParent();geo.dispose();mat.dispose();}
  };
}

async function mountedDuel(board,a,d,stop,notify) {
  const A=a.royal,D=d.royal;
  a.g.scale.setScalar(1); d.g.scale.setScalar(1);
  const mid=a.g.position.clone().lerp(d.g.position,.5);
  const forward=new V(Math.sin(a.g.rotation.y),0,Math.cos(a.g.rotation.y));
  const right=new V(forward.z,0,-forward.x);
  const at=(x,z,y=0)=>mid.clone().addScaledVector(right,x).addScaledVector(forward,z).addScaledVector(up,y);
  const world=(x,z,y)=>board.root.localToWorld(at(x,z,y));
  const framing=Math.max(1, .94/(board.cine.aspect||1));
  const camera=(dist,z,h,ms)=>board._cineTo(world(-dist*framing,z*framing,h*framing),world(0,0,1),ms);
  const tick=(ms,fn)=>board._tween(ms,q=>{
    if(stop())return;
    fn(q);
    board._shadowFollow(a); board._shadowFollow(d);
  },linear);
  // Stagger the lanes: horses pass shoulder to shoulder with sword arms inside.
  const set=(gap,side=.34)=>{
    a.g.position.copy(at(-side,-gap)); d.g.position.copy(at(side,gap));
  };
  const yaw=Math.atan2(forward.x,forward.z);
  let ay=a.g.rotation.y,dy=d.g.rotation.y;
  const a0=a.g.position.clone(),d0=d.g.position.clone();
  board.duelState='COMBAT_PREPARE';
  // On the castle table both pieces have arrived on the same tile.
  // Cut directly to separated starting marks, never show intersecting mounts.
  if(board.castle?.active){
    ay=yaw; dy=yaw+Math.PI;
    set(1.46); a0.copy(a.g.position); d0.copy(d.g.position);
    a.g.rotation.set(0,yaw,0); d.g.rotation.set(0,yaw+Math.PI,0);
  }
  board._cineSet(world(-6.5*framing,-1.4,3.35*framing),world(0,0,1));
  board._sound('draw');
  await tick(520,q=>{
    const p=smooth(q);
    a.g.rotation.y=ay+arc(yaw-ay)*p;
    d.g.rotation.y=dy+arc(yaw+Math.PI-dy)*p;
    a.g.position.lerpVectors(a0,at(-.34,-1.46),p);
    d.g.position.lerpVectors(d0,at(.34,1.46),p);
    if(!board.castle?.active)for(const rig of [A,D])rig.stride(p*1.46,'canter',Math.sin(Math.PI*q),0,null,true);
  });
  if(stop())return;
  await tick(460,q=>{A.rear(q);D.block(smooth(q),false);});
  if(stop())return;
  board.duelState='APPROACH';
  camera(4.5,.8,2.7,660);
  board._sound('gallop');
  await tick(650,q=>{
    const dist=1.05*smooth(q);
    set(1.46-dist);
    for(const rig of [A,D])rig.stride(dist,'gallop',Math.sin(Math.PI*q),0,
      p=>board._hoofTrail(p,rig===A?yaw:yaw+Math.PI,1.1));
  });
  if(stop())return;
  for(let i=0;i<4;i++){
    const x=i===1?D:A, y=i===1?A:D, last=i===3;
    board.duelState=last?'FINAL_ATTACK':'SWORD_CLASH';
    camera(last?2.25:2.6,last?2.65:(i===1?2.3:1.85),last?3.65:3.9,310);
    const trail=ribbon(board.fxGroup);
    let hit=null;
    try {
      await tick(last?435:265,q=>{
        set(.41-.14*smooth(q));
        cross(x,y,.49*smooth(q),i);
      });
      if(stop())return;
      board._sound('strike');
      await tick(last?222:165,q=>{
        const p=.49+.51*q*q;
        hit=cross(x,y,p,i);
        trail.draw(x,q);
      });
    } finally {trail.dispose();}
    if(stop())return;
    if(hit){
      board._sparks(hit,last?19:9);
      board._flash(hit,last?1.35:.77);
      board._sound('clash');
      board._shake(last?.053:.022,last?270:130);
      await tick(last?100:44,()=>{});
      if(stop())return;
    }
    if(last)notify();
    board.duelState=last?'HIT_REACTION':'SWORD_CLASH';
    await tick(last?390:246,q=>{
      const u=smooth(q);
      set(.27+.14*u);
      x.recover(u,i);
      y.block(1-u,i===1);
      x.aim(y.target(i===1),1-smooth(q/.36));
      y.recoil(q,last);

    });
    if(stop())return;
  }
  board.duelState='FALL';
  camera(4.2,2.4,3.6,580);
  board._sound('thud',1);
  await tick(760,q=>{
    A.stride(.48*smooth(q),'walk',Math.sin(Math.PI*q),0,null,true);
    a.g.position.copy(at(-.34,-.41-.48*smooth(q)));
    D.fall(q);
  });
  if(stop())return;
  board._sound('fall');
  board._dust(world(.92,1.04,0),7,1.3);
  board.duelState='CLEANUP';
  camera(6.5,.6,4,480);
  await tick(680,q=>{
    A.pose('Victory',q); A.locked=true;
    d.g.scale.setScalar(1-smooth(q));
    a.g.position.copy(at(-.34*(1-smooth(q)),-.89*(1-smooth(q))));
  });
}

// Compact overlay uses the SVG board's existing 450ms capture window.
async function quickClash(layer,a,d) {
  const A=a.royal,D=d.royal;
  const ap=a.holder.position.clone(),dp=d.holder.position.clone();
  const mid=ap.clone().lerp(dp,.5),ay=a.holder.rotation.y,dy=d.holder.rotation.y;
  let hit=false;
  d.parrying=true;
  await layer._tween(450,q=>{
    if(layer.disposed||a.royal!==A||d.royal!==D)return;
    const k=q<.6?smooth(q/.6):smooth((1-q)/.4);
    a.holder.position.lerpVectors(ap,mid.clone().add(new V(-.34,0,-.27)),k);
    d.holder.position.lerpVectors(dp,mid.clone().add(new V(.34,0,.27)),k);
    a.holder.rotation.y=ay+arc(-ay)*k; d.holder.rotation.y=dy+arc(Math.PI-dy)*k;
    const point=cross(A,D,k,3);
    if(!hit&&point&&k>.92){hit=true;layer._sparks(point.x,point.y,point.z,12);layer._flash(point.x,point.y,point.z,0xffdc86);}
  },linear);
  if(a.royal===A)A.finish();
  d.parrying=false;
  if(d.royal===D)D.finish();
}

// Both rigs use the same board path, camera, clocks and hit callbacks.
export { walk, mountedDuel, quickClash };
