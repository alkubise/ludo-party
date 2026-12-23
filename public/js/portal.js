import * as T from '/vendor/three.module.js';
const styles={
 classic:['#121339','#ff9b5b',0xc99d83,0x21356d,0x962039],
 royal:['#449cee','#ffefcf',0xfff2cf,0x2173d3,0x4764ea],
 ocean:['#0a589a','#72fbe6',0xc78957,0x552739,0xb11131],
 neon:['#021034','#0ed7ca',0x6dcdd3,0x503ac1,0x00e7ff],
 desert:['#14112c','#e59043',0x9d632e,0x18234c,0x9b3012],
 wood:['#170720','#ef400b',0x473745,0x201724,0xf45112]
};
export function create(host){
 const renderer=new T.WebGLRenderer({alpha:true,antialias:true,powerPreference:'low-power'});
 host.append(renderer.domElement);
 const cam=new T.PerspectiveCamera(44,1,.1,80),scene=new T.Scene();
 const {sin,cos,PI}=Math,reduce=matchMedia('(prefers-reduced-motion: reduce)');
 const gold=0xf8b746,lit=0xffdc82,dark=0x20152b;
 const geo={box:new T.BoxGeometry(),orb:new T.SphereGeometry(1,16,10),rock:new T.DodecahedronGeometry(1),
   round:new T.CylinderGeometry(1,1,1,20),roof:new T.ConeGeometry(1,1,12),ring:new T.TorusGeometry(1,.055,6,48)};
 const flat=new T.MeshBasicMaterial(),satin=new T.MeshStandardMaterial({roughness:.71,metalness:.13});
 let theme,root,steps=[],active=false,frame,last=-1000,openAt=-5000,flash=-5000,aim=0,pan=0;
 const sun=new T.DirectionalLight(0xffdfae,2.7);sun.position.set(-5,8,5);
 const light=new T.PointLight(0xff8811,10,9);
 light.position.set(0,.6,3.4);scene.add(new T.HemisphereLight(0xfff4e1,0x727bbe,1.8),sun,light);
 function group(p,x=0,y=0,z=0){
   const g=new T.Group();p.add(g);g.position.set(x,y,z);return g;
 }
 function build(key){
   if(root){root.traverse(o=>{if(o.isInstancedMesh)o.dispose()});scene.remove(root)}
   root=group(scene);steps=[];
   const [sky,haze,stone,roof,flag]=styles[key],hour=new Date().getHours();
   const night=hour<6||hour>=19;
   host.style.background='radial-gradient(ellipse at 52% 44%,'+haze+' 0%,'+sky+' 52%,#080b21 84%)';
   sun.intensity=night?1.45:hour>=16?2.1:2.8;
   sun.color.set(hour>=16&&!night?0xffaa65:night?0xb9cbff:0xffeed2);
   const batches=new Map();
   function part(p,type,c,x,y,z,w,h=w,d=w,glow=false){
     const o=new T.Object3D();o.position.set(x,y,z);o.scale.set(w,h,d);
     const k=p.id+type+glow;
     if(!batches.has(k))batches.set(k,{p,type,glow,items:[]});
     batches.get(k).items.push([o,c]);return o;
   }
   const box=(...a)=>part(a[0],'box',...a.slice(1));
   const drum=(...a)=>part(a[0],'round',...a.slice(1));
   let seed=341;
   const random=()=>((seed=1664525*seed+1013904223>>>0)/4294967296);
   const skybody=group(root);
   part(skybody,'orb',night?0xfff7d3:0xffe499,3.2,3.7,-5,.72,.72,.72,true);
   for(let j=0;j<125;j++)part(root,'orb',lit,random()*19-9.5,random()*14-5,-4,.014,.014,.014,true);
   for(let j=0;j<8;j++){
     const g=group(root,(j%2?1:-1)*(3+random()*3),random()*6-3,-3);
     const base=g.position.x;
     for(let i=0;i<7;i++)part(g,'orb',key==='wood'?0x5c2831:night?0x424474:0xe6dbea,i*.45-1.4,random()*.32,0,.88,.33+random()*.32,.56);
     steps.push(t=>g.position.x=base+.67*sin(t*.26+j));
   }
   function turret(p,x,y,z,r,h){
     const g=group(p,x,y,z);
     drum(g,stone,0,h/2,0,r,h,r);
     for(const a of [.07,.62,.92,1])drum(g,a===.92?gold:roof,0,a*h,0,r*1.13,.095,r*1.13);
     for(let i=0;i<9;i++){
       const a=i*PI*2/9;
       box(g,dark,sin(a)*r,h*.79,cos(a)*r,r*.34,.39,.07).rotation.y=a;
       box(g,lit,sin(a)*(r+.04),h*.79,cos(a)*(r+.04),r*.18,.29,.03,true).rotation.y=a;
       box(g,stone,sin(a)*r,h+.06,cos(a)*r,r*.41,.24,.14).rotation.y=a;
     }
     if(key==='royal'||key==='neon')part(g,'orb',roof,0,h+.18,0,r*1.17,r*1.32,r*1.17);
     else part(g,'roof',roof,0,h+r*1.35,0,r*1.35,r*2.7,r*1.35);
     for(let i=0;i<3;i++)drum(g,gold,0,h+.16+i*.33*r,0,r*(1.3-i*.16),.044,r*(1.3-i*.16));
     const mast=h+(key==='royal'||key==='neon'?1.52:2.72)*r;
     drum(g,gold,0,mast,0,.033,1.25,.033);
     part(g,'orb',gold,0,mast+.63,0,.074);
     const banner=group(g,0,mast+.38,0);
     for(let i=0;i<8;i++)box(banner,flag,.05+i*.09,.045*sin(i),0,.1,.32-i*.018,.045);
     steps.push(t=>banner.rotation.y=.55*sin(t*2.1+x));
   }
   const land=group(root,0,-.9,0);
   for(let i=0;i<32;i++){
     const a=i*PI/16;
     if(cos(a)>.86)continue;
     part(land,'rock',key==='wood'?0x301923:0x534460,sin(a)*3.04,-1.05+random()*.18,cos(a)*2.52,.52,.8+random()*.58,.62);
   }
   drum(land,stone,0,-.12,0,3.51,.32,2.99);
   drum(land,gold,0,-.25,0,3.54,.075,3.02);
   drum(land,roof,0,.034,0,3.36,.08,2.89);
   turret(land,0,.05,-1.3,.74,3.52);
   for(const side of [-1,1]){
     turret(land,side*1.31,0,-1,.47,3.14);
     turret(land,side*2.55,0,.28,.5,1.97);
     turret(land,side*1.12,0,1.26,.48,2.56);
     box(land,stone,side*1.85,.76,.85,1.67,1.51,.64).rotation.y=side*.56;
     for(let i=0;i<6;i++)box(land,stone,side*(1.15+i*.25),1.55,1.27-i*.15,.18,.32,.4);
     const fire=group(land,side*1.59,.72,2.04);
     drum(land,gold,side*1.59,.36,2.04,.1,.72,.1);
     drum(land,dark,side*1.59,.7,2.04,.225,.18,.225);
     part(fire,'roof',0xff570e,0,.36,0,.2,.72,.2,true);
     part(fire,'roof',0xffed75,0,.28,.1,.14,.56,.14,true);
     steps.push(t=>{fire.rotation.z=.14*sin(t*8+side);fire.scale.y=1+.19*cos(t*11+side)});
     const falls=group(land,side*2.34,-1.64,2.12);
     for(let j=0;j<10;j++)box(falls,key==='wood'?(j%2?0xff4000:0xffbc18):(j%2?0x7beafe:0x449bc9),j*.054-.25,-random()*.65,0,.056,4.35,.07,true);
     steps.push(t=>falls.scale.y=.98+.043*sin(t*5));
     if(key==='ocean'){
       drum(root,0x5c2b21,side*3.28,.34,1,.051,3,.051);
       for(let i=0;i<6;i++)part(root,'orb',0x38874a,side*3.28,1.79,1,.96,.12,.21).rotation.y=i*.53;
     }
   }
   box(land,stone,0,1.23,1.22,2.12,2.4,.82);
   box(land,lit,0,1,1.67,1.52,1.89,.05,true);
   for(const side of [-1,1]){
     const door=group(land,side*.76,.1,1.75);
     box(door,flag,-side*.38,.86,0,.754,1.72,.085);
     for(let i=0;i<4;i++)box(door,gold,-side*(.05+i*.22),.86,.06,.026,1.7,.03);
     for(const y of [.12,1.56])box(door,gold,-side*.38,y,.07,.76,.062,.04);
     part(door,'rock',gold,-side*.62,.85,.1,.13);
     steps.push((t,a)=>door.rotation.y=side*a*1.54);
   }
   for(let i=0;i<15;i++){
     const a=PI*i/14;
     box(land,gold,.82*cos(a),1.57+.48*sin(a),1.85,.21,.15,.18).rotation.z=a-PI/2;
   }
   for(let i=0;i<9;i++){
     box(land,stone,0,.055-Math.max(0,i-3)*.115,1.93+i*.27,1.9,.17,.29);
     box(land,flag,0,.145-Math.max(0,i-3)*.115,1.93+i*.27,1.16,.03,.29);
   }
   if(key==='desert'){
     const gear=group(root,0,1.54,-2.4);
     part(gear,'ring',gold,0,0,0,3.45);
     for(let i=0;i<40;i++)box(gear,gold,3.57*sin(i*PI/20),3.57*cos(i*PI/20),0,.21,.39,.2).rotation.z=-i*PI/20;
     steps.push(t=>gear.rotation.z=t*.12);
   }
   for(let i=0;i<6;i++){
     const bird=group(root,0,2+i*.24,-2);
     for(const s of [-1,1])part(bird,'orb',key==='neon'?gold:dark,s*.124,0,0,.16,.024,.06).rotation.z=s*.31;
     steps.push(t=>{bird.position.x=((t*.67+i*1.77)%13)-6.5;bird.scale.y=.3+sin(t*5+i)});
   }
   for(const {p,type,glow,items} of batches.values()){
     const mesh=new T.InstancedMesh(geo[type],glow?flat:satin,items.length);
     items.forEach(([o,c],i)=>{o.updateMatrix();mesh.setMatrixAt(i,o.matrix);mesh.setColorAt(i,new T.Color(c))});
     p.add(mesh);
   }
 }
 function resize(){
   const w=host.clientWidth,h=host.clientHeight;if(!w||!h)return;
   renderer.setPixelRatio(Math.min(1.6,devicePixelRatio,Math.sqrt(720000/(w*h))));
   renderer.setSize(w,h,false);cam.aspect=w/h;cam.updateProjectionMatrix();
 }
 function draw(ms){
   if(!active)return;
   if(!reduce.matches)frame=requestAnimationFrame(draw);
   if(ms-last<33&&!reduce.matches)return;
   last=ms;
   const t=reduce.matches?0:ms*.001;
   const a=Math.max(0,1-Math.abs(ms-openAt-530)/530);
   const d=Math.max(16,9.1/cam.aspect);
   pan+=(aim-pan)*.08;
   cam.position.set(1.3*pan,3.5-a*2,d*(1-.58*a));
   cam.lookAt(0,-.53-a*.33,0);
   light.intensity=11+2*sin(8*t)+a*130+Math.max(0,1-(ms-flash)/900)*55;
   for(const f of steps)f(t,a);
   renderer.render(scene,cam);
 }
 function sleep(){active=false;cancelAnimationFrame(frame)}
 function show(key){
   if(!Object.hasOwn(styles,key))key='classic';
   if(theme!==key){build(key);theme=key}
   if(document.hidden)return;
   sleep();active=true;resize();last=-100;draw(performance.now());
 }
 host.parentElement.addEventListener('pointermove',e=>{const r=host.getBoundingClientRect();aim=(e.clientX-r.left)/r.width*2-1});
 host.parentElement.addEventListener('pointerleave',()=>aim=0);
 new ResizeObserver(()=>{if(active){resize();if(reduce.matches)draw(performance.now())}}).observe(host);
 document.addEventListener('visibilitychange',()=>{if(document.hidden)sleep();else if(host.clientWidth)show(theme)});
 return {show,sleep,open(){if(!reduce.matches)openAt=performance.now()},spark(i){if(!reduce.matches){flash=performance.now();light.color.set([0xffbe56,0x779bff,0xff4922,0x29ffa9,0x56caff,0xd886ff][i])}}};
}
