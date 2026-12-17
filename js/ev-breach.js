'use strict';
// Ember Breach (v1.0.263): a crack in the floor. Opened, it pours out monsters; kills inside its ring widen it and fill
// its bar, and a full bar brings the Breachlord. Pays Ember Splinters, spent at the Crafting Bench on rings, amulets and
// belts (currency.js calls splBlock / splUse / splForgeHtml).
const BR_NEED=60,BR_R0=170,BR_R1=400,BR_EVERY=2.2,BR_CAP=16,SPL_UP=10,SPL_FORGE=40,SPL_BOSS=[25,40],SPL_KILL=0.2;
const brNeed=()=>Math.round(BR_NEED*(masterOn('b_fast')?0.75:1));
const brR=f=>BR_R0+(BR_R1-BR_R0)*Math.min(1,f.bar/brNeed())*(masterOn('b_wide')?1.25:1);
function brSplinters(x,y,n){curAdd('splinter',n);floatText(x,y-30,`+${n} Ember Splinter${n>1?'s':''}`,'#ff9a4a',false);}
EVENTS.breach={name:'Ember Breach',ic:'🔥',col:'#ff6a1a',
  make:()=>({state:'idle',bar:0,t:0}),
  label:f=>'Open the Ember Breach',
  use(f){f.done=true;f.state='open';f.t=0;if(masterOn('b_start'))f.bar=Math.round(brNeed()*0.25);playSfx('shrine');playSfx('warn',0.3);burst(f.x,f.y,50,'#ff6a1a',280);G.shake=Math.max(G.shake,10);
    toast('The Breach opens','Kill monsters inside the crack to widen it');},
  tick(f,dt){if(f.state!=='open'||Math.hypot(G.p.x-f.x,G.p.y-f.y)>brR(f)+450)return;
    f.t-=dt;if(f.t>0)return;f.t=BR_EVERY*(masterOn('b_dense')?0.7:1);
    if(G.enemies.filter(e=>!e.dead&&e.evk==='breach').length>=BR_CAP+(masterOn('b_more')?6:0))return;
    for(const e of evPack('breach',f.x,f.y,60,brR(f)-20,Math.random()<(masterOn('b_elite')?0.25:0.12)))if(masterOn('b_weak'))e.dmg*=0.85;},
  kill(f,e){if(f.state!=='open'||Math.hypot(e.x-f.x,e.y-f.y)>brR(f)+40)return;
    f.bar+=e.elite?4:1;if(Math.random()<SPL_KILL*(masterOn('b_drip')?2:1))brSplinters(e.x,e.y,1);
    if(f.bar>=brNeed()){f.state='boss';evBoss('breach',f.x,f.y,'The Breachlord',masterOn('b_titan')?34:22);}},
  bossTick(e,dt){e.evT=(e.evT??2.5)-dt;if(e.evT>0)return;e.evT=4;const p=G.p,a=Math.atan2(p.y-e.y,p.x-e.x),L=Math.hypot(p.x-e.x,p.y-e.y);
    for(let k=1;k<=4;k++){const d=Math.max(L,200)*k/3;affStrike(e.x+Math.cos(a)*d,e.y+Math.sin(a)*d,78,0.8+k*0.18,e.dmg*0.8,'#ff6a1a',null,'fres');}},
  bossDown(f,e){if(f)f.state='closed';if(!evFinish('breach'))return;sigDrop('breach',e);
    brSplinters(e.x,e.y,Math.round(randi(...SPL_BOSS)*(masterOn('b_hoard')?1.3:1)*(masterOn('b_titan')?1.4:1)));
    const c=G.char,d=PD();for(let k=0,n=2+(masterOn('b_loot')?1:0);k<n;k++)dropItem(e.x+rand(-50,50),e.y+rand(-50,50),rollDrop(c,d+2,3,k?1:2,{act:dropAct(d)}));
    if(masterOn('b_cur'))dropCurrency(e,'boss');
    toast('The Breach closes','Spend your splinters at the Crafting Bench');playSfx('levelup');},
  hud:f=>f.state==='open'?`🔥 Breach ${Math.min(f.bar,brNeed())}/${brNeed()}`:f.state==='boss'?'🔥 The Breachlord':'',
  floor(f,onScreen){const R=f.state==='idle'?70:f.state==='closed'?BR_R1*0.5:brR(f);if(!onScreen(f.x,f.y,R))return;const t=G.time,live=f.state==='open'||f.state==='boss';
    if(live){ctx.beginPath();ctx.arc(f.x,f.y,R,0,TAU);ctx.fillStyle='#ff5a10';ctx.globalAlpha=0.13+0.03*Math.sin(t*2);ctx.fill();ctx.strokeStyle='#ff9a3a';ctx.lineWidth=2.5;ctx.globalAlpha=0.75;ctx.stroke();}
    ctx.lineCap='round';
    for(let k=0;k<7;k++){const a=k*TAU/7+0.3;ctx.beginPath();ctx.moveTo(f.x,f.y);
      for(let s=1;s<=4;s++){const d=R*0.85*s/4,w=Math.sin(k*5+s*2.1)*0.22;ctx.lineTo(f.x+Math.cos(a+w)*d,f.y+Math.sin(a+w)*d);}
      ctx.globalAlpha=f.state==='closed'?0.35:0.6;ctx.strokeStyle='#1a0602';ctx.lineWidth=6;ctx.stroke();
      if(f.state!=='closed'){ctx.globalAlpha=0.55+0.35*Math.sin(t*3+k);ctx.strokeStyle='#ff8a2a';ctx.lineWidth=2.5;ctx.stroke();}}},
  draw(f){if(f.state!=='idle'||!G.explored[tileIdx(f.x,f.y)])return;const g=0.6+0.4*Math.sin(G.time*3);
    ctx.save();ctx.globalCompositeOperation='lighter';ctx.globalAlpha=g;ctx.drawImage(sparkSprite('255,110,30'),f.x-70,f.y-90,140,120);ctx.restore();
    evText('🔥 Ember Breach',f.x,f.y-58,'#ff9a4a',13);}};
