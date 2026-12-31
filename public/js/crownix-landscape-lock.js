/* CROWNIX P12.2. Orientation is measured only by CrownixViewport. */
(() => {
  'use strict';
  const root=document.documentElement;
  const key='crownix.renderMode';
  let selected='3d', preferred='3d';
  const forced=new URLSearchParams(location.search).get('webgl')==='0';
  try{if(localStorage.getItem(key)==='2d')preferred='2d'}catch{}
  selected=preferred;
  if(forced)selected='2d';
  function set(mode,persist=true){
    if(forced)mode='2d';
    if(!['2d','3d'].includes(mode))return selected;
    selected=mode;
    root.dataset.cxRender=mode;
    if(persist&&!forced){preferred=mode;try{localStorage.setItem(key,mode)}catch{}}
    root.dataset.cxRenderPreference=preferred;
    root.dataset.cxRenderFallback=String(!forced&&selected!==preferred);
    return mode;
  }
  set(selected,false);
  window.CXDisplay=Object.freeze({get:()=>selected,getPreferred:()=>preferred,set,forced});
  // Respect the physical orientation and never cover the board with a rotate prompt.
  const actual=()=>matchMedia('(orientation: portrait)').matches?'portrait':'landscape';
  window.CrownixLandscapeLock=Object.freeze({getMode:actual,refresh:()=>window.CrownixViewport?.refresh(),
    status:()=>({mode:actual(),state:'auto'}),setMode:actual,toggle:actual,lock:async()=>false});
})();