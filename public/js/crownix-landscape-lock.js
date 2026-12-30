/* CROWNIX P12.2. Orientation is measured only by CrownixViewport. */
(() => {
  'use strict';
  const root=document.documentElement;
  const key='crownix.renderMode';
  let selected='3d';
  const forced=new URLSearchParams(location.search).get('webgl')==='0';
  try{if(localStorage.getItem(key)==='2d')selected='2d'}catch{}
  if(forced)selected='2d';
  function set(mode,persist=true){
    if(forced)mode='2d';
    if(!['2d','3d'].includes(mode))return selected;
    selected=mode;
    root.dataset.cxRender=mode;
    if(persist&&!forced)try{localStorage.setItem(key,mode)}catch{}
    return mode;
  }
  set(selected,false);
  window.CXDisplay=Object.freeze({get:()=>selected,set,forced});
  // Respect the physical orientation and never cover the board with a rotate prompt.
  const actual=()=>matchMedia('(orientation: portrait)').matches?'portrait':'landscape';
  window.CrownixLandscapeLock=Object.freeze({getMode:actual,refresh:()=>window.CrownixViewport?.refresh(),
    status:()=>({mode:actual(),state:'auto'}),setMode:actual,toggle:actual,lock:async()=>false});
})();
