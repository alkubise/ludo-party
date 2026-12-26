"use strict";
(()=>{
 if(!document.documentElement.classList.contains("cx-native-menu"))return;
 const $=id=>document.getElementById(id);
 const king=$("king"), loader=$("cx-loading"), old=$("k-load"), rail=$("cx-loading-progress"), fill=$("cx-loading-fill"), label=$("cx-loading-word"), board=$("cx-loading-board"), veil=$("cx-loading-veil");
 if(!king||!loader||!old||!rail||!fill||!label||!board||!veil)return;
 const output=old.querySelector("output");
 if(!output)return;
 const reduced=matchMedia("(prefers-reduced-motion: reduce)");
 let active=false,completed=false,wasVisible=false,progress=0,revealTimer,finishTask;
 function language(){
  let pref;
  try{pref=JSON.parse(localStorage.getItem("ludo.prefs")||"{}").lang}catch{}
  return (pref||document.documentElement.lang)==="en"?"en":"ar";
 }
 function refreshLabel(){
  const en=language()==="en";
  label.textContent=en?"Loading":"تحميل";
  label.dir=en?"ltr":"rtl";
  $("cx-loading-label").lang=en?"en":"ar";
  $("cx-loading-label").dir=en?"ltr":"rtl";
  rail.setAttribute("aria-label",en?"Loading":"تحميل");
 }
 function readProgress(){
  const match=output.textContent.trim().match(/^(\d+(?:\.\d+)?)\s*%$/);
  if(!match)return;
  progress=Math.max(0,Math.min(100,Number(match[1])));
  rail.setAttribute("aria-valuenow",String(progress));
  fill.style.transform="scaleX("+(progress/100)+")";
 }
 function finish(){
  if(finishTask)return finishTask;
  if(!active||completed||!king.open||reduced.matches||document.hidden)return Promise.resolve();
  loader.dataset.exit="true";
  // The real boot promise has settled. Fade down before switching pages.
  finishTask=new Promise(resolve=>setTimeout(resolve,350));
  return finishTask;
 }
 function hideVeil(){
  clearTimeout(revealTimer);
  veil.dataset.reveal="false";
 }
 function update(){
  const atLoad=king.dataset.page==="load";
  const show=atLoad&&king.open&&document.body.dataset.screen==="menu"&&!completed;
  if(show&&!active){wasVisible=true;refreshLabel();readProgress();}
  active=show;
  loader.dataset.active=String(active);
  loader.setAttribute("aria-hidden",String(!active));
  if(wasVisible&&!atLoad&&!completed){
   completed=true;
   if(king.open&&!reduced.matches){
    hideVeil();
    veil.dataset.reveal="true";
    revealTimer=setTimeout(hideVeil,730);
   }
  }
  if(!king.open)hideVeil();
 }
 const observer=new MutationObserver(()=>{readProgress();refreshLabel();update();});
 observer.observe(king,{attributes:true,attributeFilter:["open","data-page"]});
 observer.observe(document.body,{attributes:true,attributeFilter:["data-screen"]});
 observer.observe(document.documentElement,{attributes:true,attributeFilter:["lang","dir"]});
 observer.observe(output,{childList:true,characterData:true,subtree:true});
 old.setAttribute("aria-hidden","true");
 let frame=0,x=0,y=0;
 loader.addEventListener("pointermove",e=>{
  if(!active||reduced.matches||!board.clientWidth)return;
  const box=board.getBoundingClientRect();
  x=Math.max(-4,Math.min(4,((e.clientX-box.left)/box.width-.5)*8));
  y=Math.max(-3,Math.min(3,((e.clientY-box.top)/box.height-.5)*6));
  if(!frame)frame=requestAnimationFrame(()=>{frame=0;board.style.setProperty("--px",x.toFixed(2)+"px");board.style.setProperty("--py",y.toFixed(2)+"px");});
 },{passive:true});
 loader.addEventListener("pointerleave",()=>{x=0;y=0;board.style.setProperty("--px","0px");board.style.setProperty("--py","0px");},{passive:true});
 document.addEventListener("visibilitychange",()=>{loader.dataset.paused=String(document.hidden);});
 window.addEventListener("storage",e=>{if(e.key==="ludo.prefs")refreshLabel()});
 reduced.addEventListener("change",()=>{if(reduced.matches)hideVeil();});
 window.addEventListener("pagehide",()=>{observer.disconnect();hideVeil();if(frame)cancelAnimationFrame(frame);},{once:true});
 const version=$("cx-loading-version"),meta=document.querySelector('meta[name="ludo-version"]');
 if(version&&meta?.content)version.textContent="v "+meta.content;
 refreshLabel();readProgress();update();
 window.CrownixLoading=Object.freeze({finish,inspect:()=>({active,completed,progress,language:language(),images:loader.querySelectorAll("img").length,visible:getComputedStyle(loader).display!=="none"})});
})();
