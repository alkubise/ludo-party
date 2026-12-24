import * as T from '/vendor/three.module.js';

// Rendered by the existing board/armory clock. No input, camera or gameplay hooks.
export function flight(scene,kind,color,preview=false){
  const win=kind==='victory',tau=Math.PI*2,root=new T.Group(),body=new T.Group();
  root.name='Dragon '+kind;root.add(body);scene.add(root);
  const gold=0xffc05f,steel=0x312239,ember=0xff5135;
  const tint={red:0xff394e,green:0x15dc85,blue:0x339bff,yellow:0xffce27}[color]||ember;
  const mesh=new T.IcosahedronGeometry(1,0),paint=new T.MeshPhongMaterial({shininess:48});
  const pieces=new T.InstancedMesh(mesh,paint,64),dummy=new T.Object3D();
  pieces.frustumCulled=false;root.add(pieces);
  const parts=[];
  function scale(parent,c,x,y,z,w,h,d,rz=0,ry=0){
    const node=new T.Object3D();parent.add(node);
    node.position.set(x,y,z);node.scale.set(w,h,d);node.rotation.set(0,ry,rz);
    pieces.setColorAt(parts.length,new T.Color(c));parts.push(node);
    return node;
  }
  scale(body,steel,0,0,0,.43,.36,.96);
  scale(body,gold,0,.22,.36,.32,.21,.61);
  scale(body,steel,0,.21,.8,.41,.34,.52);
  scale(body,steel,0,.08,1.21,.32,.2,.38);
  scale(body,tint,0,.51,.79,.11,.16,.17);
  const wings=[],tail=[];
  for(const s of [-1,1]){
    scale(body,ember,s*.245,.36,1.06,.086,.075,.145);
    scale(body,gold,s*.31,.51,.54,.09,.33,.11,-s*.52);
    const joint=new T.Group();body.add(joint);joint.position.set(s*.23,.06,.15);wings.push(joint);
    for(let i=0;i<5;i++){
      scale(joint,i%2?0x721432:0xb91e3b,s*(1.1-i*.12),0,-.21*i,1.25-i*.14,.086,.36,0,s*(i*.12-.16));
    }
    scale(joint,gold,s*1.03,.046,.235,1.16,.064,.08,0,-s*.19);
    scale(joint,tint,s*1.85,.08,.35,.16,.13,.15);
  }
  for(let i=0;i<7;i++)tail.push(scale(body,i%2?gold:steel,0,0,-.73-i*.21,.24-i*.028,.22-i*.026,.285));
  const sparks=[];
  for(let i=0;i<24;i++)sparks.push(scale(root,i%3?gold:tint,0,0,0,.053,.11,.053));
  pieces.count=parts.length;
  const halo=new T.Mesh(new T.RingGeometry(.963,1,64),new T.MeshBasicMaterial({color:tint,transparent:true,depthWrite:false,side:T.DoubleSide}));
  halo.rotation.x=-Math.PI/2;root.add(halo);
  root.traverse(o=>{o.raycast=()=>{}});
  if(preview){root.scale.setScalar(win?.25:.16);root.position.set(0,.35,win?0:1.36)}
  const inverse=new T.Matrix4();
  function frame(t){
    const u=Math.max(0,Math.min(1,t)),fade=Math.min(1,u*8,(1-u)*6),a=u*tau;
    const x=win?2.9*Math.sin(a):16*u-8,z=win?2.45*Math.cos(a):-8.65+.46*Math.sin(a);
    body.position.set(x,2.1+.38*Math.sin(2*a)+(win?u:0),z);
    body.rotation.y=win?a+Math.PI/2:1.38;
    body.rotation.z=win?-.27:.14*Math.cos(a);
    body.scale.setScalar(.83*fade);
    wings.forEach((wing,i)=>wing.rotation.z=(i?1:-1)*(.26+.59*Math.sin(3*a)));
    tail.forEach((p,i)=>p.position.x=.044*i*Math.sin(2*a-i*.53));
    halo.position.set(win?0:x,win?1.68:1.38,win?0:z);
    halo.scale.setScalar(win?1.1+u*3.5:.79);halo.material.opacity=.58*fade;
    sparks.forEach((p,i)=>{
      const k=(u*2+i/24)%1,theta=i*2.4+a,r=1.1+2.64*k;
      p.position.set(win?r*Math.cos(theta):x-k*3,1.42+k*2.2,win?r*Math.sin(theta):z+.52*Math.sin(theta));
      p.scale.set(.052,.15,.052).multiplyScalar(fade*(1-k));
    });
    root.updateMatrixWorld(true);inverse.copy(root.matrixWorld).invert();
    parts.forEach((o,i)=>pieces.setMatrixAt(i,dummy.matrix.multiplyMatrices(inverse,o.matrixWorld)));
    pieces.instanceMatrix.needsUpdate=true;
  }
  return {frame,dispose(){root.removeFromParent();pieces.dispose();mesh.dispose();paint.dispose();halo.geometry.dispose();halo.material.dispose()}};
}