// ---------- Ember Splinters at the Crafting Bench ----------
const SPL_SLOTS=['ring','amulet','belt'],SPL_NAME={ring:'Ring',amulet:'Amulet',belt:'Belt'};
CURS.splinter={name:'Ember Splinter',ic:'🔶',col:'#ff9a4a',w:0,desc:`${SPL_UP} raise one stat on a ring, amulet or belt by a tier. ${SPL_FORGE} forge a new rare one. From Ember Breaches`};
CUR_KEYS.push('splinter');
function splBlock(it){if(!curEditable(it)||!SPL_SLOTS.includes(it.slot))return 'Only magic and rare rings, amulets and belts';
  if(curCount('splinter')<SPL_UP)return `Needs ${SPL_UP} splinters`;
  return tieredAffs(it).some(a=>a.t>bestTierFor(it)&&!a.fz)?null:'Every stat is already at its best tier';}
function splUse(it){const best=bestTierFor(it),a=pick(tieredAffs(it).filter(x=>x.t>best&&!x.fz));a.t--;a.v=reTier(it,a);restat(it);
  CUR.splinter-=SPL_UP;if(!CUR.splinter)delete CUR.splinter;storeCur();playSfx('unique');return `${affText(a,1,it.cls)} rose to T${a.t}`;}
function splForge(type){const c=G.char;if(!c||!SPL_SLOTS.includes(type)||curCount('splinter')<SPL_FORGE)return null;
  if(c.bag.length>=30){toast('Bag is full','Salvage items in 🎒');return null;}
  const il=75+2*Math.max(1,c.maps&&c.maps.best||1);let it=null;
  for(let k=0;k<200&&!(it&&it.rarity===2);k++){DROP_R=2;it=genItem(il,c.cls,1,type,2,undefined,TIERED.has(type)?tierOfLvl(il):undefined);}
  if(!it||it.rarity!==2)return null;
  CUR.splinter-=SPL_FORGE;if(!CUR.splinter)delete CUR.splinter;storeCur();c.bag.push(it);playSfx('unique');toast('Forged from splinters',it.name);saveChar();return it;}
function splForgeHtml(){const n=curCount('splinter');if(!n)return '';
  return `<div class="pinfo"><b style="color:#ff9a4a">🔶 Forge a rare</b> <span class="fdim">${SPL_FORGE} splinters · you have ${n}</span><div class="row">${SPL_SLOTS.map(t=>`<div class="btn sm${n<SPL_FORGE?' dis':''}" data-forge="${t}">${SPL_NAME[t]}</div>`).join('')}</div></div>`;}
function splForgeBind(box){box.querySelectorAll('[data-forge]').forEach(el=>el.onclick=()=>{if(splForge(el.dataset.forge)){refreshStats();renderInv();renderBench();}});}
