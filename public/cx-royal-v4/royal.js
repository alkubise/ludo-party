import * as T from '/vendor/three.module.js';
import {GLTFLoader} from '/vendor/GLTFLoader-187.js';
import {mergeGeometries} from '/vendor/BufferGeometryUtils-187.js';
const materials=['Team','Gold','Steel','Shadow','Coat','Mane','Ivory','Leather'];
const feet=['RightFrontHoof','LeftFrontHoof','RightHindHoof','LeftHindHoof'];
const rgb={red:0xc71935,blue:0x245ae2,green:0x099553,yellow:0xf7bc19};
function group(root){
 const m=new Map();
 root.traverse(o=>{if(o.isSkinnedMesh||o.isMesh&&materials.includes(o.material.name)&&!m.has(o.material.name))m.set(o.material.name,o)});
 return materials.map(x=>m.get(x));
}
function compact(parts){
 const items=parts.slice(1).map(o=>{
  const g=o.geometry.clone(),c=g.attributes.color,base=o.material.color;
  for(let k=0;k<c.count;k++)c.setXYZ(k,c.getX(k)*base.r,c.getY(k)*base.g,c.getZ(k)*base.b);
  return g;
 });
 const merged=mergeGeometries(items,false);items.forEach(o=>o.dispose());
 if(!merged)throw Error('Incompatible geometry');
 return [parts[0].geometry,merged];
}
export async function prepare(renderer){
 const loader=new GLTFLoader();
 let data;
 if(renderer&&new URLSearchParams(location.search).get('cxKtx')==='1'){
  let transcoder;
  try{
   const {KTX2Loader}=await import('/vendor/KTX2Loader.js');
   transcoder=new KTX2Loader().setTranscoderPath('/vendor/basis/').detectSupport(renderer);
   data=await new GLTFLoader().setKTX2Loader(transcoder).loadAsync(new URL('./royal-compressed.glb',import.meta.url).href);
   if(!group(data.scene)[0]?.material?.normalMap)throw Error('KTX2 maps missing');
  }catch(err){data=null;console.warn('Using PNG materials',err)}
  finally{transcoder?.dispose()}
 }
 data??=await loader.loadAsync(new URL('./royal-knight-v4.glb',import.meta.url).href);
 const raw=group(data.scene);
 if(raw.some(x=>!x?.isSkinnedMesh||!x.material.map||!x.material.normalMap||!x.material.metalnessMap))throw Error('Unexpected skin');
 const lod=[compact(raw)];
 for(const idx of [1,2,3])lod.push(compact(group(await data.parser.getDependency('mesh',idx))));
 const base=raw[2].material.clone();base.color.set(0xffffff);
 const teams={};
 for(const [team,color] of Object.entries(rgb)){
  const mat=raw[0].material.clone();mat.color.setHex(color);teams[team]=mat;
 }
 for(const map of [base.map,base.normalMap,base.aoMap,base.metalnessMap])if(map)map.anisotropy=4;
 return Object.assign(data,{cx:{base,lod,teams,meta:Object.fromEntries(data.parser.json.animations.map(a=>[a.name,a.extras]))}});
}
export function choose(px,prior,ms,count){
 let n=prior??0;
 const p=px*(count>8&&ms>29?.86:1),threshold=[245,132,66];
 while(n<3&&p<threshold[n]*.89)n++;
 while(n>0&&p>threshold[n-1]*1.13)n--;
 return n;
}
export function appearance(gltf,model,team,plain=true){
 const pack=gltf.cx,parts=group(model);
 const props=['Longbow','Bolt','Lance'].map(name=>model.getObjectByName(name));
 function weapons(){for(const o of props)if(o)o.visible=o.scale.x>.01}
 weapons();
 for(const o of parts)o.boundingSphere=new T.Sphere(new T.Vector3(0,1.29,0),2.12);
 if(!plain)return {weapons,lod:()=>0};
 for(let k=2;k<8;k++)parts[k].visible=false;
 parts[1].material=pack.base;
 parts[0].material=pack.teams[team]||pack.teams.red;
 let n;
 function lod(px,ms,count,force){
  const level=force??choose(px,n,ms,count);
  if(n!==level){
   n=level;parts[0].geometry=pack.lod[n][0];parts[1].geometry=pack.lod[n][1];
  }
  return n;
 }
 lod(280,16,1);
 return {weapons,lod};
}
const cache=new WeakMap();
export function connect(gltf,model,owner,pawn,mixer,actions,rig){
 const gear=owner.skins?.[pawn.c];
 const view=appearance(gltf,model,pawn.c,!(gear?.dragonHorse||gear?.dragonRider||gear?.dragonSword||gear?.dragonShield||gear?.livery&&gear.livery!=='standard'));
 const hooks=feet.map(n=>model.getObjectByName(n)),center=new T.Vector3(),up=new T.Vector3(),size=new T.Vector3();
 const neck=model.getObjectByName('Neck'),rider=model.getObjectByName('Knight');
 let phase=-1,mode='',changed=0,lastFrame=0,old,current,blend=0;
 const stats=cache.get(owner)||{ms:16,frame:0};cache.set(owner,stats);
 function scale(t){
  if(t-changed<300)return;
  changed=t;
  const camera=owner.camera,canvas=owner.renderer?.domElement;
  if(!camera||!canvas)return;
  model.getWorldPosition(center);model.getWorldScale(size);
  up.setFromMatrixColumn(camera.matrixWorld,1).multiplyScalar(2.91*Math.abs(size.y)).add(center);
  const px=Math.abs(center.project(camera).y-up.project(camera).y)*canvas.height*.5;
  view.lod(px,stats.ms,Object.keys(owner.tokens).length);
 }
 const rest=actions.get("Idle");
 function sample(name,fraction,t,weight){
  scale(t);
  if(current!==actions.get(name)){
   if(old)old.stop();old=current;current=actions.get(name);
   current.reset().setLoop(T.LoopOnce,1).play();current.paused=true;blend=0;
  }
  blend=Math.min(1,blend+Math.max(.001,Math.min(.06,(t-lastFrame)*.001))/.115);lastFrame=t;
  const k=old?blend*blend*(3-2*blend):1;
  const strength=T.MathUtils.clamp(weight??1,0,1);
  rest.play();rest.paused=true;rest.time=0;rest.setEffectiveWeight(1-strength);
  current.time=current.getClip().duration*fraction;current.setEffectiveWeight(k*strength);
  if(old){old.setEffectiveWeight((1-k)*strength);if(k>=1){old.stop();old=null}}
  mixer.update(0);view.weapons();
 }
 function endMotion(){
  if(current){rest.stop();rest.setEffectiveWeight(1)}
  for(const a of [old,current])if(a){a.stop();a.setEffectiveWeight(1);a.setLoop(T.LoopRepeat,Infinity)}
  old=current=null;phase=-1;mode='';
 }
 // The existing combat timeline calls the same pose function, including inside bindMotion.
 const originalIdle=rig.idle;
 rig.idle=function(ms){
  if(stats.frame!==ms){
   const dt=ms-stats.frame;if(dt>1&&dt<120)stats.ms+=.06*(dt-stats.ms);stats.frame=ms;
  }
  scale(ms);
  originalIdle.call(this,ms);
 };
 if(!rig.reduced){
  rig.stride=function(d,g,w,bank=0,land,reverse=false){
   const name=reverse?'Back':g[0].toUpperCase()+g.slice(1);
   const meta=gltf.cx.meta[name];if(!meta?.stride)return;
   if(!current)mixer.stopAllAction();
   this.locked=true;
   const cycle=d/Math.abs(meta.stride),t=performance.now();
   sample(name,cycle%1,t,w);
   neck.rotation.y+=.25*bank;rider.rotation.z+=.13*bank;
   if(land&&mode===name&&phase>=0&&cycle>phase&&cycle-phase<1&&w>.3){
    for(let i=0;i<4;i++){
     const beat=meta.contacts[i];
     if(Math.floor(cycle-beat)>Math.floor(phase-beat))land(hooks[i].localToWorld(new T.Vector3(0,-.056,.035)));
    }
   }
   phase=cycle;mode=name;
  };
 }
 return {endMotion,weapons:view.weapons};
}
