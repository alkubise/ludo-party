import {GLTFLoader} from '/vendor/GLTFLoader-187.js';
let source;
export async function dragonArmor(model,preview=false){
  source??=new GLTFLoader().loadAsync('/assets/models/dragon-horse.glb').catch(e=>{source=null;throw e});
  const {scene}=await source;
  const parts=['Bridle','Mount'].map(name=>{
    const bone=model.getObjectByName(name),part=scene.getObjectByName('Dragon'+name)?.clone();
    if(!bone||!part)throw Error('Missing horse anchor');
    if(preview)part.traverse(o=>{
      if(o.isMesh){o.geometry=o.geometry.clone();o.material=o.material.clone()}
    });
    return {bone,part};
  });
  for(const {bone,part} of parts)bone.add(part);
  return visible=>{for(const {part} of parts)part.visible=visible};
}
