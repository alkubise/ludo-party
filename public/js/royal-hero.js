import * as T from '/vendor/three.module.js';
import {mergeGeometries} from '/vendor/BufferGeometryUtils-187.js';

// Upgrade only this private instance. Keep the mount and the authored animation tracks.
export function sculpt(hero){
 const get=n=>hero.getObjectByName(n);
 const helm=get('Helm'),crest=get('Crest'),horse=get('Bridle'),neck=get('Neck');
 const replaced=new Set([helm,crest,horse]);
 const materials={};
 hero.traverse(o=>{
   if(!o.isSkinnedMesh)return;
   materials[o.material.name]=o.material;
   const g=o.geometry,ix=g.index.array,j=g.attributes.skinIndex,keep=[];
   for(let i=0;i<ix.length;i+=3){
     if(!replaced.has(o.skeleton.bones[j.getX(ix[i])]))keep.push(ix[i],ix[i+1],ix[i+2]);
   }
   g.setIndex(keep);
 });
 const {Gold:G,Steel:S,Team:R,Leather:L,Coat:C,Mane:M}=materials;
 G.color.set(0xffc355);G.metalness=.47;G.roughness=.28;
 S.color.set(0x788bb0);S.metalness=.38;
 C.color.set(0x974424);M.color.set(0x27151e);
 const mat=(color,roughness=.6)=>new T.MeshStandardMaterial({color,roughness});
 const skin=mat(0xe99656),hair=mat(0x411e12),ink=mat(0x180e18,.29),iris=mat(0x883812,.24),white=mat(0xfff7e5),rose=mat(0x8d3627),velvet=mat(0x63132a);
 const parts=new Map();
 function add(p,m,g){
   if(!parts.has(p))parts.set(p,new Map());
   const map=parts.get(p);
   if(!map.has(m))map.set(m,[]);
   map.get(m).push(g);
 }
 function ell(p,m,x,y,z,a,b,c,rx=0,ry=0,rz=0){
   const g=new T.SphereGeometry(1,20,14).scale(a,b,c);
   g.rotateX(rx).rotateY(ry).rotateZ(rz).translate(x,y,z);add(p,m,g);
 }
 // Tapered curved strands, engraved borders and reins.
 function sweep(p,m,points,r,end=1){
   const path=new T.CatmullRomCurve3(points.map(q=>new T.Vector3(...q)));
   const g=new T.TubeGeometry(path,16,r,8,false),pos=g.attributes.position;
   for(let i=0;i<=16;i++){
     const center=path.getPointAt(i/16);
     for(let a=i*9;a<i*9+9;a++){
       const v=new T.Vector3().fromBufferAttribute(pos,a).lerp(center,(1-end)*i/16);
       pos.setXYZ(a,v.x,v.y,v.z);
     }
   }
   add(p,m,g);
 }
 const eyes=[];
 function eye(p,x,y,z,yaw,scale){
   const group=new T.Group();p.add(group);eyes.push(group);group.userData.delay=p===horse?.91:0;
   group.position.set(x,y,z);group.rotation.y=yaw;group.scale.setScalar(scale);
   group.userData.rest=scale;
   ell(group,ink,0,.007,0,.081,.098,.035);
   ell(group,white,0,0,.008,.076,.089,.037);
   ell(group,iris,0,0,.033,.055,.076,.025);
   ell(group,ink,0,.003,.047,.039,.061,.018);
   ell(group,white,-.017,.035,.064,.016,.019,.007);
   ell(group,white,.021,-.023,.063,.007,.007,.005);
 }
 ell(helm,hair,0,.309,0,.39,.378,.37);
 ell(helm,skin,0,.26,.079,.341,.303,.337);
 ell(helm,skin,0,.159,.153,.288,.215,.266);
 ell(helm,skin,0,.166,.409,.054,.044,.05);
 sweep(helm,rose,[[-.097,.084,.395],[0,.065,.397],[.095,.096,.395]],.014,.45);
 for(const s of [-1,1]){
   eye(helm,s*.133,.231,.385,s*.35,.94);
   sweep(helm,hair,[[s*.048,.322,.418],[s*.155,.368,.381],[s*.242,.354,.31]],.026,.55);
   ell(helm,hair,s*.298,.362,.177,.052,.18,.101,-.28);
   ell(helm,S,s*.352,.243,0,.071,.234,.206,-.31);
   ell(helm,G,s*.408,.231,.018,.028,.113,.113);
   ell(helm,R,s*.433,.231,.018,.022,.072,.072);
   sweep(helm,G,[[s*.33,.077,.156],[s*.355,.245,.202],[s*.329,.445,.246]],.019);
   for(let j=0;j<3;j++)ell(helm,hair,s*(.058+j*.069),.45,.344-j*.035,.073,.096,.042,.15,.32*s,-s*.58);
 }
 const dome=new T.SphereGeometry(1,36,16,0,Math.PI*2,0,Math.PI/2).scale(.433,.328,.432).translate(0,.423,0);
 add(helm,S,dome);
 for(const y of [.418,.465])add(helm,G,new T.TorusGeometry(.431,.017,8,48).rotateX(Math.PI/2).translate(0,y,0));
 for(let i=-5;i<=5;i++)ell(helm,G,.437*Math.sin(i*.29),.444,.437*Math.cos(i*.29),.014,.014,.014);
 sweep(helm,G,[[0,.45,.44],[0,.662,.305],[0,.754,0],[0,.665,-.308],[0,.44,-.44]],.032);
 ell(helm,G,0,.48,.438,.069,.089,.029);
 ell(helm,R,0,.48,.465,.044,.058,.024);
 ell(helm,G,0,.736,0,.102,.074,.1);
 for(let i=-3;i<=3;i++){
   let x=i*.035;
   sweep(crest,i===-3||i===3?velvet:R,[[x*.25,.08,0],[x,.264,.008],[x*1.4,.342,-.227],[x*1.5,.22,-.494],[x,.013-i*.019,-.735]],.075,.03);
 }
 // Bay horse: cheek, tapered nose, soft muzzle, bridle and forelock.
 ell(horse,C,0,.015,.129,.306,.348,.348,.25);
 ell(horse,C,0,-.094,.358,.243,.221,.348,.63);
 ell(horse,L,0,-.27,.554,.233,.155,.193,.35);
 ell(horse,C,0,-.209,.564,.24,.151,.173,.35);
 sweep(horse,ink,[[-.176,-.297,.646],[0,-.318,.72],[.176,-.297,.646]],.01);
 for(const s of [-1,1]){
   ell(horse,C,s*.184,.323,.044,.074,.185,.079,-.25,0,-s*.25);
   ell(horse,L,s*.19,.357,.097,.046,.111,.025,-.25,0,-s*.25);
   eye(horse,s*.222,.071,.318,s*.87,.84);
   ell(horse,ink,s*.111,-.216,.702,.044,.03,.02,.27,s*.46);
   sweep(horse,L,[[s*.215,.298,.009],[s*.294,.077,.137],[s*.277,-.078,.249],[s*.207,-.208,.442]],.025);
   ell(horse,G,s*.296,.066,.139,.029,.07,.07);
   ell(horse,R,s*.318,.066,.139,.018,.04,.04);
   sweep(horse,G,[[s*.292,.182,.146],[s*.16,.17,.371],[0,.128,.442]],.019);
   sweep(horse,L,[[s*.22,-.194,.438],[s*.176,-.074,.533],[0,-.05,.594]],.034);
   sweep(horse,G,[[s*.23,-.194,.438],[s*.18,-.048,.535],[0,-.028,.597]],.009);
   add(horse,G,new T.TorusGeometry(.05,.012,6,18).rotateY(Math.PI/2).translate(s*.233,-.2,.43));
   sweep(horse,L,[[s*.233,-.21,.43],[s*.33,-.402,.065],[s*.38,-.174,-.428],[s*.39,.016,-.675]],.012);
 }
 ell(horse,G,0,.133,.447,.057,.074,.02);
 ell(horse,R,0,.132,.469,.034,.05,.013);
 for(let i=-2;i<=2;i++){
   const x=i*.045;
   sweep(horse,M,[[x,.272,-.085],[x,.353,.166],[x+.051,.312,.326],[x+.052,.194,.416-Math.abs(x)*.43]],.062,.04);
   sweep(neck,M,[[x,.74,.144],[x,.662,-.079],[x,.388,-.255],[x*1.4,.081,-.343]],.065,.06);
 }
 for(const [p,map] of parts)for(const [m,list] of map){
   const mesh=new T.Mesh(mergeGeometries(list),m);p.add(mesh);
   for(const g of list)g.dispose();
 }
 hero.updateMatrixWorld(true);
 const mount=get('Mount'),rider=get('Knight'),cape=get('Cape');
 const limbs=['Left','Right'].map(side=>['Hind','Front','FrontKnee','FrontHoof'].map(n=>get(side+n)));
 const rest=[helm,horse,cape,crest,mount,rider,...limbs.flat()].map(node=>({node,q:new T.Quaternion(),p:new T.Vector3()}));
 let modified=false;
 function animate(time,idle,victory){
   const blink=e=>Math.max(.055,Math.min(1,Math.abs((time+e.userData.delay)%4.3-2.7)*10));
   for(const e of eyes)e.scale.y=blink(e)*e.userData.rest;
   for(const a of rest){a.q.copy(a.node.quaternion);a.p.copy(a.node.position)}
   modified=true;
   if(idle){
     helm.rotation.y+=.36+.085*Math.sin(time*.81);
     horse.rotation.y+=.105*Math.sin(time*.92);
     cape.rotation.x+=.11*Math.sin(time*2.4);
     crest.rotation.x+=.079*Math.sin(time*2.6);
   }
   if(victory>0&&victory<1.92){
     const lift=Math.sin(Math.PI*victory/1.92)**2;
     const angle=.69*lift;
     // Rotate around the hind hip joints and leave the supporting hooves planted.
     const hip=limbs[0][0].position.clone();hip.x=0;
     mount.rotation.x-=angle;
     mount.position.add(hip.clone().sub(hip.applyQuaternion(mount.quaternion)));
     rider.rotation.x+=angle*.74;
     horse.rotation.x+=angle*.91;helm.rotation.y+=.5*lift;
     limbs.forEach(([hind,front,knee,hoof],i)=>{
       hind.rotation.x+=angle;
       front.rotation.x-=lift*(.78+.16*Math.sin(9*victory+i*Math.PI));
       knee.rotation.x+=lift*1.54;
       hoof.rotation.x+=lift*.36;
     });
   }
 }
 animate.restore=()=>{
   if(!modified)return;
   for(const a of rest){a.node.quaternion.copy(a.q);a.node.position.copy(a.p)}
   modified=false;
 };
 return animate;
}
