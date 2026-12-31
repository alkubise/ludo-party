/* CROWNIX P12.2. Orientation is measured only by CrownixViewport. */
(() => {
  'use strict';
  const root=document.documentElement;
  const key='crownix.sessionRender';
  const forced=new URLSearchParams(location.search).get('webgl')==='0';
  let selected='2d', preferred='2d', internal=false;
  try {
    const from=new URL(document.referrer);
    internal=from.origin===location.origin && ['/','/index.html','/battle.html'].includes(from.pathname)
      && performance.getEntriesByType('navigation')[0]?.type==='navigate';
    if(internal&&!forced&&sessionStorage.getItem(key)==='3d')selected=preferred='3d';
  }catch{}
  function set(mode,persist=true){
    if(forced)mode='2d';
    if(!['2d','3d'].includes(mode))return selected;
    selected=mode;
    root.dataset.cxRender=mode;
    if(persist&&!forced)preferred=mode;
    try{sessionStorage.setItem(key,mode)}catch{}
    root.dataset.cxRenderPreference=preferred;
    root.dataset.cxRenderFallback=String(!forced&&selected!==preferred);
    return mode;
  }
  set(selected,false);
  window.CXDisplay=Object.freeze({get:()=>selected,getPreferred:()=>preferred,set,forced,internal});
  // Respect the physical orientation and never cover the board with a rotate prompt.
  const actual=()=>matchMedia('(orientation: portrait)').matches?'portrait':'landscape';
  window.CrownixLandscapeLock=Object.freeze({getMode:actual,refresh:()=>window.CrownixViewport?.refresh(),
    status:()=>({mode:actual(),state:'auto'}),setMode:actual,toggle:actual,lock:async()=>false});
})();