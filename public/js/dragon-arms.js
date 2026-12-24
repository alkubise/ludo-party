import {GLTFLoader} from '/vendor/GLTFLoader-187.js';
let source;
export async function dragonArms(model){
  source??=new GLTFLoader().loadAsync('/assets/models/dragon-arms.glb').catch(e=>{source=null;throw e});
  const {scene}=await source;
  const parts=[['weapon','Sword'],['armor','Shield']].map(([slot,name])=>{
    const anchor=model.getObjectByName(name),part=scene.getObjectByName('Dragon'+name)?.clone();
    if(!anchor||!part)throw Error('Missing weapon anchor');
    part.traverse(o=>{if(o.isMesh)o.raycast=()=>{}});
    part.visible=false;
    return {anchor,part,slot};
  });
  for(const {part,anchor} of parts)anchor.add(part);
  return {
    show(weapon,armor){
      for(const {slot,part} of parts)part.visible=slot==='weapon'?!!weapon:!!armor;
    },
    dispose(){for(const {part} of parts)part.removeFromParent()}
  };
}
