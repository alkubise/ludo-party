// Battle reuses Classic's renderer, animation clock, picking, yard and duel camera.
import {Board3D as Classic} from './board3d.js?v=8.17.9';
import * as T from '/vendor/three.module.js';
const V=T.Vector3;
function cell(n) {
  const [x,z]=window.Ludo.TRACK[n];
  return new V(x-7,.12,z-7);
}
function clear(group){
  group.traverse(o=>{o.geometry?.dispose();o.material?.dispose();});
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
      ring(this.targets,pt,0xffde65,opt.node==null?.62:.41);
      if(opt.node==null)pt.y=.82;
      if(opt.archer&&this.tokens[opt.archer]){
        const a=this.tokens[opt.archer].g.position.clone();a.y=1.15;
        for(let j=1;j<10;j++){
          const p=a.clone().lerp(pt,j/10);p.y+=.5*Math.sin(Math.PI*j/10);
          mesh(this.targets,new T.SphereGeometry(.055,6,5),0xffce53,p);
        }
      }
      this.hitTargets.push({point:pt,action:opt.action});
    }
    this.dirty=true;
  }
  marks(g){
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
  async slash(e,own,enemy){
    if(this._reduce||this.disposed)return;
    const a=own.g.position.clone(),b=enemy.g.position.clone();
    const yaw=own.g.rotation.y,target=Math.atan2(b.x-a.x,b.z-a.z);
    const delta=Math.atan2(Math.sin(target-yaw),Math.cos(target-yaw));
    const trail=mesh(this.effects,new T.TorusGeometry(.7,.033,5,20,1.9),0xffe29a,a.clone(),.92);
    trail.position.y=1.03;
    try{
      await this._tween(480,t=>{
        own.g.rotation.y=yaw+delta*Math.min(1,t*5);
        own.g.position.lerpVectors(a,b,.26*Math.sin(Math.PI*t));
        own.royal?.strike(t,1);
        const q=Math.max(0,(t-.36)/.64);
        if(e.blocked)enemy.royal?.block(Math.sin(Math.PI*t),true);
        else if(q)enemy.royal?.recoil(q,true);
        trail.rotation.set(-1.2,0,target+3*t);
        trail.material.opacity=Math.sin(Math.PI*t)**2;
      });
    }finally{
      own.g.rotation.y=yaw;own.g.position.copy(a);
      own.royal?.finish();enemy.royal?.finish();
    }
  }
  async shoot(e,from,dest,enemy){
    if(this._reduce||this.disposed)return;
    const dir=dest.clone().sub(from).setY(0).normalize();
    const owner=this.tokens[e.color+e.piece],rig=owner.royal;
    const angle=owner.g.rotation.y,offset=Math.atan2(dir.x,dir.z)-angle;
    const sword=owner.g.getObjectByName('Sword'),visible=sword?.visible;
    if(sword)sword.visible=false;
    try {
    const origin=from.clone().addScaledVector(dir,.4);origin.y=1.15;
    const hit=dest.clone();hit.y=.92;
    const bow=new T.Group(),arrow=new T.Group();
    this.effects.add(bow,arrow);
    bow.position.copy(origin);
    bow.quaternion.setFromUnitVectors(new V(0,0,1),dir);
    const curve=new T.QuadraticBezierCurve3(new V(0,-.6,0),new V(0,0,.62),new V(0,.6,0));
    mesh(bow,new T.TubeGeometry(curve,14,.042,6),0xd28839,new V(),1,true);
    const cord=[-1,1].map(()=>mesh(bow,new T.CylinderGeometry(.012,.012,1,5),0xffefae,new V()));
    mesh(arrow,new T.CylinderGeometry(.035,.035,.83,7),0xffcd7a,new V());
    mesh(arrow,new T.ConeGeometry(.11,.26,5),0xffffff,new V(0,.51,0));
    mesh(arrow,new T.BoxGeometry(.19,.22,.045),0xe33a23,new V(0,-.33,0));
    const flames=e.kind==='fire'?Array.from({length:11},(_,i)=>
      mesh(arrow,new T.OctahedronGeometry(.13),i%2?0xff5a11:0xffd430,new V(0,.55-i*.08,0),.9)):[];
    const up=new V(0,1,0);
    await this._tween(450,p=>{
      const t=Math.max(0,(p-.36)/.64),pull=t?0:p;
      const draw=Math.min(1,p/.36);
      owner.g.rotation.y=angle+Math.atan2(Math.sin(offset),Math.cos(offset))*draw;
      if(rig){
        rig.locked=true;
        rig.pose('Guard',.25*draw);
        const arm=owner.g.getObjectByName('SwordArm'),elbow=owner.g.getObjectByName('Elbow');
        if(arm&&elbow){arm.rotation.x-=.7*draw;elbow.rotation.x-=pull*1.6}
      }
      bow.visible=t<.6;
      cord.forEach((line,i)=>{
        const v=new V(0,i?.6:-.6,pull);
        line.position.set(0,v.y/2,-pull/2);
        line.scale.y=v.length();line.quaternion.setFromUnitVectors(up,v.normalize());
      });
      flames.forEach((f,i)=>{
        f.scale.setScalar((1-i*.07)*(1+.28*Math.sin(i+42*p)));
        f.position.x=.08*Math.sin(i+34*p);
      });
      arrow.position.lerpVectors(origin,hit,t).addScaledVector(dir,-pull);
      arrow.position.y+=2*t*(1-t);
      const tangent=hit.clone().sub(origin);tangent.y+=2-4*t;
      arrow.quaternion.setFromUnitVectors(up,tangent.normalize());
      if(e.blocked)enemy.royal?.block(t,false);
    });
    bow.visible=arrow.visible=false;
    } finally {
      if(sword)sword.visible=visible;
      owner.g.rotation.y=angle;
      if(owner.royal===rig)rig?.finish();
    }
    if(this.disposed)return;
    if(e.blocked)return this.effect('shield',dest,dest,enemy);
    const count=e.kind==='fire'?2:3;
    const path=[dest,...Array.from({length:count},(_,i)=>cell(Ludo.trackIndex(e.targetColor,e.to+count-1-i)))];
    await this._tween(300,t=>{
      const i=Math.min(count-1,Math.floor(t*count));
      enemy.g.position.lerpVectors(path[i],path[i+1],t*count-i);
      enemy.g.position.y=dest.y+.16*Math.sin(t*Math.PI*3);
    });
  }
  async effect(kind,start,end=start,actor=null){
    if(this._reduce||this.disposed)return;
    const group=new T.Group();this.effects.add(group);
    const color=({wall:0xffb157,horn:0xffcf47,trap:0xff9034,dash:0xffcf51,shield:0x57ffff,freeze:0xa6edff,steal:0xff65cf,bomb:0xff650e,lightning:0xffea8a,magnet:0x74ffff})[kind]||0xc078ff;
    const circles=[start,end].map(p=>ring(group,p.clone().add(new V(0,.18,0)),color));
    if(kind==='lightning'){
      const points=Array.from({length:13},(_,i)=>end.clone().add(new V(i%2?.27:-.09,i*.44,0)));
      mesh(group,new T.TubeGeometry(new T.CatmullRomCurve3(points),32,.075,5),color,new V());
    }
    const bursts=['bomb','freeze','shield'].includes(kind);
    const sparks=Array.from({length:bursts?22:9},(_,i)=>mesh(group,new T.OctahedronGeometry(i%3?.09:.15),i%3?color:0xfffadc,start));
    const rig=actor?.royal;
    const blade=kind==='lightning'&&rig?mesh(group,new T.OctahedronGeometry(.2),0xfafcff,start):null;
    await this._tween(580,p=>{
      if(kind==='shield'&&rig)rig.block(Math.sin(Math.PI*p),false);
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
  async play(g){
    if(this.disposed||this.version===g.version)return;
    const e=g.event, prev=this.game;
    this.game=g;this.version=g.version;
    this.aim([]);
    if(!prev||!e||prev.version+1!==g.version||this._building){
      this.tokenGroup.visible=false;
      this.update(g.pieces,true);
      while(this._building&&!this.disposed)await new Promise(requestAnimationFrame);
      if(this.disposed)return;
      this.tokenGroup.visible=true;
      this.setDice(g.memory?null:g.dice);this.marks(g);return;
    }
    this.busy++;
    try {
      if(e.type==='roll'&&!g.memory){
        if(this._reduce)this.setDice(e.roll);
        else {this.rollDice(e.roll);await this._tween(1130,()=>{});}
      }else if(e.type==='move'){
        this.travel=e;
        const mv={c:e.color,i:e.piece,from:e.from,to:e.landed};
        const token=this.tokens[mv.c+mv.i];
        if(mv.from!==mv.to)await this._walk(mv,BoardAdapter.path(mv.c,mv.from,mv.to),this.epoch);
        if(this.disposed)return;
        await Promise.all(this.flights.splice(0));
        const blocked=e.held[0];
        if(e.trapped&&!this._reduce){
          const y=token.g.position.y;
          await this._tween(310,t=>{
            if(token.royal)token.royal.rear(t);
            else token.g.position.y=y+.28*Math.sin(Math.PI*t);
          });
          token.royal?.finish();
        }
        if(e.bomb||e.bombBlocked||blocked){
          const defender=blocked?this.tokens[blocked.color+blocked.token]:token;
          const impact=token.g.position.clone();
          if(blocked)token.g.position.x-=.62;
          await this.effect(e.bomb?'bomb':'shield',impact,impact,defender);
        }
        if(e.captured.length&&!e.bomb){
          this.items.visible=false;
          await this._duel(mv,e.captured.map(v=>({c:v.color,i:v.token,from:v.from})),this.epoch);
        }

      }else if(e.type==='power'){
        const own=this.tokens[e.color+e.piece], enemy=this.tokens[e.targetColor+e.targetPiece];
        const from=own?.g.position.clone()||enemy?.g.position.clone()||new V(0,.45,0);
        const dest=e.node!=null?cell(e.node):e.kind==='teleport'?cell(Ludo.trackIndex(e.color,e.to)):enemy?.g.position.clone()||from;
        if(e.kind==='magnet')this.collect(e.node,e.reward,e.color);
        if(e.kind==='steal')this.notice?.(e.reward,e.color);
        if(e.kind==='bomb')ring(this.effects,dest,0xff5544,.38);
        if(e.kind==='sword')await this.slash(e,own,enemy);
        else if(e.kind==='bow'||e.kind==='fire')await this.shoot(e,from,dest,enemy);
        else if(e.kind==='steal'||e.kind==='magnet')await this.effect(e.kind,dest,from);
        else if(e.kind==='swap')await Promise.all([this.effect('swap',from,dest,own),this.effect('swap',dest,from,enemy)]);
        else await this.effect(e.kind,from,dest,own);
        await Promise.all(this.flights.splice(0));
      }
      for(const c of g.players)for(const i of Object.keys(prev.frozen[c])){
        if(!g.frozen[c][i])await this.effect('freeze',this.tokens[c+i].g.position.clone());
      }
    } finally {
      this.busy--;this.travel=null;this.items.visible=true;
      if(!this.disposed){clear(this.effects);this.settle(g);}
    }
  }
  dispose(){
    clearTimeout(this.loadTimer);
    if(this.tableFallback)this.portrait.removeEventListener('change',this.tableFallback);
    this.canvas.removeEventListener('click',this._arenaClick);
    [this.items,this.targets,this.effects].forEach(clear);
    super.dispose();
  }
}
