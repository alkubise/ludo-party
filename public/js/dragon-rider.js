import {GLTFLoader} from '/vendor/GLTFLoader-187.js';
let source;
// Use the original skin weights for the cape and armour. Keep the shield,
// saddle, horse and plume in team colours, and leave weapon materials alone.
function split(mesh,names,color){
  const base=mesh.geometry,mat=mesh.material,indices=base.index;
  const joints=base.getAttribute('skinIndex'),bones=mesh.skeleton.bones;
  const plain=[],special=[];
  for(let i=0;i<indices.count;i+=3){
    const a=indices.getX(i),b=indices.getX(i+1),c=indices.getX(i+2);
    const bone=bones[joints.getX(a)];
    (names.includes(bone?.name)?special:plain).push(a,b,c);
  }
  if(!special.length)return;
  const geo=base.clone(),accent=mat.clone();
  accent.color.setHex(color);
  geo.setIndex(plain.concat(special));geo.clearGroups();
  geo.addGroup(0,plain.length,0);geo.addGroup(plain.length,special.length,1);
  return {
    toggle(on){mesh.geometry=on?geo:base;mesh.material=on?[mat,accent]:mat},
    dispose(){mesh.geometry=base;mesh.material=mat;geo.dispose();accent.dispose()}
  };
}
export async function dragonRider(model){
  source??=new GLTFLoader().loadAsync('/assets/models/dragon-rider.glb').catch(e=>{source=null;throw e});
  const {scene}=await source;
  const parts=['Helm','Knight'].map(name=>{
    const anchor=model.getObjectByName(name),part=scene.getObjectByName('Dragon'+name)?.clone();
    if(!anchor||!part)throw Error('Missing rider anchor');
    return {anchor,part};
  });
  const layers=[];
  model.traverse(o=>{
    if(!o.isSkinnedMesh)return;
    const layer=o.material.name==='Team'?split(o,['Cape'],0xa20b2c):
      o.material.name==='Steel'?split(o,['Helm','Knight','SwordArm','GuardArm','Elbow','ShieldElbow'],0x303746):null;
    if(layer)layers.push(layer);
  });
  for(const {anchor,part} of parts)anchor.add(part);
  function toggle(on){
    parts.forEach(({part})=>part.visible=on);
    layers.forEach(l=>l.toggle(on));
  }
  toggle(true);
  return {toggle,dispose(){
    parts.forEach(({part})=>part.removeFromParent());
    layers.forEach(l=>l.dispose());
  }};
}
