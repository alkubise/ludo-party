import {sculpt} from "./royal-hero.js?v=8.15.1";
import * as T from '/vendor/three.module.js';
import {GLTFLoader} from '/vendor/GLTFLoader-187.js';

export async function mount(root){
 const plate=new Image();
 plate.src='/assets/king/stage.webp';
 const [asset]=await Promise.all([new GLTFLoader().loadAsync('/assets/models/royal-knight-red-v2.glb'),plate.decode()]);
 const renderer=new T.WebGLRenderer({alpha:true,antialias:true,powerPreference:'low-power'});
 renderer.setPixelRatio(Math.min(devicePixelRatio,1.6));
 const canvas=renderer.domElement,scene=new T.Scene(),hero=asset.scene;
 canvas.id='court-hero';
 canvas.setAttribute('aria-label','اسحب لتدوير الفارس واضغط للتحية');
 const camera=new T.OrthographicCamera(-1,1,1,-1,.01,50);
 const animate=sculpt(hero);
 const mixer=new T.AnimationMixer(hero);
 const clips=Object.fromEntries(asset.animations.map(c=>[c.name,mixer.clipAction(c)]));
 let active=clips.Idle.play(),last=0,frame=0,drag=null;
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');
 const team=new Set();
 hero.traverse(o=>{if(o.material?.name==='Team')team.add(o.material)});
 function color(hex){team.forEach(m=>m.color.set(hex));draw()}
 function play(name){
   if(!clips[name]||reduced.matches)return;
   const action=clips[name];
   if(active!==action)active.fadeOut(.16);
   active=action;
   active.reset().setLoop(name==='Idle'?T.LoopRepeat:T.LoopOnce,name==='Idle'?Infinity:1).fadeIn(.16).play();
   active.clampWhenFinished=true;
 }
 mixer.addEventListener('finished',()=>play('Idle'));
 mixer.update(0);hero.updateMatrixWorld(true);
 const bounds=new T.Box3().setFromObject(hero,true),size=bounds.getSize(new T.Vector3());
 const pivot=new T.Group();
 hero.position.set(-(bounds.max.x+bounds.min.x)/2,-bounds.min.y,-(bounds.max.z+bounds.min.z)/2);
 pivot.add(hero);pivot.scale.setScalar(1/size.y);pivot.scale.x*=-1.1;pivot.scale.z*=1.08;pivot.rotation.y=.77;scene.add(pivot);
 scene.add(new T.HemisphereLight(0xfff5ee,0xbda9b9,1.7));
 function sun(x,y,z,c,v){const l=new T.DirectionalLight(c,v);l.position.set(x,y,z);scene.add(l)}
 sun(-4,5,4,0xffe5ba,2.7);sun(3,2,-3,0xffab50,3.8);
 camera.position.set(0,1.1,6);camera.lookAt(0,.5,0);
 // Soft contact patches follow each foot, including during the rear.
 const pad=document.createElement('canvas');pad.width=pad.height=64;
 const ctx=pad.getContext('2d'),falloff=ctx.createRadialGradient(32,32,1,32,32,32);
 falloff.addColorStop(0,'#160c1c');falloff.addColorStop(1,'#160c1c00');
 ctx.fillStyle=falloff;ctx.fillRect(0,0,64,64);
 const shadowMap=new T.CanvasTexture(pad);
 const sole=new T.PlaneGeometry(.19,.27).rotateX(-Math.PI/2);
 const contacts=['LeftFront','LeftHind','RightFront','RightHind'].map(name=>{
   const foot=hero.getObjectByName(name+'Hoof');
   const shadow=new T.Mesh(sole,new T.MeshBasicMaterial({map:shadowMap,transparent:true,depthWrite:false}));
   scene.add(shadow);
   return {foot,shadow};
 });
 function draw(){
   hero.updateWorldMatrix(true,true);
   for(const {foot,shadow} of contacts){
     shadow.position.setFromMatrixPosition(foot.matrixWorld);
     shadow.material.opacity=Math.max(0,.84-3.8*shadow.position.y);
     shadow.position.y=.002;
   }
   renderer.render(scene,camera);
 }
 function resize(){
   const w=canvas.clientWidth,h=canvas.clientHeight;
   if(!w||!h)return;
   renderer.setSize(w,h,false);
   const range=Math.max(1.27,1.34*h/w);
   camera.top=.465+range/2;camera.bottom=.465-range/2;
   camera.right=range*w/h/2;camera.left=-camera.right;
   camera.updateProjectionMatrix();draw();
 }
 function tick(now){
   frame=requestAnimationFrame(tick);
   if(now-last<40)return;
   animate.restore();mixer.update(Math.min(.08,(now-last)/1000));last=now;
   const t=active===clips.Victory?active.time:0;
   hero.rotation.y=t<1.92?.35*Math.sin(Math.PI*t/1.92)**2:0;
   animate(mixer.time,active===clips.Idle,active===clips.Victory?active.time:0);draw();
 }
 function sync(){
   cancelAnimationFrame(frame);
   if(!root.open||root.dataset.page!=='home'||document.hidden)return;
   resize();
   if(!reduced.matches)frame=requestAnimationFrame(tick);
 }
 canvas.onpointerdown=e=>{drag={x:e.clientX,y:pivot.rotation.y};canvas.setPointerCapture(e.pointerId)};
 canvas.onpointermove=e=>{if(drag){pivot.rotation.y=drag.y+(e.clientX-drag.x)*.017;draw()}};
 canvas.onpointerup=e=>{if(drag&&Math.abs(e.clientX-drag.x)<5)play('Victory');drag=null};
 canvas.onpointercancel=()=>drag=null;
 canvas.addEventListener('webglcontextlost',()=>{cancelAnimationFrame(frame);root.classList.remove('live-court')});
 canvas.addEventListener('webglcontextrestored',()=>{root.classList.add('live-court');sync()});
 root.querySelector('#k-home').prepend(canvas);
 new ResizeObserver(resize).observe(canvas);
 new MutationObserver(sync).observe(root,{attributes:true,attributeFilter:['open','data-page']});
 document.addEventListener('visibilitychange',sync);
 reduced.addEventListener('change',sync);
 sync();root.classList.add('live-court');
 return {color,play};
}
