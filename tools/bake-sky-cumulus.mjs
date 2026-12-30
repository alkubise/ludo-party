// Run with node tools/bake-sky-cumulus.mjs. Two RG8 volumes stacked in Z.
// Red stores density, green stores optical transmission from the sun.
// Work at double Z resolution before averaging to 16 slices per bank.
import {writeFileSync} from 'node:fs';
const w=64,h=32,d=32,stride=w*h;
const atlas=new Uint8Array(stride*d*2);
for(const variant of [0,1]){
  let seed=variant?62171:93117;
  const rng=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const noise=new Float32Array(w*h*d),grid=new Float32Array(noise.length);
  for(let i=0;i<grid.length;i++)grid[i]=rng()-.5;
  const ease=x=>x*x*(3-2*x),mix=(a,b,t)=>a+(b-a)*t;
  for(const step of [8,4,2,1]){
    for(let z=0;z<d;z++)for(let y=0;y<h;y++){
      const row=(z*h+y)*w;
      const base=(Math.floor(z/step)*h+Math.floor(y/step))*w;
      const ty=ease(y%step/step),tz=ease(z%step/step);
      for(let x=0;x<w;x++){
        const i=base+Math.floor(x/step),tx=ease(x%step/step);
        if(step===1){noise[row+x]+=.052*grid[i];continue;}
        const a=mix(grid[i],grid[i+1],tx),b=mix(grid[i+w],grid[i+w+1],tx);
        const j=i+stride;
        const c=mix(grid[j],grid[j+1],tx),e=mix(grid[j+w],grid[j+w+1],tx);
        noise[row+x]+=mix(mix(a,b,ty),mix(c,e,ty),tz)*(.046*step+.056);
      }
    }
  }
  // Overlapping updrafts above a flatter condensation base. Keep a clear
  // border around all faces so a ray never reveals the proxy box.
  const mass=new Float32Array(noise.length);
  for(const [cx,cy,cz,rx,ry,rz] of variant?[
    [32,11,16,28,5,10],[16,14,18,9,6,8],[30,13,10,15,7,7],
    [39,17,15,12,11,9],[47,16,18,10,8,8],[54,12,19,7,5,6],
    [36,14,22,11,6,7],[23,12,23,7,5,6],[8,11,12,6,4,6]
  ]:[
    [30,12,16,27,6,10],[18,16,14,13,8,9],[27,17,17,12,12,11],
    [39,15,14,10,9,9],[50,13,18,10,6,7],[12,12,19,8,6,7],
    [34,16,23,9,7,6],[23,13,8,9,6,5],[43,12,23,7,6,5]
  ]){
    for(let z=cz-rz;z<=cz+rz;z++)for(let y=cy-ry;y<=cy+ry;y++){
      const span=1-((z-cz)/rz)**2-((y-cy)/ry)**2;
      for(let x=cx-rx;x<=cx+rx;x++){
        const i=z*stride+y*w+x;
        mass[i]=Math.max(mass[i],span-((x-cx)/rx)**2);
      }
    }
  }
  const field=new Uint8Array(noise.length*2);
  // Sweep down from the sun. The previous row holds the transmittance
  // toward the light, so shading the volume needs no second ray march.
  for(let y=h-1;y>=0;y--)for(let z=0;z<d;z++)for(let x=0;x<w;x++){
    const i=z*stride+y*w+x;
    const density=ease(Math.min(1,Math.max(0,1.51*mass[i]+2.34*noise[i]-.34)))*Math.min(1,mass[i]*7);
    const j=i+w;
    const light=(y===h-1||x===0||z===0)?1:
      .28*mass[j]+.45*mass[j-1]+.27*mass[j-1-stride];
    mass[i]=light*(1-.166*density);
    field[i*2]=Math.round(255*density);
    field[i*2+1]=Math.round(255*light);
  }
  for(let z=0;z<d;z+=2)for(let j=0;j<stride*2;j++){
    const i=z*stride*2+j;
    atlas[(variant*d+z)*stride+j]=(field[i]+field[i+2*stride]+1)>>1;
  }
}
writeFileSync(new URL('../public/assets/realms/sky-cumulus-v1.bin',import.meta.url),atlas);
