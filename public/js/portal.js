// Coordinates in the castle artwork, independent of screen resolution.
export function create(stage){
 const motion=matchMedia('(prefers-reduced-motion: reduce)');
 const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');
 canvas.width=720; canvas.height=1364;
 const gate=document.createElement('div');
 gate.className='gate-leaves';
 gate.innerHTML='<i></i><i></i>';
 stage.replaceChildren(gate,canvas);
 const drops=Array.from({length:240},(_,i)=>[i%2,Math.random(),Math.random(),Math.random()]);
 let active=false,frame,last=0,burst=-2000,offset=0;
 function draw(t){
   if(!active||motion.matches)return;
   frame=requestAnimationFrame(draw);
   if(t-last<33)return;
   last=t;
   ctx.setTransform(2,0,0,2,0,0);ctx.clearRect(0,0,360,682);
   ctx.globalCompositeOperation='lighter';
   for(const [right,k,s,d] of drops){
     const p=(t*.00075*(1+d)+s)%1;
     const x=right?303+k*16+20*p:54+k*16-15*p;
     ctx.fillStyle='rgba(144,208,255,'+(.34*Math.sin(p*Math.PI))+')';
     ctx.fillRect(x,304+p*125,.35+d*.65,2+6*d);
     const h=(s+t*.00065)%1;
     ctx.fillStyle='rgba(255,161,40,'+((1-h)*.8)+')';
     ctx.fillRect((right?230:135)+(k-.5)*(14+h*22)+2*Math.sin(t*.004+d*6),295-h*h*47,d+.25,d+.6);
   }
   for(const x of [135,230]){
     const r=21+Math.sin(t*.023+x)*3+Math.sin(t*.011)*4;
     const g=ctx.createRadialGradient(x,289,0,x,289,r);
     g.addColorStop(0,'#ffa52acc');g.addColorStop(1,'#ff570000');
     ctx.fillStyle=g;ctx.fillRect(x-r,289-r,2*r,2*r);
   }
   const b=(t-burst)/800;
   if(b>=0&&b<1)for(let i=0;i<38;i++){
     ctx.fillStyle='rgba(255,218,96,'+(1-b)+')';
     ctx.fillRect(offset+Math.sin(i*4)*b*46,390-b*(40+i*2)+b*b*30,2,2);
   }
 }
 function restart(){
   cancelAnimationFrame(frame);
   ctx.clearRect(0,0,720,1364);
   if(active&&!motion.matches)frame=requestAnimationFrame(draw);
 }
 motion.addEventListener('change',restart);
 stage.parentElement.addEventListener('pointermove',e=>{
   if(!active||motion.matches)return;
   const r=stage.parentElement.getBoundingClientRect();
   stage.style.setProperty('--pan',((.5-(e.clientX-r.left)/r.width)*2.5)+'%');
 });
 return {
   show(key){
     stage.style.filter=({ocean:'hue-rotate(-18deg)',wood:'sepia(.55) saturate(1.5)',neon:'hue-rotate(32deg)',royal:'brightness(1.12)',desert:'sepia(.38)'})[key]||'none';
     if(!active){active=true;restart()}
   },
   sleep(){active=false;cancelAnimationFrame(frame)},
   spark(i){offset=44+i*54;burst=performance.now()},
   open(){offset=180;burst=performance.now()}
 };
}
