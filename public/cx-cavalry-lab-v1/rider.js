/* CX_CAVALRY_FULLNESS_V1 */
/* CX_CAVALRY_SCALE_150 */
import * as T from '/vendor/three.module.js';
import {GLTFLoader} from '/vendor/GLTFLoader-187.js';
import {clone} from '/vendor/SkeletonUtils-187.js';
const url=f=>new URL(f,import.meta.url).href;
let pending;
const palette={red:0xc71827,blue:0x245edb,green:0x048851,yellow:0xe6a219};
async function load(){
 const [asset,mask]=await Promise.all([new GLTFLoader().loadAsync(url('cavalry.glb')),new T.TextureLoader().loadAsync(url('team.png'))]);
 mask.flipY=false;
 const body=asset.scene.getObjectByName('Royal_Cavalry');
 const geo=[body.geometry,...await Promise.all(body.userData.lodMeshes.map(async i=>(await asset.parser.getDependency('mesh',i)).geometry))];
 const materials={};
 for(const [team,color] of Object.entries(palette)){
  const m=materials[team]=body.material.clone();
  for(const t of [m.map,m.normalMap,m.aoMap,m.metalnessMap,mask])if(t)t.anisotropy=4;
  m.onBeforeCompile=s=>{
   s.uniforms.teamMask={value:mask};s.uniforms.teamColor={value:new T.Color(color)};
   s.fragmentShader='uniform sampler2D teamMask; uniform vec3 teamColor;\n'+s.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
    float dyemask=texture2D(teamMask,vMapUv).r;
    vec3 dye=teamColor*max(.035,diffuseColor.r)*1.45;
    diffuseColor.rgb=mix(diffuseColor.rgb,dye,dyemask*.94);`);
  };
 }
 const meta=Object.fromEntries(asset.parser.json.animations.map(a=>[a.name,a.extras]));
 return {asset,geo,materials,meta,refs:0,mask};
}
export function selectLOD(px,prior,ms=16,count=1){
 const scale=ms>28&&count>8?.85:1;
 const sizes=[300,155,74],p=px*scale;
 let n=prior??0;
 while(n<3&&p<sizes[n]*.9)n++;
 while(n>0&&p>sizes[n-1]*1.1)n--;
 return n;
}
export async function rider(team){
 const pack=await(pending??=load().catch(e=>{pending=null;throw e}));
 const {asset,geo,materials,meta}=pack;
 const model=clone(asset.scene),body=model.getObjectByName('Royal_Cavalry');
 body.material=materials[team]||materials.red;
 body.castShadow=body.receiveShadow=true;
 body.boundingSphere=new T.Sphere(new T.Vector3(0,.5,0),.94);
 const mixer=new T.AnimationMixer(model);
 const actions=new Map(asset.animations.map(a=>[a.name,mixer.clipAction(a)]));
 const feet=['Front_L','Front_R','Hind_L','Hind_R'].map(n=>model.getObjectByName(n+'_Hoof'));
 let current,prior,elapsed=0,last=-1,gait,level,disposed=false;
 pack.refs++;
 function pose(name,p,dt=.016,blend=.11){
  const next=actions.get(name)||actions.get('Idle');
  if(current!==next){
   if(prior)prior.stop();
   prior=current;current=next;current.reset().setLoop(T.LoopOnce,1).play();current.paused=true;elapsed=0;
  }
  current.time=T.MathUtils.clamp(p,0,.999999)*current.getClip().duration;
  elapsed+=dt;
  const t=prior&&blend?Math.min(1,elapsed/blend):1,w=t*t*(3-2*t);
  current.setEffectiveWeight(w);
  if(prior){prior.setEffectiveWeight(1-w);if(t>=1){prior.stop();prior=null}}
  mixer.update(0);
 }
 function stride(distance,name,scale,land,dt){
  const cfg=meta[name];if(!cfg)return;
  const phase=distance/Math.abs(cfg.stride*scale);
  pose(name,phase%1,dt);
  if(land&&gait===name&&phase>=last&&phase-last<1)cfg.contacts.forEach((f,i)=>{
   if(Math.floor(phase-f)>Math.floor(last-f))land(feet[i].getWorldPosition(new T.Vector3()));
  });
  last=phase;gait=name;
 }
 pose('Idle',0);
 return {model,pose,stride,meta,duration:name=>actions.get(name).getClip().duration,clips:[...actions.keys()],lod(px,ms,count,force){
  const n=force??selectLOD(px,level,ms,count);
  if(n!==level){body.geometry=geo[n];level=n}
  return level;
 },dispose(){
  if(disposed)return;disposed=true;model.removeFromParent();mixer.stopAllAction();mixer.uncacheRoot(model);body.skeleton.dispose();
  if(--pack.refs===0){
   const resources=new Set([...geo,...Object.values(materials),pack.mask]);
   asset.scene.traverse(o=>{if(o.isMesh){resources.add(o.geometry);resources.add(o.material);for(const t of Object.values(o.material))if(t?.isTexture)resources.add(t)}});
   resources.forEach(r=>r.dispose());pending=null;
  }
 }};
}
// Visual substitution only. The original combat controller retains all its anchors.
export async function mount(owner,pawn,old){
 const rig=pawn.royal,gear=owner.skins?.[pawn.c];
 if(!rig||rig.reduced||gear?.dragonRider||gear?.dragonSword||gear?.dragonShield||gear?.livery)return;
 const r=await rider(pawn.c);
 if(owner.disposed||pawn.royal!==rig||owner.tokens[pawn.c+pawn.i]!==pawn){r.dispose();return}
 const scale=1.14;
 r.model.scale.set(scale * 2.1, scale * 1.5, scale * 1.875);r.model.rotation.y=70*Math.PI/180;
 pawn.g.add(r.model);
 let time=performance.now(),lastIdle=0;
 const step=()=>{const t=performance.now(),d=(t-time)/1000;time=t;return Math.min(.1,d)};
 const a=new T.Vector3(),b=new T.Vector3();
 function show(){
  old.visible=false;r.model.visible=true;
  const c=owner.camera,canvas=owner.renderer?.domElement;
  if(c&&canvas){
   r.model.getWorldPosition(a);b.setFromMatrixColumn(c.matrixWorld,1).multiplyScalar(scale * 1.5).add(a);
   const px=Math.abs(a.project(c).y-b.project(c).y)*canvas.height/2;
   r.lod(px,16,Object.keys(owner.tokens).length);
  }
 }
 const original={...rig};
 rig.idle=function(ms){
  if(this.locked||ms-lastIdle<42)return;
  lastIdle=ms;show();r.pose('Idle',(ms/3400+pawn.i*.21)%1,step());
 };
 rig.stride=function(d,g,w,bank,land,reverse){
  this.locked=true;show();
  r.stride(d,reverse?'Back':g[0].toUpperCase()+g.slice(1),scale,land,step());
 };
 rig.finish=function(){original.finish.call(this);show();r.pose('Idle',0,step())};
 for(const key of ['rear','fall','strike','block','recover','recoil','pose','duel','aim']){
  if(original[key])rig[key]=function(...args){
   r.model.visible=false;old.visible=true;return original[key].apply(this,args);
  };
 }
 rig.dispose=function(){r.dispose();original.dispose.call(this)};
 if(!rig.locked)show();else r.model.visible=false;
 owner.dirty=true;
}
