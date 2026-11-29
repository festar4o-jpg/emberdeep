'use strict';
// v1.0.176: achievements and challenges, for the whole account (localStorage emberdeep_ach). Each is checked every 2 seconds
// against the hero being played; the harder ones unlock a cosmetic look (hardcore.js LOOKS), worn from Paused › Hero look.
const ACH_KEY='emberdeep_ach';let ACH={};
const ACHS=[
  {id:'l10',n:'Seasoned',d:'Reach level 10',ok:c=>c.lvl>=10},{id:'l30',n:'Veteran',d:'Reach level 30',ok:c=>c.lvl>=30},
  {id:'l50',n:'Mastered',d:'Reach level 50',ok:c=>c.lvl>=50,look:'storm'},
  {id:'p10',n:'Beyond the cap',d:'Reach Paragon level 10',ok:c=>(c.para||0)>=10},
  {id:'a2',n:'Into the sands',d:'Reach Act 2',ok:c=>c.maxDepth>5},{id:'a3',n:'Into the rot',d:'Reach Act 3',ok:c=>c.maxDepth>10},
  {id:'a4',n:'Into the frost',d:'Reach Act 4',ok:c=>c.maxDepth>15},{id:'a5',n:'Into the fire',d:'Reach Act 5',ok:c=>c.maxDepth>20,look:'frost'},
  {id:'win',n:'The Cinder King falls',d:'Beat the Cinder King',ok:c=>c.maxDepth>25||(c.diffDone||0)>=1},
  {id:'hell',n:'Into Hell',d:'Play in Hell difficulty',ok:c=>(c.diff||0)>=2},
  {id:'k1',n:'Slayer',d:'Slay 1,000 monsters with one hero',ok:c=>(c.kills||0)>=1000},{id:'k2',n:'Reaper',d:'Slay 10,000 monsters with one hero',ok:c=>(c.kills||0)>=10000,look:'verdant'},
  {id:'g',n:'Dragon\'s hoard',d:'Hold 100,000 gold',ok:c=>c.gold>=100000,look:'gilded'},
  {id:'hc1',n:'Ironclad',d:'Reach Act 2 with a Hardcore hero',ok:c=>c.hc&&c.maxDepth>5},
  {id:'hc5',n:'Deathless',d:'Reach Act 5 with a Hardcore hero',ok:c=>c.hc&&c.maxDepth>20},
  {id:'hc30',n:'Ashen',d:'Reach level 30 with a Hardcore hero',ok:c=>c.hc&&c.lvl>=30,look:'ashen'}];
function loadAch(){try{const o=JSON.parse(localStorage.getItem(ACH_KEY));if(o&&typeof o==='object')ACH=o;}catch(e){}}
let achT=0;
function achTick(dt){achT-=dt;if(achT>0||!G.char||!G.p||G.char.fallen)return;achT=2;const c=G.char;let any=false;
  for(const a of ACHS)if(!ACH[a.id]){let ok=false;try{ok=!!a.ok(c);}catch(e){}
    if(ok){ACH[a.id]=Date.now();any=true;toast('🏆 '+a.n,a.d+(a.look?' · look: '+LOOKS[a.look].name:''));if(a.look)unlockLook(a.look);}}
  if(any)storeSafe(ACH_KEY,JSON.stringify(ACH));}
function achHtml(){const n=ACHS.filter(a=>ACH[a.id]).length;
  return `<div class="fdim">${n} of ${ACHS.length} done</div>`+ACHS.map(a=>`<div class="fdim" style="color:${ACH[a.id]?'#8fe08a':'#8a7a62'}">${ACH[a.id]?'✔':'○'} <b>${esc(a.n)}</b>: ${esc(a.d)}${a.look?' · look: '+esc(LOOKS[a.look].name):''}</div>`).join('');}
function renderAch(){const b=$('setSkin');b.classList.toggle('hidden',!Object.keys(HCSKIN.has).length);b.textContent='Hero look: '+lookName();b.onclick=()=>{cycleLook();b.textContent='Hero look: '+lookName();};
  $('achBtn').onclick=()=>{const l=$('achList');l.classList.toggle('hidden');if(!l.classList.contains('hidden'))l.innerHTML=achHtml();};}
