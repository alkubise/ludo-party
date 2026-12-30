// Battle reuses Classic's renderer, animation clock, picking, yard and duel camera.
import {Board3D as Classic} from './board3d.js?v=8.17.61&p05e=1&arena=3&ride=2&stable=2';
import * as T from '/vendor/three.module.js';
const V=T.Vector3;
const unit=x=>Math.min(1,Math.max(0,x));
const smooth=x=>unit(x)**2*(3-2*unit(x));

// A skinned blade is part of the body mesh. Scale its joint only during archery.
function stow(joint){
  if(!joint)return ()=>{};
  const scale=joint.scale.clone();
  joint.scale.setScalar(.001);
  return ()=>joint.scale.copy(scale);
}
function socket(root,joint,offset){
  return root.worldToLocal(joint.localToWorld(offset));
}
// Both riders can fight each other. Resolve the target through its parent
// transform so scaled maps leave the impact on the shield or chest.
function impactPoint(root,enemy,blocked){
  if(enemy.royal?.impact)return root.worldToLocal(enemy.royal.impact(blocked));
  const joint=enemy.g.getObjectByName(blocked?'Shield':'Knight');
  if(joint)return socket(root,joint,new V(0,blocked?.016:.34,.15));
  return socket(root,enemy.g,new V(0,blocked?.88:1.02,0));
}
// Sample first so recoil never integrates over the device's frame count.
function impactPose(pawn,t,blocked,heavy){
  const rig=pawn.royal;
  if(!rig)return;
  const pulse=Math.sin(Math.PI*t);
  if(blocked)rig.block(1-smooth(t),false);
  else rig.pose('Hit',.67*smooth(t));
  rig.locked=true;
  rig.recoil(t,false);
  if(rig.trial)return;
  const mount=pawn.g.getObjectByName('Mount');
  if(mount)mount.rotation.x-=(heavy?.19:.085)*pulse;
  const guard=pawn.g.getObjectByName('Shield');
  if(blocked&&guard)guard.rotation.y+=.23*Math.sin(4*Math.PI*t)*(1-t);
}
function cell(n) {
  const [x,z]=window.Ludo.TRACK[n];
  return new V(x-7,.12,z-7);
}
function clear(group){
  group.traverse(o=>{if(o.isSprite)o.material.map?.dispose();else o.geometry?.dispose();o.material?.dispose();});
  group.clear();
}
function mesh(parent,geo,color,p,opacity=1,lit=false){
  const Material=lit?T.MeshStandardMaterial:T.MeshBasicMaterial;
  const m=new T.Mesh(geo,new Material({color,transparent:opacity<1,opacity,depthWrite:opacity===1,toneMapped:lit}));
  m.position.copy(p);parent.add(m);return m;
}
function ring(parent,p,color,r=.55){
  const m=mesh(parent,new T.TorusGeometry(r,.047,6,36),color,p);
  m.rotation.x=-Math.PI/2;
  return m;
}
function chest(parent,p){
  const g=new T.Group();parent.add(g);g.position.copy(p);
  const box=(w,h,d,color,x,y,z,group=g)=>mesh(group,new T.BoxGeometry(w,h,d),color,new V(x,y,z),1,true);
  box(.61,.34,.48,0x883614,0,.17,0);
  box(.64,.055,.5,0xffcf61,0,.04,0);
  const lid=new T.Group();g.add(lid);lid.position.set(0,.34,-.24);
  box(.62,.16,.49,0x99330a,0,.08,.24,lid);
  for(const x of [-.22,.22])box(.07,.18,.51,0xffca42,x,.08,.24,lid);
  box(.63,.04,.51,0xffcf61,0,.005,.24,lid);
  for(const x of [-.22,.22])box(.064,.36,.5,0xffcf59,x,.18,0);
  box(.13,.16,.05,0xffe44d,0,.29,.25);
  mesh(g,new T.OctahedronGeometry(.105),0xfff4ab,new V(0,.62,0));
  return lid;
}
export class Board3D extends Classic {
  constructor(host,skins,opts){
    super(host,skins,opts);
    // Portrait uses the castle plate. Build the full landscape table only
    // when needed, including a fallback if the plate could not be loaded.
    this.portrait=matchMedia('(orientation: portrait)');
    if(this.portrait.matches){
      cancelAnimationFrame(this._drawQueued);this._drawQueued=0;
      this.tableFallback=()=>{
        if(this.disposed||this.staticGroup.children.length)return;
        if(!this.portrait.matches||!this.castle?.active)this.draw();
      };
      this.portrait.addEventListener('change',this.tableFallback);
      this.loadTimer=setTimeout(this.tableFallback,4000);
      if(!this._pulseSlow)this._pulseTimer=setTimeout(this._pulseLoop,100);
    }
    this.items=new T.Group();this.targets=new T.Group();this.effects=new T.Group();
    this.root.add(this.items,this.targets,this.effects);
    this.lids=new Map();this.flights=[];
    this.hitTargets=[];
    this._arenaClick=e=>{
      if(!this.hitTargets.length)return;
      const rect=this.canvas.getBoundingClientRect();
      let near=Infinity,action;
      for(const h of this.hitTargets){
        const pt=this.root.localToWorld(h.point.clone()).project(this.camera);
        const d=Math.hypot(rect.left+(pt.x+1)*rect.width/2-e.clientX,rect.top+(1-pt.y)*rect.height/2-e.clientY);
        if(d<near){near=d;action=h.action;}
      }
      if(near<Math.max(17,rect.width*.052))action();
    };
    this.canvas.addEventListener('click',this._arenaClick);
    this.onStep=(mv,step)=>{
      if(this.travel?.boost&&!this._reduce){
        const p=this.tokens[mv.c+mv.i].g.position.clone();
        this.flights.push(this.burst(p,'dust'));
        const dust=ring(this.effects,p,0xffcb57,.26);
        this.flights.push(this._tween(205,t=>{dust.scale.setScalar(1+t);dust.material.transparent=true;dust.material.opacity=1-t}));
      }
      const pickup=this.travel?.pickups?.find(x=>x.step===step);
      if(pickup)this.collect(pickup.node,pickup.kind,mv.c);
    };
  }
  aim(options){
    this.clearLegal();clear(this.targets);this.hitTargets=[];
    for(const opt of options){
      const t=this.tokens[opt.color+opt.index];
      if(opt.node==null&&!t)continue;
      const pt=opt.node==null?t.g.position.clone():cell(opt.node);
      pt.y=.17;
      const stopped=opt.guarded;
      const tint=stopped?0x53e6ff:opt.skill==='heal'?0x43f996:opt.archer?0xff7944:0xffde65;
      if(opt.guarded){
        const guard=ring(this.targets,pt.clone().setY(1.38),stopped?0x53e6ff:0xff4c12,.27);
        guard.rotation.x=0;
        mesh(this.targets,new T.BoxGeometry(.38,.065,.055),guard.material.color,guard.position).rotation.z=stopped?0:Math.PI/4;
      }
      ring(this.targets,pt,tint,opt.node==null?.62:.41);
      ring(this.targets,pt,0xfff4ab,opt.node==null?.72:.49);
      if(opt.node==null)pt.y=.82;
      if(opt.archer&&this.tokens[opt.archer]){
        const a=this.tokens[opt.archer].g.position.clone();a.y=1.15;
        for(let j=1;j<10;j++){
          const p=a.clone().lerp(pt,j/10);p.y+=opt.skill==='sword'?0:2*(j/10)*(1-j/10);
          mesh(this.targets,new T.SphereGeometry(.072,8,6),tint,p);
        }
      }
      this.hitTargets.push({point:pt,action:opt.action});
    }
    this.dirty=true;
  }
  // Camera-facing labels follow the pawn even during a turn or a dash.
  label(parent,pawn,text,color){
    const canvas=document.createElement('canvas');canvas.width=160;canvas.height=64;
    const ctx=canvas.getContext('2d');
    if(text){
      ctx.font='bold 52px sans-serif';ctx.textAlign='center';
      ctx.strokeStyle='#1a1010';ctx.lineWidth=8;ctx.strokeText(text,80,51);
      ctx.fillStyle=color;ctx.fillText(text,80,51);
    }else{
      ctx.fillStyle='#281e17';ctx.fillRect(3,18,154,28);
      ctx.fillStyle='#ffcb44';ctx.fillRect(7,22,73,20);
    }
    const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;
    const tag=new T.Sprite(new T.SpriteMaterial({map,depthTest:false,depthWrite:false,toneMapped:false}));
    tag.scale.set(.91,.365,1);tag.renderOrder=120;
    tag.position.copy(pawn.g.position);tag.position.y+=1.65;
    parent.add(tag);return tag;
  }
  async feedback(e,pawn){
    if(!pawn||this._reduce||this.disposed||(!e.damage&&!e.healed))return;
    if(e.defeated)this._sound('fall');
    const tag=this.label(this.effects,pawn,e.healed?'+50':'−'+e.damage,e.healed?'#66ffad':'#ff825c');
    const y=tag.position.y;
    await this._tween(385,(_,p)=>{
      tag.position.y=y+.55*p;tag.material.opacity=1-smooth((p-.55)/.45);
      if(e.defeated)pawn.royal?.fall(p);
    });
    pawn.royal?.finish();
  }
  marks(g){
    this.hpTags=[];
    clear(this.items);this.lids.clear();
    const group=this.items;
    for(const [node,ch] of Object.entries(g.powerCells)){
      if(ch.available){
        const lid=chest(group,cell(+node));
        lid.parent.rotation.y=.32-this.root.rotation.y;
        this.lids.set(+node,lid);
      }
    }
    for(const trap of g.war?.traps||[]){
      const p=cell(trap.node);
      if(trap.kind==='wall'){
        const wall=new T.Group();group.add(wall);wall.position.copy(p);
        const along=cell((trap.node+1)%52).sub(p);
        wall.rotation.y=Math.atan2(along.x,along.z);
        for(let i=-2;i<=2;i++){
          mesh(wall,new T.BoxGeometry(.16,.62,.14),0x904620,new V(i*.18,.31,0),1,true);
          mesh(wall,new T.ConeGeometry(.12,.24,4),0xf9c37a,new V(i*.18,.74,0),1,true);
        }
        for(const y of [.15,.5])mesh(wall,new T.BoxGeometry(1,.09,.2),0x43414c,new V(0,y,0),1,true);
        continue;
      }
      ring(group,p,0xfa6c36,.42);
      for(const x of [-.23,0,.23]){
        const post=mesh(group,new T.ConeGeometry(.115,.54,5),0xd9dbe5,p.clone().add(new V(x,.26,0)),1,true);
        post.rotation.z=-x;post.rotation.x=.45;
      }
      mesh(group,new T.BoxGeometry(.81,.12,.16),0x71391c,p.clone().add(new V(0,.18,.03)),1,true);
    }
    for(const trap of g.bombs){
      const p=cell(trap.node);p.y+=.26;
      mesh(group,new T.SphereGeometry(.27,12,8),0x261a20,p,1,true);
      ring(group,p,0xff5628,.28);
      mesh(group,new T.OctahedronGeometry(.095),0xffc554,p.clone().add(new V(.11,.32,0)));
    }
    for(const color of g.players)g.pieces[color].forEach((pos,i)=>{
      const pawn=this.tokens[color+i];
      if(pawn&&pos>=0&&pos<Ludo.FINISH&&g.war?.hp?.[color]?.[i]===50){
        this.hpTags.push({pawn,tag:this.label(group,pawn,null),height:g.shields[color][i]?2.15:1.65});
      }
      if(pos<0||pos>50)return;
      const p=cell(Ludo.trackIndex(color,pos));p.y=.87;
      if(g.shields[color][i]){
        const crest=new T.Group();group.add(crest);
        crest.position.copy(p);crest.position.y=1.73;
        crest.rotation.y=-this.root.rotation.y;crest.rotation.x=-.94;
        const shape=new T.Shape();
        shape.moveTo(0,.36);shape.lineTo(.32,.25);
        shape.quadraticCurveTo(.33,-.23,0,-.42);
        shape.quadraticCurveTo(-.33,-.23,-.32,.25);shape.closePath();
        const geom=()=>new T.ExtrudeGeometry(shape,{depth:.06,bevelThickness:.02,bevelSize:.02,bevelSegments:1});
        mesh(crest,geom(),0xffca63,new V(),1,true);
        mesh(crest,geom(),0x1c568f,new V(0,0,.065),1,true).scale.setScalar(.81);
        mesh(crest,new T.OctahedronGeometry(.115),0xffedac,new V(0,0,.17));
        ring(group,cell(Ludo.trackIndex(color,pos)),0x64dfff,.53);
      }
      if(g.frozen[color][i]){
        const ice=mesh(group,new T.IcosahedronGeometry(.97,0),0x8be5ff,p,.55);
        ice.scale.set(.74,1.28,.74);
      }
    });
    this.dirty=true;
  }
  collect(node,kind,color){
    const lid=this.lids.get(node);
    if(lid&&this._reduce)lid.rotation.x=-1.35;
    this.notice?.(kind,color);
    if(this._reduce)return;
    const start=cell(node);
    const orb=mesh(this.effects,new T.OctahedronGeometry(.23),0xffdf61,start);
    const finish=this.root.worldToLocal(new V(0,0,8.5));
    this.flights.push(this._tween(470,p=>{
      if(lid)lid.rotation.x=-1.45*Math.min(1,p*4);
      orb.position.lerpVectors(start,finish,p);orb.position.y+=3*Math.sin(p*Math.PI);
      orb.rotation.y=p*9;orb.scale.setScalar(1-p*p);
    }).then(()=>{orb.removeFromParent();orb.geometry.dispose();orb.material.dispose();}));
  }
  // All shots use board-local coordinates so rotated seats share the same framing.
  // Keep the castle plate, lights, pawns and scenery in one projection.
  // The portrait renderer switches to a separate stage for the duel camera.
  frameMap(point,weight,span=1){
    const view=this.mapView;
    if(!view||this.disposed||this._reduce)return;
    const {camera,root}=this;
    const world=root.localToWorld(point.clone());
    const k=smooth(weight);
    if(this.castle?.active){
      const scene=this.canvas.parentElement;
      if(!scene||scene.id!=='keep-scene')return;
      if(!view.layer){
        view.layer=scene;
        view.original=scene.style.transform;
        const base=getComputedStyle(scene).transform;
        view.base=base==='none'?'':base;
      }
      camera.updateMatrixWorld();
      const ndc=world.project(camera);
      const bound=v=>Math.max(-.94,Math.min(.94,v));
      const z=k*Math.min(.83,5/Math.max(1,span));
      // Clamp panning to the enlarged plate, including corner tiles.
      scene.style.transform=view.base+' translate('+(-50*z*bound(ndc.x))+'%,'+
        (50*z*bound(ndc.y))+'%) scale('+(1+z)+')';
      return;
    }
    // Landscape uses the actual table with a traveling perspective camera.
    const lens=view.lens;
    const distance=Math.max(6,(span+2.2)/Math.min(1,camera.aspect)*1.48);
    const offset=camera.position.clone().sub(root.getWorldPosition(new V()));
    offset.y=Math.max(offset.y,offset.length()*.72);
    const shot=view.shot;
    if(shot?.ranged){
      // Ease from the board angle toward the firing shoulder without crossing the ground.
      offset.normalize().lerp(shot.shoulder,.64*smooth(shot.progress/.25));
    }
    offset.normalize().multiplyScalar(distance);
    lens.position.copy(world).add(offset);
    lens.lookAt(world);
    lens.position.lerp(camera.position,1-k);
    lens.quaternion.slerp(camera.quaternion,1-k);
    lens.aspect=camera.aspect;lens.fov=camera.fov+(39-camera.fov)*k;
    lens.updateProjectionMatrix();
    this.activeCamera=lens;
  }
  async followMap(focus,action,span=1){
    if(this._reduce||this.disposed||this.mapView)return action();
    const view=this.mapView={lens:this.camera.clone(false),old:this.activeCamera};
    try{
      await this._tween(245,(_,p)=>this.frameMap(focus(),p,span));
      if(this.disposed)return;
      view.track=()=>this.frameMap(focus(),1,span);
      await action();
      view.track=null;
      if(!this.disposed)await this._tween(260,(_,p)=>this.frameMap(focus(),1-p,span));
    }finally{
      if(view.layer)view.layer.style.transform=view.original;
      this.activeCamera=view.old;this.mapView=null;this.dirty=true;
    }
  }
  shot(a,b,focus,progress){
    const shot=this.mapView?.shot;
    if(!shot)return;
    if(shot.ranged){
      // Ease into the projectile and stay with the victim through knockback.
      shot.progress=progress;
      shot.center.copy(shot.start).lerp(focus,smooth((progress-.28)/.34));
      shot.center.y=.62;
    }
  }
  async combatShot(e,a,b,action){
    if(this._reduce||this.disposed||!a||!b)return;
    const from=a.g.position.clone(),to=b.g.position.clone();
    const ranged=e.kind==='bow'||e.kind==='spear';
    const start=from.clone().lerp(to,ranged?.18:.5).setY(.62);
    const center=start.clone(),yaw=b.g.rotation.y;
    try{
      await this.followMap(()=>center,async()=>{
        const shoulder=from.clone().sub(to).setY(0).normalize().applyAxisAngle(new V(0,1,0),.32);
        shoulder.setY(.85).normalize().applyQuaternion(this.root.getWorldQuaternion(new T.Quaternion()));
        this.mapView.shot={ranged,start,center,shoulder,progress:0};
        /* CX_CINEMATIC_COMBAT_V1 */ b.g.rotation.y=Math.atan2(from.x-to.x,from.z-to.z)-0.26;
        await action();
      },ranged?Math.min(3,from.distanceTo(to)):from.distanceTo(to));
    }finally{
      b.g.rotation.y=yaw;b.royal?.finish();
      this._shk.amp=0;
    }
  }
  burst(point,kind){
    if(this._reduce||this.disposed)return Promise.resolve();
    const debris=kind==='wood',dust=kind==='dust',smoke=kind==='smoke';
    const count=this.low?10:dust||smoke?10:30;
    const isSparks=kind==='sparks';
    const flash=isSparks&&!this.low?new T.PointLight(0xffcb6b,0,3.2):null;
    if(flash){flash.position.copy(point);flash.position.y+=.24;this.effects.add(flash);}
    const wave=isSparks?mesh(this.effects,new T.RingGeometry(.12,.22,28),0xfff0b0,point,.92):null;
    if(wave){
      wave.rotation.x=-Math.PI/2;
      wave.position.y+=.06;
      wave.material.side=T.DoubleSide;
      wave.material.blending=T.AdditiveBlending;
    }
    const pieces=Array.from({length:count},(_,i)=>{
      const geo=debris?new T.BoxGeometry(.08,.39,.065):dust||smoke?new T.IcosahedronGeometry(.11):new T.OctahedronGeometry(i%4===0?.06:.042);
      const color=debris?i%2?0xc87937:0x6d3215:dust?0xe2bd91:smoke?0x5d4b48:i%3===0?0xffffff:i%2?0xffa726:0xffe97f;
      const m=mesh(this.effects,geo,color,point,.96);
      if(isSparks)m.material.blending=T.AdditiveBlending;
      return m;
    });
    return this._tween(dust?340:smoke?470:460,p=>{
      if(flash)flash.intensity=4.4*(1-unit(p*2.6))**2;
      if(wave){
        wave.scale.setScalar(.6+p*5.2);
        wave.material.opacity=(1-p)**1.6*.88;
      }
      pieces.forEach((m,i)=>{
        const a=i*2.39996,r=p*(.65+(i%6)*.28);
        m.position.copy(point);
        m.position.x+=r*Math.cos(a);m.position.z+=r*Math.sin(a);
        m.position.y+=smoke?p*1.6:dust?p*.46:p*(2.9+(i%5)*.48)-3.8*p*p;
        m.rotation.set(p*(i+4),a,p*7);
        if(smoke||dust)m.scale.setScalar(.5+p*2);
        else if(isSparks){m.scale.set(.6,3.8*(1-p*.55),.6);}
        m.material.opacity=(1-p)*(smoke?.44:dust?.57:1);
      });this.dirty=true;
    },p=>p);
  }
  async slash(e,own,enemy){
    if(this._reduce||this.disposed)return;
    const a=own.g.position.clone(),b=enemy.g.position.clone();
    const yaw=own.g.rotation.y,target=Math.atan2(b.x-a.x,b.z-a.z)+0.24;
    const delta=Math.atan2(Math.sin(target-yaw),Math.cos(target-yaw));
    const trail=mesh(this.effects,new T.TorusGeometry(.76,.042,6,24,2.15),0xffe9a3,a.clone(),.95);
    trail.position.y=1.03;
    trail.material.blending=T.AdditiveBlending;
    const trailGlow=mesh(this.effects,new T.TorusGeometry(.81,.02,5,24,2.15),0xffffff,a.clone(),.78);
    trailGlow.position.y=1.03;
    trailGlow.material.blending=T.AdditiveBlending;
    try{
      let impact=false,swung=false;
      this._sound('draw');
      await this._tween(880,(_,time)=>{
        // Hit-Stop سينمائي قصير لحظة تلاقي النصلين
        const t=time<.4?time*1.25:time<.56?.5+(time-.4)*.14:.5224+(time-.56)*.4776/.44;
        const wind=smooth(time/.4),release=smooth((time-.4)/.6);
        const force=wind*(1-release);
        own.g.rotation.y=yaw+delta*smooth(time/.26);
        const distance=a.distanceTo(b);
        // تقييد الاندفاع داخل المسافة بين المربعين حتى لا يخرج الفارس للماء أو خارج الماب
        own.g.position.lerpVectors(a,b,force*Math.min(.16,Math.max(0,1-.92/Math.max(distance,.01))));
        if(time<=.4)own.royal?.strike(wind,1);
        else own.royal?.recover(release,1);
        if(e.blocked){
          if(time<=.4)enemy.royal?.block(wind,false);
          else impactPose(enemy,release,true,false);
        }else if(time>.4){
          // A seated stagger keeps the rider over the saddle until settlement.
          impactPose(enemy,release,false,true);
          const knight=enemy.g.getObjectByName('Knight');
          if(knight&&!enemy.royal?.trial)knight.rotation.x+=.45*release;
        }
        const contact=impactPoint(this.root,enemy,e.blocked);
        own.royal?.aim(this.root.localToWorld(contact.clone()),smooth((time-.18)/.22)*(1-smooth(release*3)));
        if(own.royal){const ep=this.root.worldToLocal(own.royal.edge(.61));trail.position.copy(ep);trailGlow.position.copy(ep);}
        this.shot(own,enemy,contact,time);
        if(!swung&&time>=.28){swung=true;this._sound('swing');}
        if(!impact&&t>=.5){
          impact=true;this._sound(e.blocked?'block':'clash');this._shake(.058,175);
          this.flights.push(this.burst(own.g.position.clone(),'dust'));
          this.flights.push(this.burst(contact,'sparks'));
        }
        trail.rotation.set(-1.18,0,target+3.1*t);
        trailGlow.rotation.set(-1.18,0,target+3.1*t);
        trail.material.opacity=Math.sin(Math.PI*t)**1.8;
        trailGlow.material.opacity=Math.sin(Math.PI*t)**2.2*.85;
      });
    }finally{
      trail.visible=false;trailGlow.visible=false;
      own.g.rotation.y=yaw;own.g.position.copy(a);
      own.royal?.finish();enemy.royal?.finish();
    }
  }
  // Re-target the baked launch to the actual board cell. The release frame
  // and projectile come from the mount, combat timing remains server-owned.
  async mountedShot(e,owner,enemy,bow){
    const rig=owner.royal, {model,duration,events}=rig.asset;
    const yaw=owner.g.rotation.y;
    const delta=enemy.g.position.clone().sub(owner.g.position).setY(0);
    const thrust=!bow && delta.length()<=1.28;
    const name=bow?'Bow_Shoot':thrust?'Spear_Thrust':'Spear_Throw';
    const release=events.get(name)/duration(name);
    const source=model.getObjectByName(bow?'Arrow':'Spear');
    const mark=()=>impactPoint(this.root,enemy,e.blocked);
    const center=()=>this.root.worldToLocal(new T.Box3().setFromObject(source,true).getCenter(new V()));
    let projectile,launched=false,start,direction,hit=mark();
    const facing=Math.atan2(delta.x,delta.z);
    rig.locked=true;
    try{
      // The archer fires across the horse's shoulder. Read the real shot
      // direction in the rig instead of assuming that all weapons point +Z.
      owner.g.rotation.y=0;
      rig.play(name,release);
      const origin=center();
      rig.play(name,release+.035);
      const axis=center().sub(origin);
      const turn=facing-yaw-(thrust?0:Math.atan2(axis.x,axis.z));
      const offset=Math.atan2(Math.sin(turn),Math.cos(turn));
      const cue=bow?.45:.5;
      await this._tween(bow?990:1270,(_,p)=>{
        if(this.disposed || owner.royal!==rig)return;
        const flight=unit((p-cue)/(1-cue));
        owner.g.rotation.y=yaw+offset*smooth(p/.31);
        if(!launched && p>=cue){
          launched=true;
          rig.play(name,release);
          this._sound(bow?'bow':'spear');
          if(bow)this._sound('arrow');
          if(!thrust){
            start=center();
            direction=axis.clone().applyAxisAngle(new V(0,1,0),owner.g.rotation.y).normalize();
            projectile=new T.Group();
            const copy=source.clone();
            // Copy the visible launch matrix once. Geometry and textures
            // stay owned by the rig, never disposed as transient effects.
            const local=this.root.matrixWorld.clone().invert().multiply(source.matrixWorld);
            local.decompose(copy.position,copy.quaternion,copy.scale);
            copy.position.sub(start);
            projectile.add(copy);
            this.root.add(projectile);
          }
        }
        rig.play(name,p<cue?release*p/cue:release+(1-release)*flight);
        if(e.blocked)enemy.royal?.block(smooth(p*1.6),false);
        hit=mark();
        if(projectile){
          source.visible=false;
          const arc=Math.min(bow?2:3,start.distanceTo(hit)*.46);
          const tangent=hit.clone().sub(start);
          tangent.y+=arc*(1-2*flight);
          tangent.normalize();
          projectile.position.lerpVectors(start,hit,flight)
            .addScaledVector(tangent,-(bow?.17:.45)*flight);
          projectile.position.y+=arc*flight*(1-flight);
          projectile.quaternion.setFromUnitVectors(direction,tangent);
        }
        this.shot(owner,enemy,projectile?.position||center(),p*.84);
      });
      if(this.disposed||owner.royal!==rig)return;
      if(!e.blocked)this._sound('impact');
      this._shake(.045,170);
      this.flights.push(this.burst(hit,'sparks'));
    }finally{
      projectile?.removeFromParent();
      owner.g.rotation.y=yaw;
      if(owner.royal===rig)rig.finish();
      enemy.royal?.finish();
    }
    if(e.blocked)return this.effect('shield',enemy.g.position,enemy.g.position,enemy,true);
    await this.wound(e,enemy);
  }
  async shoot(e,from,dest,enemy){
    if(this._reduce||this.disposed)return;
    const dir=dest.clone().sub(from).setY(0).normalize();
    const owner=this.tokens[e.color+e.piece],rig=owner.royal;
    if(rig?.trial)return this.mountedShot(e,owner,enemy,true);
    const angle=owner.g.rotation.y,offset=Math.atan2(dir.x,dir.z)-angle;
    const hand=owner.g.getObjectByName('Shield');
    const restoreSword=stow(owner.g.getObjectByName('Sword'));
    const restoreShield=stow(hand);
    try {
    const origin=from.clone().addScaledVector(dir,.4);origin.y=1.15;
    const hit=dest.clone();hit.y=.92;
    const bow=new T.Group(),arrow=new T.Group();
    this.effects.add(bow,arrow);
    bow.position.copy(origin);
    bow.quaternion.setFromUnitVectors(new V(0,0,1),dir);
    const curve=new T.QuadraticBezierCurve3(new V(0,-.6,0),new V(0,0,.62),new V(0,.6,0));
    mesh(bow,new T.TubeGeometry(curve,14,.042,6),0xd28839,new V(),1,true);
    // Brass collars and a leather grip on the curved stave.
    mesh(bow,new T.CylinderGeometry(.056,.056,.24,8),0x502516,new V(0,0,.31),1,true);
    for(const y of [-.13,.13])mesh(bow,new T.CylinderGeometry(.061,.061,.04,8),0xffc04a,new V(0,y,.295),1,true);
    const cord=[-1,1].map(()=>mesh(bow,new T.CylinderGeometry(.012,.012,1,5),0xffefae,new V()));
    mesh(arrow,new T.CylinderGeometry(.035,.035,.83,7),0xffcd7a,new V());
    mesh(arrow,new T.ConeGeometry(.11,.26,5),0xffffff,new V(0,.51,0));
    mesh(arrow,new T.BoxGeometry(.19,.22,.045),0xe33a23,new V(0,-.33,0));
    const up=new V(0,1,0);
    let launched=false,releaseSound=false;
    await this._tween(990,(_,time)=>{
      const p=time<.45?time*.8:time<.77?.36+(time-.45)*1.65:.888+(time-.77)*.112/.23;
      const t=unit((p-.36)/.64),pull=.36*smooth(p/.36)*(1-smooth(t/.09));
      const draw=Math.min(1,p/.36);
      if(!releaseSound&&t>0){releaseSound=true;this._sound('bow');this._sound('arrow');}
      owner.g.rotation.y=angle+Math.atan2(Math.sin(offset),Math.cos(offset))*draw;
      if(rig){
        rig.locked=true;
        rig.pose('Guard',.25*draw);
        const arm=owner.g.getObjectByName('SwordArm'),elbow=owner.g.getObjectByName('Elbow');
        if(arm&&elbow){arm.rotation.x-=.7*draw;elbow.rotation.x-=pull*1.6}
      }
      bow.visible=t<.82;
      const guard=owner.g.getObjectByName('GuardArm');
      if(guard)guard.rotation.x-=.55*draw;
      if(hand){
        bow.position.copy(socket(this.root,hand,new V())).addScaledVector(dir,-.31);
        if(!launched)origin.copy(bow.position);
        launched=t>0;
      }
      if(e.blocked)enemy.royal?.block(smooth(t*1.4),false);
      hit.copy(impactPoint(this.root,enemy,e.blocked));
      cord.forEach((line,i)=>{
        const v=new V(0,i?.6:-.6,pull);
        line.position.set(0,v.y/2,-pull/2);
        line.scale.y=v.length();line.quaternion.setFromUnitVectors(up,v.normalize());
      });
      // Keep the nock on the string, then fly the tip to the impact socket.
      const tangent=hit.clone().sub(origin);tangent.y+=2-4*t;
      tangent.normalize().lerp(dir,1-smooth(t/.13)).normalize();
      arrow.position.lerpVectors(origin,hit,t).addScaledVector(dir,-pull)
        .addScaledVector(tangent,.44-1.08*t);
      arrow.position.y+=2*t*(1-t);
      arrow.quaternion.setFromUnitVectors(up,tangent.normalize());
      this.shot(owner,enemy,arrow.position,time*.82);

    });
    bow.visible=arrow.visible=false;
    if(!e.blocked)this._sound('impact');
    this._shake(.045,170);
    this.flights.push(this.burst(hit,'sparks'));

    } finally {
      restoreSword();restoreShield();
      owner.g.rotation.y=angle;
      if(owner.royal===rig)rig?.finish();
    }
    if(this.disposed)return;
    if(e.blocked)return this.effect('shield',dest,dest,enemy,true);
    await this.wound(e,enemy);
  }
  async wound(e,enemy){
    try{
      await Promise.all([this.feedback(e,enemy),this._tween(300,p=>{
        if(!e.defeated)impactPose(enemy,p,false,false);
      })]);
    }finally{enemy.royal?.finish();}
  }
  async spear(e,owner,enemy){
    if(owner.royal?.trial)return this.mountedShot(e,owner,enemy,false);
    const lance=new T.Group();this.effects.add(lance);
    mesh(lance,new T.CylinderGeometry(.026,.035,1.48,8),0x86472a,new V(),1,true);
    mesh(lance,new T.OctahedronGeometry(1),0xe1f5ff,new V(0,.89,0),1,true).scale.set(.096,.25,.048);
    for(const y of [-.71,.66,.73])mesh(lance,new T.CylinderGeometry(.048,.048,.065,8),0xffbf46,new V(0,y,0),1,true);
    mesh(lance,new T.BoxGeometry(.13,.26,.024),0xbc243d,new V(.07,.52,0));
    const hand=owner.g.getObjectByName('Sword'),restore=stow(hand);
    const yaw=owner.g.rotation.y,axis=enemy.g.position.clone().sub(owner.g.position).setY(0).normalize();
    const turn=Math.atan2(axis.x,axis.z)-yaw,up=new V(0,1,0);
    const start=new V(),hit=enemy.g.position.clone().setY(1);
    let released=false;
    try{
      await this._tween(1270,(_,p)=>{
        const wind=smooth(p/.38),cast=smooth((p-.38)/.12),flight=unit((p-.5)/.5);
        owner.g.rotation.y=yaw+Math.atan2(Math.sin(turn),Math.cos(turn))*smooth(p/.24);
        if(!released){
          owner.royal?.strike(.52*wind+.48*cast,3);
          if(hand)start.copy(socket(this.root,hand,new V()));
          else start.copy(owner.g.position).setY(1.2);
          released=p>=.5;
          if(released)this._sound('spear');
        }else owner.royal?.recover(smooth(flight*1.8),3);
        if(e.blocked)enemy.royal?.block(smooth(flight*1.5),false);
        hit.copy(impactPoint(this.root,enemy,e.blocked));
        const arc=Math.min(3,start.distanceTo(hit)*.56);
        const tangent=hit.clone().sub(start);tangent.y+=arc*(1-2*flight);
        tangent.normalize().lerp(up,.89*(1-cast)).normalize();
        lance.quaternion.setFromUnitVectors(up,tangent);
        lance.position.lerpVectors(start,hit,flight).addScaledVector(tangent,-1.14*flight);
        lance.position.y+=arc*flight*(1-flight);
        this.shot(owner,enemy,lance.position,p*.85);
      });
      if(this.disposed)return;
      if(!e.blocked)this._sound('impact');
      this._shake(.055,160);this.flights.push(this.burst(hit,'sparks'));
    }finally{
      lance.visible=false;restore();owner.g.rotation.y=yaw;owner.royal?.finish();
    }
    if(e.blocked)return this.effect('shield',enemy.g.position,enemy.g.position,enemy,true);
    await this.wound(e,enemy);
  }
  async effect(kind,start,end=start,actor=null,absorbed=false){
    if(this.disposed)return;
    const cue=kind==='shield'?(absorbed?'block':'shieldRaise'):({heal:'heal',wall:'wall',trap:'trap',horn:'horn',dash:'gallop',bomb:'impact',freeze:'impact',magnet:'select',steal:'select'})[kind];
    if(cue)this._sound(cue);
    if(this._reduce)return;
    const group=new T.Group();this.effects.add(group);
    const color=({heal:0x48ff99,wall:0xffb157,horn:0xffcf47,trap:0xff9034,dash:0xffcf51,shield:0x57ffff,freeze:0xa6edff,steal:0xff65cf,bomb:0xff650e,lightning:0xffea8a,magnet:0x74ffff})[kind]||0xc078ff;
    const circles=[start,end].map(p=>ring(group,p.clone().add(new V(0,.18,0)),color));
    if(kind==='lightning'){
      const points=Array.from({length:13},(_,i)=>end.clone().add(new V(i%2?.27:-.09,i*.44,0)));
      mesh(group,new T.TubeGeometry(new T.CatmullRomCurve3(points),32,.075,5),color,new V());
    }
    const bursts=['heal','bomb','freeze','shield'].includes(kind);
    const sparks=Array.from({length:bursts?22:9},(_,i)=>mesh(group,new T.OctahedronGeometry(i%3?.09:.15),i%3?color:0xfffadc,start));
    const rig=actor?.royal;
    const blade=kind==='lightning'&&rig?mesh(group,new T.OctahedronGeometry(.2),0xfafcff,start):null;
    await this._tween(580,p=>{
      if(absorbed)impactPose(actor,p,true,false);
      else if(kind==='shield'&&rig)rig.block(Math.sin(Math.PI*p),false);
      if(blade){
        rig.pose('Attack',p);
        blade.position.copy(this.root.worldToLocal(rig.tip()));
        blade.scale.setScalar(1+Math.sin(27*p)*.42);
      }
      if(actor&&(kind==='swap'||kind==='teleport')){
        if(p>=.5)actor.g.position.copy(end);
        actor.g.scale.setScalar(Math.abs(Math.cos(p*Math.PI)));
        actor.shadow.position.x=actor.g.position.x;actor.shadow.position.z=actor.g.position.z;
      }
      circles.forEach((m,i)=>m.scale.setScalar(.2+1.15*Math.sin(Math.PI*p+i*.25)**2));
      sparks.forEach((m,i)=>{
        const q=Math.max(0,Math.min(1,p*1.5-i*.05)),a=i*2.4;
        if(bursts)m.position.copy(start).add(new V(Math.cos(a)*p*1.45,Math.sin(p*2.7)*(1+i%4*.42),Math.sin(a)*p*1.45));
        else m.position.lerpVectors(start,end,q).add(new V(.31*Math.cos(a+p*6),.25+Math.sin(q*Math.PI)*1.9,.31*Math.sin(a+p*6)));
        m.scale.setScalar(1-p*p);
      });
    },x=>x);
    if(blade||kind==='shield')rig?.finish();
    group.removeFromParent();clear(group);
  }
  settle(g){
    this.snap=Battle.clone(g.pieces);
    for(const t of Object.values(this.tokens))t.pos=g.pieces[t.c][t.i];
    this.layout();this.marks(g);
  }
  _advance(t){
    if(this.sceneEnd&&performance.now()>=this.sceneEnd)
      for(const a of this.anims)a.acc=a.dur;
    super._advance(t);
    this.mapView?.track?.();
    for(const {pawn,tag,height} of this.hpTags||[]){
      tag.position.copy(pawn.g.position);tag.position.y+=height;
    }
  }
  async play(g,scene){
    const expired=scene&&scene.until<Date.now()-100;
    if(this.disposed||this.version===g.version)return;
    const e=g.event, prev=this.game;
    this.game=g;this.version=g.version;
    this.aim([]);
    if(expired||!prev||!e||prev.version+1!==g.version||this._building){
      this.tokenGroup.visible=false;
      this.update(g.pieces,true);
      while(this._building&&!this.disposed)await new Promise(requestAnimationFrame);
      if(this.disposed)return;
      this.tokenGroup.visible=true;
      this.setDice(g.memory?null:g.dice);this.marks(g);return;
    }
    this.sceneEnd=scene?performance.now()+Math.max(0,scene.until-Date.now()-60):0;
    this.busy++;
    try {
      if(e.type==='roll'&&!g.memory){
        if(this._reduce)this.setDice(e.roll);
        else {this.rollDice(e.roll);await this._tween(1130,()=>{});}
      }else if(e.type==='move'){
        this.travel=e;
        const mv={c:e.color,i:e.piece,from:e.from,to:e.landed};
        const token=this.tokens[mv.c+mv.i];
        const path=mv.from===mv.to?[]:BoardAdapter.path(mv.c,mv.from,mv.to).slice();
        const held=e.held[0],victim=e.captured[0]||held;
        const rival=victim&&this.tokens[victim.color+victim.token];
        const clash=rival&&token&&path.length&&!e.bomb&&!this._reduce;
        // Reserve the landing step until after contact. Never stage a duel
        // off the path or displace a defender from its own square.
        const approach=clash?path.slice(0,-1):path;
        if(approach.length){
          const walk=()=>this._walk({...mv,to:approach.at(-1)},approach,this.epoch);
          if(e.boost&&token)await this.followMap(()=>token.g.position,walk,3);
          else await walk();
        }
        if(clash&&!this.disposed){
          const strike={kind:'sword',blocked:!e.captured.length};
          await this.combatShot(strike,token,rival,()=>this.slash(strike,token,rival));
          if(this.disposed)return;
          if(e.captured.length)this._sound('fall');
          for(const cap of e.captured){
            const lost=this.tokens[cap.color+cap.token];
            if(lost){lost.pos=-1;const xy=BoardAdapter.coord(cap.color,-1,cap.token);
              this._placeAt(lost,xy[0],xy[1],0);}
          }
          await this._walk({...mv,from:approach.at(-1)??mv.from},path.slice(-1),this.epoch);
        }
        if(this.disposed)return;
        await Promise.all(this.flights.splice(0));
        const broken=(prev.war?.traps||[]).filter(t=>t.kind==='wall'&&!g.war.traps.some(n=>n.node===t.node));
        if(broken.length){
          this.marks(g);
          this._sound('wall');
          for(const t of broken)this.flights.push(this.burst(cell(t.node),'wood'));
          await Promise.all(this.flights.splice(0));
        }
        const blocked=e.held[0];
        if(e.trapped&&!this._reduce){
          this._sound('impact');this._sound('horse');
          const y=token.g.position.y;
          await this.followMap(()=>token.g.position,()=>this._tween(430,t=>{
            if(token.royal){
              token.royal.rear(t);
              token.royal.recoil(t,false);
            }
            else token.g.position.y=y+.28*Math.sin(Math.PI*t);
          }));
          token.royal?.finish();
          await this.feedback(e,token);
        }
        if(e.bomb||e.bombBlocked||blocked){
          const defender=blocked?this.tokens[blocked.color+blocked.token]:token;
          const impact=token.g.position.clone();

          await this.effect(e.bomb?'bomb':'shield',impact,impact,defender);
        }
      }else if(e.type==='power'){
        const own=this.tokens[e.color+e.piece], enemy=this.tokens[e.targetColor+e.targetPiece];
        const from=own?.g.position.clone()||enemy?.g.position.clone()||new V(0,.45,0);
        const dest=e.node!=null?cell(e.node):e.kind==='teleport'?cell(Ludo.trackIndex(e.color,e.to)):enemy?.g.position.clone()||from;
        if(e.kind==='magnet')this.collect(e.node,e.reward,e.color);
        if(e.kind==='steal')this.notice?.(e.reward,e.color);
        if(e.kind==='bomb')ring(this.effects,dest,0xff5544,.38);
        if(this._reduce&&['sword','bow','spear'].includes(e.kind)){this._sound(e.kind==='sword'?'clash':e.kind);this._sound(e.blocked?'block':'impact');}
        if(e.kind==='sword')await this.combatShot(e,own,enemy,async()=>{
          await this.slash(e,own,enemy);await this.feedback(e,enemy);
        });
        else if(e.kind==='spear')await this.combatShot(e,own,enemy,()=>this.spear(e,own,enemy));
        else if(e.kind==='heal'&&own)await this.followMap(()=>from,()=>Promise.all([
          this.effect('heal',from,from,own),this.feedback(e,own)
        ]));
        else if(e.kind==='bow')await this.combatShot(e,own,enemy,()=>this.shoot(e,from,dest,enemy));
        else if(['trap','wall','shield'].includes(e.kind)){
          await this.followMap(()=>dest,()=>this.effect(e.kind,from,dest,own),2);
        }
        else if(e.kind==='steal'||e.kind==='magnet')await this.effect(e.kind,dest,from);
        else if(e.kind==='swap')await Promise.all([this.effect('swap',from,dest,own),this.effect('swap',dest,from,enemy)]);
        else await this.effect(e.kind,from,dest,own);
        await Promise.all(this.flights.splice(0));
      }
      for(const c of g.players)for(const i of Object.keys(prev.frozen[c])){
        if(!g.frozen[c][i])await this.effect('freeze',this.tokens[c+i].g.position.clone());
      }
    } finally {
      this.sceneEnd=0;this.busy--;this.travel=null;this.items.visible=true;
      if(!this.disposed){clear(this.effects);this.settle(g);}
    }
  }
  dispose(){
    if(this.mapView?.layer)this.mapView.layer.style.transform=this.mapView.original;
    clearTimeout(this.loadTimer);
    if(this.tableFallback)this.portrait.removeEventListener('change',this.tableFallback);
    this.canvas.removeEventListener('click',this._arenaClick);
    [this.items,this.targets,this.effects].forEach(clear);
    super.dispose();
  }
}
