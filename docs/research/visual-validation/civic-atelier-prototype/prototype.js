/* Civic Atelier visual prototype. Standalone only. No app files touched. */
const L = {
  COLORS: ['red','green','yellow','blue'],
  START: {red:0, green:13, yellow:26, blue:39},
  TRACK_LEN:52, LAST_TRACK:50, LANE_FIRST:51, FINISH:56,
  BASE_ORIGIN:{red:[0,0], green:[9,0], yellow:[9,9], blue:[0,9]},
  BASE_SPOTS:[[1.9,1.9],[4.1,1.9],[1.9,4.1],[4.1,4.1]],
  FIN_DIR:{red:[-1,0], green:[0,-1], yellow:[1,0], blue:[0,1]},
  LANES:{red:[],green:[],yellow:[],blue:[]},
  TRACK:[]
};
(function build(){
  const SEGS=[[1,6,1,0,5],[6,5,0,-1,6],[7,0,1,0,2],[8,1,0,1,5],[9,6,1,0,6],[14,7,0,1,2],[13,8,-1,0,5],[8,9,0,1,6],[7,14,-1,0,2],[6,13,0,-1,5],[5,8,-1,0,6],[0,7,0,-1,2]];
  SEGS.forEach(s=>{for(let i=0;i<s[4];i++) L.TRACK.push([s[0]+s[2]*i,s[1]+s[3]*i]);});
  for(let i=0;i<5;i++){L.LANES.red.push([1+i,7]);L.LANES.green.push([7,1+i]);L.LANES.yellow.push([13-i,7]);L.LANES.blue.push([7,13-i]);}
  L.SAFE=new Set(); L.COLORS.forEach(c=>{L.SAFE.add(L.START[c]);L.SAFE.add((L.START[c]+8)%L.TRACK_LEN);});
})();
function trackIndex(c,p){return (L.START[c]+p)%L.TRACK_LEN}
function coord(color,pos,ti){
  if(pos===-1){const o=L.BASE_ORIGIN[color], s=L.BASE_SPOTS[ti]; return [o[0]+s[0], o[1]+s[1]];}
  if(pos<=L.LAST_TRACK){const c=L.TRACK[trackIndex(color,pos)]; return [c[0]+0.5,c[1]+0.5];}
  if(pos<L.FINISH){const c=L.LANES[color][pos-L.LANE_FIRST]; return [c[0]+0.5,c[1]+0.5];}
  const d=L.FIN_DIR[color], off=(ti-1.5)*0.42; return [7.5+d[0]+(-d[1])*off, 7.5+d[1]+d[0]*off];
}
const SEATS={
  red:{name:'Layth', fill:'#C94B5A', dark:'#8E3040', soft:'#F2DADF', lane:'#E8A9B1', text:'#FFF7F8'},
  green:{name:'Mina', fill:'#2A9362', dark:'#1E6845', soft:'#DCEFE4', lane:'#97CDB2', text:'#F5FFFA'},
  yellow:{name:'Omar', fill:'#D39A2A', dark:'#946810', soft:'#F8ECD0', lane:'#E4C77A', text:'#FFFDF6'},
  blue:{name:'Rana', fill:'#3E78C9', dark:'#28528E', soft:'#DCE8F6', lane:'#9FBCDF', text:'#F7FBFF'}
};
const icon = (d) => <svg viewBox="0 0 24 24" aria-hidden="true"><path d=""/></svg>;
const ICONS = {
  settings: icon('M12 15.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7Zm8-3.5-.9-.7.1-1.1-.1-1.1.9-.7-1.4-2.4-1.1.3-1-.6-.6-1 .1-1.2h-2.8l.1 1.2-.6 1-1 .6-1.1-.3L4 9.2l.9.7-.1 1.1.1 1.1-.9.7 1.4 2.4 1.1-.3 1 .6.6 1-.1 1.2h2.8l-.1-1.2.6-1 1-.6 1.1.3L20 12Z'),
  chat: icon('M4 6.5A2.5 2.5 0 0 1 6.5 4h11A2.5 2.5 0 0 1 20 6.5v7A2.5 2.5 0 0 1 17.5 16H9l-4.2 3.2c-.4.3-1 .0-1-.5V16A2.5 2.5 0 0 1 4 13.5Z'),
  gift: icon('M20 7v4h-8V7h2.2a2 2 0 1 1 0-2c.4 0 .8.1 1.1.4.3-.3.7-.4 1.1-.4a2 2 0 1 1 0 2H20ZM12 11V7H4v4h8Zm-7 2h7v7H6.5A1.5 1.5 0 0 1 5 18.5V13Zm9 0h5v5.5a1.5 1.5 0 0 1-1.5 1.5H14v-7Z'),
  drawer: icon('M5 7h14M5 12h14M5 17h14')
};
function esc(s){return String(s).replace(/[&<>"']/g, m=>({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[m]))}

function boardSVG(showTokens=true, active='red'){
  const cell=10, size=150;
  const R=(x,y,w,h,f,s,sw=1,rx=0)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${f}" ${s?`stroke="${s}" stroke-width="${sw}"`:''} ${rx?`rx="${rx}"`:''}/>`;
  let out=[];
  out.push(`<svg class="board-svg" viewBox="0 0 ${size} ${size}" role="img" aria-label="Civic Atelier Ludo board prototype">`);
  out.push(`<defs>
    <linearGradient id="brass" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#C3AA75"/><stop offset="100%" stop-color="#8E7142"/></linearGradient>
    <linearGradient id="surface" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#FBF8F1"/><stop offset="100%" stop-color="#EAE4D6"/></linearGradient>
    <filter id="softShadow" x="-10%" y="-10%" width="130%" height="140%"><feDropShadow dx="0" dy="1.2" stdDeviation="1.1" flood-color="#1E2328" flood-opacity="0.12"/></filter>
  </defs>`);
  out.push(R(0,0,150,150,'url(#brass)','','0',4));
  out.push(R(2.2,2.2,145.6,145.6,'#F4EFE4','#BBAA87',0.8,3));
  out.push(R(4.8,4.8,140.4,140.4,'url(#surface)','#D6CCB7',0.6,2.5));

  const baseOrder=[{c:'red',x:0,y:0},{c:'green',x:9,y:0},{c:'yellow',x:9,y:9},{c:'blue',x:0,y:9}];
  baseOrder.forEach(b=>{
    const s=SEATS[b.c], bx=b.x*cell, by=b.y*cell;
    out.push(R(bx+5.5,by+5.5,59,59,s.soft,'#CFC3AB',0.6,1.8));
    out.push(R(bx+9.5,by+9.5,51,51,'#FBF8F2',s.dark,0.7,1.2));
    L.BASE_SPOTS.forEach(sp=>{
      const cx=(b.x+sp[0])*cell, cy=(b.y+sp[1])*cell;
      out.push(`<circle cx="${cx}" cy="${cy}" r="6.2" fill="#FFFFFF" stroke="#CFC3AB" stroke-width="0.7"/>`);
      out.push(`<circle cx="${cx}" cy="${cy}" r="4.8" fill="${s.soft}" stroke="${s.fill}" stroke-width="0.5" opacity="0.55"/>`);
    });
    out.push(`<path d="M ${bx+10.5} ${by+18} L ${bx+18} ${by+10.5} L ${bx+25.5} ${by+18} L ${bx+18} ${by+25.5} Z" fill="${s.fill}" opacity="0.9"/>`);
  });

  function cellRect(gx,gy,fill,stroke='#D2C7B2',sw=0.45){ out.push(R(gx*cell+0.25,gy*cell+0.25,9.5,9.5,fill,stroke,sw,0.6)); }
  for(let y=0;y<15;y++) for(let x=0;x<15;x++){
    const inBase=(x<6&&y<6)||(x>8&&y<6)||(x>8&&y>8)||(x<6&&y>8);
    const inCenter=(x>=6&&x<=8&&y>=6&&y<=8);
    if(inBase||inCenter) continue;
    const isTrack=L.TRACK.some(p=>p[0]===x&&p[1]===y) || Object.values(L.LANES).some(arr=>arr.some(p=>p[0]===x&&p[1]===y));
    if(isTrack) cellRect(x,y,'#FBFAF7');
  }
  L.COLORS.forEach(c=>{ L.LANES[c].forEach(([x,y])=>cellRect(x,y,SEATS[c].lane,SEATS[c].dark,0.35)); });
  L.COLORS.forEach(c=>{ const [sx,sy]=L.TRACK[L.START[c]]; cellRect(sx,sy,SEATS[c].soft,SEATS[c].dark,0.5); });
  L.SAFE.forEach(i=>{ const [x,y]=L.TRACK[i]; const isStart = L.COLORS.some(c=>L.START[c]===i); if(isStart) return; out.push(`<g transform="translate(${x*cell+5},${y*cell+5})"><circle r="2.4" fill="#F3ECD8" stroke="#A88B58" stroke-width="0.7"/><path d="M0 -1.6 L.5 -.5 L1.6 -.4 L.7 .3 L1 1.4 L0 .8 L-1 1.4 L-.7 .3 L-1.6 -.4 L-.5 -.5 Z" fill="#A88B58"/></g>`); });
  const arrows={red:[1,0],green:[0,1],yellow:[-1,0],blue:[0,-1]};
  L.COLORS.forEach(c=>{ const [x,y]=L.TRACK[L.START[c]], [dx,dy]=arrows[c], cxp=x*cell+5, cyp=y*cell+5; out.push(`<path d="M ${cxp-dx*2.1-dy*1.4} ${cyp-dy*2.1+dx*1.4} L ${cxp+dx*2.6} ${cyp+dy*2.6} L ${cxp-dx*2.1+dy*1.4} ${cyp-dy*2.1-dx*1.4}" fill="none" stroke="${SEATS[c].dark}" stroke-width="0.9" stroke-linecap="round" stroke-linejoin="round"/>`); });

  const cx=75, cy=75;
  out.push(`<polygon points="${cx},${cy} 60,60 90,60" fill="${SEATS.green.soft}" stroke="#CFC3AB" stroke-width="0.5"/>`);
  out.push(`<polygon points="${cx},${cy} 90,60 90,90" fill="${SEATS.yellow.soft}" stroke="#CFC3AB" stroke-width="0.5"/>`);
  out.push(`<polygon points="${cx},${cy} 90,90 60,90" fill="${SEATS.blue.soft}" stroke="#CFC3AB" stroke-width="0.5"/>`);
  out.push(`<polygon points="${cx},${cy} 60,90 60,60" fill="${SEATS.red.soft}" stroke="#CFC3AB" stroke-width="0.5"/>`);
  out.push(R(60,60,30,30,'none','#BDAA86',0.8,1.5));
  out.push(`<circle cx="75" cy="75" r="5.8" fill="url(#brass)" stroke="#7A6238" stroke-width="0.6"/>`);
  out.push(`<circle cx="75" cy="75" r="2.8" fill="#FBF8F2" opacity="0.85"/>`);

  if(showTokens){
    const tokens={red:[-1,0,12,51], green:[-1,8,22,52], yellow:[-1,18,33,53], blue:[-1,24,41,54]};
    const activeSet={red:0, green:8, yellow:18, blue:24};
    L.COLORS.forEach(c=>{
      const s=SEATS[c];
      tokens[c].forEach((p,i)=>{
        const [x,y]=coord(c,p,i);
        const px=x*cell, py=y*cell;
        const isActive = c===active && p===activeSet[c];
        out.push(`<g filter="${isActive?'url(#softShadow)':''}">`);
        out.push(`<circle cx="${px}" cy="${py-1.2}" r="3.5" fill="${s.fill}" stroke="${s.dark}" stroke-width="0.8"/>`);
        out.push(`<circle cx="${px}" cy="${py-4.8}" r="2.4" fill="${s.fill}" stroke="${s.dark}" stroke-width="0.8"/>`);
        out.push(`<circle cx="${px}" cy="${py-5.3}" r="1" fill="rgba(255,255,255,0.45)"/>`);
        if(isActive){ out.push(`<circle cx="${px}" cy="${py+3.8}" r="4.8" fill="none" stroke="${s.dark}" stroke-width="0.8" opacity="0.35"/>`); }
        out.push(`</g>`);
      });
    });
  }
  out.push(`</svg>`);
  return out.join('');
}

function dieFace(n=5){
  const on = new Set({
    1:[4],2:[0,8],3:[0,4,8],4:[0,2,6,8],5:[0,2,4,6,8],6:[0,2,3,5,6,8]
  }[n]||[4]);
  return `<div class="die" aria-label="Dice showing ${n}"><div class="pips">${Array.from({length:9},(_,i)=>`<i class="${on.has(i)?'on':''}"></i>`).join('')}</div></div>`;
}
function pod(c, active=false, right=false){
  const s=SEATS[c];
  return `<div class="pod ${active?'active':''}" style="--seat-color:${s.fill}">
    <div class="avatar" aria-hidden="true">${esc(s.name.slice(0,1))}</div>
    <div class="meta">
      <div class="name">${esc(s.name)}</div>
      <div class="sub"><span class="dot"></span><span>${active?'Your turn':'In play'}</span></div>
    </div>
    ${active?'<span class="turn-tag">Turn</span>':''}
  </div>`;
}
function gameShell(id, label){
  return `<div class="ca-shell" role="img" aria-label="${esc(label)}">
    <div class="ca-topbar">
      <div class="ca-brand"><span class="mark"></span><span>Ludo Party</span><small>Civic Atelier</small></div>
      <div class="ca-top-actions"><span class="pill hide-mobile">Room A7K2</span><span class="pill">4 Players</span><button class="icon-btn" aria-label="Settings">${ICONS.settings}</button></div>
    </div>
    <div class="game-main">
      <div class="pods left">${pod('red',true)}${pod('green')}</div>
      <div class="board-stage"><div class="board-card">${boardSVG(true,'red')}</div></div>
      <div class="pods right">${pod('yellow')}${pod('blue')}</div>
      <div class="dock">
        <div class="dock-left">
          <button class="ghost-btn" aria-label="Open menu drawer">${ICONS.drawer}&nbsp;Menu</button>
          <span class="pill hide-land-mobile">Classic Rules</span>
        </div>
        <div class="dock-center">
          <div class="status"><strong>Layth’s turn</strong> · Roll the dice</div>
          ${dieFace(5)}
          <button class="roll-btn">Roll Dice</button>
        </div>
        <div class="dock-right">
          <button class="icon-btn" aria-label="Chat">${ICONS.chat}</button>
          <button class="icon-btn" aria-label="Gifts">${ICONS.gift}</button>
        </div>
      </div>
    </div>
  </div>`;
}
function menuShell(label){
  return `<div class="ca-shell" role="img" aria-label="${esc(label)}">
    <div class="ca-topbar">
      <div class="ca-brand"><span class="mark"></span><span>Ludo Party</span><small>Civic Atelier</small></div>
      <div class="ca-top-actions"><span class="pill hide-mobile">Private Table</span><button class="icon-btn" aria-label="Settings">${ICONS.settings}</button></div>
    </div>
    <div class="menu-main">
      <div class="menu-copy">
        <div class="kicker">Premium board game</div>
        <h2>Play with clarity.<span>A calm, tactile Ludo table built for focused play.</span></h2>
        <p>The board stays central. Controls stay quiet. Materials feel physical, not flashy. Bring friends to a table that reads instantly on desktop and mobile.</p>
        <button class="play-btn">Play</button>
        <div class="menu-secondary">
          <button class="ghost-btn">Join Room</button>
          <button class="ghost-btn">Settings</button>
        </div>
      </div>
      <div class="menu-preview"><div class="preview-card">${boardSVG(true,'red')}</div></div>
    </div>
    <div class="menu-foot"><span>15×15 Board</span><span>52 Track Cells</span><span>4 Players</span></div>
  </div>`;
}
function mount(){
  const map={
    'menu-1366':menuShell('Main menu 1366x768'),
    'menu-1920':menuShell('Main menu 1920x1080'),
    'menu-390':menuShell('Main menu 390x844'),
    'menu-844':menuShell('Main menu 844x390'),
    'game-1366':gameShell('game-1366','Gameplay 1366x768'),
    'game-1920':gameShell('game-1920','Gameplay 1920x1080'),
    'game-390':gameShell('game-390','Gameplay 390x844'),
    'game-844':gameShell('game-844','Gameplay 844x390'),
  };
  const params=new URLSearchParams(location.search);
  const only=params.get('capture');
  if(only && map[only]){
    document.body.classList.add('capture');
    document.querySelectorAll('.frame-wrap').forEach(w=>{ if(!w.querySelector('#'+only)) w.remove(); });
    document.querySelectorAll('.section').forEach(sec=>{ if(!sec.querySelector('.frame-wrap')) sec.remove(); });
    const el=document.getElementById(only);
    if(el){ el.innerHTML=map[only]; const f=el.closest('.frame'); f.style.setProperty('--cw', f.dataset.w+'px'); f.style.setProperty('--ch', f.dataset.h+'px'); document.body.style.margin='0'; document.body.style.background='#ECEAE4'; }
    return;
  }
  Object.entries(map).forEach(([id,html])=>{const el=document.getElementById(id); if(el) el.innerHTML=html;});
}
mount();
