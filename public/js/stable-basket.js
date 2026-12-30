import * as T from '/vendor/three.module.js';

const V=T.Vector3, tau=Math.PI*2;
const smooth=x=>T.MathUtils.smoothstep(x,0,1);

function mesh(parent,geometry,color,props={}) {
  const m=new T.Mesh(geometry,new T.MeshStandardMaterial({color,roughness:.49,...props}));
  parent.add(m);
  return m;
}
function lathe(parent,profile,color,props) {
  return mesh(parent,new T.LatheGeometry(profile.map(p=>new T.Vector2(...p)),48),color,props);
}
function produce(id) {
  const group=new T.Group();
  const carrot=id==='carrot', pear=id==='pear';
  const profile=carrot?[[0,-48],[3,-44],[11,-20],[16,4],[16,13],[12,17],[0,18]]:
    pear?[[0,-29],[13,-29],[22,-23],[26,-12],[24,0],[15,14],[11,29],[9,34],[0,35]]:
    [[0,-20],[11,-25],[20,-21],[28,-8],[30,6],[26,19],[18,25],[9,24],[0,18]];
  const fruit=lathe(group,profile,carrot?0xff7015:pear?0xb5cd27:0xcf1220,{roughness:carrot?.65:.32});
  const pos=fruit.geometry.attributes.position, shades=[];
  for(let i=0;i<pos.count;i++){
    const y=pos.getY(i), a=Math.atan2(pos.getX(i),pos.getZ(i));
    const lobes=1+.032*Math.cos(5*a);
    pos.setXYZ(i,pos.getX(i)*lobes,y,pos.getZ(i)*lobes);
    const shade=.65+.34*smooth((y+25)/42);
    shades.push(shade,shade*(.89+.11*Math.sin(4*a)),shade);
  }
  fruit.geometry.setAttribute('color',new T.Float32BufferAttribute(shades,3));
  fruit.material.vertexColors=true;
  fruit.geometry.computeVertexNormals();
  if(!carrot){
    const stem=mesh(group,new T.CylinderGeometry(1.6,2.3,17,8),0x643215);
    stem.position.set(-2,pear?40:26,0);stem.rotation.z=.27;
  }
  for(let i=0;i<(carrot?4:1);i++){
    const leaf=mesh(group,new T.SphereGeometry(1,14,8),i%2?0x477c12:0x6cae21);
    leaf.scale.set(carrot?5:7,carrot?18:14,2.8);
    leaf.rotation.z=carrot?(i-1.5)*.48:-1.1;
    leaf.position.set(carrot?-Math.sin(leaf.rotation.z)*14:8,carrot?30:pear?42:33,i);
  }
  return group;
}

function wicker() {
  const c=document.createElement('canvas');
  c.width=1024;c.height=256;
  const ctx=c.getContext('2d');
  ctx.fillStyle='#4d2715';ctx.fillRect(0,0,1024,256);
  for(let y=0;y<256;y+=32){
    const g=ctx.createLinearGradient(0,y,0,y+31);
    ['#693517','#deb06a','#bd7a38','#814420','#512612'].forEach((s,i)=>g.addColorStop(i/4,s));
    ctx.fillStyle=g;ctx.fillRect(0,y,1024,31);
    for(let x=(y/32%2)*32-64;x<1024;x+=64){
      const v=ctx.createLinearGradient(x,0,x+27,0);
      ['#5a3019','#cf9152','#ad6833','#623018'].forEach((s,i)=>v.addColorStop(i/3,s));
      ctx.fillStyle=v;ctx.fillRect(x,y,27,32);
    }
  }
  const tex=new T.CanvasTexture(c);
  tex.colorSpace=T.SRGBColorSpace;tex.wrapS=T.RepeatWrapping;tex.repeat.x=2;
  return tex;
}

// Place the basket in the foreground of the same orthographic scene. The fruit
// leaves its slot in world space and meets the animated lip on the last frame.
export function createBasket(scene,camera,canvas) {
  const group=new T.Group(), bowl=new T.Group();
  group.name='StableBasket';group.add(bowl);scene.add(group);
  bowl.scale.z=.46;
  const tex=wicker();
  lathe(bowl,[[0,-57],[113,-57],[132,-45],[155,3],[155,7]],0xffffff,
    {map:tex,side:T.DoubleSide,roughness:.9});
  for(const [y,r] of [[7,155],[-50,125],[-4,153]]){
    const rim=mesh(bowl,new T.TorusGeometry(r,4,10,64),y===-4?0xffc663:0x975328,{metalness:y===-4?.6:0});
    rim.rotation.x=Math.PI/2;rim.position.y=y;
  }
  const items=['apple','carrot','pear'].map((id,i)=>{
    const m=produce(id);
    m.position.set((i-1)*86,23,0);
    m.rotation.z=[.15,-.34,-.12][i];
    m.name=id;group.add(m);
    return m;
  });
  const flight=new T.Group();
  scene.add(flight);
  let food,origin,scale,angle;
  const forward=new V(0,0,1).applyQuaternion(camera.quaternion);
  function screen(x,y) {
    const p=new V(x*2/canvas.clientWidth-1,1-y*2/canvas.clientHeight,0).unproject(camera);
    return p.addScaledVector(forward,(camera.far+camera.near)/2-2.5);
  }
  function layout(){
    const w=canvas.clientWidth,h=canvas.clientHeight;
    if(!w||!h)return;
    const size=Math.min(1.32,w/342,h/405);
    group.position.copy(screen(w/2,h-73*size));
    group.quaternion.copy(camera.quaternion);
    group.rotateX(.26);
    group.scale.setScalar(size*(camera.top-camera.bottom)/h);
    return size;
  }
  function pick(id,p){
    const item=items.find(m=>m.name===id);
    food=item.clone();
    flight.add(food);
    item.visible=false;
    origin=p?screen(p.x,p.y):item.getWorldPosition(new V());
    scale=group.scale.x;angle=item.rotation.z;
    food.position.copy(origin);food.scale.setScalar(scale);
  }
  function drag(p){origin=screen(p.x,p.y);food.position.copy(origin);}
  function animate(lip,f,chew,reduced){
    const s=smooth(f);
    const r=food.name==='carrot'?.00155:.00138;
    food.position.lerpVectors(origin,lip,f);
    food.position.y+=4*f*(1-f)*(reduced?.025:.29);
    food.position.addScaledVector(forward,.034*s);
    food.quaternion.copy(camera.quaternion);
    food.rotateZ(angle+(food.name==='carrot'?1.03:.48)*s+(reduced?0:tau*f));
    const swallowed=[.28,.93,1.58].reduce((sum,t)=>sum+smooth((chew-t)/.22)/3,0);
    food.scale.setScalar(T.MathUtils.lerp(scale,r,s)*(1-swallowed));
    food.visible=swallowed<.999;
  }
  function reset(){
    items.forEach(m=>m.visible=true);
    flight.clear();food=null;
  }
  return {layout,pick,drag,animate,reset,dispose(){
    reset();group.removeFromParent();flight.removeFromParent();
    group.traverse(m=>{if(m.isMesh){m.geometry.dispose();m.material.dispose();}});
    tex.dispose();
  }};
}
