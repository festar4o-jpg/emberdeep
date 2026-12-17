'use strict';
// v1.0.174: Hardcore. A hero made as Hardcore (c.hc=1) has one life: when the death screen would show, the hero is
// removed for good and written into the Hall of the Fallen (localStorage emberdeep_fallen). Hardcore heroes use their own
// stash (stash.js, emberdeep_stash_hc); gold, currency and the rest stay shared. A death counts once the death delay
// has passed (game.js DEATH_WAIT) or the app is left during it, so a crash or a closed app mid-fight costs nothing.
const FALLEN_KEY='emberdeep_fallen',SKIN_KEY='emberdeep_hcskin',HC_SKIN_LVL=30,FALLEN_MAX=100;
let FALLEN=[],HCSKIN={has:{},sel:''},pickHc=false;
function loadHc(){try{const a=JSON.parse(localStorage.getItem(FALLEN_KEY));if(Array.isArray(a))FALLEN=a.filter(f=>f&&typeof f==='object').slice(0,FALLEN_MAX);}catch(e){}
  try{const o=JSON.parse(localStorage.getItem(SKIN_KEY));if(o&&typeof o==='object'){if(o.has&&typeof o.has==='object')HCSKIN={has:o.has,sel:typeof o.sel==='string'?o.sel:''};else if(o.got)HCSKIN={has:{ashen:1},sel:o.on?'ashen':''};}}catch(e){}} // v1.0.174 saved {got,on}
const storeHc=()=>{storeSafe(FALLEN_KEY,JSON.stringify(FALLEN));storeSafe(SKIN_KEY,JSON.stringify(HCSKIN));};
// The hero dies for good.
function hcDeath(){const c=G.char;if(!c||c.fallen)return;c.fallen=1; // saveChar skips a fallen hero
  FALLEN.unshift({name:c.name,cls:c.cls,lvl:c.lvl,para:c.para||0,depth:c.depth,best:c.endMax||c.maxDepth,diff:c.diff||0,kills:c.kills||0,by:G.killer||'the dark',recap:G.p&&G.p.recap||null,at:Date.now(),
    gear:EQ_SLOTS.map(s=>c.equip[s]).filter(Boolean).map(it=>it.name)});FALLEN.length=Math.min(FALLEN.length,FALLEN_MAX);
  let i=SAVES.indexOf(c);if(i<0)i=SAVES.findIndex(x=>x.id===c.id);if(i>=0)SAVES.splice(i,1);storeSaves();storeHc();
  G.paused=true;showHall(true);}
// The Hall of the Fallen. fresh = a hero has just died: its card is shown first, with the news.
function hallHtml(fresh){const row=(f,i)=>`<div class="slot"><div class="ic">${CLASSES[f.cls]?pic('cl_'+f.cls):'☠'}</div><div class="info"><b>${esc(f.name)}</b><div>Level ${f.lvl}${f.para?' (Paragon '+f.para+')':''} · ${DIFFS[f.diff]?DIFFS[f.diff].name+' · ':''}depth ${f.depth} (best ${f.best}) · ${f.kills} slain</div>
    <div class="fdim">Killed by ${esc(f.by)} · ${new Date(f.at).toLocaleDateString()}</div>${f.gear&&f.gear.length?`<div class="fdim">Wore: ${f.gear.slice(0,10).map(esc).join(', ')}</div>`:''}${recapHtml(f.recap)?`<details${fresh&&!i?' open':''}><summary>What killed them</summary>${recapHtml(f.recap)}</details>`:''}</div></div>`;
  return (fresh&&FALLEN[0]?`<p class="sub" style="color:#d33">${esc(FALLEN[0].name)} has fallen, for good.</p>`:'')+(FALLEN.length?FALLEN.map(row).join(''):'<p class="sub">Nobody has fallen yet.</p>');}
function showHall(fresh){$('hallTitle').textContent=fresh?'You Have Fallen':'Hall of the Fallen';$('hallBody').innerHTML=hallHtml(fresh);$('hallOv').classList.remove('hidden');$('titleOv').classList.add('hidden');$('hud').classList.add('hidden');}
tap('hallBack',()=>{$('hallOv').classList.add('hidden');if(G.char&&G.char.fallen){G.char=null;G.p=null;G.mapCv=null;}showTitle();});
tap('hallBtn',()=>showHall(false));
tap('hcPick',()=>{pickHc=!pickHc;renderHcPick();});
function renderHcPick(){const b=$('hcPick');b.classList.toggle('on',pickHc);b.innerHTML=`<span class="box"></span> ☠ Hardcore: one life. If this hero dies, it is gone for good`;}
// Looks: cosmetic auras drawn around the hero (not painted art, so they fit every class). The Ashen Shroud is the Hardcore
// reward (level HC_SKIN_LVL alive); the others are achievement rewards (achieve.js). HCSKIN.has: unlocked, HCSKIN.sel: worn.
const LOOKS={ashen:{name:'Ashen Shroud',glow:'255,70,20',a:'255,120,40',b:'190,190,200'},frost:{name:'Frostbound',glow:'80,160,255',a:'170,220,255',b:'255,255,255'},
  gilded:{name:'Gilded',glow:'255,190,50',a:'255,220,110',b:'255,250,210'},verdant:{name:'Verdant',glow:'60,200,90',a:'140,230,110',b:'220,255,200'},storm:{name:'Stormlit',glow:'110,110,255',a:'170,170,255',b:'255,255,255'}};
function unlockLook(id){if(!LOOKS[id]||HCSKIN.has[id])return;HCSKIN.has[id]=1;HCSKIN.sel=id;storeHc();toast(LOOKS[id].name+' unlocked','A new look for every hero: Paused › Hero look');}
function hcLevelCheck(c){if(c.hc&&c.lvl>=HC_SKIN_LVL)unlockLook('ashen');}
function cycleLook(){const o=['',...Object.keys(LOOKS).filter(k=>HCSKIN.has[k])];HCSKIN.sel=o[(o.indexOf(HCSKIN.sel)+1)%o.length];storeHc();}
const lookName=()=>HCSKIN.sel&&LOOKS[HCSKIN.sel]?LOOKS[HCSKIN.sel].name:'none';
function hcSkinOn(){return HCSKIN.sel&&HCSKIN.has[HCSKIN.sel]&&LOOKS[HCSKIN.sel]&&G.p&&!G.p.dead;}
function hcSkin(over){if(!hcSkinOn())return;const p=G.p,t=G.time,L=LOOKS[HCSKIN.sel];ctx.save();ctx.globalCompositeOperation='lighter';
  if(!over){const R=46+4*Math.sin(t*2.4);ctx.globalAlpha=0.5;ctx.drawImage(falloff(L.glow),p.x-R,p.y+6-R*0.8,R*2,R*1.6);} // a low glow underfoot
  else for(let k=0;k<11;k++){const ph=(t*0.5+k/11)%1,a=k*2.39+Math.sin(t*0.8+k)*0.5,r=10+(k%4)*6,al=Math.sin(ph*Math.PI),x=p.x+Math.cos(a)*r,y=p.y+p.r*0.5-ph*58;
    ctx.fillStyle=k%3?`rgba(${L.a},${0.85*al})`:`rgba(${L.b},${0.4*al})`;ctx.beginPath();ctx.arc(x,y,k%3?2:3.2,0,TAU);ctx.fill();}
  ctx.restore();}
{const dp=drawPlayer;drawPlayer=function(){hcSkin(0);dp();hcSkin(1);};}
